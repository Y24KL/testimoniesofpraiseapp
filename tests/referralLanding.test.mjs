// Unit tests for the website's invitation landing logic (web/src/referral.ts).
// Run: node --experimental-strip-types tests/referralLanding.test.mjs   (npm run test:referrals runs it too)
import assert from 'node:assert/strict';
const R = await import('../web/src/referral.ts');

let n = 0;
const ok = async (name, fn) => {
  await fn();
  n += 1;
  console.log(`  ✔ ${name}`);
};
console.log('referral landing page');

await ok('path and ?ref= invitation links become hash routes', () => {
  assert.equal(R.referralHashFromLocation('/r/TOP-7K9M2QX', ''), '#/r/TOP-7K9M2QX');
  assert.equal(R.referralHashFromLocation('/r/top-7k9m2qx/', ''), '#/r/top-7k9m2qx');
  assert.equal(R.referralHashFromLocation('/', '?ref=TOP-7K9M2QX'), '#/r/TOP-7K9M2QX');
  assert.equal(R.referralHashFromLocation('/', ''), null);
  assert.equal(R.referralHashFromLocation('/download', ''), null);
  assert.equal(R.referralHashFromLocation('/r/%3Cscript%3E', ''), '#/r/%3Cscript%3E', 'kept (encoded) so the page can say it is invalid');
});

await ok('22. an invalid or inactive invitation shows a clear message, never a broken page', () => {
  const malformed = R.landingState('<script>', null, false);
  assert.equal(malformed.kind, 'invalid');
  assert.equal(malformed.code, null);
  const unknown = R.landingState('TOP-2345678', { code: 'TOP-2345678', valid: false, reason: 'not_found' }, false);
  assert.equal(unknown.kind, 'invalid');
  assert.match(unknown.message, /isn’t active/);
  const disabled = R.landingState('TOP-2345678', { code: 'TOP-2345678', valid: false, reason: 'disabled' }, false);
  assert.equal(disabled.kind, 'invalid');
  assert.equal(R.landingState('TOP-2345678', { code: 'TOP-2345678', valid: false, reason: 'paused' }, false).kind, 'paused');
  // The check itself failed (offline): the code is still offered for manual entry.
  assert.deepEqual(R.landingState('top-7k9m2qx', null, true).kind, 'unknown');
  assert.equal(R.landingState('top-7k9m2qx', null, true).code, 'TOP-7K9M2QX');
  assert.equal(R.landingState('TOP-7K9M2QX', { code: 'TOP-7K9M2QX', valid: true, reason: 'ok' }, false).kind, 'valid');
});

await ok('the code check calls the public Worker endpoint and nothing else', async () => {
  const calls = [];
  const fake = async (url) => {
    calls.push(String(url));
    return new Response(JSON.stringify({ code: 'TOP-7K9M2QX', valid: true, reason: 'ok' }), { status: 200 });
  };
  assert.deepEqual(await R.checkCode('TOP-7K9M2QX', fake), { code: 'TOP-7K9M2QX', valid: true, reason: 'ok' });
  assert.match(calls[0], /\/api\/referrals\/check\?code=TOP-7K9M2QX$/);
  await assert.rejects(R.checkCode('TOP-7K9M2QX', async () => new Response('{}', { status: 503 })));
});

await ok('only verified store links are shown', () => {
  assert.equal(R.STORE_LINKS.android, 'https://web.lwappstore.com/share/lW-APP-Y26-PJ8225');
  assert.equal(R.STORE_LINKS.ios, '', 'no App Store link until one is configured');
});

const mem = () => {
  const m = new Map();
  return { m, getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) };
};

await ok('website: the pending code survives reloads and the KingsChat redirect, and expires after 30 days', () => {
  const storage = mem();
  let now = 5_000_000;
  const store = R.createPendingStore(() => storage, () => now);
  assert.equal(store.save('not a code', 'manual_code'), null);
  store.save('top7k9m2qx', 'deep_link');
  // A reload or the return from KingsChat: a new store over the same localStorage.
  const again = R.createPendingStore(() => storage, () => now);
  assert.deepEqual(again.read(), { code: 'TOP-7K9M2QX', source: 'deep_link', savedAt: 5_000_000 });
  now += R.PENDING_TTL_MS + 1;
  assert.equal(again.read(), null);
  assert.equal(storage.m.size, 0);
  storage.m.set(R.PENDING_KEY, '{oops');
  assert.equal(again.read(), null, 'corrupt data is dropped, never thrown');
  assert.equal(R.createPendingStore(() => null).read(), null, 'no localStorage (private mode) is harmless');
});

await ok('website: claims wait for sign-in, the email code and the profile form', () => {
  assert.equal(R.readyToClaim({ signedIn: false, sessionVerified: false, profileChecked: true, needsProfile: false }), false);
  assert.equal(R.readyToClaim({ signedIn: true, sessionVerified: false, profileChecked: true, needsProfile: false }), false);
  assert.equal(R.readyToClaim({ signedIn: true, sessionVerified: true, profileChecked: true, needsProfile: true }), false);
  assert.equal(R.readyToClaim({ signedIn: true, sessionVerified: true, profileChecked: true, needsProfile: false }), true);
});

await ok('website: claim outcomes match the app (final refusals clear, temporary ones keep the code)', () => {
  assert.equal(R.claimOutcome({ status: 'qualified' }, null).kind, 'qualified');
  assert.equal(R.claimOutcome({ status: 'already_qualified' }, null).kind, 'already');
  for (const reason of ['outside_window', 'code_not_found', 'code_disabled', 'self_referral', 'already_referred', 'program_paused']) assert.equal(R.claimOutcome(null, { reason }).clear, true, reason);
  for (const reason of ['email_unverified', 'profile_incomplete', 'busy', '']) assert.equal(R.claimOutcome(null, { reason }).clear, false, reason);
});

await ok('website: invitation text carries the code and link, with no money language', () => {
  const link = 'https://testimoniesofpraiseapp.com/r/TOP-7K9M2QX';
  const wa = R.invitationMessage('TOP-7K9M2QX', link, 'whatsapp');
  const plain = R.invitationMessage('TOP-7K9M2QX', link);
  assert.ok(wa.includes('*TOP-7K9M2QX*') && wa.includes(link));
  assert.ok(plain.includes('TOP-7K9M2QX') && !plain.includes('*'));
  assert.ok(!/cash|money|reward|earn|points/i.test(wa + plain));
});

console.log(`referral landing page: ${n} tests passed`);
