import React, { useCallback, useEffect, useState } from 'react';
import { Linking, RefreshControl, ScrollView, Share, StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import * as Clipboard from 'expo-clipboard';
import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { useAuth } from '@/auth/AuthContext';
import { track } from '@/analytics';
import { ErrorState } from '@/components/ErrorState';
import { PrimaryButton } from '@/components/PrimaryButton';
import { Screen } from '@/components/Screen';
import { SkeletonCard } from '@/components/SkeletonCard';
import { TopBar } from '@/components/TopBar';
import { colors, gradients, radius, shadow, spacing, type as t } from '@/constants/theme';
import { referralApi, type ReferralBadge, type ReferralDashboard } from '@/referrals/api';
import { BadgeIcon } from '@/referrals/BadgeIcon';
import { BadgeUnlockedModal } from '@/referrals/BadgeUnlockedModal';
import { markHasCode, takeNewBadge } from '@/referrals/badgeSeen';
import { invitationMessage } from '@/referrals/code';
import { onPendingReferralChange } from '@/referrals/pending';
import { ReferralCodeEntry } from '@/referrals/ReferralCodeEntry';

const day = (ms: number | null) => (ms ? new Date(ms).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '');

type Channel = 'share_sheet' | 'whatsapp' | 'kingschat';

/**
 * Profile > Invite Friends. Every number on this screen comes from the server (getReferralDashboard);
 * nothing is estimated or filled in. Invitees appear only as a date and how they joined.
 */
export function ReferralDashboardScreen() {
  const nav = useNavigation();
  const { user } = useAuth();
  const [data, setData] = useState<ReferralDashboard | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [entryOpen, setEntryOpen] = useState(false);
  const [badge, setBadge] = useState<ReferralBadge | null>(null);

  const load = useCallback(async () => {
    try {
      const d = await referralApi.dashboard();
      setData(d);
      setError(null);
      if (user && d.code) {
        void markHasCode(user.uid);
        const fresh = await takeNewBadge(user.uid, d.badges);
        if (fresh) setBadge(fresh);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'We couldn’t load your invitations.');
    }
  }, [user]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );
  // Reload after a pending invitation code is applied (or dropped).
  useEffect(() => onPendingReferralChange((p) => (p ? undefined : void setTimeout(() => void load(), 1500))), [load]);

  const refresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const flash = (text: string) => {
    setNotice(text);
    setTimeout(() => setNotice((n) => (n === text ? null : n)), 2500);
  };

  const copy = async (what: 'code' | 'link') => {
    const value = what === 'code' ? data?.code : data?.link;
    if (!value) return;
    await Clipboard.setStringAsync(value);
    flash(what === 'code' ? 'Code copied' : 'Invitation link copied');
  };

  const share = async (channel: Channel) => {
    if (!data?.code || !data.link) return;
    const message = invitationMessage(data.code, data.link, channel === 'whatsapp' ? 'whatsapp' : channel === 'kingschat' ? 'kingschat' : 'default');
    if (channel === 'whatsapp') {
      try {
        await Linking.openURL(`whatsapp://send?text=${encodeURIComponent(message)}`);
        track('referral_link_shared', { channel });
        return;
      } catch {
        /* WhatsApp isn't installed: fall back to the share sheet with the same message */
      }
    }
    try {
      const res = await Share.share({ message, title: 'Join me on Testimonies of Praise' });
      if (res.action === Share.sharedAction) track('referral_link_shared', { channel });
    } catch {
      flash('Sharing isn’t available right now. Copy the link instead.');
    }
  };

  const body = () => {
    if (error && !data) return <ErrorState message={error} onRetry={() => void load()} />;
    if (!data) {
      return (
        <View style={{ gap: spacing.md }}>
          <SkeletonCard />
          <SkeletonCard />
        </View>
      );
    }
    const unlocked = data.badges.filter((b) => b.unlocked).length;
    return (
      <View style={{ gap: spacing.xl }}>
        {!data.program.enabled ? <Banner icon="pause-circle-outline" text="Invitations are paused at the moment. Your code and badges are safe, and new invitations will count again when they resume." /> : null}
        {data.status === 'disabled' ? <Banner icon="alert-circle-outline" text="Your invitation code has been switched off. Contact us through Feedback if you think this is a mistake." /> : null}

        {/* A. Referral identity */}
        <LinearGradient colors={gradients.brand} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
          <Text style={styles.heroEyebrow}>YOUR INVITATION CODE</Text>
          {data.code ? (
            <>
              <Text style={styles.code} selectable accessibilityLabel={`Your code is ${data.code.split('').join(' ')}`}>{data.code}</Text>
              <Text style={styles.link} selectable numberOfLines={1}>{data.link}</Text>
              <View style={styles.heroRow}>
                <PrimaryButton title="Copy code" icon="copy-outline" variant="outline" compact onPress={() => void copy('code')} style={{ flex: 1 }} />
                <PrimaryButton title="Copy link" icon="link-outline" variant="outline" compact onPress={() => void copy('link')} style={{ flex: 1 }} />
              </View>
            </>
          ) : (
            <Text style={styles.heroBody}>Your code will appear here when invitations resume.</Text>
          )}
        </LinearGradient>
        {notice ? <Text style={styles.notice} accessibilityLiveRegion="polite">{notice}</Text> : null}

        {/* B. Sharing */}
        {data.code && data.program.enabled && data.status !== 'disabled' ? (
          <View style={{ gap: spacing.sm }}>
            <PrimaryButton title="Share invitation" icon="share-social-outline" onPress={() => void share('share_sheet')} accessibilityHint="Opens your phone’s share options: WhatsApp, Telegram, email and more" />
            <View style={styles.heroRow}>
              <PrimaryButton title="WhatsApp" icon="logo-whatsapp" variant="secondary" compact onPress={() => void share('whatsapp')} style={{ flex: 1 }} />
              <PrimaryButton title="KingsChat" icon="chatbubbles-outline" variant="secondary" compact onPress={() => void share('kingschat')} style={{ flex: 1 }} accessibilityHint="Opens the share options; choose KingsChat" />
            </View>
          </View>
        ) : null}

        {/* C. Statistics */}
        <View style={styles.stats}>
          <Stat label="Friends joined" value={data.successfulReferrals} />
          <Stat label="Badges earned" value={unlocked} gold />
        </View>
        {data.nextBadge ? (
          <View style={styles.card} accessibilityLabel={`Next badge: ${data.nextBadge.name}. ${data.nextBadge.remaining} more to go.`}>
            <Text style={styles.cardEyebrow}>NEXT ACHIEVEMENT</Text>
            <Text style={styles.cardTitle}>{data.nextBadge.name}</Text>
            <View style={styles.track}>
              <View style={[styles.fill, { width: `${Math.round(data.nextBadge.progress * 100)}%` }]} />
            </View>
            <Text style={styles.muted}>
              {data.successfulReferrals} of {data.nextBadge.threshold} · {data.nextBadge.remaining} more {data.nextBadge.remaining === 1 ? 'friend' : 'friends'} to go
            </Text>
          </View>
        ) : unlocked > 0 ? (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Every badge unlocked. Thank you!</Text>
          </View>
        ) : null}

        {/* D. Achievements */}
        <View style={{ gap: spacing.md }}>
          <Text style={styles.section} accessibilityRole="header">Achievements</Text>
          <View style={styles.grid}>
            {data.badges.map((b) => (
              <View key={b.id} style={[styles.badge, b.unlocked && styles.badgeOn]} accessibilityLabel={`${b.name}. ${b.unlocked ? `Unlocked ${day(b.awardedAt)}` : `Locked. Unlocks at ${b.threshold} referrals`}`}>
                <BadgeIcon icon={b.icon} unlocked={b.unlocked} />
                <Text style={[styles.badgeName, !b.unlocked && { color: colors.textMuted }]} numberOfLines={2}>{b.name}</Text>
                <Text style={styles.badgeMeta}>{b.unlocked ? `Unlocked ${day(b.awardedAt)}` : `${b.threshold} ${b.threshold === 1 ? 'referral' : 'referrals'}`}</Text>
                {b.description ? <Text style={styles.badgeDesc} numberOfLines={3}>{b.description}</Text> : null}
              </View>
            ))}
          </View>
          <Text style={styles.fine}>Badges celebrate sharing TOP. They have no cash value and can’t be exchanged or redeemed.</Text>
        </View>

        {/* C. History / E. Empty state */}
        <View style={{ gap: spacing.md }}>
          <Text style={styles.section} accessibilityRole="header">Your invitations</Text>
          {data.unavailable?.includes('history') ? (
            <View style={styles.card}>
              <Text style={styles.muted}>Your invitation history is still being prepared. Pull down to refresh in a few minutes.</Text>
            </View>
          ) : data.history.length === 0 ? (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>How it works</Text>
              {[
                ['share-social-outline', 'Share your link or code with a friend.'],
                ['person-add-outline', 'They create a TOP account and enter your code (or open your link first).'],
                ['ribbon-outline', 'Once their account is verified, it counts here and unlocks badges.'],
              ].map(([icon, text]) => (
                <View key={text} style={styles.step}>
                  <Ionicons name={icon as React.ComponentProps<typeof Ionicons>['name']} size={20} color={colors.accent} />
                  <Text style={styles.stepText}>{text}</Text>
                </View>
              ))}
              {data.code && data.program.enabled && data.status !== 'disabled' ? <PrimaryButton title="Invite your first friend" icon="share-social-outline" onPress={() => void share('share_sheet')} /> : null}
            </View>
          ) : (
            <View style={styles.card}>
              {data.history.map((h, i) => (
                <View key={`${h.qualifiedAt}-${i}`} style={[styles.historyRow, i > 0 && styles.divider]}>
                  <Ionicons name="person-circle-outline" size={28} color={colors.primaryLight} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.historyTitle}>A new member joined</Text>
                    <Text style={styles.muted}>{day(h.qualifiedAt)} · {h.attributionSource === 'deep_link' ? 'opened your link' : 'entered your code'}</Text>
                  </View>
                  <Ionicons name="checkmark-circle" size={20} color={colors.success} />
                </View>
              ))}
            </View>
          )}
        </View>

        {/* New members: who invited you? */}
        {data.invite.status === 'open' ? (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Were you invited?</Text>
            <Text style={styles.muted}>If a TOP member invited you, enter their code before {day(data.invite.closesAt)}.</Text>
            <PrimaryButton title="Enter an invitation code" icon="key-outline" variant="secondary" compact onPress={() => setEntryOpen(true)} />
          </View>
        ) : data.invite.status === 'referred' ? (
          <View style={[styles.card, styles.referred]}>
            <Ionicons name="heart" size={18} color={colors.accent} />
            <Text style={[styles.muted, { flex: 1 }]}>You joined TOP through a member’s invitation.</Text>
          </View>
        ) : null}
      </View>
    );
  };

  return (
    <Screen>
      <TopBar title="Invite Friends" onBack={() => nav.goBack()} />
      <ScrollView contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} tintColor={colors.accent} />}>
        {body()}
      </ScrollView>
      <ReferralCodeEntry visible={entryOpen} onClose={() => setEntryOpen(false)} where="dashboard" />
      <BadgeUnlockedModal badge={badge} onClose={() => setBadge(null)} />
    </Screen>
  );
}

