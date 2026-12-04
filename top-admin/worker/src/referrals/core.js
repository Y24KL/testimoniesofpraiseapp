/**
 * TOP Referral & Recognition Programme: server logic (runs in the Worker; see docs/REFERRAL_SYSTEM.md).
 *
 * Every function takes a `store` with the notification engine's contract (src/notify/firestoreStore.js, and
 * test-memory-store.mjs in tests): reads return document versions, and an atomic commit fails as a whole when
 * any precondition no longer holds. Changes that must be consistent are written as optimistic transactions:
 * read with versions, commit with "unchanged since read" / "must not exist" preconditions, and re-read and
 * retry on conflict. Two simultaneous claims therefore cannot both count, and a retried claim is a no-op.
 *
 * Collections (all written only here, with the service account; clients cannot write them, see the rules):
 *   referralProfiles/{uid}              referralCode, status, successfulReferrals, badgesEarned, createdAt, updatedAt
 *   referralCodes/{code}                ownerUid, active, createdAt
 *   referrals/{referredUid}             referrerUid, referredUid, referralCode, attributionSource, status, createdAt, qualifiedAt
 *   referralBadgeAwards/{uid}_{badgeId} userId, badgeId, badgeName, referralThreshold, referralsAtAward, awardedAt
 *   referralAuditLog/{id}               adminUid, action, target, reason, details, createdAt
 *   settings/referralProgram            enabled, eligibilityDays, badges[], updatedBy, updatedAt
 */
import { generateCode, LIMITS, normalizeCode, PROGRAM_PATH, programFrom, ReferralError, validateBadges } from './config.js';

const DAY_MS = 24 * 3600 * 1000;
// A popular code can get many sign-ups at once; every conflicting commit retries after a short random pause.
const MAX_ATTEMPTS = 12;
const backoff = (attempt) => new Promise((r) => setTimeout(r, Math.random() * 25 * (attempt + 1)));
export const SOURCES = ['deep_link', 'manual_code'];

async function getOne(store, col, id) {
  return (await store.get(col, [id])).get(id) ?? null;
}

/**
 * Runs `plan` (which reads, then returns { result, writes }) until its writes commit atomically.
 * A plan with no writes returns at once. Conflicts re-run the plan from fresh reads after a jittered pause.
 */
async function optimistic(store, plan) {
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
    const { result, writes } = await plan();
    if (!writes.length) return result;
    const out = await store.commit(writes, true);
    if (out.every((r) => r.ok)) return result;
    await backoff(attempt);
  }
  throw new ReferralError('aborted', 'busy', 'Lots of people are using this at once. Please try again in a moment.');
}

export async function readProgram(store) {
  return programFrom((await getOne(store, PROGRAM_PATH.col, PROGRAM_PATH.id))?.data);
}

const serverEvent = (id, event, uid, params) => ({ col: 'analyticsEvents', id, kind: 'set', data: { event, params, uid, platform: 'server' }, stamp: ['ts'] });

export const linkFor = (siteUrl, code) => `${String(siteUrl || 'https://testimoniesofpraiseapp.com').replace(/\/+$/, '')}/r/${code}`;

// ============================================================================================ members

/**
 * The caller's permanent code, created on first use. A new code is unique (checked inside the same
 * transaction that claims it) and only ever belongs to the account that created it.
 */
