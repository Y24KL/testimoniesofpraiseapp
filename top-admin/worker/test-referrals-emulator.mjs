/**
 * Runs the referral claim against the REAL Firestore REST store (src/notify/firestoreStore.js) on the
 * Firestore emulator, so atomic commits, preconditions, server timestamps and count queries are checked
 * against Firestore's own behaviour rather than the in-memory test store.
 *
 *   FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 node top-admin/worker/test-referrals-emulator.mjs
 *   (npm run test:rules starts the emulator and runs this too)
 */
import assert from 'node:assert/strict';
import { createFirestoreStore } from './src/notify/firestoreStore.js';
import { adminGetReferralMetrics, claimReferral, getOrCreateReferralCode, getReferralDashboard } from './src/referrals/core.js';

const host = process.env.FIRESTORE_EMULATOR_HOST;
if (!host) {
  console.log('referrals (emulator): skipped, FIRESTORE_EMULATOR_HOST is not set');
  process.exit(0);
}
const PROJECT = 'demo-top-referrals-store';
// "Bearer owner" is the emulator's admin credential, standing in for the service account.
const fetchFn = (url, init) => fetch(String(url).replace('https://firestore.googleapis.com', `http://${host}`), init);
const store = createFirestoreStore({ projectId: PROJECT, getToken: async () => 'owner', fetchFn });
await fetch(`http://${host}/emulator/v1/projects/${PROJECT}/databases/(default)/documents`, { method: 'DELETE' });

const seed = async (path, data) => {
  const [col, id] = path.split('/');
  const out = await store.commit([{ col, id, kind: 'set', data }], true);
  assert.ok(out[0].ok);
};
const NOW = Date.now();
const deps = { now: () => NOW, siteUrl: 'https://testimoniesofpraiseapp.com', newId: () => crypto.randomUUID().replace(/-/g, ''), isEmailVerified: async () => true, lookupAccount: async () => ({ createdAt: NOW - 3600_000, disabled: false }) };

let passed = 0;
const test = async (name, fn) => {
  await fn();
  passed += 1;
  console.log(`  ✔ ${name}`);
};

console.log('referrals on the Firestore emulator (real REST store)');
await seed('admins/admin1', { role: 'admin' });
for (let i = 0; i < 10; i += 1) await seed(`users/new${i}`, { profileStatus: 'complete' });

let code;
await test('a code is created with server timestamps', async () => {
  const out = await getOrCreateReferralCode(store, { uid: 'ref1' }, deps);
  code = out.code;
  const profile = (await store.get('referralProfiles', ['ref1'])).get('ref1');
  assert.equal(profile.data.referralCode, code);
  assert.equal(typeof profile.data.createdAt, 'number');
  assert.ok(Math.abs(profile.data.createdAt - Date.now()) < 60_000, 'REQUEST_TIME is close to now');
  assert.equal((await getOrCreateReferralCode(store, { uid: 'ref1' }, deps)).code, code);
});

await test('20 concurrent requests from 10 new members: one record each, all 10 counted once, badges at 1/5/10', async () => {
  const claims = [];
  for (let i = 0; i < 10; i += 1) for (let k = 0; k < 2; k += 1) claims.push(claimReferral(store, { uid: `new${i}`, provider: 'password' }, { code, source: 'manual_code' }, deps));
  const out = await Promise.all(claims);
  assert.equal(out.filter((r) => r.status === 'qualified').length, 10);
  const profile = (await store.get('referralProfiles', ['ref1'])).get('ref1');
  assert.equal(profile.data.successfulReferrals, 10);
  assert.equal(profile.data.badgesEarned, 3);
  const awards = await store.find('referralBadgeAwards', { where: [{ field: 'userId', op: '==', value: 'ref1' }] });
  assert.deepEqual(awards.map((a) => a.data.badgeId).sort(), ['first_invitation', 'good_news_messenger', 'praise_ambassador']);
  const referral = (await store.get('referrals', ['new0'])).get('new0');
  assert.equal(referral.data.referrerUid, 'ref1');
  assert.equal(typeof referral.data.qualifiedAt, 'number');
});

await test('dashboard and admin queries run on Firestore (ordering, counts)', async () => {
  const d = await getReferralDashboard(store, { uid: 'ref1' }, deps);
  assert.equal(d.successfulReferrals, 10);
  assert.equal(d.history.length, 10);
  assert.ok(d.history.every((h, i, a) => i === 0 || a[i - 1].qualifiedAt >= h.qualifiedAt), 'newest first');
  const m = await adminGetReferralMetrics(store, 'admin1', { days: 7 }, { ...deps, now: () => Date.now() });
  assert.equal(m.totals.totalReferrals, 10);
  assert.equal(m.totals.activeReferrers, 1);
  assert.equal(m.totals.badgesAwarded, 3);
  assert.equal(m.trend.points.reduce((n, p) => n + p.count, 0), 10);
});

console.log(`referrals (emulator): ${passed} tests passed`);
