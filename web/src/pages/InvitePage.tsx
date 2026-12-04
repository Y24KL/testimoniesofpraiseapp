import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Copy, Heart, KeyRound, Link as LinkIcon, MessageCircle, MessagesSquare, PauseCircle, Send, Share2, UserCheck, UserPlus, Award, AlertCircle } from 'lucide-react';
import { TopBar } from '../components/TopBar';
import { track } from '../api/analytics';
import { markHasCode, referralApi, takeNewBadge, type ReferralBadge, type ReferralDashboard } from '../api/referrals';
import { useAuth } from '../context/AuthContext';
import { invitationMessage, normalizeCode, onPendingChange, pendingReferral } from '../referral';
import { BadgeArt } from '../referrals/BadgeArt';
import { BadgeUnlocked } from '../referrals/BadgeUnlocked';
import './invite.css';

const day = (ms: number | null) => (ms ? new Date(ms).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '');

/**
 * Profile > Invite Friends on the website. Every number comes from the server (getReferralDashboard); nothing is
 * estimated. Invitees appear only as a date and how they joined.
 */
export function InvitePage({ onBack }: { onBack: () => void }) {
  const { user } = useAuth();
  const [data, setData] = useState<ReferralDashboard | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [badge, setBadge] = useState<ReferralBadge | null>(null);
  const [entry, setEntry] = useState<string | null>(null);
  const [entryError, setEntryError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const d = await referralApi.dashboard();
      setData(d);
      setError(null);
      if (user && d.code) {
        markHasCode(user.uid);
        const fresh = takeNewBadge(user.uid, d.badges);
        if (fresh) setBadge(fresh);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'We couldn’t load your invitations.');
    }
  }, [user]);

  useEffect(() => {
    void load();
  }, [load]);
  // Reload after a code entered here has been applied (or dropped) by the coordinator.
  useEffect(() => onPendingChange((p) => (p ? undefined : void setTimeout(() => void load(), 1200))), [load]);

  const flash = (text: string) => {
    setNotice(text);
    setTimeout(() => setNotice((n) => (n === text ? null : n)), 2500);
  };

  const copy = async (value: string | null, label: string) => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      flash(`${label} copied`);
    } catch {
      flash('Copy didn’t work here. Select the text and copy it instead.');
    }
  };

  const share = async (channel: 'share_sheet' | 'whatsapp' | 'telegram' | 'kingschat') => {
    if (!data?.code || !data.link) return;
    const message = invitationMessage(data.code, data.link, channel === 'whatsapp' ? 'whatsapp' : 'plain');
    if (channel === 'whatsapp') {
      window.open(`https://wa.me/?text=${encodeURIComponent(message)}`, '_blank', 'noopener');
      track('referral_link_shared', { channel });
      return;
    }
    if (channel === 'telegram') {
      window.open(`https://t.me/share/url?url=${encodeURIComponent(data.link)}&text=${encodeURIComponent(invitationMessage(data.code, data.link).replace(`\nOpen my invitation: ${data.link}`, ''))}`, '_blank', 'noopener');
      track('referral_link_shared', { channel });
      return;
    }
    // KingsChat has no web share link: use the device share sheet, or copy the message to paste into KingsChat.
    if (navigator.share) {
      try {
        await navigator.share({ title: 'Join me on Testimonies of Praise', text: message });
        track('referral_link_shared', { channel });
        return;
      } catch (e) {
        if ((e as DOMException)?.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(message);
      flash(channel === 'kingschat' ? 'Invitation copied: paste it into KingsChat' : 'Invitation copied: paste it anywhere');
      track('referral_link_shared', { channel: `${channel}_copy` });
    } catch {
      flash('Sharing isn’t available here. Copy the link instead.');
    }
  };

  const saveCode = () => {
    const code = normalizeCode(entry ?? '');
    if (!code) return setEntryError('Codes look like TOP-7K9M2QX. Check it and try again.');
    const pending = pendingReferral.read();
    const source = pending?.code === code ? pending.source : 'manual_code';
    pendingReferral.save(code, source);
    track('referral_code_applied', { source, where: 'dashboard' });
    setEntry(null);
    setEntryError(null);
  };

  const canShare = Boolean(data?.code && data.program.enabled && data.status !== 'disabled');
  const unlocked = data ? data.badges.filter((b) => b.unlocked).length : 0;

  return (
    <div className="rf-shell">
      <TopBar title="Invite Friends" onBack={onBack} />
      <main className="rf-page">
        {error && !data ? (
          <div className="rf-card rf-error" role="alert">
            <AlertCircle size={20} aria-hidden="true" />
            <div>
              <b>We couldn’t load your invitations</b>
              <p className="rf-muted">{error}</p>
            </div>
            <button type="button" className="btn" onClick={() => void load()}>Try again</button>
          </div>
        ) : !data ? (
          <div className="rf-skeleton" aria-busy="true" aria-label="Loading">
            <span />
            <span />
          </div>
        ) : (
          <>
            {!data.program.enabled ? (
              <div className="rf-banner" role="status">
                <PauseCircle size={18} aria-hidden="true" /> Invitations are paused at the moment. Your code and badges are safe.
              </div>
            ) : null}
            {data.status === 'disabled' ? (
              <div className="rf-banner" role="status">
                <AlertCircle size={18} aria-hidden="true" /> Your invitation code has been switched off. Contact us through Feedback if you think this is a mistake.
              </div>
            ) : null}

            <section className="rf-hero">
              <p className="rf-eyebrow">YOUR INVITATION CODE</p>
              {data.code ? (
                <>
                  <p className="rf-code" aria-label={`Your code is ${data.code.split('').join(' ')}`}>{data.code}</p>
                  <p className="rf-link">{data.link}</p>
                  <div className="rf-row">
                    <button type="button" className="btn rf-outline" onClick={() => void copy(data.code, 'Code')}>
                      <Copy size={16} aria-hidden="true" /> Copy code
                    </button>
                    <button type="button" className="btn rf-outline" onClick={() => void copy(data.link, 'Link')}>
                      <LinkIcon size={16} aria-hidden="true" /> Copy link
                    </button>
                  </div>
                </>
              ) : (
                <p className="rf-muted">Your code will appear here when invitations resume.</p>
              )}
            </section>
            {notice ? <p className="rf-toast" role="status">{notice}</p> : null}

            {canShare ? (
              <section className="rf-share" aria-label="Share your invitation">
                <button type="button" className="btn btn-gold btn-block" onClick={() => void share('share_sheet')}>
                  <Share2 size={18} aria-hidden="true" /> Share invitation
                </button>
                <div className="rf-row">
                  <button type="button" className="btn rf-ghost" onClick={() => void share('whatsapp')}>
                    <MessageCircle size={16} aria-hidden="true" /> WhatsApp
                  </button>
                  <button type="button" className="btn rf-ghost" onClick={() => void share('kingschat')}>
                    <MessagesSquare size={16} aria-hidden="true" /> KingsChat
                  </button>
                  <button type="button" className="btn rf-ghost" onClick={() => void share('telegram')}>
                    <Send size={16} aria-hidden="true" /> Telegram
                  </button>
                </div>
              </section>
            ) : null}

            <section className="rf-stats">
              <div className="rf-stat">
                <b>{data.successfulReferrals.toLocaleString()}</b>
                <span>Friends joined</span>
              </div>
              <div className="rf-stat gold">
                <b>{unlocked}</b>
                <span>Badges earned</span>
              </div>
            </section>

            {data.nextBadge ? (
              <section className="rf-card">
                <p className="rf-eyebrow sm">NEXT ACHIEVEMENT</p>
                <h3>{data.nextBadge.name}</h3>
                <div className="rf-track" role="progressbar" aria-valuemin={0} aria-valuemax={data.nextBadge.threshold} aria-valuenow={data.successfulReferrals} aria-label={`Progress to ${data.nextBadge.name}`}>
                  <i style={{ width: `${Math.round(data.nextBadge.progress * 100)}%` }} />
                </div>
                <p className="rf-muted">
                  {data.successfulReferrals} of {data.nextBadge.threshold} · {data.nextBadge.remaining} more {data.nextBadge.remaining === 1 ? 'friend' : 'friends'} to go
                </p>
              </section>
            ) : unlocked > 0 ? (
              <section className="rf-card">
                <h3>Every badge unlocked. Thank you!</h3>
              </section>
            ) : null}

            <section>
              <h2 className="rf-h2">Achievements</h2>
              <div className="rf-badges">
                {data.badges.map((b) => (
                  <div key={b.id} className={`rf-badge${b.unlocked ? ' on' : ''}`}>
                    <BadgeArt icon={b.icon} unlocked={b.unlocked} />
                    <b>{b.name}</b>
                    <span className="rf-badge-meta">{b.unlocked ? `Unlocked ${day(b.awardedAt)}` : `${b.threshold} ${b.threshold === 1 ? 'referral' : 'referrals'}`}</span>
                    {b.description ? <span className="rf-fine">{b.description}</span> : null}
                  </div>
                ))}
              </div>
              <p className="rf-fine">Badges celebrate sharing TOP. They have no cash value and can’t be exchanged or redeemed.</p>
            </section>

            <section>
              <h2 className="rf-h2">Your invitations</h2>
              {data.unavailable?.includes('history') ? (
                <div className="rf-card">
                  <p className="rf-muted">Your invitation history is still being prepared. Please check back in a few minutes.</p>
                </div>
              ) : data.history.length === 0 ? (
                <div className="rf-card">
                  <h3>How it works</h3>
                  <ol className="rf-steps">
                    <li><Share2 size={18} aria-hidden="true" /> Share your link or code with a friend.</li>
                    <li><UserPlus size={18} aria-hidden="true" /> They create a TOP account and enter your code (or open your link first).</li>
                    <li><Award size={18} aria-hidden="true" /> Once their account is verified, it counts here and unlocks badges.</li>
                  </ol>
                  {canShare ? (
                    <button type="button" className="btn btn-gold btn-block" onClick={() => void share('share_sheet')}>
                      <Share2 size={18} aria-hidden="true" /> Invite your first friend
                    </button>
                  ) : null}
                </div>
              ) : (
                <ul className="rf-card rf-history">
                  {data.history.map((h, i) => (
                    <li key={`${h.qualifiedAt}-${i}`}>
                      <UserCheck size={22} aria-hidden="true" />
                      <div>
                        <b>A new member joined</b>
                        <span className="rf-muted">{day(h.qualifiedAt)} · {h.attributionSource === 'deep_link' ? 'opened your link' : 'entered your code'}</span>
                      </div>
                      <CheckCircle2 size={18} className="rf-ok" aria-hidden="true" />
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {data.invite.status === 'open' ? (
              <section className="rf-card">
                <h3>Were you invited?</h3>
                <p className="rf-muted">If a TOP member invited you, enter their code before {day(data.invite.closesAt)}.</p>
                {entry === null ? (
                  <button type="button" className="btn rf-ghost" onClick={() => setEntry(pendingReferral.read()?.code ?? '')}>
                    <KeyRound size={16} aria-hidden="true" /> Enter an invitation code
                  </button>
                ) : (
                  <form className="rf-entry" onSubmit={(e) => { e.preventDefault(); saveCode(); }}>
                    <input value={entry} onChange={(e) => { setEntry(e.target.value.toUpperCase()); setEntryError(null); }} placeholder="TOP-7K9M2QX" maxLength={14} aria-label="Invitation code" autoFocus aria-invalid={Boolean(entryError)} />
                    <button type="submit" className="btn btn-gold">Apply</button>
                    {entryError ? <p className="rf-err" role="alert">{entryError}</p> : null}
                  </form>
                )}
              </section>
            ) : data.invite.status === 'referred' ? (
              <section className="rf-card rf-inline">
                <Heart size={18} aria-hidden="true" /> You joined TOP through a member’s invitation.
              </section>
            ) : null}
          </>
        )}
      </main>
      <BadgeUnlocked badge={badge} onClose={() => setBadge(null)} />
    </div>
  );
}
