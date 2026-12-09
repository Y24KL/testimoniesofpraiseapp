/**
 * In-app update prompt: which prompt each installed version gets (src/update/rules.ts). No mocks needed.
 *   node --experimental-strip-types --no-warnings tests/appUpdate.test.mjs
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';

const { compareVersions, readUpdateConfig, updateDecision, DEFAULT_DOWNLOAD_URL } = await import('../src/update/rules.ts');

const config = (extra = {}) => readUpdateConfig({ latestVersion: '2.4.0', minVersion: '', message: 'Voice and more', downloadUrl: 'https://testimoniesofpraiseapp.com/#/download', ...extra });

test('versions compare part by part, as numbers', () => {
  assert.equal(compareVersions('2.10.0', '2.9.0'), 1);
  assert.equal(compareVersions('2.3.0', '2.3.0'), 0);
  assert.equal(compareVersions('1.0.9', '2.0.0'), -1);
  assert.equal(compareVersions('2.3', '2.3.0'), null);
  assert.equal(compareVersions('unknown', '2.3.0'), null);
});

test('older than latest: "Update available"; same or newer: nothing', () => {
  assert.equal(updateDecision('2.3.0', config()).kind, 'optional');
  assert.equal(updateDecision('2.4.0', config()).kind, 'none');
  assert.equal(updateDecision('2.5.0', config()).kind, 'none', 'a test build newer than the published one');
  const d = updateDecision('2.3.0', config());
  assert.deepEqual(d, { kind: 'optional', latestVersion: '2.4.0', message: 'Voice and more', downloadUrl: 'https://testimoniesofpraiseapp.com/#/download' });
});

test('Later hides the prompt for that version only', () => {
  assert.equal(updateDecision('2.3.0', config(), '2.4.0').kind, 'none');
  assert.equal(updateDecision('2.3.0', config({ latestVersion: '2.5.0' }), '2.4.0').kind, 'optional');
});

test('older than the minimum: "Update required", which Later cannot hide', () => {
  assert.equal(updateDecision('2.2.9', config({ minVersion: '2.3.0' }), '2.4.0').kind, 'required');
  assert.equal(updateDecision('2.3.0', config({ minVersion: '2.3.0' })).kind, 'optional');
});

test('nothing is shown when the setting or the installed version cannot be read', () => {
  assert.equal(updateDecision('2.3.0', null).kind, 'none');
  assert.equal(updateDecision('unknown', config({ minVersion: '9.0.0' })).kind, 'none', 'never lock someone out by mistake');
  assert.equal(readUpdateConfig({ latestVersion: 'soon' }), null);
  assert.equal(readUpdateConfig(null), null);
});

test('stored values are cleaned: only https links, short messages, valid minimums', () => {
  const c = readUpdateConfig({ latestVersion: ' 2.4.0 ', minVersion: 'x', message: ` ${'a'.repeat(400)} `, downloadUrl: 'http://insecure.example/app.apk' });
  assert.equal(c.latestVersion, '2.4.0');
  assert.equal(c.minVersion, null);
  assert.equal(c.message.length, 300);
  assert.equal(c.downloadUrl, DEFAULT_DOWNLOAD_URL);
  assert.equal(readUpdateConfig({ latestVersion: '2.4.0', downloadUrl: 'javascript:alert(1)' }).downloadUrl, DEFAULT_DOWNLOAD_URL);
});
