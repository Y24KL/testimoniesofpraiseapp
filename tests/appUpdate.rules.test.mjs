/**
 * Firestore rules for settings/appUpdate (the in-app update prompt), on the emulator with the production rules.
 *   npm run test:rules
 */
import { readFileSync } from 'node:fs';
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { deleteDoc, doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';

const rules = readFileSync(new URL('../top-admin/firestore.rules', import.meta.url), 'utf8');
const env = await initializeTestEnvironment({ projectId: 'demo-top-appupdate', firestore: { rules } });
const admin = env.authenticatedContext('admin1').firestore();
const member = env.authenticatedContext('member1').firestore();
const anon = env.unauthenticatedContext().firestore();
const PATH = 'settings/appUpdate';
const good = (extra = {}) => ({ latestVersion: '2.4.0', minVersion: '', message: 'Voice and more', downloadUrl: 'https://testimoniesofpraiseapp.com/#/download', updatedAt: serverTimestamp(), ...extra });

let passed = 0;
const test = async (name, fn) => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'admins/admin1'), { role: 'admin' });
    await setDoc(doc(ctx.firestore(), PATH), { latestVersion: '2.3.0', minVersion: '', message: '', downloadUrl: 'https://testimoniesofpraiseapp.com/#/download', updatedAt: new Date() });
  });
  await fn();
  passed += 1;
  console.log(`  ✔ ${name}`);
};

await test('anyone can read it, even before signing in', async () => {
  await assertSucceeds(getDoc(doc(anon, PATH)));
  await assertSucceeds(getDoc(doc(member, PATH)));
});

await test('only admins can set or remove it', async () => {
  await assertFails(setDoc(doc(member, PATH), good()));
  await assertFails(setDoc(doc(anon, PATH), good()));
  await assertFails(deleteDoc(doc(member, PATH)));
  await assertSucceeds(setDoc(doc(admin, PATH), good()));
  await assertSucceeds(setDoc(doc(admin, PATH), good({ minVersion: '2.3.0' })));
  await assertSucceeds(deleteDoc(doc(admin, PATH)));
});

await test('even admins must use real versions, an https link, a short message and known fields', async () => {
  await assertFails(setDoc(doc(admin, PATH), good({ latestVersion: 'latest' })));
  await assertFails(setDoc(doc(admin, PATH), good({ minVersion: '2.3' })));
  await assertFails(setDoc(doc(admin, PATH), good({ downloadUrl: 'http://example.com/app.apk' })));
  await assertFails(setDoc(doc(admin, PATH), good({ downloadUrl: 'javascript:alert(1)' })));
  await assertFails(setDoc(doc(admin, PATH), good({ message: 'x'.repeat(301) })));
  await assertFails(setDoc(doc(admin, PATH), good({ force: true })));
  await assertFails(setDoc(doc(admin, PATH), good({ updatedAt: new Date(0) })));
});

await env.cleanup();
console.log(`app update rules: ${passed} tests passed`);
