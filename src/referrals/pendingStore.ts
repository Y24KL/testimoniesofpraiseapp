import { normalizeReferralCode } from './code';

/**
 * The invitation waiting to be applied to this device's next eligible account. Kept in AsyncStorage so it
 * survives app restarts, the sign-up and sign-in screens, the email code, the profile form and the
 * KingsChat browser hand-off. It is cleared once the server accepts or definitively refuses it, and it
 * expires after PENDING_TTL_MS so an old link can't attach itself to an account months later.
 *
 * The pending code is only a hint: the server decides who is eligible (new account, verified, inside the
 * window) and never trusts anything else from the device.
 */
export type ReferralSource = 'deep_link' | 'manual_code';
export interface PendingReferral {
  code: string;
  source: ReferralSource;
  savedAt: number;
}

export const PENDING_KEY = 'top:referral:pending:v1';
export const PENDING_TTL_MS = 30 * 24 * 3600 * 1000;

/** Minimal storage contract (AsyncStorage in the app, a Map in tests). */
export interface KeyValue {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

type Listener = (p: PendingReferral | null) => void;
const listeners = new Set<Listener>();

/** Called when the pending invitation changes (e.g. a link opened while the app is already signed in). */
export function onPendingReferralChange(fn: Listener): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function createPendingStore(storage: KeyValue, now: () => number = Date.now) {
  const emit = (p: PendingReferral | null) => listeners.forEach((fn) => fn(p));
  return {
    async read(): Promise<PendingReferral | null> {
      let raw: string | null = null;
      try {
        raw = await storage.getItem(PENDING_KEY);
      } catch {
        return null;
      }
      if (!raw) return null;
      try {
        const p = JSON.parse(raw) as PendingReferral;
        const code = normalizeReferralCode(p?.code);
        const fresh = typeof p?.savedAt === 'number' && now() - p.savedAt <= PENDING_TTL_MS && p.savedAt <= now() + 60_000;
        if (!code || !fresh || (p.source !== 'deep_link' && p.source !== 'manual_code')) {
          await storage.removeItem(PENDING_KEY).catch(() => undefined);
          return null;
        }
        return { code, source: p.source, savedAt: p.savedAt };
      } catch {
        await storage.removeItem(PENDING_KEY).catch(() => undefined);
        return null;
      }
    },
    /** Saves (or replaces) the pending invitation. Returns false for a malformed code. */
    async save(rawCode: string, source: ReferralSource): Promise<PendingReferral | null> {
      const code = normalizeReferralCode(rawCode);
      if (!code) return null;
      const p: PendingReferral = { code, source, savedAt: now() };
      await storage.setItem(PENDING_KEY, JSON.stringify(p));
      emit(p);
      return p;
    },
    async clear(): Promise<void> {
      await storage.removeItem(PENDING_KEY).catch(() => undefined);
      emit(null);
    },
  };
}

export type PendingStore = ReturnType<typeof createPendingStore>;
