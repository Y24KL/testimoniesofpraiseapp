import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Alert } from 'react-native';
import * as Linking from 'expo-linking';
import { useAuth } from '@/auth/AuthContext';
import { navigationRef } from '@/navigation/ref';
import { referralApi, ReferralApiError, type ReferralBadge } from './api';
import { hasCode, markHasCode, takeNewBadge } from './badgeSeen';
import { readyToClaim } from './capture';
import { captureReferralUrl } from './linkCapture';
import { claimOutcome } from './outcome';
import { onPendingReferralChange, pendingReferral } from './pending';
import { BadgeUnlockedModal } from './BadgeUnlockedModal';

/** Shared by every mounted coordinator (one during loading, one after), so only one claim is ever in flight. */
let claimInFlight = false;

/**
 * Runs for the whole app session:
 *  1. Saves invitation links as soon as they arrive (cold start and while running), before navigation.
 *  2. Applies the pending invitation once the person is signed in and past every gate: for email accounts
 *     after the 6-digit code and the profile form, for KingsChat right after the custom-token sign-in.
 *     The server still checks the account's creation time and verification itself.
 *  3. Once per session, for members who have a code, checks for newly earned badges and celebrates them.
 * None of this can stop someone signing in: failures are explained, and a bad code is simply dropped.
 */
export function ReferralCoordinator({ ready }: { ready: boolean }) {
  const { user, isSessionVerified, profileChecked, needsProfile } = useAuth();
  const canClaim = readyToClaim({ signedIn: !!user, sessionVerified: isSessionVerified, profileChecked, needsProfile });
  const [badge, setBadge] = useState<ReferralBadge | null>(null);
  const checkedBadgesFor = useRef<string | null>(null);

  // 1. Capture links from the moment the app starts, whatever the sign-in state.
  useEffect(() => {
    void Linking.getInitialURL().then((url) => captureReferralUrl(url));
    const sub = Linking.addEventListener('url', ({ url }) => void captureReferralUrl(url));
    return () => sub.remove();
  }, []);

  // 2. Apply the pending invitation.
  const attempt = useCallback(async () => {
    if (claimInFlight) return;
    claimInFlight = true;
    try {
      const pending = await pendingReferral.read();
      if (!pending) return;
      let result = null;
      let error: ReferralApiError | null = null;
      try {
        result = await referralApi.claim(pending.code, pending.source);
      } catch (e) {
        error = e instanceof ReferralApiError ? e : new ReferralApiError('Something went wrong.', 'unknown', '');
      }
      const outcome = claimOutcome(result, error);
      if (outcome.clear) await pendingReferral.clear();
      if (outcome.kind === 'qualified') Alert.alert('Invitation applied', outcome.message);
      else if (outcome.kind === 'rejected') Alert.alert('Invitation not applied', outcome.message);
    } finally {
      claimInFlight = false;
    }
  }, []);

  useEffect(() => {
    if (canClaim) void attempt();
  }, [canClaim, user?.uid, attempt]);

  useEffect(
    () =>
      onPendingReferralChange((p) => {
        if (p && canClaim) void attempt();
      }),
    [canClaim, attempt],
  );

  // 3. New badges, once per account per app session.
  useEffect(() => {
    const uid = user?.uid;
    if (!ready || !canClaim || !uid || checkedBadgesFor.current === uid) return;
    checkedBadgesFor.current = uid;
    void (async () => {
      if (!(await hasCode(uid))) return;
      try {
        const d = await referralApi.dashboard();
        if (d.code) void markHasCode(uid);
        const fresh = await takeNewBadge(uid, d.badges);
        if (fresh) setBadge(fresh);
      } catch {
        /* offline or busy: try again next session */
      }
    })();
  }, [ready, canClaim, user?.uid]);

  return (
    <BadgeUnlockedModal
      badge={badge}
      onClose={() => setBadge(null)}
      onView={() => {
        setBadge(null);
        if (navigationRef.isReady()) navigationRef.navigate('ReferralDashboard');
      }}
    />
  );
}
