import React, { useEffect, useRef, useState } from 'react';
import { Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { Image } from 'expo-image';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useAuth } from '@/auth/AuthContext';
import { Logo } from '@/components/Logo';
import { PrimaryButton } from '@/components/PrimaryButton';
import { Screen } from '@/components/Screen';
import { TextField } from '@/components/TextField';
import { TitlePicker } from '@/components/TitlePicker';
import { colors, radius, type as t } from '@/constants/theme';
import { PROFILE_LIMITS, validateProfile, type ProfileErrors, type ProfileInput } from '@/profile/validation';

const EMPTY: ProfileInput = { title: '', fullName: '', zone: '', church: '' };
type FieldKey = 'fullName' | 'zone' | 'church';

/**
 * Shown once, right after a new account is created (email or Google), before the app opens.
 * Saves the profile against the signed-in UID; it is never shown again once saved.
 */
export function ProfileCompletionScreen() {
  const { completeProfile, signOut, user } = useAuth();
  // The name from the account (Google or the sign-up form) is filled in, so the person only completes what is missing.
  const [form, setForm] = useState<ProfileInput>(() => ({ ...EMPTY, fullName: user?.displayName?.trim() ?? '' }));
  const [errors, setErrors] = useState<ProfileErrors>({});
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const submitting = useRef(false);
  const scrollRef = useRef<ScrollView>(null);
  const fieldY = useRef<Partial<Record<FieldKey, number>>>({});

  // Android does not resize the window for the keyboard here, so keep room under the form while it is open.
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', (e) => setKeyboardHeight(e.endCoordinates.height));
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboardHeight(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  // Scrolls so the field being typed in sits above the keyboard.
  const focusField = (key: FieldKey) => {
    setTimeout(() => {
      const y = fieldY.current[key] ?? 0;
      scrollRef.current?.scrollTo({ y: Math.max(0, y - 120), animated: true });
    }, 250);
  };

  const fieldLayout = (key: FieldKey) => (e: { nativeEvent: { layout: { y: number } } }) => {
    fieldY.current[key] = e.nativeEvent.layout.y;
  };

  const set = (key: keyof ProfileInput) => (value: string) => {
    setForm((f) => ({ ...f, [key]: value }));
    if (touched) setErrors((e) => ({ ...e, [key]: undefined }));
    setFormError(null);
  };

  const submit = async () => {
    if (submitting.current) return; // a second tap while saving does nothing
    setTouched(true);
    setFormError(null);
    const checked = validateProfile(form);
    if (!checked.ok) {
      setErrors(checked.errors);
      return;
    }
    setErrors({});
    submitting.current = true;
    setBusy(true);
    try {
      await completeProfile(form);
      // On success the navigator moves on by itself (the profile is no longer pending).
    } catch (e) {
      setFormError((e as Error).message || 'We couldn’t save your profile. Please try again.');
      setBusy(false);
      submitting.current = false;
    }
  };

  return (
    <Screen>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          ref={scrollRef}
          contentContainerStyle={[styles.content, { paddingBottom: 40 + keyboardHeight }]}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.header}>
            <Logo size={56} />
            <Text style={styles.title} accessibilityRole="header">
              Complete your profile
            </Text>
            <Text style={styles.sub}>Tell us a little about you before you start. This takes less than a minute.</Text>
            {user?.photoURL ? <Image source={{ uri: user.photoURL }} style={styles.avatar} accessibilityLabel="Your profile photo" /> : null}
            {user?.email ? <Text style={styles.email}>{user.email}</Text> : null}
          </View>

          <TitlePicker value={form.title} onChange={set('title')} error={errors.title} disabled={busy} />

          <View onLayout={fieldLayout('fullName')}>
            <TextField
              label="Full name *"
              value={form.fullName}
              onChangeText={set('fullName')}
              onFocus={() => focusField('fullName')}
              autoCapitalize="words"
              textContentType="name"
              autoComplete="name"
              maxLength={PROFILE_LIMITS.fullName}
              editable={!busy}
              error={errors.fullName}
            />
          </View>
          <View onLayout={fieldLayout('zone')}>
            <TextField
              label="Zone *"
              value={form.zone}
              onChangeText={set('zone')}
              onFocus={() => focusField('zone')}
              autoCapitalize="words"
              maxLength={PROFILE_LIMITS.zone}
              placeholder="e.g. Lagos Zone 1"
              editable={!busy}
              error={errors.zone}
            />
          </View>
          <View onLayout={fieldLayout('church')}>
            <TextField
              label="Church *"
              value={form.church}
              onChangeText={set('church')}
              onFocus={() => focusField('church')}
              autoCapitalize="words"
              maxLength={PROFILE_LIMITS.church}
              placeholder="e.g. Christ Embassy Lagos"
              editable={!busy}
              error={errors.church}
            />
          </View>

          {formError ? (
            <View style={styles.errBox} accessibilityRole="alert">
              <Ionicons name="alert-circle" size={18} color={colors.danger} />
              <Text style={styles.errText}>{formError}</Text>
            </View>
          ) : null}

          <PrimaryButton title="Continue" onPress={submit} loading={busy} disabled={busy} />
          <Pressable onPress={() => void signOut()} disabled={busy} accessibilityRole="button" style={styles.signOut} hitSlop={10}>
            <Text style={styles.signOutText}>Not you? Sign out</Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  avatar: { width: 64, height: 64, borderRadius: 32, marginBottom: 8, backgroundColor: colors.surface },
  content: { padding: 20, gap: 18 },
  header: { alignItems: 'center', gap: 8, marginBottom: 4 },
  title: { ...t.h1, color: colors.text, textAlign: 'center' },
  sub: { ...t.body, color: colors.textMuted, textAlign: 'center' },
  email: { ...t.small, color: colors.accent },
  errBox: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, borderRadius: radius.md, backgroundColor: 'rgba(255,107,127,0.12)', borderWidth: 1, borderColor: colors.danger },
  errText: { ...t.small, color: colors.danger, flex: 1 },
  signOut: { alignSelf: 'center', paddingVertical: 8 },
  signOutText: { ...t.small, color: colors.textMuted, fontWeight: '700' },
});
