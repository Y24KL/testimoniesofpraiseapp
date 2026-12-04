import { collection, getDocs, limit, orderBy, query, type Timestamp } from 'firebase/firestore';
import { auth, db } from './firebase';

/**
 * Admin access to the Referral & Recognition Programme. Every change goes through the Worker
 * (top-admin/worker/src/referrals), which checks admins/{uid} itself, validates the change and writes the
 * audit log. The Firestore rules let the portal read the audit log directly; nothing here writes Firestore.
 */
const WORKER_URL = (import.meta.env.VITE_WORKER_URL || import.meta.env.VITE_PUSH_URL || 'https://top-push-relay.gtrusouth116.workers.dev').replace(/\/$/, '');

async function call<T>(name: string, body: Record<string, unknown> = {}): Promise<T> {
  const token = await auth.currentUser?.getIdToken();
  if (!token) throw new Error('You are signed out.');
  let res: Response;
  try {
    res = await fetch(`${WORKER_URL}/api/referrals/${name}`, { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  } catch {
    throw new Error('Could not reach the server. Check your connection.');
  }
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(j.error ?? `Request failed (${res.status}).`);
  return j as T;
}

export interface BadgeDef { id: string; name: string; description: string; threshold: number; icon: string }
export interface Program { enabled: boolean; eligibilityDays: number; badges: BadgeDef[] }
export interface Metrics {
  totals: { totalReferrals: number; activeReferrers: number; badgesAwarded: number; codesIssued: number };
  trend: { days: number; points: { day: string; count: number }[]; truncated: boolean };
  topReferrers: { uid: string; referralCode: string; successfulReferrals: number; badgesEarned: number; status: string }[];
  program: Program;
}
export interface ReferralRow {
  id: string;
  referrerUid: string;
  referredUid: string;
  referralCode: string;
  attributionSource: 'deep_link' | 'manual_code';
  status: string;
  qualifiedAt: number | null;
  createdAt: number | null;
}
export interface ListFilter { referrerUid?: string; referredUid?: string; referralCode?: string; attributionSource?: string }
export interface Cursor { qualifiedAt: number; id: string }
export interface AuditEntry { id: string; adminUid: string; action: string; target: string; reason: string; details: Record<string, unknown>; createdAt: Date | null }

export const BADGE_ICONS = ['mail-open', 'megaphone', 'star', 'people', 'trophy', 'ribbon', 'heart', 'sparkles', 'medal', 'flame'];

export const referralAdmin = {
  metrics: (days = 30) => call<Metrics>('adminGetReferralMetrics', { days }),
  list: (filter: ListFilter, cursor: Cursor | null, max = 50) => call<{ rows: ReferralRow[]; nextCursor: Cursor | null }>('adminListReferrals', { ...filter, cursor, limit: max }),
  manageCode: (code: string, action: 'deactivate' | 'reactivate' | 'reissue', reason: string) => call<{ code: string; changed: boolean; replacedBy?: string }>('adminManageReferralCode', { code, action, reason }),
  manageProgram: (patch: Partial<Program> & { reason: string }) => call<{ program: Program; changed: string[] }>('adminManageReferralProgram', patch),
};

/** The newest audit entries (admins may read referralAuditLog under the Firestore rules). */
export async function loadAuditLog(max = 100): Promise<AuditEntry[]> {
  const snap = await getDocs(query(collection(db, 'referralAuditLog'), orderBy('createdAt', 'desc'), limit(max)));
  return snap.docs.map((d) => {
    const x = d.data();
    return { id: d.id, adminUid: String(x.adminUid ?? ''), action: String(x.action ?? ''), target: String(x.target ?? ''), reason: String(x.reason ?? ''), details: (x.details ?? {}) as Record<string, unknown>, createdAt: (x.createdAt as Timestamp | undefined)?.toDate?.() ?? null };
  });
}

/** Every record matching the filter, page by page (capped), for CSV export. */
export async function fetchAllReferrals(filter: ListFilter, cap = 10000): Promise<{ rows: ReferralRow[]; capped: boolean }> {
  const rows: ReferralRow[] = [];
  let cursor: Cursor | null = null;
  do {
    const page = await referralAdmin.list(filter, cursor, 200);
    rows.push(...page.rows);
    cursor = page.nextCursor;
  } while (cursor && rows.length < cap);
  return { rows: rows.slice(0, cap), capped: Boolean(cursor) };
}

const csvCell = (v: unknown) => {
  const s = v === null || v === undefined ? '' : String(v);
  // Quote everything; neutralise spreadsheet formulas (=, +, -, @) in user-influenced text.
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
};

export function referralsCsv(rows: ReferralRow[]): string {
  const head = ['Referral ID', 'Referrer UID', 'New member UID', 'Referral code', 'Attribution source', 'Status', 'Qualified at (UTC)'];
  const lines = rows.map((r) => [r.id, r.referrerUid, r.referredUid, r.referralCode, r.attributionSource, r.status, r.qualifiedAt ? new Date(r.qualifiedAt).toISOString() : ''].map(csvCell).join(','));
  return [head.map(csvCell).join(','), ...lines].join('\r\n');
}

export function downloadCsv(text: string, filename: string) {
  const blob = new Blob(['﻿', text], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