export async function getOrCreateReferralCode(store, caller, deps) {
  if (!caller?.uid) throw new ReferralError('unauthenticated', 'signed_out', 'Sign in to get your invitation code.');
  const existing = await getOne(store, 'referralProfiles', caller.uid);
  if (existing?.data?.referralCode) {
    return { code: existing.data.referralCode, status: existing.data.status, link: linkFor(deps.siteUrl, existing.data.referralCode), created: false };
  }
  const program = await readProgram(store);
  if (!program.enabled) throw new ReferralError('failed-precondition', 'program_paused', 'Invitations are paused at the moment. Please check back soon.');

  return optimistic(store, async () => {
    const profile = await getOne(store, 'referralProfiles', caller.uid);
    if (profile?.data?.referralCode) {
      return { result: { code: profile.data.referralCode, status: profile.data.status, link: linkFor(deps.siteUrl, profile.data.referralCode), created: false }, writes: [] };
    }
    const candidates = Array.from({ length: 3 }, () => generateCode(deps.random));
    const taken = await store.get('referralCodes', candidates);
    const code = candidates.find((c) => !taken.get(c));
    if (!code) return { result: null, writes: [{ col: 'referralCodes', id: candidates[0], kind: 'create', data: {} }] }; // forces a retry
    return {
      result: { code, status: 'active', link: linkFor(deps.siteUrl, code), created: true },
      writes: [
        { col: 'referralCodes', id: code, kind: 'create', data: { ownerUid: caller.uid, active: true }, stamp: ['createdAt'] },
        { col: 'referralProfiles', id: caller.uid, kind: 'create', data: { referralCode: code, status: 'active', successfulReferrals: 0, badgesEarned: 0 }, stamp: ['createdAt', 'updatedAt'] },
        serverEvent(`ref_code_${caller.uid}`, 'referral_code_generated', caller.uid, {}),
      ],
    };
  });
}

/**
 * Who the caller is, from trusted server-side facts only:
 *  - KingsChat: a kc_ uid whose session came from a Worker-minted custom token (sign_in_provider "custom").
 *    Only the Worker's service account can mint those. A kc_ uid any other way is refused.
 *  - Email: the Worker's 6-digit email check has passed (KV trust record), or Firebase marked the email
 *    verified (e.g. a Google account).
 */
async function verifiedIdentity(caller, deps) {
  if (caller.uid.startsWith('kc_')) {
    if (caller.provider !== 'custom') {
      throw new ReferralError('permission-denied', 'kingschat_unverified', 'We couldn’t confirm this KingsChat sign-in. Sign in with KingsChat again.');
    }
    return 'kingschat';
  }
  if (caller.emailVerified === true || (await deps.isEmailVerified(caller.uid))) return 'email';
  throw new ReferralError('failed-precondition', 'email_unverified', 'Verify your email address first, then your invitation will be applied.');
}

/** Server-side eligibility: a new, verified account inside the window, with onboarding finished. */
async function checkEligibility(store, caller, program, deps) {
  const identity = await verifiedIdentity(caller, deps);
  const account = await deps.lookupAccount(caller.uid);
  if (!account || !Number.isFinite(account.createdAt) || account.disabled) {
    throw new ReferralError('failed-precondition', 'account_unknown', 'We couldn’t check your account. Please try again later.');
  }
  if (deps.now() - account.createdAt > program.eligibilityDays * DAY_MS) {
    throw new ReferralError('failed-precondition', 'outside_window', `Invitation codes can only be used within ${program.eligibilityDays} days of creating an account.`);
  }
  if (identity === 'email') {
    const user = await getOne(store, 'users', caller.uid);
    if (user?.data?.profileStatus !== 'complete') {
      throw new ReferralError('failed-precondition', 'profile_incomplete', 'Finish setting up your profile, then your invitation will be applied.');
    }
  }
  return { identity, account };
}

/**
 * Attributes the caller's new account to the owner of `code`, once. In one atomic commit: the referral
 * record (its id is the new member's uid, so there can only ever be one), the referrer's count, any badges
 * the new count reaches, and the analytics events. Retrying returns the same result and writes nothing.
 */
