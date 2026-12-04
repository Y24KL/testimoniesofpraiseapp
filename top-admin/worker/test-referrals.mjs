/**
 * Tests for the referral programme (src/referrals): code generation, claim rules, concurrency, badges,
 * dashboard privacy, admin operations and the HTTP layer (real Firebase-token verification).
 *
 *   node test-referrals.mjs
 */
import assert from 'node:assert/strict';
import { CODE_PATTERN, DEFAULT_BADGES, generateCode, normalizeCode, ReferralError, validateBadges } from './src/referrals/config.js';
import {
  adminGetReferralMetrics,
  adminListReferrals,
  adminManageReferralCode,
  adminManageReferralProgram,
  claimReferral,
  getCodeStatus,
  getOrCreateReferralCode,
  getReferralDashboard,
} from './src/referrals/core.js';
import { handleReferralRequest } from './src/referrals/routes.js';
import { hasVerifiedEmailCode } from './src/auth.js';
import { memoryStore } from './test-memory-store.mjs';

let passed = 0;
const test = async (name, fn) => {
  await fn();
  passed += 1;
  console.log(`  ✔ ${name}`);
};
const rejects = async (promise, reason) => {
  await assert.rejects(promise, (e) => {
    assert.ok(e instanceof ReferralError, `expected ReferralError, got ${e}`);
    assert.equal(e.reason, reason);
    return true;
  });
};

const DAY = 24 * 3600 * 1000;
const NOW = Date.UTC(2026, 11, 3, 12, 0);
let ids = 0;
/** Accounts known to the fake Identity Toolkit lookup: uid -> creation time. */
const accounts = new Map();
const verified = new Set();
const deps = {
  now: () => NOW,
  siteUrl: 'https://testimoniesofpraiseapp.com',
  newId: () => `log${++ids}`,
  isEmailVerified: async (uid) => verified.has(uid),
  lookupAccount: async (uid) => (accounts.has(uid) ? { createdAt: accounts.get(uid), disabled: false } : null),
};
const member = (uid, ageDays = 1, { email = true, profile = true } = {}) => {
  accounts.set(uid, NOW - ageDays * DAY);
  if (email) verified.add(uid);
  return profile ? { [`users/${uid}`]: { profileStatus: 'complete' } } : {};
};
const caller = (uid, provider = 'password') => ({ uid, provider, emailVerified: false });
const world = (extra = {}) => memoryStore({ 'admins/admin1': { role: 'admin' }, ...member('referrer', 400), ...extra });

/** A referrer with a code, ready to invite. */
async function withReferrer(store, uid = 'referrer') {
  const { code } = await getOrCreateReferralCode(store, caller(uid), deps);
  return code;
}

// ------------------------------------------------------------------------------------------- codes
await test('1. codes are random, well-formed and unique; collisions are skipped', async () => {
  const seen = new Set();
  for (let i = 0; i < 5000; i += 1) {
    const c = generateCode();
    assert.match(c, CODE_PATTERN);
    seen.add(c);
  }
  assert.equal(seen.size, 5000);

  // The first candidate is already taken: the next free one is used, still inside the transaction.
  let n = 0;
  const fixed = [new Uint8Array(16).fill(0), new Uint8Array(16).fill(1), new Uint8Array(16).fill(2)];
  const scripted = { ...deps, random: (buf) => buf.set(fixed[Math.min(n++, 2)]) };
  const takenCode = generateCode((b) => b.set(fixed[0]));
  const store = world({ [`referralCodes/${takenCode}`]: { ownerUid: 'someone', active: true } });
  const { code, created } = await getOrCreateReferralCode(store, caller('referrer'), scripted);
  assert.equal(created, true);
  assert.notEqual(code, takenCode);
  assert.equal(store.doc(`referralCodes/${code}`).ownerUid, 'referrer');
  assert.equal(store.doc(`referralCodes/${takenCode}`).ownerUid, 'someone', 'another member’s code is never touched');
});

