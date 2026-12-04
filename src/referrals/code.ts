/**
 * Referral codes and links, shared by the attribution service, the registration form and the dashboard.
 * The same normalisation runs on the server (top-admin/worker/src/referrals/config.js); the server is the
 * only judge of whether a code is real and usable.
 */

/** 31 characters, no 0/O or 1/I/L (matches the Worker). */
export const CODE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
const CODE_PATTERN = new RegExp(`^TOP-[${CODE_ALPHABET}]{7}$`);

/** Canonical invitation links: https://testimoniesofpraiseapp.com/r/TOP-XXXXXXX */
export const REFERRAL_HOSTS = ['testimoniesofpraiseapp.com', 'www.testimoniesofpraiseapp.com'];

/** "top 7k9m2qx" → "TOP-7K9M2QX"; null when it cannot be a TOP code. */
export function normalizeReferralCode(input: unknown): string | null {
  if (typeof input !== 'string') return null;
  const s = input.trim().toUpperCase().replace(/[\s_]+/g, '');
  if (s.length > 20) return null;
  const m = s.match(/^TOP-?([A-Z0-9]{7})$/);
  if (!m) return null;
  const code = `TOP-${m[1]}`;
  return CODE_PATTERN.test(code) ? code : null;
}

/**
 * The code carried by an invitation link, or null when the URL is not an invitation. Accepts:
 *   https://testimoniesofpraiseapp.com/r/TOP-XXXXXXX   (app link / universal link)
 *   https://testimoniesofpraiseapp.com/#/r/TOP-XXXXXXX (website hash route)
 *   testimoniesofpraise://r/TOP-XXXXXXX               (custom scheme)
 *   any of the above with ?ref=TOP-XXXXXXX
 * A link that looks like an invitation but carries a malformed code returns { code: null, invalid: true }.
 */
export function parseReferralUrl(url: string): { code: string | null; invalid: boolean } | null {
  if (typeof url !== 'string' || !url) return null;
  let path = '';
  let query = '';
  const scheme = url.match(/^testimoniesofpraise:\/\/(.*)$/i);
  if (scheme) {
    const rest = scheme[1];
    const q = rest.indexOf('?');
    path = `/${q >= 0 ? rest.slice(0, q) : rest}`;
    query = q >= 0 ? rest.slice(q + 1) : '';
  } else {
    const m = url.match(/^https?:\/\/([^/?#]+)([^?#]*)(\?[^#]*)?(#.*)?$/i);
    if (!m || !REFERRAL_HOSTS.includes(m[1].toLowerCase())) return null;
    path = m[2] || '/';
    query = (m[3] || '').slice(1);
    const hash = (m[4] || '').replace(/^#\/?/, '/');
    if (hash.startsWith('/r/')) path = hash.split('?')[0];
  }
  const fromPath = path.match(/^\/+r\/+([^/]*)\/?$/i);
  const fromQuery = query.split('&').map((kv) => kv.split('=')).find(([k]) => k === 'ref' || k === 'referral');
  if (!fromPath && !fromQuery) return null;
  let raw = fromPath ? fromPath[1] : fromQuery?.[1] ?? '';
  try {
    raw = decodeURIComponent(raw);
  } catch {
    /* keep raw */
  }
  const code = normalizeReferralCode(raw);
  return { code, invalid: !code };
}

export function referralLink(code: string, base = 'https://testimoniesofpraiseapp.com'): string {
  return `${base.replace(/\/+$/, '')}/r/${code}`;
}

/** Invitation text. WhatsApp understands *bold*; KingsChat and others get plain text. */
export function invitationMessage(code: string, link: string, channel: 'whatsapp' | 'kingschat' | 'default' = 'default'): string {
  if (channel === 'whatsapp') {
    return `🙌 Join me on *Testimonies of Praise* (TOP)!\n\nWatch and listen to powerful testimonies, worship with the LoveWorld Singers and join our live broadcasts.\n\nOpen my invitation: ${link}\nOr enter my code *${code}* when you create your account.`;
  }
  return `Join me on Testimonies of Praise (TOP)! Watch and listen to powerful testimonies, worship with the LoveWorld Singers and join our live broadcasts.\n\nOpen my invitation: ${link}\nOr enter my code ${code} when you create your account.`;
}