export async function claimReferral(store, caller, input, deps) {
  if (!caller?.uid) throw new ReferralError('unauthenticated', 'signed_out', 'Sign in to use an invitation code.');
  const source = SOURCES.includes(input?.source) ? input.source : null;
  if (!source) throw new ReferralError('invalid-argument', 'invalid_source', 'Unknown invitation source.');
  const code = normalizeCode(input?.code);
  if (!code) throw new ReferralError('invalid-argument', 'invalid_code', 'That isn’t a valid TOP invitation code. Codes look like TOP-7K9M2QX.');

  const already = await getOne(store, 'referrals', caller.uid);
  if (already) return alreadyClaimed(already.data, code);

  const program = await readProgram(store);
  if (!program.enabled) throw new ReferralError('failed-precondition', 'program_paused', 'Invitations are paused at the moment, so this code can’t be applied.');
  await checkEligibility(store, caller, program, deps);

  return optimistic(store, async () => {
    const referral = await getOne(store, 'referrals', caller.uid);
    if (referral) return { result: alreadyClaimed(referral.data, code), writes: [] };

    const codeDoc = await getOne(store, 'referralCodes', code);
    if (!codeDoc) throw new ReferralError('not-found', 'code_not_found', 'We couldn’t find that invitation code. Check it and try again.');
    if (codeDoc.data.active !== true) throw new ReferralError('failed-precondition', 'code_disabled', 'That invitation code is no longer active.');
    const referrerUid = codeDoc.data.ownerUid;
    if (referrerUid === caller.uid) throw new ReferralError('invalid-argument', 'self_referral', 'You can’t use your own invitation code.');

    const profile = await getOne(store, 'referralProfiles', referrerUid);
    if (!profile || profile.data.status !== 'active' || profile.data.referralCode !== code) {
      throw new ReferralError('failed-precondition', 'code_disabled', 'That invitation code is no longer active.');
    }

    const count = (Number(profile.data.successfulReferrals) || 0) + 1;
    const reached = program.badges.filter((b) => b.threshold <= count);
    const awardIds = reached.map((b) => `${referrerUid}_${b.id}`);
    const existingAwards = awardIds.length ? await store.get('referralBadgeAwards', awardIds) : new Map();
    const newBadges = reached.filter((b) => !existingAwards.get(`${referrerUid}_${b.id}`));

    const writes = [
      {
        col: 'referrals',
        id: caller.uid,
        kind: 'create',
        data: { referrerUid, referredUid: caller.uid, referralCode: code, attributionSource: source, status: 'qualified' },
        stamp: ['createdAt', 'qualifiedAt'],
      },
      {
        col: 'referralProfiles',
        id: referrerUid,
        kind: 'update',
        data: { successfulReferrals: count, badgesEarned: (Number(profile.data.badgesEarned) || 0) + newBadges.length },
        stamp: ['updatedAt'],
        ifVersion: profile.version,
      },
      // Writes nothing; fails the commit if the code was deactivated after it was read.
      { col: 'referralCodes', id: code, kind: 'update', data: {}, ifVersion: codeDoc.version },
      serverEvent(`ref_q_${caller.uid}`, 'referral_qualified', caller.uid, { source }),
      ...newBadges.flatMap((b) => [
        {
          col: 'referralBadgeAwards',
          id: `${referrerUid}_${b.id}`,
          kind: 'create',
          data: { userId: referrerUid, badgeId: b.id, badgeName: b.name, referralThreshold: b.threshold, referralsAtAward: count },
          stamp: ['awardedAt'],
        },
        serverEvent(`ref_b_${referrerUid}_${b.id}`, 'referral_badge_awarded', referrerUid, { badgeId: b.id, threshold: b.threshold }),
      ]),
    ];
    return { result: { status: 'qualified', referralCode: code, attributionSource: source }, writes };
  });
}

function alreadyClaimed(referral, code) {
  if (referral.referralCode === code) return { status: 'already_qualified', referralCode: code, attributionSource: referral.attributionSource };
  throw new ReferralError('already-exists', 'already_referred', 'Your account has already been linked to an invitation.');
}

/**
 * Everything the Invite Friends screen shows, for the caller only. Creates the caller's code on first visit.
 * Invitees appear only as a date and how they arrived: no names, emails, phone numbers or uids.
 */
