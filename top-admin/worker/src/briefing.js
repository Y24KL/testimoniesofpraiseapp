/**
 * Praxiom briefing: what is worth the person's attention right now, shown when they open Praxiom.
 *
 *   - Live now (settings/live), when the broadcast is on.
 *   - Continue: the newest unfinished item from their own history (re-checked: still published).
 *   - For you: the top picks of the existing recommendation engine (recommend.js), with its reasons. When the
 *     person switched personal recommendations off, featured items instead, and nothing about their activity.
 *   - How many items were published this week.
 *   - Suggested questions that fit the above.
 *
 * No model is called: every line comes from a real read with the caller's own token, so nothing can be made up,
 * and it costs no AI credit. Each part is read on its own; a failing part is left out, never guessed.
 */
import { liveStatus as defaultLiveStatus, makeCard, recentPublished as defaultRecent } from './assistantData.js';
import { homeSections as defaultHomeSections } from './recommend.js';

const PICKS = 3;
const at = (sec) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;
const kindOf = (type) => (type === 'loveworld' ? 'singers' : type);
const shortTitle = (t, n = 32) => (t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t);

export async function buildBriefing(env, authorization, uid, deps = {}, { now = Date.now() } = {}) {
  const fetchFn = deps.fetchFn || fetch;
  const [live, home, recent] = await Promise.allSettled([
    (deps.liveStatus || (() => defaultLiveStatus(env, authorization, { fetchFn })))(),
    (deps.homeSections || (() => defaultHomeSections(env, authorization, uid, {}, { fetchFn, now })))(),
    (deps.recentPublished || (() => defaultRecent(env, authorization, { fetchFn, now })))(),
  ]);

  const out = { generatedAt: now, personalised: false, live: null, continue: null, picks: [], newThisWeek: null, prompts: [] };

  if (live.status === 'fulfilled' && live.value.isLive) out.live = makeCard('live', 'live', live.value.title || 'Live now on TOP', 'Watch live now');

  if (home.status === 'fulfilled') {
    const h = home.value;
    out.personalised = h.personalized === true;
    const c = h.continue?.[0];
    if (c) out.continue = makeCard(c.type === 'lyrical' ? 'lyrical' : 'testimony', c.id, c.title, `Continue from ${at(c.positionSec || 0)}`);
    const list = h.personalized && h.forYou?.length ? h.forYou : h.featured || [];
    out.picks = list
      .slice(0, PICKS)
      .map((i) => makeCard(kindOf(i.type), i.id, i.title, i.reasonText || ''))
      .filter(Boolean);
  }

  if (recent.status === 'fulfilled') out.newThisWeek = recent.value.length;

  // Questions that fit what is happening now. Each one is answered by a tool, from real data.
  const prompts = [];
  if (out.live) prompts.push({ label: 'What’s on live now?', prompt: 'Is the live broadcast on now, and what is it?' });
  if (out.continue) prompts.push({ label: `Continue “${shortTitle(out.continue.title)}”`, prompt: 'What was I watching? Help me continue.' });
  if (out.newThisWeek) prompts.push({ label: `${out.newThisWeek} new this week`, prompt: 'What is new this week?' });
  if (out.picks.length) prompts.push({ label: 'Recommend something for me', prompt: 'Recommend something for me, and tell me why.' });
  out.prompts = prompts.slice(0, 4);
  return out;
}
