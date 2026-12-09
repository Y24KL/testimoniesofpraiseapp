/**
 * Reading Praxiom's briefing (POST /api/ai/briefing). Pure, so it is tested in Node: every card goes through the
 * same checks as assistant cards, and suggested questions are short plain strings or are dropped.
 */
import { parseCards, type AssistantCard } from './cards';

export interface BriefingPrompt {
  label: string;
  prompt: string;
}

export interface Briefing {
  live: AssistantCard | null;
  continue: AssistantCard | null;
  picks: AssistantCard[];
  personalised: boolean;
  newThisWeek: number | null;
  prompts: BriefingPrompt[];
}

const one = (v: unknown, kinds: string[]): AssistantCard | null => {
  const [card] = parseCards(v ? [v] : []);
  return card && kinds.includes(card.kind) ? card : null;
};

export function readBriefing(data: unknown): Briefing | null {
  if (!data || typeof data !== 'object') return null;
  const d = data as Record<string, unknown>;
  const prompts: BriefingPrompt[] = [];
  for (const p of Array.isArray(d.prompts) ? d.prompts.slice(0, 4) : []) {
    const r = (p && typeof p === 'object' ? p : {}) as Record<string, unknown>;
    if (typeof r.label === 'string' && typeof r.prompt === 'string' && r.label.trim() && r.prompt.trim() && r.label.length <= 60 && r.prompt.length <= 200) {
      prompts.push({ label: r.label.trim(), prompt: r.prompt.trim() });
    }
  }
  return {
    live: one(d.live, ['live']),
    continue: one(d.continue, ['testimony', 'lyrical']),
    picks: parseCards(d.picks).slice(0, 3),
    personalised: d.personalised === true,
    newThisWeek: typeof d.newThisWeek === 'number' && Number.isFinite(d.newThisWeek) && d.newThisWeek >= 0 ? Math.floor(d.newThisWeek) : null,
    prompts,
  };
}

export const isEmptyBriefing = (b: Briefing | null) => !b || (!b.live && !b.continue && b.picks.length === 0 && b.prompts.length === 0);