await test('2. asking again returns the same permanent code (also under concurrent first calls)', async () => {
  const store = world();
  const [a, b, c] = await Promise.all([1, 2, 3].map(() => getOrCreateReferralCode(store, caller('referrer'), deps)));
  assert.equal(a.code, b.code);
  assert.equal(b.code, c.code);
  assert.equal(store.col('referralCodes').length, 1);
  const again = await getOrCreateReferralCode(store, caller('referrer'), deps);
  assert.equal(again.code, a.code);
  assert.equal(again.created, false);
  assert.equal(again.link, `https://testimoniesofpraiseapp.com/r/${a.code}`);
  assert.equal(store.doc('referralProfiles/referrer').successfulReferrals, 0);
  assert.equal(typeof store.doc('referralProfiles/referrer').createdAt, 'number', 'server timestamp');
  assert.equal(store.doc('analyticsEvents/ref_code_referrer').event, 'referral_code_generated');
});

await test('codes are normalised from what people type', () => {
  assert.equal(normalizeCode(' top-7k9m2qx '), 'TOP-7K9M2QX');
  assert.equal(normalizeCode('TOP7K9M2QX'), 'TOP-7K9M2QX');
  assert.equal(normalizeCode('top 7k9m 2qx'), 'TOP-7K9M2QX');
  for (const bad of ['', 'TOP-', 'TOP-12345', 'TOP-7K9M2Q0', 'ABC-7K9M2QX', 'TOP-7K9M2QXX', null, 42]) assert.equal(normalizeCode(bad), null, String(bad));
});

// ------------------------------------------------------------------------------------------- claims
await test('3. an invalid or unknown code is rejected', async () => {
  const store = world(member('newbie'));
  await rejects(claimReferral(store, caller('newbie'), { code: 'hello', source: 'manual_code' }, deps), 'invalid_code');
  await rejects(claimReferral(store, caller('newbie'), { code: 'TOP-2345678', source: 'manual_code' }, deps), 'code_not_found');
  await rejects(claimReferral(store, caller('newbie'), { code: 'TOP-2345678', source: 'carrier_pigeon' }, deps), 'invalid_source');
  assert.equal(store.col('referrals').length, 0);
});

await test('4. a deactivated code is rejected', async () => {
  const store = world(member('newbie'));
  const code = await withReferrer(store);
  await adminManageReferralCode(store, 'admin1', { code, action: 'deactivate', reason: 'Posted publicly with spam' }, deps);
  await rejects(claimReferral(store, caller('newbie'), { code, source: 'deep_link' }, deps), 'code_disabled');
  assert.deepEqual(await getCodeStatus(store, code), { code, valid: false, reason: 'disabled' });
});

await test('5. members cannot use their own code', async () => {
  const store = world(member('newbie'));
  const code = await withReferrer(store, 'newbie');
  await rejects(claimReferral(store, caller('newbie'), { code, source: 'manual_code' }, deps), 'self_referral');
});

await test('6. one attribution per account: a retry is a no-op, a second code is refused', async () => {
  const store = world({ ...member('newbie'), ...member('other', 400) });
  const code = await withReferrer(store);
  const other = await withReferrer(store, 'other');
  assert.equal((await claimReferral(store, caller('newbie'), { code, source: 'deep_link' }, deps)).status, 'qualified');
  assert.equal((await claimReferral(store, caller('newbie'), { code, source: 'deep_link' }, deps)).status, 'already_qualified');
  await rejects(claimReferral(store, caller('newbie'), { code: other, source: 'manual_code' }, deps), 'already_referred');
  assert.equal(store.doc('referralProfiles/referrer').successfulReferrals, 1);
  assert.equal(store.doc('referralProfiles/other').successfulReferrals, 0);
});

