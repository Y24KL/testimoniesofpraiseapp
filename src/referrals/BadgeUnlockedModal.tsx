import React from 'react';
import { Modal, StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { PrimaryButton } from '@/components/PrimaryButton';
import { colors, radius, shadow, spacing, type as t } from '@/constants/theme';
import type { ReferralBadge } from './api';
import { BadgeIcon } from './BadgeIcon';

/** In-app "Badge unlocked" announcement. Recognition only: badges have no monetary value. */
export function BadgeUnlockedModal({ badge, onClose, onView }: { badge: ReferralBadge | null; onClose: () => void; onView?: () => void }) {
  return (
    <Modal visible={!!badge} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.scrim}>
        <View style={styles.card} accessibilityViewIsModal accessibilityLiveRegion="polite">
          <Text style={styles.eyebrow}>BADGE UNLOCKED</Text>
          {badge ? <BadgeIcon icon={badge.icon} unlocked size={96} /> : null}
          <Text style={styles.title} accessibilityRole="header">{badge?.name}</Text>
          {badge?.description ? <Text style={styles.body}>{badge.description}</Text> : null}
          <Text style={styles.note}>Thank you for sharing Testimonies of Praise.</Text>
          <View style={styles.actions}>
            {onView ? <PrimaryButton title="See my badges" icon="ribbon-outline" onPress={onView} /> : null}
            <PrimaryButton title={onView ? 'Close' : 'Amen!'} variant={onView ? 'ghost' : 'primary'} onPress={onClose} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: colors.overlay, alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  card: { width: '100%', maxWidth: 380, alignItems: 'center', gap: spacing.md, padding: spacing.xl, borderRadius: radius.xl, backgroundColor: colors.surfaceRaised, borderWidth: 1, borderColor: 'rgba(245,197,66,0.35)', ...shadow.gold },
  eyebrow: { ...t.caps, color: colors.accent, letterSpacing: 3 },
  title: { ...t.h1, color: colors.text, textAlign: 'center' },
  body: { ...t.body, color: colors.textMuted, textAlign: 'center' },
  note: { ...t.small, color: colors.textSubtle, textAlign: 'center' },
  actions: { alignSelf: 'stretch', gap: spacing.sm, marginTop: spacing.sm },
});
