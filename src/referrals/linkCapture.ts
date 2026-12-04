import { track } from '@/analytics';
import { createReferralCapture } from './capture';
import { pendingReferral } from './pending';

/** The app's single capture instance, shared by the navigation linking config and the app shell. */
export const captureReferralUrl = createReferralCapture(pendingReferral, track);