export async function getReferralDashboard(store, caller, deps) {
  if (!caller?.uid) throw new ReferralError('unauthenticated', 'signed_out', 'Sign in to see your invitations.');
  const program = await readProgram(store);
  let identity = null;
  try {
    identity = await getOrCreateReferralCode(store, caller, deps);
  } catch (e) {
    if (!(e instanceof ReferralError) || e.reason !== 'program_paused') throw e;
  }
  // The code and count come from single documents. Badge awards and history are queries: if one fails (for
  // example a Firestore index that is still building), the rest of the dashboard still loads and says so.
  const degraded = [];
  const orEmpty = (label, p) =>
    p.catch((e) => {
      console.error(`[referrals] dashboard ${label} query failed: ${String(e?.message || e).slice(0, 300)}`);
      degraded.push(label);
      return [];
    });
  const [profile, awards, history, invitedBy] = await Promise.all([
    getOne(store, 'referralProfiles', caller.uid),
    orEmpty('badges', store.find('referralBadgeAwards', { where: [{ field: 'userId', op: '==', value: caller.uid }], limit: 100 })),
    orEmpty('history', store.find('referrals', { where: [{ field: 'referrerUid', op: '==', value: caller.uid }], orderBy: [{ field: 'qualifiedAt', dir: 'desc' }], limit: 50 })),
    getOne(store, 'referrals', caller.uid),
  ]);
  const count = Number(profile?.data?.successfulReferrals) || 0;
  const awarded = new Map(awards.map((a) => [a.data.badgeId, a.data]));

  const badges = program.badges.map((b) => ({ ...b, unlocked: awarded.has(b.id), awardedAt: awarded.get(b.id)?.awardedAt ?? null }));
  // Badges earned under an older configuration stay on the member's shelf.
  for (const [id, a] of awarded) {
    if (!program.badges.some((b) => b.id === id)) badges.push({ id, name: a.badgeName, description: '', threshold: a.referralThreshold, icon: 'ribbon', unlocked: true, awardedAt: a.awardedAt ?? null, retired: true });
  }
  const next = program.badges.find((b) => !awarded.has(b.id) && b.threshold > count) ?? null;
  const previous = [...program.badges].reverse().find((b) => b.threshold <= count)?.threshold ?? 0;

  let invite;
  if (invitedBy) {
    invite = { status: 'referred', qualifiedAt: invitedBy.data.qualifiedAt ?? null };
  } else if (!program.enabled) {
    invite = { status: 'closed', reason: 'program_paused' };
  } else {
    const account = await deps.lookupAccount(caller.uid).catch(() => null);
    const closesAt = account?.createdAt ? account.createdAt + program.eligibilityDays * DAY_MS : null;
    invite = closesAt && deps.now() <= closesAt ? { status: 'open', closesAt } : { status: 'closed', reason: 'outside_window' };
  }

  return {
    program: { enabled: program.enabled, eligibilityDays: program.eligibilityDays },
    code: identity?.code ?? profile?.data?.referralCode ?? null,
    link: identity?.link ?? (profile?.data?.referralCode ? linkFor(deps.siteUrl, profile.data.referralCode) : null),
    status: profile?.data?.status ?? null,
    successfulReferrals: count,
    badgesEarned: awarded.size,
    badges,
    nextBadge: next ? { id: next.id, name: next.name, threshold: next.threshold, remaining: next.threshold - count, progress: Math.max(0, Math.min(1, (count - previous) / (next.threshold - previous))) } : null,
    history: history.map((h) => ({ qualifiedAt: h.data.qualifiedAt ?? null, attributionSource: h.data.attributionSource })),
    invite,
    // Parts that could not be read this time (shown as "still being prepared" instead of failing the page).
    unavailable: degraded,
  };
}