await test('7. simultaneous claims for one new member count once', async () => {
  const store = world(member('newbie'));
  const code = await withReferrer(store);
  const results = await Promise.all(Array.from({ length: 5 }, () => claimReferral(store, caller('newbie'), { code, source: 'deep_link' }, deps)));
  assert.equal(results.filter((r) => r.status === 'qualified').length, 1);
  assert.equal(results.filter((r) => r.status === 'already_qualified').length, 4);
  assert.equal(store.doc('referralProfiles/referrer').successfulReferrals, 1);
  assert.equal(store.col('referrals').length, 1);
});

await test('simultaneous claims by different new members are all counted (no lost update)', async () => {
  const people = Array.from({ length: 6 }, (_, i) => `n${i}`);
  const store = world(Object.assign({}, ...people.map((p) => member(p))));
  const code = await withReferrer(store);
  await Promise.all(people.map((p) => claimReferral(store, caller(p), { code, source: 'manual_code' }, deps)));
  assert.equal(store.doc('referralProfiles/referrer').successfulReferrals, 6);
  assert.equal(store.col('referrals').length, 6);
  assert.equal(store.col('referralBadgeAwards').length, 2, 'First Invitation and Good News Messenger');
});

await test('8. accounts older than the eligibility window are refused (server clock and Auth record)', async () => {
  const store = world({ ...member('old', 8), ...member('edge', 7) });
  const code = await withReferrer(store);
  await rejects(claimReferral(store, caller('old'), { code, source: 'manual_code' }, deps), 'outside_window');
  assert.equal((await claimReferral(store, caller('edge'), { code, source: 'manual_code' }, deps)).status, 'qualified');
  // A missing Auth record is never treated as new.
  await rejects(claimReferral(store, caller('ghost'), { code, source: 'manual_code' }, deps), 'email_unverified');
  verified.add('ghost');
  await rejects(claimReferral(store, caller('ghost'), { code, source: 'manual_code' }, deps), 'account_unknown');
});

await test('9. an email account without the verified code is refused; so is an unfinished profile', async () => {
  const store = world({ ...member('unverified', 1, { email: false }), ...member('noprofile', 1, { profile: false }) });
  const code = await withReferrer(store);
  await rejects(claimReferral(store, caller('unverified'), { code, source: 'manual_code' }, deps), 'email_unverified');
  await rejects(claimReferral(store, caller('noprofile'), { code, source: 'manual_code' }, deps), 'profile_incomplete');
  // Firebase-verified email (e.g. Google) counts as verified.
  const google = { ...caller('unverified', 'google.com'), emailVerified: true };
  assert.equal((await claimReferral(store, google, { code, source: 'manual_code' }, deps)).status, 'qualified');
});

await test('10. a KingsChat account from a Worker-minted token qualifies without the email code or profile form', async () => {
  const store = world();
  accounts.set('kc_12345', NOW - DAY); // no email verification, no users doc
  const code = await withReferrer(store);
  const out = await claimReferral(store, caller('kc_12345', 'custom'), { code, source: 'deep_link' }, deps);
  assert.equal(out.status, 'qualified');
  assert.equal(store.doc('referrals/kc_12345').referrerUid, 'referrer');
});

await test('11. a kc_ uid that did not sign in through KingsChat is refused', async () => {
  const store = world();
  accounts.set('kc_forged', NOW - DAY);
  verified.add('kc_forged');
  const code = await withReferrer(store);
  for (const provider of ['password', 'google.com', 'anonymous', '']) {
    await rejects(claimReferral(store, { uid: 'kc_forged', provider, emailVerified: true }, { code, source: 'deep_link' }, deps), 'kingschat_unverified');
  }
  assert.equal(store.col('referrals').length, 0);
});

