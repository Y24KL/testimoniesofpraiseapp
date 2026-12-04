// Unit tests for the app's referral attribution (src/referrals): invitation links, manual codes, the
// persistent pending store, link capture while signed out / signed in, and claim outcomes.
// Run: npm run test:referrals   (node --experimental-strip-types tests/referrals.test.mjs)
import assert from 'node:assert/strict';
import { register } from 'node:module';

// The app's modules import each other without file extensions and with the "@/" alias (Metro resolves
// those). This resolver does the same for Node, for these tests only.
register(
  'data:text/javascript,' +
    encodeURIComponent(`
import { existsSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, resolve as join } from 'node:path';
const SRC = ${JSON.stringify(new URL('../src/', import.meta.url).pathname)};
export async function resolve(spec, ctx, next) {
  let base = null;
  if (spec.startsWith('@/')) base = SRC + spec.slice(2);
  else if ((spec.startsWith('./') || spec.startsWith('../')) && ctx.parentURL?.startsWith('file:') && !/\\.[cm]?[jt]sx?$/.test(spec)) base = join(dirname(fileURLToPath(ctx.parentURL)), spec);
  if (base) for (const ext of ['.ts', '.tsx', '/index.ts']) if (existsSync(base + ext)) return next(pathToFileURL(base + ext).href, ctx);
  return next(spec, ctx);
}`),
);

const C = await import('../src/referrals/code.ts');
const P = await import('../src/referrals/pendingStore.ts');
const K = await import('../src/referrals/capture.ts');
const O = await import('../src/referrals/outcome.ts');

let n = 0;
const ok = async (name, fn) => {
  await fn();
  n += 1;
  console.log(`  ✔ ${name}`);
};
const memoryStorage = () => {
  const m = new Map();
  return { m, getItem: async (k) => (m.has(k) ? m.get(k) : null), setItem: async (k, v) => void m.set(k, v), removeItem: async (k) => void m.delete(k) };
};
const CODE = 'TOP-7K9M2QX';

console.log('referral attribution');

await ok('codes are normalised like the server does', () => {
  assert.equal(C.normalizeReferralCode(' top-7k9m2qx '), CODE);
  assert.equal(C.normalizeReferralCode('TOP7K9M2QX'), CODE);
  for (const bad of ['', 'TOP-12345', 'TOP-7K9M2Q0', 'TOP-7K9M2QI', 'ABC-7K9M2QX', null]) assert.equal(C.normalizeReferralCode(bad), null, String(bad));
});

await ok('invitation links are recognised in every supported form', () => {
  for (const url of [
    `https://testimoniesofpraiseapp.com/r/${CODE}`,
    `https://www.testimoniesofpraiseapp.com/r/${CODE}/`,
    `https://testimoniesofpraiseapp.com/r/${CODE.toLowerCase()}?utm_source=whatsapp`,
    `https://testimoniesofpraiseapp.com/#/r/${CODE}`,
    `https://testimoniesofpraiseapp.com/?ref=${CODE}`,
    `testimoniesofpraise://r/${CODE}`,
    `testimoniesofpraise://invite?ref=${encodeURIComponent(CODE)}`,
  ]) {
    assert.deepEqual(C.parseReferralUrl(url), { code: CODE, invalid: false }, url);
  }
  for (const url of ['https://testimoniesofpraiseapp.com/', 'https://testimoniesofpraiseapp.com/download', 'testimoniesofpraise://testimony/abc', 'testimoniesofpraise://kingschat?handoff=x', `https://evil.example/r/${CODE}`, '']) {
    assert.equal(C.parseReferralUrl(url), null, url);
  }
  assert.deepEqual(C.parseReferralUrl('https://testimoniesofpraiseapp.com/r/not-a-code'), { code: null, invalid: true });
});

await ok('the pending invitation survives restarts and expires after 30 days', async () => {
  const storage = memoryStorage();
  let now = 1_000_000;
  const store = P.createPendingStore(storage, () => now);
  assert.equal(await store.save('nonsense', 'manual_code'), null);
  await store.save('top7k9m2qx', 'deep_link');
  // A "restart": a new store instance over the same storage.
  const again = P.createPendingStore(storage, () => now);
  assert.deepEqual(await again.read(), { code: CODE, source: 'deep_link', savedAt: 1_000_000 });
  now += P.PENDING_TTL_MS + 1;
  assert.equal(await again.read(), null, 'expired');
  assert.equal(storage.m.size, 0, 'expired data is removed');
  storage.m.set(P.PENDING_KEY, '{broken json');
  assert.equal(await again.read(), null, 'corrupt data is dropped, never thrown');
  storage.m.set(P.PENDING_KEY, JSON.stringify({ code: CODE, source: 'cash_bonus', savedAt: now }));
  assert.equal(await again.read(), null, 'unknown source is dropped');
});

