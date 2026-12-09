/**
 * Firestore security-rules tests for Praxiom memory (users/{uid}/private/praxiomMemory), run against the emulator
 * with the production rules file.   npm run test:rules
 */
import { readFileSync } from 'node:fs';
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { collectionGroup, deleteDoc, doc, getDoc, getDocs, serverTimestamp, setDoc } from 'firebase/firestore';

const rules = readFileSync(new URL('../top-admin/firestore.rules', import.meta.url), 'utf8');
const env = await initializeTestEnvironment({ projectId: 'demo-top-memory', firestore: { rules } });
const alice = env.authenticatedContext('alice').firestore();
const bob = env.authenticatedContext('bob').firestore();
const anon = env.unauthenticatedContext().firestore();
const PATH = 'users/alice/private/praxiomMemory';

const memory = (extra = {}) => ({ enabled: true, items: [{ id: 'm1', text: 'I like worship songs', at: 1 }], updatedAt: serverTimestamp(), ...extra });

let passed = 0;
const test = async (name, fn) => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled((ctx) => setDoc(doc(ctx.firestore(), PATH), { enabled: true, items: [{ id: 'm0', text: 'Keep answers short', at: 0 }], updatedAt: new Date() }));
  await fn();
  passed += 1;
  console.log(`  ✔ ${name}`);
};

await test('the owner reads, saves, switches off and clears their memory', async () => {
  await assertSucceeds(getDoc(doc(alice, PATH)));
  await assertSucceeds(setDoc(doc(alice, PATH), memory()));
  await assertSucceeds(setDoc(doc(alice, PATH), memory({ enabled: false })));
  await assertSucceeds(deleteDoc(doc(alice, PATH)));
});

await test('nobody else can read, write or delete it, signed in or not', async () => {
  await assertFails(getDoc(doc(bob, PATH)));
  await assertFails(setDoc(doc(bob, PATH), memory()));
  await assertFails(deleteDoc(doc(bob, PATH)));
  await assertFails(getDoc(doc(anon, PATH)));
  await assertFails(setDoc(doc(anon, PATH), memory()));
});

await test('no query across users reaches memories', async () => {
  await assertFails(getDocs(collectionGroup(bob, 'private')));
  await assertFails(getDocs(collectionGroup(alice, 'private')));
});

await test('the shape is enforced: known fields only, a bool switch, at most 20 items, a server time', async () => {
  await assertFails(setDoc(doc(alice, PATH), memory({ extra: 'x' })));
  await assertFails(setDoc(doc(alice, PATH), memory({ enabled: 'yes' })));
  await assertFails(setDoc(doc(alice, PATH), memory({ items: 'I like songs' })));
  await assertFails(setDoc(doc(alice, PATH), memory({ items: Array.from({ length: 21 }, (_, i) => ({ id: `m${i}`, text: 'x'.repeat(10), at: i })) })));
  await assertSucceeds(setDoc(doc(alice, PATH), memory({ items: Array.from({ length: 20 }, (_, i) => ({ id: `m${i}`, text: 'x'.repeat(10), at: i })) })));
  await assertFails(setDoc(doc(alice, PATH), memory({ updatedAt: new Date(0) })));
});

await env.cleanup();
console.log(`Praxiom memory rules: ${passed} tests passed`);
