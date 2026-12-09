import React, { useCallback, useEffect, useState } from 'react';
import { AppState, Linking, Modal, Pressable, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text } from '@/components/AppText';
import { PrimaryButton } from '@/components/PrimaryButton';
import { colors, radius, type as t } from '@/constants/theme';
import { updateDecision, type UpdateDecision } from '@/update/rules';
import { dismissedVersion, dismissVersion, fetchUpdateConfig, installedVersion } from '@/update/service';

/** Checked when the app opens and when it comes back to the foreground, at most every 30 minutes. */
const RECHECK_MS = 30 * 60 * 1000;

/**
 * Tells people who installed the APK directly (not from a store) that a new version is out.
 *  - Optional: a card with Update and Later. Later hides it until an even newer version is published.
 *  - Required (installed version is older than the minimum the admin set): a full screen with only Update.
 * The admin sets the versions, message and download link in the portal (System → App Updates).
 */
export function UpdatePrompt() {
  const [decision, setDecision] = useState<UpdateDecision>({ kind: 'none' });
  const [lastCheck, setLastCheck] = useState(0);

  const check = useCallback(async () => {
    setLastCheck(Date.now());
    const [config, dismissed] = await Promise.all([fetchUpdateConfig(), dismissedVersion()]);
    setDecision(updateDecision(installedVersion(), config, dismissed));
  }, []);

  useEffect(() => {
    void check();
  }, [check]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active' && Date.now() - lastCheck > RECHECK_MS) void check();
    });
    return () => sub.remove();
  }, [check, lastCheck]);

  if (decision.kind === 'none') return null;
  const open = () => void Linking.openURL(decision.downloadUrl).catch(() => undefined);
  const required = decision.kind === 'required';
  const later = async () => {
    await dismissVersion(decision.latestVersion);
    setDecision({ kind: 'none' });
  };

  return (
    <Modal visible transparent={!required} animationType="fade" onRequestClose={required ? () => undefined : () => void later()} statusBarTranslucent>
      {required ? (
        <SafeAreaView style={styles.full}>
          <View style={styles.icon}>
            <Ionicons name="cloud-download-outline" size={40} color={colors.accent} />
          </View>
          <Text style={styles.title} accessibilityRole="header">Update required</Text>
          <Text style={styles.body}>
            This version of Testimonies of Praise is no longer supported. Install version {decision.latestVersion} to keep using the app. Your account and
            saved items stay as they are.
          </Text>
          {decision.message ? <Text style={styles.note}>{decision.message}</Text> : null}
          <PrimaryButton title="Update now" icon="download-outline" onPress={open} />
        </SafeAreaView>
      ) : (
        <View style={styles.scrim}>
          <View style={styles.card} accessibilityViewIsModal>
            <View style={styles.row}>
              <Ionicons name="sparkles-outline" size={22} color={colors.accent} />
              <Text style={styles.cardTitle} accessibilityRole="header">Update available</Text>
            </View>
            <Text style={styles.body}>Version {decision.latestVersion} of Testimonies of Praise is ready. Install it over this one; you stay signed in.</Text>
            {decision.message ? <Text style={styles.note}>{decision.message}</Text> : null}
            <PrimaryButton title="Update now" icon="download-outline" onPress={open} />
            <Pressable onPress={() => void later()} hitSlop={10} style={styles.later} accessibilityRole="button">
              <Text style={styles.laterText}>Later</Text>
            </Pressable>
          </View>
        </View>
      )}
    </Modal>
  );
}

const styles = StyleSheet.create({
  full: { flex: 1, backgroundColor: colors.bg, padding: 24, gap: 16, justifyContent: 'center' },
  icon: { alignSelf: 'center', width: 80, height: 80, borderRadius: 40, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accentSoft },
  title: { ...t.h1, color: colors.text, textAlign: 'center' },
  scrim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end', padding: 16 },
  card: { gap: 12, padding: 20, borderRadius: radius.lg, backgroundColor: colors.surfaceRaised, borderWidth: 1, borderColor: colors.border },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  cardTitle: { ...t.h2, color: colors.text },
  body: { ...t.body, color: colors.textMuted, textAlign: 'left' },
  note: { ...t.body, color: colors.text },
  later: { alignSelf: 'center', paddingVertical: 6 },
  laterText: { ...t.small, color: colors.textMuted, fontWeight: '700' },
});