await ok('19. a link opened while signed out is saved and claimed only after every sign-in gate', async () => {
  const storage = memoryStorage();
  const store = P.createPendingStore(storage);
  const events = [];
  const capture = K.createReferralCapture(store, (e, p) => events.push([e, p]));
  // Cold start: navigation would drop this link because no app screen is mounted while signed out.
  assert.equal(await capture(`https://testimoniesofpraiseapp.com/r/${CODE}`), 'captured');
  assert.equal(await capture(`https://testimoniesofpraiseapp.com/r/${CODE}`), 'duplicate', 'read twice at cold start, counted once');
  assert.deepEqual(events, [['referral_link_opened', { valid: true }]]);
  assert.equal((await store.read()).code, CODE);
  // Signed out → signed in but email not verified → verified but profile pending → ready.
  const gates = [
    { signedIn: false, sessionVerified: false, profileChecked: true, needsProfile: false },
    { signedIn: true, sessionVerified: false, profileChecked: true, needsProfile: false },
    { signedIn: true, sessionVerified: true, profileChecked: false, needsProfile: false },
    { signedIn: true, sessionVerified: true, profileChecked: true, needsProfile: true },
  ];
  for (const g of gates) assert.equal(K.readyToClaim(g), false, JSON.stringify(g));
  assert.equal(K.readyToClaim({ signedIn: true, sessionVerified: true, profileChecked: true, needsProfile: false }), true);
  // The code is still waiting after all those steps.
  assert.equal((await store.read()).code, CODE);
});

await ok('20. a link opened while signed in is saved and announced to the claim service at once', async () => {
  const store = P.createPendingStore(memoryStorage());
  const seen = [];
  const off = P.onPendingReferralChange((p) => seen.push(p?.code ?? null));
  const capture = K.createReferralCapture(store, () => undefined);
  assert.equal(await capture(`testimoniesofpraise://r/${CODE}`), 'captured');
  off();
  assert.deepEqual(seen, [CODE]);
  // KingsChat: signed in, verified by KingsChat, no profile form → ready straight away.
  assert.equal(K.readyToClaim({ signedIn: true, sessionVerified: true, profileChecked: true, needsProfile: false }), true);
  // Non-referral links pass through to navigation untouched.
  assert.equal(await capture('testimoniesofpraise://testimony/abc'), 'not_referral');
});

await ok('21. a manually entered code replaces a link code and keeps its source honest', async () => {
  const store = P.createPendingStore(memoryStorage());
  await store.save(CODE, 'deep_link');
  const typed = await store.save(' top-abcdefg ', 'manual_code');
  assert.deepEqual([typed.code, typed.source], ['TOP-ABCDEFG', 'manual_code']);
  assert.equal((await store.read()).source, 'manual_code');
  await store.clear();
  assert.equal(await store.read(), null);
});

await ok('an invalid invitation link is reported, not saved, and never blocks anything', async () => {
  const store = P.createPendingStore(memoryStorage());
  const events = [];
  const capture = K.createReferralCapture(store, (e, p) => events.push([e, p]));
  assert.equal(await capture('https://testimoniesofpraiseapp.com/r/<script>'), 'invalid');
  assert.equal(await store.read(), null);
  assert.deepEqual(events, [['referral_link_opened', { valid: false }]]);
});

await ok('claim outcomes: final refusals clear the code with a message; temporary ones keep it', () => {
  assert.equal(O.claimOutcome({ status: 'qualified' }, null).kind, 'qualified');
  assert.deepEqual(O.claimOutcome({ status: 'already_qualified' }, null), { kind: 'already', clear: true, message: null });
  for (const reason of ['outside_window', 'code_not_found', 'code_disabled', 'self_referral', 'already_referred', 'invalid_code', 'program_paused', 'kingschat_unverified']) {
    const o = O.claimOutcome(null, { reason, message: 'x' });
    assert.equal(o.kind, 'rejected', reason);
    assert.equal(o.clear, true, reason);
    assert.ok(o.message.length > 10, reason);
  }
  assert.match(O.claimOutcome(null, { reason: 'outside_window' }).message, /signed in as normal/);
  for (const reason of ['email_unverified', 'profile_incomplete', 'account_unknown', 'busy', '']) {
    assert.deepEqual(O.claimOutcome(null, { reason }), { kind: 'retry', clear: false, message: null }, reason);
  }
});

await ok('the invitation message carries the code and link, with WhatsApp formatting only for WhatsApp', () => {
  const link = C.referralLink(CODE);
  assert.equal(link, `https://testimoniesofpraiseapp.com/r/${CODE}`);
  const wa = C.invitationMessage(CODE, link, 'whatsapp');
  const kc = C.invitationMessage(CODE, link, 'kingschat');
  assert.ok(wa.includes(link) && wa.includes(`*${CODE}*`));
  assert.ok(kc.includes(link) && kc.includes(CODE) && !kc.includes('*'));
  assert.ok(!/cash|money|reward|earn|points/i.test(wa + kc), 'no monetary language');
});

console.log(`referral attribution: ${n} tests passed`);
