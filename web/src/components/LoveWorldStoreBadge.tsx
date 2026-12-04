import { STORE_LINKS } from '../referral';
import './lw-store-badge.css';

/**
 * "Get it on LoveWorld AppStore" badge: the store's own logo and colours (navy #00192F, blue #0071E3 → #34AADC),
 * laid out like the standard app-store badges. Opens TOP's listing on the LoveWorld AppStore in a new tab.
 */
export function LoveWorldStoreBadge({ href = STORE_LINKS.android, className = '' }: { href?: string; className?: string }) {
  return (
    <a className={`lw-badge ${className}`.trim()} href={href} target="_blank" rel="noopener noreferrer" aria-label="Get it on the LoveWorld AppStore">
      <img className="lw-badge-logo" src="/lwappstore-logo.png" alt="" width={44} height={44} />
      <span className="lw-badge-text" aria-hidden="true">
        <span className="lw-badge-small">GET IT ON</span>
        <span className="lw-badge-name">LoveWorld AppStore</span>
      </span>
    </a>
  );
}
