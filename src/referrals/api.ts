import { auth } from '@/api/firebase';
import { CONFIG } from '@/constants/config';

/**
 * Calls to the referral endpoints on the Worker (top-admin/worker/src/referrals). The signed-in user's
 * Firebase ID token identifies the caller; the server never takes identity, counts or badges from here.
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

export interface ClaimResult {
  status: 'qualified' | 'already_qualified';
  referralCode: string;
}

export class ReferralApiError extends Error {
  constructor(
    message: string,
    /** HttpsError-style code from the server, or "network" when the server could not be reached. */
    public code: string,
    /** Stable reason (e.g. "outside_window"); empty when unknown. */
    public reason: string,
  ) {
    super(message);
  }
}

const TIMEOUT_MS = 15000;

async function call<T>(name: string, body: Record<string, unknown> = {}): Promise<T> {
  const user = auth.currentUser;
  if (!user) throw new ReferralApiError('Please sign in again.', 'unauthenticated', 'signed_out');
  const token = await user.getIdToken();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  let res: Response;
  try {
    res = await fetch(`${CONFIG.authApiUrl}/api/referrals/${name}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
  } catch {
    throw new ReferralApiError('No connection. Check your internet and try again.', 'network', '');
  } finally {
    clearTimeout(timer);
  }
  let data: any = null;
  try {
    data = await res.json();
  } catch {
    /* handled below */
  }
  if (!res.ok) {
    throw new ReferralApiError(
      typeof data?.error === 'string' ? data.error : 'Something went wrong. Please try again.',
      typeof data?.code === 'string' ? data.code : res.status >= 500 ? 'unavailable' : 'unknown',
      typeof data?.reason === 'string' ? data.reason : '',
    );
  }
  return data as T;
}

export const referralApi = {
  dashboard: () => call<ReferralDashboard>('getReferralDashboard'),
  claim: (code: string, source: 'deep_link' | 'manual_code') => call<ClaimResult>('claimReferral', { code, source }),
};