/** Public: whether a code can be used right now (for the website landing page). Never reveals its owner. */
export async function getCodeStatus(store, raw) {
  const code = normalizeCode(raw);
  if (!code) return { code: null, valid: false, reason: 'invalid_format' };
  const [doc, program] = await Promise.all([getOne(store, 'referralCodes', code), readProgram(store)]);
  if (!doc) return { code, valid: false, reason: 'not_found' };
  if (doc.data.active !== true) return { code, valid: false, reason: 'disabled' };
  if (!program.enabled) return { code, valid: false, reason: 'paused' };
  return { code, valid: true, reason: 'ok' };
}

// ============================================================================================ admins

/** The portal's admin model: a document at admins/{uid}. Checked here with the service account. */
export async function requireAdmin(store, uid) {
  if (!uid || !(await getOne(store, 'admins', uid))) throw new ReferralError('permission-denied', 'not_admin', 'Only administrators can do this.');
}

const auditWrite = (deps, adminUid, action, target, reason, details = {}) => ({
  col: 'referralAuditLog',
  id: deps.newId(),
  kind: 'create',
  data: { adminUid, action, target, reason, details },
  stamp: ['createdAt'],
});

function requireReason(input) {
  const reason = typeof input?.reason === 'string' ? input.reason.trim() : '';
  if (reason.length < 3 || reason.length > LIMITS.reason || /[\u0000-\u001f\u007f]/.test(reason)) {
    throw new ReferralError('invalid-argument', 'reason_required', `Give a reason (3–${LIMITS.reason} characters) for the audit log.`);
  }
  return reason;
}

export async function adminGetReferralMetrics(store, adminUid, input, deps) {
  await requireAdmin(store, adminUid);
  const days = Math.max(7, Math.min(180, Number(input?.days) || 30));
  const since = new Date(deps.now() - days * DAY_MS);
  const TREND_CAP = 5000;
  const [totalReferrals, activeReferrers, badgesAwarded, codesIssued, recent, top, program] = await Promise.all([
    store.count('referrals'),
    store.count('referralProfiles', [{ field: 'successfulReferrals', op: '>', value: 0 }]),
    store.count('referralBadgeAwards'),
    store.count('referralProfiles'),
    store.find('referrals', { where: [{ field: 'qualifiedAt', op: '>=', value: since }], orderBy: [{ field: 'qualifiedAt', dir: 'asc' }], limit: TREND_CAP }),
    store.find('referralProfiles', { where: [{ field: 'successfulReferrals', op: '>', value: 0 }], orderBy: [{ field: 'successfulReferrals', dir: 'desc' }], limit: 25 }),
    readProgram(store),
  ]);
  const buckets = new Map();
  for (let d = 0; d < days; d += 1) buckets.set(new Date(since.getTime() + (d + 1) * DAY_MS).toISOString().slice(0, 10), 0);
  for (const r of recent) {
    const day = new Date(r.data.qualifiedAt).toISOString().slice(0, 10);
    if (buckets.has(day)) buckets.set(day, buckets.get(day) + 1);
  }
  return {
    totals: { totalReferrals, activeReferrers, badgesAwarded, codesIssued },
    trend: { days, points: [...buckets].map(([day, count]) => ({ day, count })), truncated: recent.length >= TREND_CAP },
    topReferrers: top.map((p) => ({ uid: p.id, referralCode: p.data.referralCode, successfulReferrals: Number(p.data.successfulReferrals) || 0, badgesEarned: Number(p.data.badgesEarned) || 0, status: p.data.status })),
    program,
  };
}

const UID = /^[A-Za-z0-9_-]{1,128}$/;

