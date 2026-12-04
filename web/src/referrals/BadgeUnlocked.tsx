import { useEffect } from 'react';
import type { ReferralBadge } from '../api/referrals';
import { BadgeArt } from './BadgeArt';

/** "Badge unlocked" announcement. Recognition only: badges have no monetary value. */
export function BadgeUnlocked({ badge, onClose, onView }: { badge: ReferralBadge | null; onClose: () => void; onView?: () => void }) {
  useEffect(() => {
    if (!badge) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [badge, onClose]);
  if (!badge) return null;
  return (
    <div className="rf-modal-scrim" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="rf-modal" role="dialog" aria-modal="true" aria-labelledby="rf-badge-title">
        <p className="rf-eyebrow">BADGE UNLOCKED</p>
        <BadgeArt icon={badge.icon} unlocked size={96} />
        <h2 id="rf-badge-title">{badge.name}</h2>
        {badge.description ? <p className="rf-muted">{badge.description}</p> : null}
        <p className="rf-fine">Thank you for sharing Testimonies of Praise.</p>
        <div className="rf-modal-actions">
          {onView ? (
            <button type="button" className="btn btn-gold btn-block" onClick={onView}>
              See my badges
            </button>
          ) : null}
          <button type="button" className={onView ? 'btn btn-block rf-ghost' : 'btn btn-gold btn-block'} onClick={onClose} autoFocus>
            {onView ? 'Close' : 'Amen!'}
          </button>
        </div>
      </div>
    </div>
  );
}
