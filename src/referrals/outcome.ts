/**
 * What to do after a claim attempt, from the server's answer. Pure, so it is unit-tested.
 *
 *  - qualified          → clear the pending code and thank the person
 *  - already_qualified  → clear quietly (a retry, or another device got there first)
 *  - not eligible / invalid / disabled / own code / already linked → clear and explain (never retried)
 *  - not verified yet, profile unfinished, busy, offline → keep it and try again later
 *
 * Nothing here can block sign-in: claiming only ever runs after the person is in the app.
 */
export type ClaimOutcome =
  | { kind: 'qualified'; clear: true; message: string }
  | { kind: 'already'; clear: true; message: null }
  | { kind: 'rejected'; clear: true; message: string }
  | { kind: 'retry'; clear: false; message: null };

/** Reasons the server gives that will not change by trying again. */
export const FINAL_REASONS = new Set([
  'invalid_code',
  'invalid_source',
  'code_not_found',
  'code_disabled',
  'self_referral',
  'already_referred',
  'outside_window',
  'program_paused',
  'kingschat_unverified',
]);

const FRIENDLY: Record<string, string> = {
  invalid_code: 'That invitation code isn’t valid, so it wasn’t applied. You’re signed in as normal.',
  code_not_found: 'We couldn’t find that invitation code, so it wasn’t applied. You’re signed in as normal.',
  code_disabled: 'That invitation code is no longer active, so it wasn’t applied. You’re signed in as normal.',
  self_referral: 'You can’t use your own invitation code.',
  already_referred: 'Your account is already linked to an invitation.',
  outside_window: 'Invitation codes only apply to accounts created in the last few days, so this one wasn’t applied. You’re signed in as normal.',
  program_paused: 'Invitations are paused at the moment, so this code wasn’t applied.',
  kingschat_unverified: 'We couldn’t confirm your KingsChat sign-in, so the invitation wasn’t applied.',
};

export function claimOutcome(result: { status?: string } | null, error: { reason?: string; message?: string } | null): ClaimOutcome {
  if (result?.status === 'qualified') return { kind: 'qualified', clear: true, message: 'Welcome to TOP! Your invitation has been recorded. Thank you for joining.' };
  if (result?.status === 'already_qualified') return { kind: 'already', clear: true, message: null };
  const reason = error?.reason ?? '';
  if (FINAL_REASONS.has(reason)) return { kind: 'rejected', clear: true, message: FRIENDLY[reason] ?? error?.message ?? 'This invitation couldn’t be applied.' };
  return { kind: 'retry', clear: false, message: null };
}
