import React, { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { PrimaryButton } from '@/components/PrimaryButton';
import { TextField } from '@/components/TextField';
import { colors, radius, spacing, type as t } from '@/constants/theme';
import { track } from '@/analytics';
import { normalizeReferralCode } from './code';
import { pendingReferral } from './pending';

/**
 * "Have an invitation code?" sheet. It only saves the code on this device: it is applied once the person is
 * signed in and eligible (see ReferralCoordinator). Used on the Welcome screen (before KingsChat or email
 * sign-in) and on the Invite Friends screen (for new members who skipped it at sign-up).
 */
export function ReferralCodeEntry({ visible, onClose, onSaved, where }: { visible: boolean; onClose: () => void; onSaved?: (code: string) => void; where: 'welcome' | 'dashboard' }) {
  const [value, setValue] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setError(null);
    void pendingReferral.read().then((p) => setValue(p?.code ?? ''));
  }, [visible]);

  const save = async () => {
    const code = normalizeReferralCode(value);
    if (!code) return setError('Codes look like TOP-7K9M2QX. Check it and try again.');
    setBusy(true);
    try {
      const pending = await pendingReferral.read();
      // A code typed by hand counts as manual entry unless it is the same code the invitation link carried.
      await pendingReferral.save(code, pending?.code === code ? pending.source : 'manual_code');
      track('referral_code_applied', { source: pending?.code === code ? pending.source : 'manual_code', where });
      onSaved?.(code);
      onClose();
    } catch {
      setError('We couldn’t save the code on this phone. Try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView style={styles.scrim} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close" />
        <View style={styles.sheet} accessibilityViewIsModal>
          <Text style={styles.title} accessibilityRole="header">Enter your invitation code</Text>
          <Text style={styles.body}>
            {where === 'welcome'
              ? 'Got an invitation from a TOP member? Enter their code, then sign up. It’s applied once your new account is set up.'
              : 'If someone invited you, enter their code. It’s applied straight away while your account is new.'}
          </Text>
          <TextField
            label="Invitation code"
            value={value}
            onChangeText={(v) => {
              setValue(v.toUpperCase());
              setError(null);
            }}
            autoCapitalize="characters"
            autoCorrect={false}
            placeholder="TOP-7K9M2QX"
            maxLength={14}
            error={error ?? undefined}
          />
          <PrimaryButton title="Save code" icon="checkmark" onPress={save} loading={busy} />
          <PrimaryButton title="Cancel" variant="ghost" onPress={onClose} />
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, justifyContent: 'flex-end', backgroundColor: colors.overlay },
  sheet: { gap: spacing.md, padding: spacing.xl, paddingBottom: spacing.xxl, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, backgroundColor: colors.surfaceRaised, borderWidth: 1, borderColor: colors.border },
  title: { ...t.h2, color: colors.text },
  body: { ...t.body, color: colors.textMuted },
});
