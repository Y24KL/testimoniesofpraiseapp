import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '@/api/firebase';
import { readUpdateConfig, type UpdateConfig } from '@/update/rules';

const DISMISSED_KEY = 'appUpdate.dismissedVersion';

/** The installed app's version ("2.3.0"), built into the app from app.config.ts (the same value push registration reports). */
export function installedVersion(): string | null {
  return Constants.expoConfig?.version ?? null;
}

/** settings/appUpdate, readable without signing in. Null when it is missing or cannot be read (offline). */
export async function fetchUpdateConfig(): Promise<UpdateConfig | null> {
  try {
    const snap = await getDoc(doc(db, 'settings', 'appUpdate'));
    return snap.exists() ? readUpdateConfig(snap.data()) : null;
  } catch {
    return null;
  }
}

export async function dismissedVersion(): Promise<string | null> {
  return AsyncStorage.getItem(DISMISSED_KEY).catch(() => null);
}

export async function dismissVersion(version: string): Promise<void> {
  await AsyncStorage.setItem(DISMISSED_KEY, version).catch(() => undefined);
}