await test('12. the referral count increments exactly once, and the record holds no private data', async () => {
  const store = world(member('newbie'));
  const code = await withReferrer(store);
  for (let i = 0; i < 3; i += 1) await claimReferral(store, caller('newbie'), { code, source: 'manual_code' }, deps);
  assert.equal(store.doc('referralProfiles/referrer').successfulReferrals, 1);
  const r = store.doc('referrals/newbie');
  assert.deepEqual(Object.keys(r).sort(), ['attributionSource', 'createdAt', 'qualifiedAt', 'referralCode', 'referredUid', 'referrerUid', 'status']);
  assert.equal(r.status, 'qualified');
  assert.equal(store.doc('analyticsEvents/ref_q_newbie').event, 'referral_qualified');
});

await test('13–14. badges unlock exactly at 1, 5, 10, 25 and 50 referrals', async () => {
  const people = Array.from({ length: 50 }, (_, i) => `p${i}`);
  const store = world(Object.assign({}, ...people.map((p) => member(p))));
  const code = await withReferrer(store);
  const unlockedAt = {};
  for (let i = 0; i < people.length; i += 1) {
    const before = new Set(store.col('referralBadgeAwards').map((a) => a.id));
    await claimReferral(store, caller(people[i]), { code, source: 'manual_code' }, deps);
    for (const a of store.col('referralBadgeAwards')) if (!before.has(a.id)) unlockedAt[a.data.badgeId] = i + 1;
  }
  assert.deepEqual(unlockedAt, { first_invitation: 1, good_news_messenger: 5, praise_ambassador: 10, community_builder: 25, top_champion: 50 });
  const award = store.doc('referralBadgeAwards/referrer_praise_ambassador');
  assert.equal(award.referralThreshold, 10);
  assert.equal(award.referralsAtAward, 10);
  assert.equal(award.badgeName, 'Praise Ambassador');
  assert.equal(store.doc('referralProfiles/referrer').badgesEarned, 5);
  assert.equal(store.doc('analyticsEvents/ref_b_referrer_top_champion').event, 'referral_badge_awarded');
});

await test('15. a badge is never awarded twice, even after thresholds change', async () => {
  const store = world({ ...member('a'), ...member('b') });
  const code = await withReferrer(store);
  await claimReferral(store, caller('a'), { code, source: 'manual_code' }, deps);
  // Admin lowers Good News Messenger to 2 and adds a new badge at 2.
  const badges = DEFAULT_BADGES.map((b) => (b.id === 'good_news_messenger' ? { ...b, threshold: 2 } : b)).concat([{ id: 'rising_voice', name: 'Rising Voice', threshold: 3 }]);
  await adminManageReferralProgram(store, 'admin1', { badges, reason: 'Encourage new members' }, deps);
  await claimReferral(store, caller('b'), { code, source: 'manual_code' }, deps);
  const ids = store.col('referralBadgeAwards').map((a) => a.id).sort();
  assert.deepEqual(ids, ['referrer_first_invitation', 'referrer_good_news_messenger']);
  assert.equal(store.doc('referralProfiles/referrer').badgesEarned, 2);
});

await test('the programme can be paused; paused claims and new codes are refused', async () => {
  const store = world(member('newbie'));
  const code = await withReferrer(store);
  await adminManageReferralProgram(store, 'admin1', { enabled: false, reason: 'Pause for review' }, deps);
  await rejects(claimReferral(store, caller('newbie'), { code, source: 'manual_code' }, deps), 'program_paused');
  await rejects(getOrCreateReferralCode(store, caller('another'), deps), 'program_paused');
  assert.equal((await getOrCreateReferralCode(store, caller('referrer'), deps)).code, code, 'existing codes still show');
  assert.equal((await getCodeStatus(store, code)).reason, 'paused');
});

