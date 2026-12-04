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
