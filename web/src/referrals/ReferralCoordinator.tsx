import { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle, Info, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { hasCode, markHasCode, referralApi, ReferralApiError, takeNewBadge, type ReferralBadge } from '../api/referrals';
import { claimOutcome, onPendingChange, pendingReferral, readyToClaim } from '../referral';
import { BadgeUnlocked } from './BadgeUnlocked';

let claimInFlight = false;

/**
 * Website counterpart of the app's ReferralCoordinator:
 *  - applies the pending invitation once the person is signed in, verified (email code) and has finished the
 *    profile form; KingsChat sign-ins are applied straight after sign-in. The server re-checks everything.
 *  - once per visit, for members who have a code, celebrates newly earned badges.
 * Failures never block anything: a bad code is dropped with a short explanation.
 */
export function ReferralCoordinator({ onOpenInvite }: { onOpenInvite: () => void }) {
  const { user, sessionVerified, profileChecked, needsProfile } = useAuth();
  const canClaim = readyToClaim({ signedIn: !!user, sessionVerified, profileChecked, needsProfile });
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [badge, setBadge] = useState<ReferralBadge | null>(null);
  const checkedFor = useRef<string | null>(null);

  const attempt = useCallback(async () => {
    if (claimInFlight) return;
    claimInFlight = true;
    try {
      const pending = pendingReferral.read();
      if (!pending) return;
      let result = null;
      let error: ReferralApiError | null = null;
      try {
        result = await referralApi.claim(pending.code, pending.source);
      } catch (e) {
        error = e instanceof ReferralApiError ? e : new ReferralApiError('Something went wrong.', 'unknown', '');
      }
      const outcome = claimOutcome(result, error);
      if (outcome.clear) pendingReferral.clear();
      if (outcome.kind === 'qualified') setNotice({ ok: true, text: outcome.message });
      else if (outcome.kind === 'rejected') setNotice({ ok: false, text: outcome.message });
    } finally {
      claimInFlight = false;
    }
  }, []);

  useEffect(() => {
    if (canClaim) void attempt();
  }, [canClaim, user?.uid, attempt]);
  useEffect(() => onPendingChange((p) => (p && canClaim ? void attempt() : undefined)), [canClaim, attempt]);

  useEffect(() => {
    const uid = user?.uid;
    if (!canClaim || !uid || checkedFor.current === uid || !hasCode(uid)) return;
    checkedFor.current = uid;
    referralApi
      .dashboard()
      .then((d) => {
        if (d.code) markHasCode(uid);
        const fresh = takeNewBadge(uid, d.badges);
        if (fresh) setBadge(fresh);
      })
      .catch(() => undefined);
  }, [canClaim, user?.uid]);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 9000);
    return () => clearTimeout(t);
  }, [notice]);

  return (
    <>
      {notice ? (
        <div className={`rf-notice${notice.ok ? ' ok' : ''}`} role="status" aria-live="polite">
          {notice.ok ? <CheckCircle size={18} aria-hidden="true" /> : <Info size={18} aria-hidden="true" />}
          <span>{notice.text}</span>
          <button type="button" className="icon-btn" aria-label="Dismiss" onClick={() => setNotice(null)}>
            <X size={16} />
          </button>
        </div>
      ) : null}
      <BadgeUnlocked
        badge={badge}
        onClose={() => setBadge(null)}
        onView={() => {
          setBadge(null);
          onOpenInvite();
        }}
      />
    </>
  );
}
