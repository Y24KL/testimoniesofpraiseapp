/**
 * Reading Praxiom's briefing in the app (src/ai/briefingParse.ts): cards pass the same checks as assistant cards,
 * and anything malformed is dropped rather than shown.
 *   node --experimental-strip-types --no-warnings tests/praxiomBriefing.test.mjs
 */
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { test } from 'node:test';

register(
  'data:text/javascript,' +
    encodeURIComponent(`
import { existsSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, resolve as join } from 'node:path';
export async function resolve(spec, ctx, next) {
  if ((spec.startsWith('./') || spec.startsWith('../')) && ctx.parentURL?.startsWith('file:') && !/\\.[cm]?[jt]sx?$/.test(spec)) {
    const base = join(dirname(fileURLToPath(ctx.parentURL)), spec);
    if (existsSync(base + '.ts')) return next(pathToFileURL(base + '.ts').href, ctx);
  }
  return next(spec, ctx);
}`),
);
const { readBriefing, isEmptyBriefing } = await import('../src/ai/briefingParse.ts');

const card = (kind, id, extra = {}) => ({ kind, id, title: `T ${id}`, subtitle: 's', deepLink: `testimoniesofpraise://${kind}/${id}`, verified: true, ...extra });

test('a full briefing is read as sent', () => {
  const b = readBriefing({
    live: card('live', 'live', { deepLink: 'testimoniesofpraise://live' }),
    continue: card('testimony', 't1'),
    picks: [card('written', 'w1'), card('singers', 's1'), card('article', 'a1'), card('lyrical', 'l1')],
    personalised: true,
    newThisWeek: 4,
    prompts: [{ label: 'What’s on live now?', prompt: 'Is the live broadcast on now?' }],
  });
  assert.equal(b.live.kind, 'live');
  assert.equal(b.continue.id, 't1');
  assert.equal(b.picks.length, 3);
  assert.equal(b.newThisWeek, 4);
  assert.equal(b.prompts.length, 1);
  assert.equal(isEmptyBriefing(b), false);
});

test('unverified or wrong-kind cards, odd numbers and oversized prompts are dropped', () => {
  const b = readBriefing({
    live: card('testimony', 't1'),
    continue: card('article', 'a1'),
    picks: [card('testimony', 't2', { verified: false }), card('testimony', 't3', { deepLink: 'https://evil.example' }), { kind: 'admin', id: 'x' }],
    newThisWeek: -3,
    prompts: [{ label: 'x'.repeat(61), prompt: 'ok' }, { label: 'ok', prompt: 42 }, 'nope', { label: '  ', prompt: 'q' }],
  });
  assert.deepEqual([b.live, b.continue, b.picks, b.newThisWeek, b.prompts], [null, null, [], null, []]);
  assert.equal(isEmptyBriefing(b), true);
  assert.equal(readBriefing(null), null);
  assert.equal(readBriefing('x'), null);
});