// ------------------------------------------------------------------------------------------- dashboard
await test('the dashboard shows real counts, badges and progress, and nothing private about invitees', async () => {
  const people = ['d1', 'd2', 'd3', 'd4', 'd5', 'd6'];
  const store = world({ ...Object.assign({}, ...people.map((p) => member(p))), 'users/d1': { profileStatus: 'complete', fullName: 'Private Name', email: 'secret@example.com' } });
  const code = await withReferrer(store);
  for (const p of people) await claimReferral(store, caller(p), { code, source: p === 'd1' ? 'deep_link' : 'manual_code' }, deps);
  const d = await getReferralDashboard(store, caller('referrer'), deps);
  assert.equal(d.code, code);
  assert.equal(d.successfulReferrals, 6);
  assert.equal(d.badgesEarned, 2);
  assert.deepEqual(d.badges.map((b) => [b.id, b.unlocked]), [['first_invitation', true], ['good_news_messenger', true], ['praise_ambassador', false], ['community_builder', false], ['top_champion', false]]);
  assert.ok(d.badges[0].awardedAt > 0);
  assert.deepEqual({ ...d.nextBadge, progress: Math.round(d.nextBadge.progress * 100) }, { id: 'praise_ambassador', name: 'Praise Ambassador', threshold: 10, remaining: 4, progress: 20 });
  assert.equal(d.history.length, 6);
  const text = JSON.stringify(d);
  for (const secret of ['d1', 'd2', 'Private Name', 'secret@example.com']) assert.ok(!text.includes(`"${secret}"`) && !text.includes(secret === 'd1' ? '"d1"' : secret), `leaked ${secret}`);
  assert.deepEqual(Object.keys(d.history[0]).sort(), ['attributionSource', 'qualifiedAt']);
  assert.equal(d.invite.status, 'closed', 'a 400-day-old account cannot enter a code');
});

await test('a brand-new member sees an open invitation window until it closes', async () => {
  const store = world(member('fresh', 2));
  const d = await getReferralDashboard(store, caller('fresh'), deps);
  assert.equal(d.invite.status, 'open');
  assert.equal(d.invite.closesAt, NOW - 2 * DAY + 7 * DAY);
  assert.ok(d.code, 'the code is created on first visit');
  assert.equal(d.successfulReferrals, 0);
  assert.equal(d.nextBadge.id, 'first_invitation');
});

await test('the dashboard still loads when the history or badge query fails (e.g. an index still building)', async () => {
  const store = world(member('newbie'));
  const code = await withReferrer(store);
  await claimReferral(store, caller('newbie'), { code, source: 'manual_code' }, deps);
  const realFind = store.find.bind(store);
  store.find = async (col, q) => {
    if (col === 'referrals' || col === 'referralBadgeAwards') throw new Error('Firestore query on referrals failed (400): FAILED_PRECONDITION: The query requires an index.');
    return realFind(col, q);
  };
  const d = await getReferralDashboard(store, caller('referrer'), deps);
  assert.equal(d.code, code);
  assert.equal(d.successfulReferrals, 1, 'the count comes from the profile document');
  assert.deepEqual(d.history, []);
  assert.deepEqual(d.unavailable.sort(), ['badges', 'history']);
  store.find = realFind;
  assert.deepEqual((await getReferralDashboard(store, caller('referrer'), deps)).unavailable, []);
});

// ------------------------------------------------------------------------------------------- admins
await test('18. every admin operation refuses non-admins', async () => {
  const store = world(member('newbie'));
  const code = await withReferrer(store);
  await rejects(adminGetReferralMetrics(store, 'referrer', {}, deps), 'not_admin');
  await rejects(adminListReferrals(store, 'referrer', {}), 'not_admin');
  await rejects(adminManageReferralCode(store, 'referrer', { code, action: 'deactivate', reason: 'nope' }, deps), 'not_admin');
  await rejects(adminManageReferralProgram(store, 'newbie', { enabled: false, reason: 'nope' }, deps), 'not_admin');
  await rejects(adminGetReferralMetrics(store, '', {}, deps), 'not_admin');
  assert.equal(store.col('referralAuditLog').length, 0);
});

