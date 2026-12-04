/**
 * Referral programme configuration (settings/referralProgram) and referral-code format.
 *
 * The configuration is server-managed: the Admin Portal changes it only through the Worker
 * (adminManageReferralProgram), which validates it and writes an audit record. The app reads the badge
 * definitions from the dashboard response, so new badges need no app update. There are no cash rewards,
 * points or anything redeemable: badges are recognition only.
 */

export const PROGRAM_PATH = { col: 'settings', id: 'referralProgram' };

/** Icons the app knows how to draw (Ionicons names). Anything else falls back to "ribbon". */
export const BADGE_ICONS = ['mail-open', 'megaphone', 'star', 'people', 'trophy', 'ribbon', 'heart', 'sparkles', 'medal', 'flame'];

export const DEFAULT_BADGES = [
  { id: 'first_invitation', name: 'First Invitation', description: 'Your first friend joined TOP through your invitation.', threshold: 1, icon: 'mail-open' },
  { id: 'good_news_messenger', name: 'Good News Messenger', description: 'Five people joined TOP through your invitations.', threshold: 5, icon: 'megaphone' },
  { id: 'praise_ambassador', name: 'Praise Ambassador', description: 'Ten people joined TOP through your invitations.', threshold: 10, icon: 'star' },
  { id: 'community_builder', name: 'Community Builder', description: 'Twenty-five people joined TOP through your invitations.', threshold: 25, icon: 'people' },
  { id: 'top_champion', name: 'TOP Champion', description: 'Fifty people joined TOP through your invitations.', threshold: 50, icon: 'trophy' },
];

export const DEFAULT_PROGRAM = { enabled: true, eligibilityDays: 7, badges: DEFAULT_BADGES };

export const LIMITS = { badges: 20, badgeName: 40, badgeDescription: 160, maxThreshold: 100000, minDays: 1, maxDays: 30, reason: 300 };

const BADGE_ID = /^[a-z][a-z0-9_]{1,39}$/;
const CONTROL = /[\u0000-\u001f\u007f]/;

export class ReferralError extends Error {
  /**
   * code: an HttpsError-style code (invalid-argument, not-found, failed-precondition, already-exists,
   * permission-denied, unauthenticated, aborted, unavailable). reason: a stable machine-readable detail the
   * app uses to decide what to tell the person and whether to keep the pending code.
   */
  constructor(code, reason, message) {
    super(message);
    this.code = code;
    this.reason = reason;
  }
}

export const STATUS_BY_CODE = {
  'invalid-argument': 400,
  unauthenticated: 401,
  'permission-denied': 403,
  'not-found': 404,
  'already-exists': 409,
  aborted: 409,
  'failed-precondition': 412,
  'resource-exhausted': 429,
  unavailable: 503,
};

/** The stored programme, with defaults for anything missing or malformed. Never throws. */
export function programFrom(raw) {
  const r = raw && typeof raw === 'object' ? raw : {};
  let badges = DEFAULT_BADGES;
  if (Array.isArray(r.badges)) {
    try {
      badges = validateBadges(r.badges);
    } catch {
      badges = DEFAULT_BADGES;
    }
  }
  const days = Number(r.eligibilityDays);
  return {
    enabled: r.enabled !== false,
    eligibilityDays: Number.isInteger(days) && days >= LIMITS.minDays && days <= LIMITS.maxDays ? days : DEFAULT_PROGRAM.eligibilityDays,
    badges,
  };
}

const cleanText = (v, max, label, required = true) => {
  if (v === undefined || v === null || v === '') {
    if (required) throw new ReferralError('invalid-argument', 'invalid_badge', `${label} is required.`);
    return '';
  }
  if (typeof v !== 'string') throw new ReferralError('invalid-argument', 'invalid_badge', `${label} must be text.`);
  const s = v.trim();
  if (required && !s) throw new ReferralError('invalid-argument', 'invalid_badge', `${label} is required.`);
  if (s.length > max || CONTROL.test(s)) throw new ReferralError('invalid-argument', 'invalid_badge', `${label} is too long or has invalid characters.`);
  return s;
};

/** Validates admin-supplied badge definitions. Sorted by threshold; ids and thresholds must be unique. */
export function validateBadges(list) {
  if (!Array.isArray(list) || list.length === 0 || list.length > LIMITS.badges) {
    throw new ReferralError('invalid-argument', 'invalid_badge', `Give between 1 and ${LIMITS.badges} badges.`);
  }
  const out = list.map((b) => {
    if (!b || typeof b !== 'object') throw new ReferralError('invalid-argument', 'invalid_badge', 'Each badge needs an id, name and threshold.');
    if (typeof b.id !== 'string' || !BADGE_ID.test(b.id)) throw new ReferralError('invalid-argument', 'invalid_badge', 'Badge ids use lowercase letters, digits and _ (2–40 characters).');
    const threshold = Number(b.threshold);
    if (!Number.isInteger(threshold) || threshold < 1 || threshold > LIMITS.maxThreshold) {
      throw new ReferralError('invalid-argument', 'invalid_badge', `“${b.id}” needs a whole-number threshold from 1 to ${LIMITS.maxThreshold}.`);
    }
    return {
      id: b.id,
      name: cleanText(b.name, LIMITS.badgeName, 'Badge name'),
      description: cleanText(b.description, LIMITS.badgeDescription, 'Badge description', false),
      threshold,
      icon: BADGE_ICONS.includes(b.icon) ? b.icon : 'ribbon',
    };
  });
  if (new Set(out.map((b) => b.id)).size !== out.length) throw new ReferralError('invalid-argument', 'invalid_badge', 'Badge ids must be unique.');
  if (new Set(out.map((b) => b.threshold)).size !== out.length) throw new ReferralError('invalid-argument', 'invalid_badge', 'Two badges cannot share a threshold.');
  return out.sort((a, b) => a.threshold - b.threshold);
}

// ---------------------------------------------------------------- referral codes

/** 31 characters: no 0/O, 1/I/L, so codes survive being read aloud or typed from a screenshot. */
export const CODE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
export const CODE_LENGTH = 7;
export const CODE_PATTERN = new RegExp(`^TOP-[${CODE_ALPHABET}]{${CODE_LENGTH}}$`);

/**
 * A new random code from the platform CSPRNG (crypto.getRandomValues), without modulo bias.
 * 31^7 ≈ 27.5 billion codes. Never derived from names, emails, phone numbers or a sequence.
 */
export function generateCode(random = (buf) => crypto.getRandomValues(buf)) {
  const n = CODE_ALPHABET.length;
  const limit = 256 - (256 % n);
  let out = '';
  const buf = new Uint8Array(16);
  while (out.length < CODE_LENGTH) {
    random(buf);
    for (const b of buf) {
      if (b < limit && out.length < CODE_LENGTH) out += CODE_ALPHABET[b % n];
    }
  }
  return `TOP-${out}`;
}

/**
 * Normalises what a person typed or a link carried: trims, uppercases, removes spaces, and adds the dash
 * ("top7k9m2qx" → "TOP-7K9M2QX"). Returns null when it cannot be a TOP code.
 */
export function normalizeCode(input) {
  if (typeof input !== 'string') return null;
  const s = input.trim().toUpperCase().replace(/[\s_]+/g, '');
  if (s.length > 20) return null;
  const m = s.match(/^TOP-?([A-Z0-9]{7})$/);
  if (!m) return null;
  const code = `TOP-${m[1]}`;
  return CODE_PATTERN.test(code) ? code : null;
}
