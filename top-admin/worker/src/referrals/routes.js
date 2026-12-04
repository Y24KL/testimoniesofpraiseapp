/**
 * HTTP endpoints for the referral programme. Named after the operations in the product brief:
 *
 *   POST /api/referrals/getOrCreateReferralCode     member     -> { code, link, status, created }
 *   POST /api/referrals/claimReferral               member     { code, source } -> { status, referralCode }
 *   POST /api/referrals/getReferralDashboard        member     -> dashboard (own data only)
 *   POST /api/referrals/adminGetReferralMetrics     admin      { days? }
 *   POST /api/referrals/adminListReferrals          admin      { referrerUid? | referredUid? | referralCode? | attributionSource?, limit?, cursor? }
 *   POST /api/referrals/adminManageReferralCode     admin      { code, action: deactivate|reactivate|reissue, reason }
 *   POST /api/referrals/adminManageReferralProgram  admin      { enabled?, eligibilityDays?, badges?, reason }
 *   GET  /api/referrals/check?code=TOP-XXXXXXX      public     -> { code, valid, reason }  (website landing page)
 *
 * The caller is always the verified Firebase ID token in `Authorization: Bearer`; nothing about who the
 * caller is, how many referrals anyone has or which badges they earned is ever taken from the request body.
 * Errors: { error, code, reason } with an HttpsError-style `code` and a matching HTTP status.
 */
import { AuthError, hasVerifiedEmailCode, verifyFirebaseToken } from '../auth.js';
import { lookupAuthUsers } from '../support.js';
import { ReferralError, STATUS_BY_CODE } from './config.js';
import {
  adminGetReferralMetrics,
  adminListReferrals,
  adminManageReferralCode,
  adminManageReferralProgram,
  claimReferral,
  getCodeStatus,
  getOrCreateReferralCode,
  getReferralDashboard,
} from './core.js';

// Every member operation is called as (store, caller, input, deps). Only claimReferral reads the request body;
// the others must never receive it in place of their server-side deps.
const MEMBER = {
  getOrCreateReferralCode: (store, caller, _input, deps) => getOrCreateReferralCode(store, caller, deps),
  claimReferral,
  getReferralDashboard: (store, caller, _input, deps) => getReferralDashboard(store, caller, deps),
};
const ADMIN = { adminGetReferralMetrics, adminListReferrals, adminManageReferralCode, adminManageReferralProgram };

export const REFERRAL_PREFIX = '/api/referrals/';

/** Server-side facts the referral rules depend on. Injectable for tests. */
export function referralDeps(env, fetchFn = fetch) {
  return {
    now: () => Date.now(),
    siteUrl: env.REFERRAL_LINK_BASE || 'https://testimoniesofpraiseapp.com',
    newId: () => crypto.randomUUID().replace(/-/g, ''),
    isEmailVerified: (uid) => hasVerifiedEmailCode(env, uid),
    async lookupAccount(uid) {
      const [u] = await lookupAuthUsers(env, { uids: [uid] }, { fetchFn });
      return u ? { createdAt: u.createdAt, disabled: u.disabled } : null;
    },
  };
}

/**
 * Handles one referral request. `json(body, status, headers)` builds the response; `makeStore(env)` gives the
 * service-account Firestore store. Returns null when the path is not a referral endpoint.
 */
export async function handleReferralRequest(request, env, { json, headers, makeStore, deps }) {
  const url = new URL(request.url);
  const name = url.pathname.slice(REFERRAL_PREFIX.length);
  const noStore = { ...headers, 'Cache-Control': 'no-store' };
  if (!env.FIREBASE_SERVICE_ACCOUNT) return json({ error: 'Invitations are not available right now.', code: 'unavailable' }, 503, noStore);
  const store = makeStore(env);
  const d = deps || referralDeps(env);

  try {
    if (name === 'check') {
      if (request.method !== 'GET') return json({ error: 'Method not allowed.' }, 405, headers);
      return json(await getCodeStatus(store, url.searchParams.get('code') || ''), 200, { ...headers, 'Cache-Control': 'public, max-age=60' });
    }
    const op = MEMBER[name] || ADMIN[name];
    if (!op) return json({ error: 'Not found.' }, 404, noStore);
    if (request.method !== 'POST') return json({ error: 'Method not allowed.' }, 405, noStore);
    const caller = await verifyFirebaseToken(request.headers.get('Authorization'), env.FIREBASE_PROJECT_ID);
    const body = await request.json().catch(() => ({}));
    const input = body && typeof body === 'object' && !Array.isArray(body) ? body : {};
    const out = MEMBER[name] ? await op(store, caller, input, d) : await op(store, caller.uid, input, d);
    return json(out, 200, noStore);
  } catch (e) {
    if (e instanceof ReferralError) return json({ error: e.message, code: e.code, reason: e.reason }, STATUS_BY_CODE[e.code] || 400, noStore);
    if (e instanceof AuthError) return json({ error: e.message, code: e.code }, e.status, noStore);
    console.error('[referrals]', name, e?.stack || e);
    // A Firestore query that needs a composite index which is not deployed or still building.
    if (/requires an index|FAILED_PRECONDITION/i.test(String(e?.message || ''))) {
      return json({ error: 'Invitations are still being set up. Please try again in a few minutes.', code: 'unavailable', reason: 'index_building' }, 503, noStore);
    }
    if (/Service account|token exchange|PERMISSION_DENIED|\(40[13]\)/i.test(String(e?.message || ''))) {
      return json({ error: 'Invitations aren’t available right now. Please try again later.', code: 'unavailable', reason: 'server_config' }, 503, noStore);
    }
    return json({ error: 'Something went wrong. Please try again.', code: 'internal' }, 500, noStore);
  }
}