/** Referral records, newest first, filtered by one field at a time; cursor-paged. */
export async function adminListReferrals(store, adminUid, input) {
  await requireAdmin(store, adminUid);
  const limit = Math.max(1, Math.min(200, Number(input?.limit) || 50));
  const row = (d) => ({ id: d.id, ...d.data });
  const referredUid = typeof input?.referredUid === 'string' ? input.referredUid.trim() : '';
  if (referredUid) {
    if (!UID.test(referredUid)) throw new ReferralError('invalid-argument', 'invalid_filter', 'That member id isn’t valid.');
    const d = await getOne(store, 'referrals', referredUid);
    return { rows: d ? [{ id: referredUid, ...d.data }] : [], nextCursor: null };
  }
  const where = [];
  if (input?.referrerUid) {
    if (!UID.test(String(input.referrerUid).trim())) throw new ReferralError('invalid-argument', 'invalid_filter', 'That member id isn’t valid.');
    where.push({ field: 'referrerUid', op: '==', value: String(input.referrerUid).trim() });
  }
  if (input?.referralCode) {
    const code = normalizeCode(input.referralCode);
    if (!code) throw new ReferralError('invalid-argument', 'invalid_filter', 'That isn’t a valid code.');
    where.push({ field: 'referralCode', op: '==', value: code });
  }
  if (input?.attributionSource) {
    if (!SOURCES.includes(input.attributionSource)) throw new ReferralError('invalid-argument', 'invalid_filter', 'Unknown source.');
    where.push({ field: 'attributionSource', op: '==', value: input.attributionSource });
  }
  if (where.length > 1) throw new ReferralError('invalid-argument', 'invalid_filter', 'Search by one field at a time.');
  const cursor = input?.cursor && Number.isFinite(Number(input.cursor.qualifiedAt)) && UID.test(String(input.cursor.id || '')) ? input.cursor : null;
  const rows = await store.find('referrals', {
    where,
    orderBy: [{ field: 'qualifiedAt', dir: 'desc' }, { field: '__name__', dir: 'desc' }],
    limit,
    startAfter: cursor ? [new Date(Number(cursor.qualifiedAt)), cursor.id] : undefined,
  });
  const last = rows.at(-1);
  return { rows: rows.map(row), nextCursor: rows.length === limit && last ? { qualifiedAt: last.data.qualifiedAt, id: last.id } : null };
}

/** deactivate / reactivate a member's code, or reissue a new one (the old code stops working). */
export async function adminManageReferralCode(store, adminUid, input, deps) {
  await requireAdmin(store, adminUid);
  const action = input?.action;
  if (!['deactivate', 'reactivate', 'reissue'].includes(action)) throw new ReferralError('invalid-argument', 'invalid_action', 'Choose deactivate, reactivate or reissue.');
  const code = normalizeCode(input?.code);
  if (!code) throw new ReferralError('invalid-argument', 'invalid_code', 'That isn’t a valid TOP code.');
  const reason = requireReason(input);

  return optimistic(store, async () => {
    const codeDoc = await getOne(store, 'referralCodes', code);
    if (!codeDoc) throw new ReferralError('not-found', 'code_not_found', 'No such code.');
    const owner = codeDoc.data.ownerUid;
    const profile = await getOne(store, 'referralProfiles', owner);
    const current = profile?.data?.referralCode === code;
    const audit = (details) => auditWrite(deps, adminUid, `code.${action}`, code, reason, { ownerUid: owner, ...details });

    if (action === 'deactivate') {
      if (codeDoc.data.active !== true) return { result: { code, active: false, changed: false }, writes: [] };
      const writes = [
        { col: 'referralCodes', id: code, kind: 'update', data: { active: false, deactivatedBy: adminUid }, stamp: ['deactivatedAt'], ifVersion: codeDoc.version },
        audit({}),
      ];
      if (current && profile) writes.push({ col: 'referralProfiles', id: owner, kind: 'update', data: { status: 'disabled' }, stamp: ['updatedAt'], ifVersion: profile.version });
      return { result: { code, active: false, changed: true }, writes };
    }
    if (action === 'reactivate') {
      if (!current) throw new ReferralError('failed-precondition', 'code_replaced', 'This code was replaced by a newer one and can’t be reactivated.');
      if (codeDoc.data.active === true && profile.data.status === 'active') return { result: { code, active: true, changed: false }, writes: [] };
      return {
        result: { code, active: true, changed: true },
        writes: [
          { col: 'referralCodes', id: code, kind: 'update', data: { active: true, deactivatedBy: null, deactivatedAt: null }, ifVersion: codeDoc.version },
          { col: 'referralProfiles', id: owner, kind: 'update', data: { status: 'active' }, stamp: ['updatedAt'], ifVersion: profile.version },
          audit({}),
        ],
      };
    }
    // reissue
    if (!current || !profile) throw new ReferralError('failed-precondition', 'code_replaced', 'Only a member’s current code can be reissued.');
    const candidates = Array.from({ length: 3 }, () => generateCode(deps.random));
    const taken = await store.get('referralCodes', candidates);
    const fresh = candidates.find((c) => !taken.get(c));
    if (!fresh) return { result: null, writes: [{ col: 'referralCodes', id: candidates[0], kind: 'create', data: {} }] };
    return {
      result: { code, replacedBy: fresh, changed: true },
      writes: [
        { col: 'referralCodes', id: code, kind: 'update', data: { active: false, deactivatedBy: adminUid, replacedBy: fresh }, stamp: ['deactivatedAt'], ifVersion: codeDoc.version },
        { col: 'referralCodes', id: fresh, kind: 'create', data: { ownerUid: owner, active: true }, stamp: ['createdAt'] },
        { col: 'referralProfiles', id: owner, kind: 'update', data: { referralCode: fresh, status: 'active' }, stamp: ['updatedAt'], ifVersion: profile.version },
        audit({ replacedBy: fresh }),
      ],
    };
  });
}

