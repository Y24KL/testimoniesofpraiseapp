import { auth } from '@/api/firebase';
import { CONFIG } from '@/constants/config';
import { readBriefing, type Briefing } from '@/ai/briefingParse';

export type { Briefing, BriefingPrompt } from '@/ai/briefingParse';
export { isEmptyBriefing } from '@/ai/briefingParse';

/** Kept for a few minutes so switching tabs does not ask again; the Worker caches it for 2 minutes as well. */
const KEEP_MS = 3 * 60 * 1000;
let kept: { uid: string; at: number; briefing: Briefing } | null = null;

/**
 * What Praxiom shows when it opens (see top-admin/worker/src/briefing.js). Returns null when it cannot be loaded:
 * the welcome screen then shows only its usual suggestions.
 */
export async function loadBriefing(): Promise<Briefing | null> {
  const user = auth.currentUser;
  if (!user) return null;
  if (kept && kept.uid === user.uid && Date.now() - kept.at < KEEP_MS) return kept.briefing;
  try {
    const token = await user.getIdToken();
    const res = await fetch(`${CONFIG.authApiUrl}/api/ai/briefing`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: '{}',
    });
    if (!res.ok) return null;
    const briefing = readBriefing(await res.json());
    if (briefing) kept = { uid: user.uid, at: Date.now(), briefing };
    return briefing;
  } catch {
    return null;
  }
}