await test('admins see metrics, trends, top referrers and searchable records', async () => {
  const people = ['m1', 'm2', 'm3'];
  const store = world({ ...Object.assign({}, ...people.map((p) => member(p))), ...member('r2', 400) });
  const code = await withReferrer(store);
  const code2 = await withReferrer(store, 'r2');
  await claimReferral(store, caller('m1'), { code, source: 'deep_link' }, deps);
  await claimReferral(store, caller('m2'), { code, source: 'manual_code' }, deps);
  await claimReferral(store, caller('m3'), { code: code2, source: 'manual_code' }, deps);
  const realNow = Date.now();
  const m = await adminGetReferralMetrics(store, 'admin1', { days: 30 }, { ...deps, now: () => realNow });
  assert.deepEqual(m.totals, { totalReferrals: 3, activeReferrers: 2, badgesAwarded: 2, codesIssued: 2 });
  assert.equal(m.topReferrers[0].uid, 'referrer');
  assert.equal(m.topReferrers[0].successfulReferrals, 2);
  assert.equal(m.trend.points.reduce((n, p) => n + p.count, 0), 3);
  assert.equal((await adminListReferrals(store, 'admin1', {})).rows.length, 3);
  assert.equal((await adminListReferrals(store, 'admin1', { referrerUid: 'referrer' })).rows.length, 2);
  assert.equal((await adminListReferrals(store, 'admin1', { referralCode: code2.toLowerCase() })).rows[0].referredUid, 'm3');
  assert.equal((await adminListReferrals(store, 'admin1', { attributionSource: 'deep_link' })).rows.length, 1);
  assert.equal((await adminListReferrals(store, 'admin1', { referredUid: 'm2' })).rows[0].referrerUid, 'referrer');
  const page1 = await adminListReferrals(store, 'admin1', { limit: 2 });
  const page2 = await adminListReferrals(store, 'admin1', { limit: 2, cursor: page1.nextCursor });
  assert.equal(new Set([...page1.rows, ...page2.rows].map((r) => r.id)).size, 3);
  await rejects(adminListReferrals(store, 'admin1', { referrerUid: 'referrer', attributionSource: 'deep_link' }), 'invalid_filter');
});

await test('code controls: deactivate, reactivate and reissue are audited with a reason', async () => {
  const store = world(member('newbie'));
  const code = await withReferrer(store);
  await rejects(adminManageReferralCode(store, 'admin1', { code, action: 'deactivate', reason: '' }, deps), 'reason_required');
  await adminManageReferralCode(store, 'admin1', { code, action: 'deactivate', reason: 'Leaked in a spam group' }, deps);
  assert.equal(store.doc('referralProfiles/referrer').status, 'disabled');
  await adminManageReferralCode(store, 'admin1', { code, action: 'reactivate', reason: 'False alarm' }, deps);
  assert.equal(store.doc(`referralCodes/${code}`).active, true);
  const { replacedBy } = await adminManageReferralCode(store, 'admin1', { code, action: 'reissue', reason: 'Member asked for a new code' }, deps);
  assert.match(replacedBy, CODE_PATTERN);
  assert.equal(store.doc('referralProfiles/referrer').referralCode, replacedBy);
  assert.equal(store.doc(`referralCodes/${code}`).active, false);
  await rejects(claimReferral(store, caller('newbie'), { code, source: 'manual_code' }, deps), 'code_disabled');
  assert.equal((await claimReferral(store, caller('newbie'), { code: replacedBy, source: 'manual_code' }, deps)).status, 'qualified');
  const log = store.col('referralAuditLog').map((l) => l.data);
  assert.deepEqual(log.map((l) => l.action), ['code.deactivate', 'code.reactivate', 'code.reissue']);
  assert.ok(log.every((l) => l.adminUid === 'admin1' && l.target === code && l.reason.length > 3 && typeof l.createdAt === 'number'));
});

