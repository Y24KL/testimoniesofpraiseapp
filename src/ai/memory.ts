import { doc, getDoc, runTransaction, serverTimestamp, setDoc, deleteDoc } from 'firebase/firestore';
import { db } from '@/api/firebase';
import { checkMemoryText, MEMORY_MAX_ITEMS, readMemory, type MemoryItem, type PraxiomMemory } from '@/ai/memoryRules';

export { checkMemoryText, MEMORY_MAX_CHARS, MEMORY_MAX_ITEMS, sensitiveReason, SENSITIVE_MESSAGE } from '@/ai/memoryRules';
export type { MemoryItem, PraxiomMemory } from '@/ai/memoryRules';

/**
 * Praxiom memory: preferences the person asked Praxiom to remember. Stored at users/{uid}/private/praxiomMemory,
 * which only the owner can read or write. Only this app writes it, and only when the person taps Save (or
 * deletes, clears or switches memory off on the Praxiom memory screen). The Worker reads it with the person's
 * own sign-in; the model can only propose a memory.
 */
const ref = (uid: string) => doc(db, 'users', uid, 'private', 'praxiomMemory');

export async function loadMemory(uid: string): Promise<PraxiomMemory> {
  const snap = await getDoc(ref(uid));
  return readMemory(snap.exists() ? snap.data() : null);
}

/** Saves one confirmed memory. Throws an Error with a message for the person when it cannot be saved. */
export async function saveMemoryItem(uid: string, raw: string): Promise<void> {
  const checked = checkMemoryText(raw);
  if (!checked.ok) throw new Error(checked.message);
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref(uid));
    const current = readMemory(snap.exists() ? snap.data() : null);
    if (!current.enabled) throw new Error('Praxiom memory is switched off. Switch it on in Praxiom memory first.');
    if (current.items.some((i) => i.text.toLowerCase() === checked.text.toLowerCase())) return;
    if (current.items.length >= MEMORY_MAX_ITEMS) throw new Error(`Praxiom can remember up to ${MEMORY_MAX_ITEMS} things. Delete one first.`);
    const item: MemoryItem = { id: `m${Date.now().toString(36)}`, text: checked.text, at: Date.now() };
    tx.set(ref(uid), { enabled: true, items: [...current.items, item], updatedAt: serverTimestamp() });
  });
}

export async function deleteMemoryItem(uid: string, id: string): Promise<void> {
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref(uid));
    if (!snap.exists()) return;
    const current = readMemory(snap.data());
    tx.set(ref(uid), { enabled: current.enabled, items: current.items.filter((i) => i.id !== id), updatedAt: serverTimestamp() });
  });
}

/** Turning memory off keeps nothing in use: Praxiom stops reading and offering memories. Items stay until cleared. */
export async function setMemoryEnabled(uid: string, enabled: boolean): Promise<void> {
  const current = await loadMemory(uid);
  await setDoc(ref(uid), { enabled, items: current.items, updatedAt: serverTimestamp() });
}

/** Deletes every memory (the document itself). */
export async function clearMemory(uid: string): Promise<void> {
  await deleteDoc(ref(uid));
}
