/**
 * Praxiom voice, the parts that run without a phone: what is read aloud, the messages when listening fails, and
 * that the app keeps working when the voice modules are missing (an older build, or here in Node, where the
 * native modules cannot load). Speaking and listening themselves need a device and are checked by hand.
 *   node --experimental-strip-types --no-warnings tests/praxiomVoice.test.mjs
 */
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { test } from 'node:test';

register(
  'data:text/javascript,' +
    encodeURIComponent(`
import { existsSync } from 'node:fs';
const SRC = ${JSON.stringify(new URL('../src/', import.meta.url).pathname)};
export async function resolve(spec, ctx, next) {
  if (spec.startsWith('@/')) for (const ext of ['.ts', '.tsx']) if (existsSync(SRC + spec.slice(2) + ext)) return next('file://' + SRC + spec.slice(2) + ext, ctx);
  return next(spec, ctx);
}`),
);
const { speakableText, voiceErrorMessage, withTranscript, MAX_SPEAK_CHARS } = await import('../src/ai/voiceText.ts');
const voice = await import('../src/ai/voice.ts');

test('answers are read without list dashes, links, markup or the typing cursor', () => {
  assert.equal(speakableText('Here are two:\n- Healed of asthma\n- New job▍'), 'Here are two: Healed of asthma. New job');
  assert.equal(speakableText('See https://example.com/x for **more**'), 'See for more');
  assert.equal(speakableText('x'.repeat(5000)).length, MAX_SPEAK_CHARS);
  assert.equal(speakableText(''), '');
});

test('every listening failure has a plain message, and stopping it yourself has none', () => {
  assert.equal(voiceErrorMessage('aborted'), null);
  assert.match(voiceErrorMessage('not-allowed'), /Microphone access is off/);
  assert.match(voiceErrorMessage('no-speech'), /didn't hear/);
  assert.match(voiceErrorMessage('language-not-supported'), /not available on this phone/);
  assert.match(voiceErrorMessage('network'), /connection/);
  assert.match(voiceErrorMessage('something-new'), /did not work/);
});

test('what was heard is added to what was typed, within the message limit', () => {
  assert.equal(withTranscript('Find', ' healing testimonies '), 'Find healing testimonies');
  assert.equal(withTranscript('', 'hello'), 'hello');
  assert.equal(withTranscript('typed', ''), 'typed');
  assert.equal(withTranscript('a'.repeat(995), 'bbbbbbbbbb').length, 1000);
});

test('without the native voice modules, voice reports "not available" instead of crashing', async () => {
  assert.equal(voice.voiceInputAvailable(), false);
  assert.equal(voice.readAloudAvailable(), false);
  assert.equal(voice.speak('hello', () => {}), false);
  voice.stopSpeaking();
  let ended = 'not called';
  const handle = await voice.startListening({ onPartial() {}, onFinal() {}, onEnd: (m) => (ended = m) });
  assert.equal(handle, null);
  assert.match(ended, /not available on this phone/);
});