await test('programme settings are validated before they are saved', async () => {
  const store = world();
  await rejects(adminManageReferralProgram(store, 'admin1', { eligibilityDays: 90, reason: 'Longer window' }, deps), 'invalid_program');
  await rejects(adminManageReferralProgram(store, 'admin1', { badges: [{ id: 'a1', name: 'A', threshold: 1 }, { id: 'a2', name: 'B', threshold: 1 }], reason: 'Dupes' }, deps), 'invalid_badge');
  await rejects(adminManageReferralProgram(store, 'admin1', { badges: [{ id: 'Bad Id', name: 'A', threshold: 1 }], reason: 'Bad' }, deps), 'invalid_badge');
  await rejects(adminManageReferralProgram(store, 'admin1', { reason: 'Nothing' }, deps), 'invalid_program');
  const out = await adminManageReferralProgram(store, 'admin1', { eligibilityDays: 10, reason: 'Give people more time' }, deps);
  assert.deepEqual(out.changed, ['eligibilityDays']);
  assert.equal(store.doc('settings/referralProgram').eligibilityDays, 10);
  assert.deepEqual(validateBadges([{ id: 'zz', name: 'Z', threshold: 9 }, { id: 'aa', name: 'A', threshold: 2 }]).map((b) => b.id), ['aa', 'zz']);
});

// ------------------------------------------------------------------------------------------- KV + HTTP
await test('email verification is read from the Worker’s own verification records', async () => {
  const kv = new Map();
  const env = { OTP_KV: { async list({ prefix }) { return { keys: [...kv.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })) }; }, async get(k) { return kv.has(k) ? JSON.parse(kv.get(k)) : null; } } };
  assert.equal(await hasVerifiedEmailCode(env, 'u1'), false);
  kv.set('otp:u1', JSON.stringify({ status: 'pending' }));
  assert.equal(await hasVerifiedEmailCode(env, 'u1'), false);
  kv.set('trust:u1:install-a', JSON.stringify({ verifiedAt: 1 }));
  assert.equal(await hasVerifiedEmailCode(env, 'u1'), true);
  kv.clear();
  kv.set('otp:u2', JSON.stringify({ status: 'verified' }));
  assert.equal(await hasVerifiedEmailCode(env, 'u2'), true);
});

// A real RSA key pair stands in for Google's token-signing key, as in test-auth.mjs.
const PROJECT = 'demo-project';
const b64url = (buf) => Buffer.from(buf).toString('base64url');
const { publicKey, privateKey } = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
const jwk = { ...(await crypto.subtle.exportKey('jwk', publicKey)), kid: 'k1', alg: 'RS256', use: 'sig' };
globalThis.fetch = async (url) => {
  if (String(url).includes('securetoken@system.gserviceaccount.com')) return new Response(JSON.stringify({ keys: [jwk] }), { headers: { 'cache-control': 'max-age=3600' } });
  throw new Error(`unexpected fetch ${url}`);
};
async function idToken(uid, provider = 'password', extra = {}) {
  const now = Math.floor(Date.now() / 1000);
  const header = b64url(JSON.stringify({ alg: 'RS256', kid: 'k1', typ: 'JWT' }));
  const payload = b64url(JSON.stringify({ iss: `https://securetoken.google.com/${PROJECT}`, aud: PROJECT, sub: uid, iat: now - 10, exp: now + 3600, firebase: { sign_in_provider: provider }, ...extra }));
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', privateKey, new TextEncoder().encode(`${header}.${payload}`));
  return `${header}.${payload}.${b64url(sig)}`;
}
const json = (body, status, headers) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...headers } });
async function call(store, path, { token, body, method = 'POST' } = {}) {
  const req = new Request(`https://relay.test/api/referrals/${path}`, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: method === 'POST' ? JSON.stringify(body || {}) : undefined });
  const res = await handleReferralRequest(req, { FIREBASE_PROJECT_ID: PROJECT, FIREBASE_SERVICE_ACCOUNT: 'x' }, { json, headers: {}, makeStore: () => store, deps });
  return { status: res.status, body: await res.json() };
}

