import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useNavigation } from '@react-navigation/native';
import { Text } from '@/components/AppText';
import { PrimaryButton } from '@/components/PrimaryButton';
import { Screen } from '@/components/Screen';
import { TopBar } from '@/components/TopBar';
import { useAuth } from '@/auth/AuthContext';
import { colors, radius, type as t } from '@/constants/theme';
import { clearMemory, deleteMemoryItem, loadMemory, MEMORY_MAX_ITEMS, setMemoryEnabled, type PraxiomMemory } from '@/ai/memory';

/**
 * What Praxiom remembers about the person: only preferences they asked it to remember and confirmed with Save.
 * They can delete one, clear everything, or switch memory off. Stored only in their account.
 */
export function PraxiomMemoryScreen() {
  const nav = useNavigation();
  const { user } = useAuth();
  const uid = user?.uid ?? null;
  const [memory, setMemory] = useState<PraxiomMemory | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    if (!uid) return;
    try {
      setMemory(await loadMemory(uid));
      setError(null);
    } catch {
      setError('Praxiom memory could not be loaded. Check your connection and try again.');
    }
  }, [uid]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const run = async (action: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    try {
      await action();
      await refresh();
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : 'That did not work. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const confirmClear = () =>
    Alert.alert('Clear Praxiom memory?', 'Praxiom will forget everything you asked it to remember. This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Clear all', style: 'destructive', onPress: () => void run(() => clearMemory(uid!)) },
    ]);

  return (
    <Screen>
      <TopBar title="Praxiom memory" onBack={() => nav.goBack()} />
      <ScrollView contentContainerStyle={styles.body}>
        <Text style={styles.intro}>
          Praxiom remembers only what you ask it to, and only after you tap Save. It uses these notes to tailor suggestions. They are stored in your
          account, only you can see them, and they are never shared.
        </Text>

        {!uid ? <Text style={styles.hint}>Sign in to use Praxiom memory.</Text> : null}
        {error ? (
          <Text style={styles.error} accessibilityLiveRegion="polite">
            {error}
          </Text>
        ) : null}
        {uid && !memory && !error ? <ActivityIndicator color={colors.accent} /> : null}

        {memory ? (
          <>
            <View style={styles.row}>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>Let Praxiom remember things</Text>
                <Text style={styles.hint}>When this is off, Praxiom does not use or offer memories.</Text>
              </View>
              <Switch
                value={memory.enabled}
                disabled={busy}
                onValueChange={(v) => void run(() => setMemoryEnabled(uid!, v))}
                trackColor={{ true: colors.primaryLight, false: colors.border }}
                thumbColor={memory.enabled ? colors.accent : colors.textMuted}
                accessibilityLabel="Let Praxiom remember things"
              />
            </View>

            <Text style={styles.section}>
              Remembered ({memory.items.length} of {MEMORY_MAX_ITEMS})
            </Text>
            {memory.items.length === 0 ? (
              <Text style={styles.hint}>Nothing yet. In a chat, say for example “Remember that I like worship songs”.</Text>
            ) : (
              memory.items.map((item) => (
                <View key={item.id} style={[styles.row, !memory.enabled && styles.dim]}>
                  <Text style={[styles.itemText, { flex: 1 }]}>{item.text}</Text>
                  <Pressable
                    onPress={() => void run(() => deleteMemoryItem(uid!, item.id))}
                    hitSlop={10}
                    disabled={busy}
                    accessibilityRole="button"
                    accessibilityLabel={`Forget: ${item.text}`}
                  >
                    <Ionicons name="trash-outline" size={18} color={colors.textMuted} />
                  </Pressable>
                </View>
              ))
            )}

            {memory.items.length ? <PrimaryButton title="Clear all" icon="trash-outline" variant="outline" onPress={confirmClear} loading={busy} /> : null}
          </>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { padding: 16, gap: 12 },
  intro: { ...t.body, color: colors.textMuted },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: radius.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  dim: { opacity: 0.55 },
  label: { ...t.h3, fontSize: 15, color: colors.text },
  section: { ...t.label, color: colors.textMuted, textTransform: 'uppercase', marginTop: 8 },
  itemText: { ...t.body, color: colors.text },
  hint: { ...t.small, color: colors.textMuted },
  error: { ...t.small, color: colors.danger },
});
