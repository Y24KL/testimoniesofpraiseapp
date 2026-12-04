import AsyncStorage from '@react-native-async-storage/async-storage';
import type { ReferralBadge } from './api';

/**
 * Remembers, per account on this device, which unlocked badges have already been celebrated, so the
 * "Badge unlocked" announcement shows once per badge. Purely cosmetic: badges themselves live on the server.
 */
const seenKey = (uid: string) => `top:referral:badges-seen:v1:${uid}`;
const hasCodeKey = (uid: string) => `top:referral:has-code:v1:${uid}`;

/** The newest unlocked badge not celebrated yet (then marks every unlocked badge as seen), or null. */
export async function takeNewBadge(uid: string, badges: ReferralBadge[]): Promise<ReferralBadge | null> {
  const unlocked = badges.filter((b) => b.unlocked);
  if (!unlocked.length) return null;
  let seen: string[] = [];
  try {
    seen = JSON.parse((await AsyncStorage.getItem(seenKey(uid))) || '[]');
  } catch {
    seen = [];
  }
  const fresh = unlocked.filter((b) => !seen.includes(b.id)).sort((a, b) => (b.awardedAt ?? 0) - (a.awardedAt ?? 0));
  await AsyncStorage.setItem(seenKey(uid), JSON.stringify(unlocked.map((b) => b.id))).catch(() => undefined);
  return fresh[0] ?? null;
}

/** Set once the member has a code, so the app only checks for new badges for people who invite others. */
export const markHasCode = (uid: string) => AsyncStorage.setItem(hasCodeKey(uid), '1').catch(() => undefined);
export const hasCode = async (uid: string) => (await AsyncStorage.getItem(hasCodeKey(uid)).catch(() => null)) === '1';
