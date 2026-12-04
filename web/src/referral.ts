/**
 * Invitation links on the website: https://testimoniesofpraiseapp.com/r/TOP-XXXXXXX
 *
 * The site uses a hash router so it runs on a static host, so /r/{code} is turned into /#/r/{code} before
 * the app renders (main.tsx). The host must serve index.html for /r/* (a rewrite rule), or the path-based
 * link only works once the app links are verified and the app opens it instead.
 *
 * The landing page asks the Worker whether the code can be used; it never learns who owns it.
 */

const CODE_PATTERN = /^TOP-[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{7}$/;

export function normalizeCode(input: unknown): string | null {
  if (typeof input !== 'string') return null;
  const s = input.trim().toUpperCase().replace(/[\s_]+/g, '');
  if (s.length > 20) return null;
  const m = s.match(/^TOP-?([A-Z0-9]{7})$/);
  if (!m) return null;
  const code = `TOP-${m[1]}`;
  return CODE_PATTERN.test(code) ? code : null;
}

/** "/r/TOP-XXX" or "?ref=TOP-XXX" → "#/r/TOP-XXX" (raw value kept so an invalid link can say so). */
export function referralHashFromLocation(pathname: string, search: string): string | null {
  const m = pathname.match(/^\/r\/([^/]+)\/?$/i);
  let raw: string | null = m ? m[1] : null;
  if (!raw) raw = new URLSearchParams(search).get('ref');
  if (!raw) return null;
  try {
    raw = decodeURIComponent(raw);
  } catch {
    /* keep raw */
  }
  return `#/r/${encodeURIComponent(raw.slice(0, 40))}`;
}

export type CheckReason = 'ok' | 'invalid_format' | 'not_found' | 'disabled' | 'paused';
export interface CheckResult {
  code: string | null;
  valid: boolean;
  reason: CheckReason;
}

/** What the landing page shows for a check result (or a failed check). */
export function landingState(raw: string, result: CheckResult | null, failed: boolean): { kind: 'valid' | 'invalid' | 'paused' | 'unknown'; code: string | null; message: string } {
  const code = normalizeCode(raw);
  if (!code) return { kind: 'invalid', code: null, message: 'This invitation link isn’t complete. Ask the person who invited you to send it again, or enter their code when you sign up.' };
  if (failed || !result) return { kind: 'unknown', code, message: 'We couldn’t check this code right now, but you can still use it when you create your account.' };
  if (result.valid) return { kind: 'valid', code, message: 'You’ve been invited to join Testimonies of Praise.' };
  if (result.reason === 'paused') return { kind: 'paused', code, message: 'Invitations are paused at the moment. You can still join TOP; the code may not be applied.' };
  return { kind: 'invalid', code, message: 'This invitation code isn’t active any more. You can still join TOP; ask your friend for their current code.' };
}

// import.meta.env exists in Vite builds; the guard keeps this module loadable in Node unit tests.
const env: Record<string, string | undefined> = import.meta.env ?? {};
const WORKER = env.VITE_AUTH_API_URL || env.VITE_AI_API_URL || 'https://top-push-relay.gtrusouth116.workers.dev';

export async function checkCode(code: string, fetchFn: typeof fetch = fetch): Promise<CheckResult> {
  const res = await fetchFn(`${WORKER.replace(/\/+$/, '')}/api/referrals/check?code=${encodeURIComponent(code)}`);
  if (!res.ok) throw new Error(`check failed (${res.status})`);
  return (await res.json()) as CheckResult;
}

/** Store pages. Only links that are verified are shown; set the others at build time when they exist. */
export const STORE_LINKS = {
  android: env.VITE_ANDROID_STORE_URL || 'https://web.lwappstore.com/share/lW-APP-Y26-PJ8225',
  androidLabel: env.VITE_ANDROID_STORE_LABEL || 'LoveWorld App Store',
  ios: env.VITE_IOS_STORE_URL || '',
};

// ============================================================================ pending invitation (website)

/**
 * The invitation waiting to be applied to this browser's next eligible account (localStorage, 30 days).
 * Saved by the landing page and the sign-up form; kept through email verification, the profile form and the
 * KingsChat redirect; cleared once the server accepts or definitively refuses it. The server alone decides
 * eligibility (new account, verified, inside the window), exactly as for the app.
 */
export type ReferralSource = 'deep_link' | 'manual_code';
export interface PendingReferral {
  code: string;
  source: ReferralSource;
  savedAt: number;
}
export interface KeyValue {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export const PENDING_KEY = 'top:referral:pending:v1';
export const PENDING_TTL_MS = 30 * 24 * 3600 * 1000;
const listeners = new Set<(p: PendingReferral | null) => void>();
export const onPendingChange = (fn: (p: PendingReferral | null) => void) => {
  listeners.add(fn);
  return () => void listeners.delete(fn);
};

const browserStorage = (): KeyValue | null => {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
};

export function createPendingStore(storage: () => KeyValue | null = browserStorage, now: () => number = Date.now) {
  const emit = (p: PendingReferral | null) => listeners.forEach((fn) => fn(p));
  return {
    read(): PendingReferral | null {
      const s = storage();
      if (!s) return null;
      try {
        const raw = s.getItem(PENDING_KEY);
        if (!raw) return null;
        const p = JSON.parse(raw) as PendingReferral;
        const code = normalizeCode(p?.code);
        const fresh = typeof p?.savedAt === 'number' && now() - p.savedAt <= PENDING_TTL_MS && p.savedAt <= now() + 60_000;
        if (!code || !fresh || (p.source !== 'deep_link' && p.source !== 'manual_code')) {
          s.removeItem(PENDING_KEY);
          return null;
        }
        return { code, source: p.source, savedAt: p.savedAt };
      } catch {
        try {
          s.removeItem(PENDING_KEY);
        } catch {
          /* storage unavailable */
        }
        return null;
      }
    },
    save(raw: string, source: ReferralSource): PendingReferral | null {
      const code = normalizeCode(raw);
      const s = storage();
      if (!code || !s) return null;
      const p = { code, source, savedAt: now() };
      try {
        s.setItem(PENDING_KEY, JSON.stringify(p));
      } catch {
        return null;
      }
      emit(p);
      return p;
    },
    clear() {
      try {
        storage()?.removeItem(PENDING_KEY);
      } catch {
        /* storage unavailable */
      }
      emit(null);
    },
  };
}
export const pendingReferral = createPendingStore();

/** Whether the pending invitation may be sent now: signed in and past every onboarding gate. */
export const readyToClaim = (s: { signedIn: boolean; sessionVerified: boolean; profileChecked: boolean; needsProfile: boolean }) =>
  s.signedIn && s.sessionVerified && s.profileChecked && !s.needsProfile;

/** Same decisions as the app (src/referrals/outcome.ts): final refusals clear the code, temporary ones keep it. */
export const FINAL_REASONS = new Set(['invalid_code', 'invalid_source', 'code_not_found', 'code_disabled', 'self_referral', 'already_referred', 'outside_window', 'program_paused', 'kingschat_unverified']);
const FRIENDLY: Record<string, string> = {
  invalid_code: 'That invitation code isn’t valid, so it wasn’t applied.',
  code_not_found: 'We couldn’t find that invitation code, so it wasn’t applied.',
  code_disabled: 'That invitation code is no longer active, so it wasn’t applied.',
  self_referral: 'You can’t use your own invitation code.',
  already_referred: 'Your account is already linked to an invitation.',
  outside_window: 'Invitation codes only apply to accounts created in the last few days, so this one wasn’t applied.',
  program_paused: 'Invitations are paused at the moment, so this code wasn’t applied.',
  kingschat_unverified: 'We couldn’t confirm your KingsChat sign-in, so the invitation wasn’t applied.',
};
export type ClaimOutcome = { kind: 'qualified' | 'rejected'; clear: true; message: string } | { kind: 'already'; clear: true; message: null } | { kind: 'retry'; clear: false; message: null };
export function claimOutcome(result: { status?: string } | null, error: { reason?: string; message?: string } | null): ClaimOutcome {
  if (result?.status === 'qualified') return { kind: 'qualified', clear: true, message: 'Welcome to TOP! Your invitation has been recorded. Thank you for joining.' };
  if (result?.status === 'already_qualified') return { kind: 'already', clear: true, message: null };
  const reason = error?.reason ?? '';
  if (FINAL_REASONS.has(reason)) return { kind: 'rejected', clear: true, message: FRIENDLY[reason] ?? error?.message ?? 'This invitation couldn’t be applied.' };
  return { kind: 'retry', clear: false, message: null };
}

/** Invitation text: WhatsApp understands *bold*; other destinations get plain text. */
export function invitationMessage(code: string, link: string, channel: 'whatsapp' | 'plain' = 'plain'): string {
  if (channel === 'whatsapp') {
    return `🙌 Join me on *Testimonies of Praise* (TOP)!\n\nWatch and listen to powerful testimonies, worship with the LoveWorld Singers and join our live broadcasts.\n\nOpen my invitation: ${link}\nOr enter my code *${code}* when you create your account.`;
  }
  return `Join me on Testimonies of Praise (TOP)! Watch and listen to powerful testimonies, worship with the LoveWorld Singers and join our live broadcasts.\n\nOpen my invitation: ${link}\nOr enter my code ${code} when you create your account.`;
}