/** Pause/resume the programme, change the eligibility window, or replace the badge definitions. */
export async function adminManageReferralProgram(store, adminUid, input, deps) {
  await requireAdmin(store, adminUid);
  const reason = requireReason(input);
  const patch = {};
  if (input?.enabled !== undefined) {
    if (typeof input.enabled !== 'boolean') throw new ReferralError('invalid-argument', 'invalid_program', '“enabled” must be true or false.');
    patch.enabled = input.enabled;
  }
  if (input?.eligibilityDays !== undefined) {
    const d = Number(input.eligibilityDays);
    if (!Number.isInteger(d) || d < LIMITS.minDays || d > LIMITS.maxDays) throw new ReferralError('invalid-argument', 'invalid_program', `The eligibility window must be ${LIMITS.minDays}–${LIMITS.maxDays} days.`);
    patch.eligibilityDays = d;
  }
  if (input?.badges !== undefined) patch.badges = validateBadges(input.badges);
  if (!Object.keys(patch).length) throw new ReferralError('invalid-argument', 'invalid_program', 'Nothing to change.');

  return optimistic(store, async () => {
    const doc = await getOne(store, PROGRAM_PATH.col, PROGRAM_PATH.id);
    const before = programFrom(doc?.data);
    const after = { ...before, ...patch };
    const changed = Object.keys(patch).filter((k) => JSON.stringify(before[k]) !== JSON.stringify(after[k]));
    if (!changed.length) return { result: { program: before, changed: [] }, writes: [] };
    return {
      result: { program: after, changed },
      writes: [
        { col: PROGRAM_PATH.col, id: PROGRAM_PATH.id, kind: 'set', data: { ...after, updatedBy: adminUid }, stamp: ['updatedAt'], ifVersion: doc ? doc.version : null },
        auditWrite(deps, adminUid, 'program.update', 'settings/referralProgram', reason, {
          changed,
          ...(changed.includes('enabled') ? { enabled: after.enabled } : {}),
          ...(changed.includes('eligibilityDays') ? { eligibilityDays: after.eligibilityDays } : {}),
          ...(changed.includes('badges') ? { thresholds: after.badges.map((b) => `${b.id}:${b.threshold}`) } : {}),
        }),
      ],
    };
  });
}
