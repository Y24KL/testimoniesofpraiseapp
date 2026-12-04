import React from 'react';
import { StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, gradients } from '@/constants/theme';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

/** Badge icons come from the server's configuration; anything the app doesn't know falls back to a ribbon. */
function iconFor(name: string, unlocked: boolean): IconName {
  const base = Object.prototype.hasOwnProperty.call(Ionicons.glyphMap, name) ? name : 'ribbon';
  const outline = `${base}-outline`;
  return (unlocked || !Object.prototype.hasOwnProperty.call(Ionicons.glyphMap, outline) ? base : outline) as IconName;
}

export function BadgeIcon({ icon, unlocked, size = 56 }: { icon: string; unlocked: boolean; size?: number }) {
  const inner = Math.round(size * 0.46);
  if (unlocked) {
    return (
      <LinearGradient colors={gradients.gold} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.disc, { width: size, height: size, borderRadius: size / 2 }]}>
        <Ionicons name={iconFor(icon, true)} size={inner} color={colors.onAccent} />
      </LinearGradient>
    );
  }
  return (
    <View style={[styles.disc, styles.locked, { width: size, height: size, borderRadius: size / 2 }]}>
      <Ionicons name={iconFor(icon, false)} size={inner} color={colors.textSubtle} />
      <View style={styles.lock}>
        <Ionicons name="lock-closed" size={12} color={colors.textMuted} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  disc: { alignItems: 'center', justifyContent: 'center' },
  locked: { backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.border },
  lock: { position: 'absolute', right: -2, bottom: -2, width: 22, height: 22, borderRadius: 11, backgroundColor: colors.surfaceRaised, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
});
