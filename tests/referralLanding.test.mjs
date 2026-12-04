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

console.log(`referral landing page: ${n} tests passed`);
