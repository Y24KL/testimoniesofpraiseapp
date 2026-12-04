import AsyncStorage from '@react-native-async-storage/async-storage';
import { createPendingStore } from './pendingStore';

export type { PendingReferral, ReferralSource } from './pendingStore';
export { onPendingReferralChange, PENDING_TTL_MS } from './pendingStore';

/** The app's pending-invitation store, persisted in AsyncStorage (see pendingStore.ts). */
export const pendingReferral = createPendingStore(AsyncStorage);
