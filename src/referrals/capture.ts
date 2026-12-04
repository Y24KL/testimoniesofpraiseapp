import { parseReferralUrl } from './code';
import type { PendingStore } from './pendingStore';

/**
 * Catches invitation links before React Navigation sees them. Navigation drops links that arrive while
 * signed out (the app screens aren't mounted), so the code is saved first, whatever the sign-in state:
 *   - signed out: it waits through sign-up/sign-in, the email code, the profile form and KingsChat
 *   - signed in:  saving it notifies the attribution service, which tries to apply it straight away
 * Each URL is handled once per app session, so a cold-start link that is read twice is saved and
 * counted (referral_link_opened) only once.
 */
export type CaptureResult = 'captured' | 'invalid' | 'duplicate' | 'not_referral';

export function createReferralCapture(store: PendingStore, track: (event: string, params?: Record<string, string | number | boolean>) => void) {
  const handled = new Set<string>();
  return async function capture(url: string | null | undefined): Promise<CaptureResult> {
    if (!url) return 'not_referral';
    const parsed = parseReferralUrl(url);
    if (!parsed) return 'not_referral';
    if (handled.has(url)) return 'duplicate';
    handled.add(url);
    if (!parsed.code) {
      track('referral_link_opened', { valid: false });
      return 'invalid';
    }
    await store.save(parsed.code, 'deep_link');
    track('referral_link_opened', { valid: true });
    return 'captured';
  };
}

/** Whether a pending invitation may be sent to the server now: signed in and past every onboarding gate. */
export function readyToClaim(s: { signedIn: boolean; sessionVerified: boolean; profileChecked: boolean; needsProfile: boolean }): boolean {
  return s.signedIn && s.sessionVerified && s.profileChecked && !s.needsProfile;
}
