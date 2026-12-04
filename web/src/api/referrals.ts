import { auth } from './firebase';
import { AUTH_API_BASE } from './authService';

/**
 * Website client for the referral endpoints on the Worker (top-admin/worker/src/referrals). The signed-in
 * user's Firebase ID token identifies the caller; the server never takes identity, counts or badges from here.
 */
export interface ReferralBadge {
  id: string;
  name: string;
  description: string;
  threshold: number;
  icon: string;
  unlocked: boolean;
  awardedAt: number | null;
  retired?: boolean;
}
export interface ReferralDashboard {
  program: { enabled: boolean; eligibilityDays: number };
  code: string | null;
  link: string | null;
  status: 'active' | 'disabled' | null;
  successfulReferrals: number;
  badgesEarned: number;
  badges: ReferralBadge[];
  nextBadge: { id: string; name: string; threshold: number; remaining: number; progress: number } | null;
  history: { qualifiedAt: number | null; attributionSource: 'deep_link' | 'manual_code' }[];
  invite: { status: 'referred'; qualifiedAt: number | null } | { status: 'open'; closesAt: number } | { status: 'closed'; reason: string };
  /** Parts the server couldn't read this time ('history', 'badges'); the rest of the dashboard is real. */
  unavailable?: string[];
}

export class ReferralApiError extends Error {
  constructor(message: string, public code: string, public reason: string) {
    super(message);
  }
}

async function call<T>(name: string, body: Record<string, unknown> = {}): Promise<T> {
  const user = auth.currentUser;
  if (!user) throw new ReferralApiError('Please sign in again.', 'unauthenticated', 'signed_out');
  const token = await user.getIdToken();
  let res: Response;
  try {
    res = await fetch(`${AUTH_API_BASE}/api/referrals/${name}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    throw new ReferralApiError('No connection. Check your internet and try again.', 'network', '');
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    throw new ReferralApiError(typeof data?.error === 'string' ? data.error : 'Something went wrong. Please try again.', typeof data?.code === 'string' ? data.code : 'unknown', typeof data?.reason === 'string' ? data.reason : '');
  }
  return data as T;
}

export const referralApi = {
  dashboard: () => call<ReferralDashboard>('getReferralDashboard'),
  claim: (code: string, source: 'deep_link' | 'manual_code') => call<{ status: 'qualified' | 'already_qualified'; referralCode: string }>('claimReferral', { code, source }),
};

const seenKey = (uid: string) => `top:referral:badges-seen:v1:${uid}`;
const hasCodeKey = (uid: string) => `top:referral:has-code:v1:${uid}`;
const ls = () => {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
};
/** The newest unlocked badge not yet celebrated in this browser (marks all unlocked ones as seen), or null. */
export function takeNewBadge(uid: string, badges: ReferralBadge[]): ReferralBadge | null {
  const unlocked = badges.filter((b) => b.unlocked);
  if (!unlocked.length) return null;
  let seen: string[] = [];
  try {
    seen = JSON.parse(ls()?.getItem(seenKey(uid)) || '[]');
  } catch {
    seen = [];
  }
  const fresh = unlocked.filter((b) => !seen.includes(b.id)).sort((a, b) => (b.awardedAt ?? 0) - (a.awardedAt ?? 0));
  try {
    ls()?.setItem(seenKey(uid), JSON.stringify(unlocked.map((b) => b.id)));
  } catch {
    /* storage unavailable */
  }
  return fresh[0] ?? null;
}
export const markHasCode = (uid: string) => {
  try {
    ls()?.setItem(hasCodeKey(uid), '1');
  } catch {
    /* storage unavailable */
  }
};
export const hasCode = (uid: string) => {
  try {
    return ls()?.getItem(hasCodeKey(uid)) === '1';
  } catch {
    return false;
  }
};
