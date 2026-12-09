import { fetch as streamingFetch } from 'expo/fetch';
import { auth } from '@/api/firebase';
import { CONFIG } from '@/constants/config';
import { parseCards, type AssistantCard } from '@/ai/cards';
import { checkMemoryText } from '@/ai/memoryRules';
import { AssistantError, runAssistantStream, type StreamHandlers } from '@/ai/streamCore';

export interface AssistantMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface AssistantTestimony {
  id: string;
  title: string;
  description: string;
}

export interface AssistantClip {
  testimonyId: string;
  title: string;
  startSec: number;
  startLabel: string;
  description: string;
}

export interface AssistantSource {
  title: string;
  url: string;
  snippet: string;
}

export interface AssistantReply {
  reply: string;
  testimonies: AssistantTestimony[];
  /** Moments inside testimony videos, each with the second to start from. */
  clips: AssistantClip[];
  /** External web sources. Shown separately and labelled, never mixed with app content. */
  sources: AssistantSource[];
  /** A screen the assistant suggested; the app only opens names from its own list. */
  navigate: string | null;
  /** Verified content cards, built from records the assistant read. See cards.ts. */
  cards: AssistantCard[];
  /** A preference Praxiom offers to remember. Nothing is saved unless the person taps Save. */
  memoryProposal: { text: string } | null;
}

/** The screens the assistant may open, mapped to real app routes. Anything else is ignored. */
export const ASSISTANT_TARGETS: Record<string, { route: 'Tabs' | 'Stack'; screen: string; params?: object }> = {
  live: { route: 'Tabs', screen: 'Live' },
  radio: { route: 'Tabs', screen: 'Listen' },
  adotopoc: { route: 'Stack', screen: 'Adotopoc' },
  written: { route: 'Stack', screen: 'WrittenTestimonies' },
  testimonies: { route: 'Tabs', screen: 'Testimonies' },
  sponsor: { route: 'Stack', screen: 'Sponsor' },
  downloads: { route: 'Tabs', screen: 'Downloads' },
  lyrical: { route: 'Stack', screen: 'LyricalAnalysis' },
  articles: { route: 'Stack', screen: 'Articles' },
  singers: { route: 'Stack', screen: 'LoveworldSingers' },
  myTop: { route: 'Stack', screen: 'MyTop' },
  notificationSettings: { route: 'Stack', screen: 'NotificationSettings' },
  invite: { route: 'Stack', screen: 'ReferralDashboard' },
  feedback: { route: 'Stack', screen: 'Feedback' },
  profile: { route: 'Stack', screen: 'Profile' },
  memory: { route: 'Stack', screen: 'PraxiomMemory' },
};

export { AssistantError, AssistantInterrupted } from '@/ai/streamCore';
export type { StreamHandlers } from '@/ai/streamCore';

/**
 * Items shown earlier in this chat, so "tell me more about the second one" can be answered. The title is only a
 * label: the Worker reads the item again by kind and id with the person's own sign-in before describing it.
 */
export interface ShownItem {
  kind: AssistantCard['kind'];
  id: string;
  title: string;
}

/** Turns the Worker's answer (JSON endpoint or the stream's "done" event) into a checked reply. */
export function normalizeReply(data: unknown): AssistantReply {
  const d = (data && typeof data === 'object' ? data : {}) as Record<string, unknown>;
  return {
    reply: String(d.reply ?? ''),
    testimonies: Array.isArray(d.testimonies) ? (d.testimonies as AssistantTestimony[]) : [],
    clips: Array.isArray(d.clips) ? (d.clips as AssistantClip[]) : [],
    sources: Array.isArray(d.sources) ? (d.sources as AssistantSource[]) : [],
    navigate: typeof d.navigate === 'string' && ASSISTANT_TARGETS[d.navigate] ? d.navigate : null,
    cards: parseCards(d.cards),
    memoryProposal: readProposal(d.memoryProposal),
  };
}

/** A memory proposal is shown only if it passes the same checks as a saved memory. */
function readProposal(value: unknown): { text: string } | null {
  const text = value && typeof value === 'object' ? (value as { text?: unknown }).text : undefined;
  const checked = checkMemoryText(text);
  return checked.ok ? { text: checked.text } : null;
}

async function idToken(): Promise<string> {
  const user = auth.currentUser;
  if (!user) throw new AssistantError('Sign in to use Praxiom.');
  try {
    return await user.getIdToken();
  } catch {
    throw new AssistantError('Your sign-in has expired. Please sign in again.');
  }
}

/** Sends the chat so far and returns the next answer. Pass an AbortSignal to support "Stop". */
export async function askAssistant(messages: AssistantMessage[], signal?: AbortSignal, context?: { shown?: ShownItem[] }): Promise<AssistantReply> {
  const token = await idToken();

  let response: Response;
  try {
    response = await fetch(`${CONFIG.authApiUrl}/api/ai/assistant`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages, ...(context ? { context } : {}) }),
      signal,
    });
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e;
    throw new AssistantError('No connection. Check your internet and try again.');
  }

  const data = (await response.json().catch(() => null)) as (Partial<AssistantReply> & { error?: string }) | null;
  if (!response.ok || !data) {
    throw new AssistantError(data?.error || 'The assistant is not available right now. Please try again.');
  }
  return normalizeReply(data);
}

/**
 * Streams the next answer: text appears as Praxiom writes it. Resolves with the same reply as askAssistant.
 * Falls back to the JSON endpoint when streaming is not possible; see runAssistantStream (streamCore.ts).
 */
export async function streamAssistant(messages: AssistantMessage[], handlers: StreamHandlers, signal?: AbortSignal, context?: { shown?: ShownItem[] }): Promise<AssistantReply> {
  const token = await idToken();
  return runAssistantStream({
    url: `${CONFIG.authApiUrl}/api/ai/assistant/stream`,
    token,
    body: { messages, ...(context ? { context } : {}) },
    handlers,
    signal,
    fetchImpl: streamingFetch as unknown as typeof fetch,
    normalize: normalizeReply,
    fallback: () => askAssistant(messages, signal, context),
  });
}