await test('HTTP: the caller is the verified token, never the request body', async () => {
  const store = world(member('newbie'));
  assert.equal((await call(store, 'getReferralDashboard')).status, 401);
  assert.equal((await call(store, 'getReferralDashboard', { token: 'forged.token.here' })).status, 401);
  const mine = await call(store, 'getOrCreateReferralCode', { token: await idToken('referrer'), body: { uid: 'newbie', ownerUid: 'newbie' } });
  assert.equal(mine.status, 200);
  assert.equal(store.doc(`referralCodes/${mine.body.code}`).ownerUid, 'referrer');
  const claim = await call(store, 'claimReferral', { token: await idToken('newbie'), body: { code: mine.body.code, source: 'deep_link', referrerUid: 'attacker', successfulReferrals: 99, emailVerified: true } });
  assert.equal(claim.status, 200);
  assert.equal(claim.body.status, 'qualified');
  assert.equal(store.doc('referralProfiles/referrer').successfulReferrals, 1);
});

await test('HTTP: errors carry HttpsError-style codes; admin endpoints refuse members', async () => {
  const store = world(member('newbie', 30));
  const code = await withReferrer(store);
  const old = await call(store, 'claimReferral', { token: await idToken('newbie'), body: { code, source: 'manual_code' } });
  assert.deepEqual([old.status, old.body.code, old.body.reason], [412, 'failed-precondition', 'outside_window']);
  const notAdmin = await call(store, 'adminGetReferralMetrics', { token: await idToken('newbie') });
  assert.deepEqual([notAdmin.status, notAdmin.body.code], [403, 'permission-denied']);
  const admin = await call(store, 'adminListReferrals', { token: await idToken('admin1') });
  assert.equal(admin.status, 200);
  assert.equal((await call(store, 'nope', { token: await idToken('admin1') })).status, 404);
});

await test('HTTP: the dashboard and code endpoints get server deps, never the request body', async () => {
  const store = world(member('newbie'));
  const body = { siteUrl: 'https://evil.example', lookupAccount: 'x', now: 'x' };
  const dash = await call(store, 'getReferralDashboard', { token: await idToken('newbie'), body });
  assert.equal(dash.status, 200, JSON.stringify(dash.body));
  assert.match(dash.body.code, /^TOP-/);
  assert.ok(dash.body.link.startsWith('https://testimoniesofpraiseapp.com/r/'));
  assert.equal(dash.body.invite.status, 'open');
  const again = await call(store, 'getOrCreateReferralCode', { token: await idToken('newbie'), body });
  assert.equal(again.status, 200);
  assert.equal(again.body.code, dash.body.code);
  assert.ok(again.body.link.startsWith('https://testimoniesofpraiseapp.com/r/'));
});

await test('HTTP: a missing Firestore index is reported clearly, not as a generic error', async () => {
  const store = world();
  store.count = async () => { throw new Error('Firestore count on referrals failed (400): {"error":{"status":"FAILED_PRECONDITION","message":"The query requires an index."}}'); };
  const r = await call(store, 'adminGetReferralMetrics', { token: await idToken('admin1') });
  assert.deepEqual([r.status, r.body.code, r.body.reason], [503, 'unavailable', 'index_building']);
  assert.match(r.body.error, /still being set up/);
});

await test('HTTP: the public check reveals only whether a code works', async () => {
  const store = world();
  const code = await withReferrer(store);
  const ok = await call(store, `check?code=${encodeURIComponent(code.toLowerCase())}`, { method: 'GET' });
  assert.deepEqual(ok.body, { code, valid: true, reason: 'ok' });
  assert.ok(!JSON.stringify(ok.body).includes('referrer'));
  assert.deepEqual((await call(store, 'check?code=TOP-2345678', { method: 'GET' })).body, { code: 'TOP-2345678', valid: false, reason: 'not_found' });
  assert.deepEqual((await call(store, 'check?code=%3Cscript%3E', { method: 'GET' })).body, { code: null, valid: false, reason: 'invalid_format' });
});

console.log(`\nreferrals: ${passed} tests passed`);
