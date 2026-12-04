import { useEffect, useState } from 'react';
import { Apple, Check, Copy, Download, Globe, Smartphone, UserPlus } from 'lucide-react';
import { checkCode, landingState, normalizeCode, pendingReferral, STORE_LINKS, type CheckResult } from '../referral';
import { navigate } from '../router';
import { track } from '../api/analytics';
import './referral-landing.css';

/**
 * Public invitation landing page: https://testimoniesofpraiseapp.com/r/{code} (shown as /#/r/{code}).
 * Never waits for sign-in. Works without the app: the visitor copies the code and enters it when creating
 * their account, because a code cannot be relied on to survive an app-store install.
 */
export function ReferralLandingPage({ code: raw }: { code: string }) {
  const [result, setResult] = useState<CheckResult | null>(null);
  const [failed, setFailed] = useState(false);
  const [copied, setCopied] = useState(false);
  const valid = normalizeCode(raw);

  useEffect(() => {
    document.title = 'You’re invited · Testimonies of Praise';
    if (!valid) return;
    let alive = true;
    checkCode(valid)
      .then((r) => alive && setResult(r))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [valid]);

  const state = landingState(raw, result, failed);
  const checking = Boolean(valid) && !result && !failed;

  // Keep a usable code in this browser, so signing up on the website (or KingsChat) applies it automatically.
  useEffect(() => {
    if (!state.code || (state.kind !== 'valid' && state.kind !== 'unknown')) return;
    if (pendingReferral.read()?.code !== state.code) {
      pendingReferral.save(state.code, 'deep_link');
      track('referral_link_opened', { valid: true, where: 'website' });
    }
  }, [state.code, state.kind]);

  const copy = async () => {
    if (!state.code) return;
    try {
      await navigator.clipboard.writeText(state.code);
    } catch {
      // Older browsers: select-and-copy fallback.
      const ta = document.createElement('textarea');
      ta.value = state.code;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2200);
  };

  return (
    <div className="rl-page">
      <main className="rl-main">
        <header className="rl-brand">
          <img className="rl-logo" src="/logo.png" alt="" width={84} height={84} />
          <p className="rl-brand-name">TESTIMONIES OF PRAISE</p>
        </header>

        <section className={`rl-card rl-card--${checking ? 'checking' : state.kind}`} aria-live="polite">
          <p className="rl-eyebrow">{state.kind === 'valid' || checking ? 'YOU’RE INVITED' : 'INVITATION'}</p>
          <h1 className="rl-title">{state.kind === 'valid' || checking ? 'A friend invited you to TOP' : state.kind === 'paused' ? 'Invitations are paused' : state.kind === 'unknown' ? 'Your invitation' : 'This invitation can’t be used'}</h1>
          <p className="rl-copy">{checking ? 'Checking your invitation…' : state.message}</p>

          {state.code && state.kind !== 'invalid' ? (
            <div className="rl-code-row">
              <span className="rl-code" aria-label={`Invitation code ${state.code.split('').join(' ')}`}>{state.code}</span>
              <button type="button" className="rl-copy-btn" onClick={() => void copy()} aria-label="Copy invitation code">
                {copied ? <Check size={18} aria-hidden="true" /> : <Copy size={18} aria-hidden="true" />}
                <span>{copied ? 'Copied' : 'Copy code'}</span>
              </button>
            </div>
          ) : null}
        </section>

        <section className="rl-steps" aria-labelledby="rl-how">
          <h2 id="rl-how" className="rl-h2">How to join</h2>
          <ol>
            <li>
              <b>Install the app</b> on your phone, or <b>join on the website</b> below.
            </li>
            <li>
              <b>Create your account.</b> On the sign-up form, enter {state.code && state.kind !== 'invalid' ? 'the code above' : 'your friend’s current code'} in <i>Invitation code (optional)</i>. Signing in with KingsChat? Tap <i>Have an invitation code?</i> on the welcome screen first.
            </li>
            <li>
              <b>Verify your email.</b> Your invitation is applied once your new account is set up. On this website the code is filled in for you.
            </li>
          </ol>
          <p className="rl-fine">Invitations only apply to new accounts, within a few days of joining. Badges are recognition only: there are no cash rewards.</p>
        </section>

        <section className="rl-stores" aria-label="Get the app">
          <a className="rl-btn rl-btn--primary" href={STORE_LINKS.android} target="_blank" rel="noopener noreferrer">
            <Download size={20} aria-hidden="true" />
            <span>Android · {STORE_LINKS.androidLabel}</span>
          </a>
          {STORE_LINKS.ios ? (
            <a className="rl-btn rl-btn--secondary" href={STORE_LINKS.ios} target="_blank" rel="noopener noreferrer">
              <Apple size={20} aria-hidden="true" />
              <span>iPhone · App Store</span>
            </a>
          ) : (
            <p className="rl-note">
              <Smartphone size={16} aria-hidden="true" /> On iPhone? You can watch and listen on the website for now.
            </p>
          )}
          {state.code && state.kind !== 'invalid' ? (
            <button type="button" className="rl-btn rl-btn--secondary" onClick={() => navigate({ name: 'signup' })}>
              <UserPlus size={18} aria-hidden="true" />
              <span>Join on the website</span>
            </button>
          ) : null}
          <a className="rl-btn rl-btn--ghost" href="/#/">
            <Globe size={18} aria-hidden="true" />
            <span>Continue on the website</span>
          </a>
        </section>
      </main>
    </div>
  );
}