function Stat({ label, value, gold }: { label: string; value: number; gold?: boolean }) {
  return (
    <View style={styles.stat} accessibilityLabel={`${label}: ${value}`}>
      <Text style={[styles.statValue, gold && { color: colors.accent }]}>{value.toLocaleString()}</Text>
      <Text style={styles.muted}>{label}</Text>
    </View>
  );
}

function Banner({ icon, text }: { icon: React.ComponentProps<typeof Ionicons>['name']; text: string }) {
  return (
    <View style={styles.banner} accessibilityRole="alert">
      <Ionicons name={icon} size={20} color={colors.accent} />
      <Text style={[styles.muted, { flex: 1, color: colors.text }]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, paddingBottom: 48 },
  hero: { borderRadius: radius.xl, padding: spacing.xl, gap: spacing.sm, ...shadow.card },
  heroEyebrow: { ...t.caps, color: colors.accent, letterSpacing: 2.4 },
  heroBody: { ...t.body, color: colors.text },
  code: { ...t.display, fontSize: 34, letterSpacing: 2, color: colors.text },
  link: { ...t.small, color: colors.textMuted },
  heroRow: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.xs },
  notice: { ...t.small, color: colors.success, textAlign: 'center', marginTop: -spacing.md },
  stats: { flexDirection: 'row', gap: spacing.md },
  stat: { flex: 1, padding: spacing.lg, borderRadius: radius.lg, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, gap: 2 },
  statValue: { ...t.display, fontSize: 30, color: colors.text },
  card: { padding: spacing.lg, borderRadius: radius.lg, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, gap: spacing.sm },
  cardEyebrow: { ...t.label, color: colors.accent },
  cardTitle: { ...t.h3, color: colors.text },
  track: { height: 10, borderRadius: 5, backgroundColor: 'rgba(255,255,255,0.08)', overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 5, backgroundColor: colors.accent },
  muted: { ...t.small, color: colors.textMuted },
  section: { ...t.h2, color: colors.text },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  badge: { width: '47%', flexGrow: 1, alignItems: 'center', gap: 6, padding: spacing.md, borderRadius: radius.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  badgeOn: { borderColor: 'rgba(245,197,66,0.45)', backgroundColor: colors.card },
  badgeName: { ...t.h3, fontSize: 15, color: colors.text, textAlign: 'center' },
  badgeMeta: { ...t.label, color: colors.accent, textAlign: 'center' },
  badgeDesc: { ...t.small, fontSize: 12, color: colors.textSubtle, textAlign: 'center' },
  fine: { ...t.small, fontSize: 12, color: colors.textSubtle },
  step: { flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start' },
  stepText: { ...t.body, color: colors.textMuted, flex: 1 },
  historyRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  historyTitle: { ...t.h3, fontSize: 15, color: colors.text },
  banner: { flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start', padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.accentSoft, borderWidth: 1, borderColor: 'rgba(245,197,66,0.35)' },
  referred: { flexDirection: 'row', alignItems: 'center' },
});
