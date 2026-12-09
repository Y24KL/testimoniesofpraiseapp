import React, { useContext, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Keyboard, KeyboardAvoidingView, Linking, Modal, Platform, Pressable, ScrollView, StyleSheet, View, type StyleProp, type TextStyle } from 'react-native';
import { Text, TextInput } from '@/components/AppText';
import Ionicons from '@expo/vector-icons/Ionicons';
import * as Clipboard from 'expo-clipboard';
import { BottomTabBarHeightContext } from '@react-navigation/bottom-tabs';
import { useNavigation } from '@react-navigation/native';
import { ASSISTANT_TARGETS, AssistantError, AssistantInterrupted, streamAssistant, type AssistantMessage, type ShownItem } from '@/ai/assistant';
import { cardTarget, type AssistantCard } from '@/ai/cards';
import { isEmptyBriefing, loadBriefing, type Briefing } from '@/ai/briefing';
import { saveMemoryItem } from '@/ai/memory';
import { readAloudAvailable, speak, startListening, stopSpeaking, voiceInputAvailable, type Listening } from '@/ai/voice';
import { speakableText, withTranscript } from '@/ai/voiceText';
import { groupByDate, loadConversations, previewOf, syncConversations, titleFrom, type Conversation, type StoredTurn } from '@/ai/chatHistory';
import { useAuth } from '@/auth/AuthContext';
import { Screen } from '@/components/Screen';
import { TopBar } from '@/components/TopBar';
import { colors, radius, type as t } from '@/constants/theme';
import { isWebUrl } from '@/utils/openExternal';

/** Labels for verified cards. Each kind has one label, so the screen never guesses what a card is. */
const CARD_LABEL: Record<AssistantCard['kind'], string> = {
  testimony: 'Testimony',
  clip: 'Moment in a video',
  lyrical: 'Lyrical analysis',
  article: 'Article',
  live: 'Live now',
  written: 'Written testimony',
  singers: 'LoveWorld Singers',
};

const MAX_CHARS = 1000;

/** What the status line says while Praxiom works. Unknown tools get a general label. */
const TOOL_LABEL: Record<string, string> = {
  search_testimonies: 'Searching testimonies…',
  search_clips: 'Looking inside the videos…',
  search_lyrical: 'Searching lyrical analyses…',
  search_articles: 'Searching articles…',
  search_written: 'Searching written testimonies…',
  search_singers: 'Searching LoveWorld Singers videos…',
  search_everything: 'Searching all of TOP…',
  get_live_status: 'Checking the live broadcast…',
  list_recent: 'Looking at what is new…',
  get_item_details: 'Reading the details…',
  get_saved: 'Looking at your saved items…',
  get_continue_watching: 'Looking at what you were watching…',
  get_recommendations: 'Finding picks for you…',
  get_my_interests: 'Checking your interests…',
  remember_preference: 'Preparing to remember that…',
  open_screen: 'Finding the right screen…',
};
const phaseLabel = (phase: string, tool?: string) =>
  phase === 'tool' ? (tool && TOOL_LABEL[tool]) || 'Looking that up…' : phase === 'writing' ? 'Writing…' : 'Thinking…';

/** The answer being written right now: text so far, cards found so far, and what Praxiom is doing. */
interface LiveAnswer {
  text: string;
  cards: AssistantCard[];
  phase: string;
  tool?: string;
}

/** Cards shown earlier in a chat (newest last), so follow-ups like "the second one" work. Live has nothing to read. */
function shownItems(turns: StoredTurn[]): ShownItem[] {
  const out: ShownItem[] = [];
  const seen = new Set<string>();
  for (const turn of turns)
    for (const c of turn.cards ?? []) {
      const key = `${c.kind === 'clip' ? 'testimony' : c.kind}:${c.id}`;
      if (c.kind === 'live' || seen.has(key)) continue;
      seen.add(key);
      out.push({ kind: c.kind, id: c.id, title: c.title });
    }
  return out.slice(-8);
}
/** The Worker accepts at most 12 messages per request, so only the latest ones are sent. */
const MAX_HISTORY_MESSAGES = 12;
const WELCOME_HINT = 'Discover testimonies, explore resources, get answers and find your way around Testimonies of Praise.';

type Suggestion = { label: string; icon: string; prompt: string | null };
const SUGGESTIONS: Suggestion[] = [
  { label: 'Find a testimony', icon: 'search-outline', prompt: 'Help me find a testimony.' },
  { label: 'Explore resources', icon: 'library-outline', prompt: 'What resources can I explore in the app?' },
  { label: 'What is new this week?', icon: 'sparkles-outline', prompt: 'What is new this week?' },
  { label: 'Recommend something', icon: 'musical-notes-outline', prompt: 'Recommend something to listen to.' },
  { label: 'Help with my account', icon: 'person-circle-outline', prompt: null },
  { label: 'Where can I watch live?', icon: 'videocam-outline', prompt: 'Where can I watch live?' },
  { label: 'Ask me anything', icon: 'chatbubble-ellipses-outline', prompt: '' },
];

type AccountItem =
  | { label: string; icon: string; prompt: string }
  | { label: string; icon: string; screen: string; params?: Record<string, unknown> };
const ACCOUNT_HELP: AccountItem[] = [
  { label: 'I forgot my password', icon: 'key-outline', screen: 'ForgotPassword' },
  { label: 'I cannot sign in', icon: 'log-in-outline', screen: 'EmailAuth', params: { mode: 'signin' } },
  { label: 'Google sign-in is not working', icon: 'logo-google', prompt: 'Google sign-in is not working for me. What should I try?' },
  { label: "I haven't received my verification code", icon: 'mail-unread-outline', screen: 'VerifyEmail' },
  { label: 'I need help accessing my account', icon: 'help-circle-outline', prompt: 'I need help accessing my account. What can I do?' },
];

const FOLLOW_UPS: { label: string; prompt: string }[] = [
  { label: 'Explain further', prompt: 'Please explain that in more detail.' },
  { label: 'Find related testimonies', prompt: 'Find testimonies related to that.' },
  { label: 'I need more help', prompt: 'I need more help with this.' },
];

/** Opens on KingsChat if the app is installed, otherwise in the browser. */
const SUPPORT_URL = 'https://kingschat.online/user/topappsupport';

/** Bold text: **like this**. Quotes inside the bold are dropped, since they add noise. */
function InlineText({ text, style }: { text: string; style: StyleProp<TextStyle> }) {
  const parts = text.replace(/\*{3,}/g, '**').split(/(\*\*[^*]+\*\*)/g);
  return (
    <Text style={style}>
      {parts.map((part, i) =>
        part.startsWith('**') && part.endsWith('**') && part.length > 4 ? (
          <Text key={i} style={{ fontWeight: '800' }}>{part.slice(2, -2).replace(/^["“”]|["“”]$/g, '')}</Text>
        ) : (
          <Text key={i}>{part}</Text>
        ),
      )}
    </Text>
  );
}

/** Shows an assistant reply with paragraphs, bold text and bullet lists. */
function FormattedReply({ text }: { text: string }) {
  const blocks: React.ReactNode[] = [];
  let items: string[] = [];
  const flush = () => {
    if (items.length === 0) return;
    blocks.push(
      <View key={`list${blocks.length}`} style={{ gap: 6 }}>
        {items.map((item, i) => (
          <View key={i} style={{ flexDirection: 'row', gap: 8, paddingRight: 4 }}>
            <Text style={styles.text}>•</Text>
            <InlineText text={item} style={[styles.text, { flex: 1 }]} />
          </View>
        ))}
      </View>,
    );
    items = [];
  };
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    const bullet = line.match(/^[-*•]\s+(.*)$/);
    if (bullet) {
      items.push(bullet[1]);
    } else if (line === '') {
      flush();
    } else {
      flush();
      blocks.push(<InlineText key={`p${blocks.length}`} text={line} style={styles.text} />);
    }
  }
  flush();
  return <View style={{ gap: 10 }}>{blocks}</View>;
}

const timeLabel = (at: number) => new Date(at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

function withConversation(list: Conversation[], id: string, title: string, turns: StoredTurn[], now: number): Conversation[] {
  const existing = list.find((c) => c.id === id);
  const updated: Conversation = { id, title: existing?.title ?? title, updatedAt: now, turns };
  return [updated, ...list.filter((c) => c.id !== id)].sort((a, b) => b.updatedAt - a.updatedAt);
}

export function AssistantScreen() {
  const nav = useNavigation<any>();
  const { user } = useAuth();
  const uid = user?.uid ?? null;
  const tabBarHeight = useContext(BottomTabBarHeightContext) ?? 0;

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [keyboardLift, setKeyboardLift] = useState(0);
  const [live, setLive] = useState<LiveAnswer | null>(null);
  const liveRef = useRef<LiveAnswer | null>(null);
  const flushTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const listRef = useRef<FlatList<StoredTurn>>(null);
  const inputRef = useRef<TextInput>(null);
  const lastQuestion = useRef<string | null>(null);
  const latest = useRef<Conversation[]>([]);
  const uidRef = useRef<string | null>(null);

  const active = conversations.find((c) => c.id === activeId) ?? null;
  const turns = active?.turns ?? [];
  const lastTurn = turns[turns.length - 1];

  // Load this account's chats. Switching account or signing out clears what is on screen first.
  useEffect(() => {
    let cancelled = false;
    uidRef.current = uid;
    abortRef.current?.abort();
    setActiveId(null);
    setError(null);
    setBusy(false);
    if (!uid) {
      latest.current = [];
      setConversations([]);
      return;
    }
    void loadConversations(uid).then((list) => {
      if (cancelled) return;
      latest.current = list;
      setConversations(list);
    });
    return () => {
      cancelled = true;
    };
  }, [uid]);

  // Keep the newest message in view and the composer above the Android keyboard.
  // iOS uses KeyboardAvoidingView; Android does not resize the window here, so lift by the keyboard height.
  useEffect(() => {
    const show = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow', (e) => {
      if (Platform.OS === 'android') setKeyboardLift(Math.max(0, e.endCoordinates.height - tabBarHeight));
      listRef.current?.scrollToEnd({ animated: true });
    });
    const hide = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide', () => setKeyboardLift(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, [tabBarHeight]);

  // ---------------- briefing: what is worth attention right now (real reads, no model call) ----------------
  const [briefing, setBriefing] = useState<Briefing | null>(null);
  useEffect(() => {
    if (!uid || activeId) return;
    let alive = true;
    void loadBriefing().then((b) => alive && setBriefing(b));
    return () => {
      alive = false;
    };
  }, [uid, activeId]);

  // ---------------- voice ----------------
  // Mic: what is heard is shown in the box as it comes in; the person reviews it and taps Send.
  const [canListen] = useState(() => voiceInputAvailable());
  const [canSpeak] = useState(() => readAloudAvailable());
  const [listening, setListening] = useState(false);
  const [heard, setHeard] = useState('');
  const listenRef = useRef<Listening | null>(null);
  const typedBefore = useRef('');
  const [speakingId, setSpeakingId] = useState<string | null>(null);

  const toggleListening = async () => {
    if (listening) return listenRef.current?.stop();
    stopSpeaking();
    setSpeakingId(null);
    setError(null);
    typedBefore.current = input;
    setHeard('');
    setListening(true);
    listenRef.current = await startListening({
      onPartial: (text) => setHeard(text),
      onFinal: (text) => {
        setHeard('');
        setInput(withTranscript(typedBefore.current, text, MAX_CHARS));
      },
      onEnd: (message) => {
        listenRef.current = null;
        setListening(false);
        setHeard('');
        if (message) setError(message);
      },
    });
  };

  const toggleSpeaking = (turn: StoredTurn) => {
    if (speakingId === turn.id) {
      stopSpeaking();
      return setSpeakingId(null);
    }
    if (speak(speakableText(turn.content), () => setSpeakingId((cur) => (cur === turn.id ? null : cur)))) setSpeakingId(turn.id);
  };

  // Leaving the screen stops the microphone and the voice.
  useEffect(
    () => () => {
      listenRef.current?.cancel();
      stopSpeaking();
    },
    [],
  );

  const commit = (next: Conversation[]) => {
    const sorted = [...next].sort((a, b) => b.updatedAt - a.updatedAt);
    const prev = latest.current;
    latest.current = sorted;
    setConversations(sorted);
    const owner = uidRef.current;
    if (owner) syncConversations(owner, prev, sorted);
  };

  const send = async (text?: string) => {
    const question = (text ?? input).trim();
    if (!question || busy) return;
    if (question.length > MAX_CHARS) return setError(`Keep your question under ${MAX_CHARS} characters.`);
    listenRef.current?.cancel();
    stopSpeaking();
    setSpeakingId(null);
    setError(null);
    lastQuestion.current = question;

    const now = Date.now();
    const id = activeId ?? `c${now}`;
    const base = latest.current.find((c) => c.id === id);
    const sent: StoredTurn[] = [...(base?.turns ?? []), { id: `u${now}`, role: 'user', content: question, at: now }];
    commit(withConversation(latest.current, id, titleFrom(question), sent, now));
    setActiveId(id);
    setInput('');
    setBusy(true);

    const controller = new AbortController();
    abortRef.current = controller;
    // Streamed text is gathered in a ref and drawn at most every 60 ms, so fast streams stay smooth.
    const startLive: LiveAnswer = { text: '', cards: [], phase: 'thinking' };
    liveRef.current = startLive;
    setLive(startLive);
    const update = (patch: Partial<LiveAnswer>, now = false) => {
      if (!liveRef.current) return;
      liveRef.current = { ...liveRef.current, ...patch };
      if (now) {
        if (flushTimer.current) clearTimeout(flushTimer.current);
        flushTimer.current = null;
        setLive(liveRef.current);
      } else if (!flushTimer.current) {
        flushTimer.current = setTimeout(() => {
          flushTimer.current = null;
          setLive(liveRef.current);
        }, 60);
      }
    };
    const savePartial = (kind: 'stopped' | 'lost') => {
      const partial = liveRef.current;
      if (!partial || !partial.text.trim()) return false;
      const at = Date.now();
      const turn: StoredTurn = { id: `a${at}`, role: 'assistant', content: partial.text.trim(), at, cards: partial.cards, interrupted: kind };
      commit(withConversation(latest.current, id, titleFrom(question), [...sent, turn], at));
      return true;
    };
    try {
      const history: AssistantMessage[] = sent.slice(-MAX_HISTORY_MESSAGES).map(({ role, content }) => ({ role, content }));
      const answer = await streamAssistant(
        history,
        {
          onStatus: ({ phase, tool }) => update({ phase, tool }, true),
          onDelta: (text) => update({ text: (liveRef.current?.text ?? '') + text, phase: 'writing' }),
          onRetract: () => update({ text: '' }, true),
          onCards: (cards) => update({ cards }, true),
        },
        controller.signal,
        { shown: shownItems(base?.turns ?? []) },
      );
      const replyAt = Date.now();
      const reply: StoredTurn = {
        id: `a${replyAt}`,
        role: 'assistant',
        content: answer.reply || 'I could not find an answer to that.',
        at: replyAt,
        testimonies: answer.testimonies,
        clips: answer.clips,
        sources: answer.sources,
        navigate: answer.navigate,
        cards: answer.cards,
        ...(answer.memoryProposal ? { memoryProposal: { text: answer.memoryProposal.text, state: 'pending' as const } } : {}),
      };
      commit(withConversation(latest.current, id, titleFrom(question), [...sent, reply], replyAt));
    } catch (e) {
      if ((e as Error).name === 'AbortError') {
        if (!savePartial('stopped')) setError('Stopped. You can ask again.');
      } else if (e instanceof AssistantInterrupted) {
        savePartial('lost');
        setError(e.message);
      } else {
        setError(e instanceof AssistantError ? e.message : 'Something went wrong. Please try again.');
      }
    } finally {
      if (flushTimer.current) clearTimeout(flushTimer.current);
      flushTimer.current = null;
      liveRef.current = null;
      setLive(null);
      abortRef.current = null;
      setBusy(false);
    }
  };

  const stop = () => abortRef.current?.abort();

  /** The person's answer to "Remember this?". Saving writes to their own account; nothing is saved otherwise. */
  const [memoryBusy, setMemoryBusy] = useState<string | null>(null);
  const answerMemory = async (chatId: string, turn: StoredTurn, save: boolean) => {
    if (!turn.memoryProposal || memoryBusy) return;
    const setState = (state: 'saved' | 'declined') =>
      commit(
        latest.current.map((c) =>
          c.id === chatId ? { ...c, turns: c.turns.map((x) => (x.id === turn.id && x.memoryProposal ? { ...x, memoryProposal: { ...x.memoryProposal, state } } : x)) } : c,
        ),
      );
    if (!save) return setState('declined');
    if (!uid) return setError('Sign in to let Praxiom remember things.');
    setMemoryBusy(turn.id);
    try {
      await saveMemoryItem(uid, turn.memoryProposal.text);
      setState('saved');
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : 'That could not be saved. Please try again.');
    } finally {
      setMemoryBusy(null);
    }
  };

  const newChat = () => {
    setActiveId(null);
    setError(null);
    setHistoryOpen(false);
  };

  const openChat = (c: Conversation) => {
    setActiveId(c.id);
    setError(null);
    setHistoryOpen(false);
  };

  const deleteChat = (c: Conversation) => {
    Alert.alert('Delete this chat?', `“${c.title}” will be removed from your account on all your devices.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          commit(latest.current.filter((x) => x.id !== c.id));
          if (activeId === c.id) setActiveId(null);
        },
      },
    ]);
  };

  const saveRename = () => {
    const title = renameText.trim();
    if (renamingId && title) {
      commit(latest.current.map((c) => (c.id === renamingId ? { ...c, title: title.slice(0, 80) } : c)));
    }
    setRenamingId(null);
  };

  const copy = async (turn: StoredTurn) => {
    await Clipboard.setStringAsync(turn.content);
    setCopiedId(turn.id);
    setTimeout(() => setCopiedId((cur) => (cur === turn.id ? null : cur)), 1500);
  };

  const openScreen = (key: string) => {
    const target = ASSISTANT_TARGETS[key];
    if (!target) return;
    if (target.route === 'Tabs') nav.navigate('Tabs', { screen: target.screen });
    else nav.navigate(target.screen);
  };

  /** Opens a verified card by its kind and id. The link text is never used to navigate. */
  const openCard = (card: AssistantCard) => {
    const target = cardTarget(card);
    if (target.screen === 'Live') nav.navigate('Tabs', { screen: 'Live' });
    else if (target.screen === 'TestimonyDetails') nav.navigate('TestimonyDetails', target.params);
    else if (target.screen === 'LyricalAnalysisVideo') nav.navigate('LyricalAnalysisVideo', target.params);
    else if (target.screen === 'WrittenTestimony') nav.navigate('WrittenTestimony', target.params);
    else if (target.screen === 'LoveworldSingerVideo') nav.navigate('LoveworldSingerVideo', target.params);
    else nav.navigate('ArticleDetails', target.params);
  };

  const runSuggestion = (prompt: string | null) => {
    if (prompt === null) return;
    if (prompt === '') inputRef.current?.focus();
    else void send(prompt);
  };

  const openSupport = async () => {
    try {
      await Linking.openURL(SUPPORT_URL);
    } catch {
      Alert.alert('Could not open KingsChat', `Visit ${SUPPORT_URL} in your browser.`);
    }
  };

  const runAccount = (item: AccountItem) => {
    if ('prompt' in item) void send(item.prompt);
    else nav.navigate(item.screen, item.params);
  };

  const filtered = search.trim()
    ? conversations.filter((c) => `${c.title} ${previewOf(c)}`.toLowerCase().includes(search.trim().toLowerCase()))
    : conversations;
  const groups = groupByDate(filtered);

  const welcome = (
    <View style={styles.welcome}>
      <Text style={styles.hello}>Hello! I’m Praxiom, your AI assistant here in the Testimonies of Praise app.</Text>
      <Text style={styles.howCan}>How can I help you today?</Text>
      <Text style={styles.hint}>{WELCOME_HINT}</Text>
      {briefing && !isEmptyBriefing(briefing) ? (
        <View style={styles.briefing} accessibilityLabel="Right now for you">
          <Text style={styles.sectionTitle}>Right now for you</Text>
          {[briefing.live, briefing.continue].filter((c): c is AssistantCard => c !== null).map((c) => (
            <Pressable
              key={`${c.kind}-${c.id}`}
              onPress={() => openCard(c)}
              style={({ pressed }) => [styles.card, c.kind === 'live' && styles.liveCard, pressed && styles.pressed]}
              accessibilityRole="link"
              accessibilityLabel={`${c.kind === 'live' ? 'Live now' : 'Continue'}: ${c.title}`}
            >
              <Text style={[styles.label, c.kind === 'live' && { color: colors.accent }]}>{c.kind === 'live' ? '● LIVE NOW' : 'CONTINUE'}</Text>
              <Text style={styles.cardTitle} numberOfLines={2}>{c.title}</Text>
              {c.subtitle ? <Text style={styles.cardText} numberOfLines={1}>{c.subtitle}</Text> : null}
            </Pressable>
          ))}
          {briefing.picks.length ? (
            <>
              <Text style={styles.label}>{briefing.personalised ? 'PICKED FOR YOU' : 'FEATURED'}</Text>
              {briefing.picks.map((c) => (
                <Pressable
                  key={`${c.kind}-${c.id}`}
                  onPress={() => openCard(c)}
                  style={({ pressed }) => [styles.card, pressed && styles.pressed]}
                  accessibilityRole="link"
                  accessibilityLabel={`${CARD_LABEL[c.kind]}: ${c.title}`}
                >
                  <Text style={styles.label}>{CARD_LABEL[c.kind]}</Text>
                  <Text style={styles.cardTitle} numberOfLines={2}>{c.title}</Text>
                  {c.subtitle ? <Text style={styles.cardText} numberOfLines={1}>{c.subtitle}</Text> : null}
                </Pressable>
              ))}
            </>
          ) : null}
          {briefing.prompts.length ? (
            <View style={styles.chips}>
              {briefing.prompts.map((p) => (
                <Pressable key={p.label} onPress={() => runSuggestion(p.prompt)} style={styles.chip} accessibilityRole="button">
                  <Text style={styles.chipText} numberOfLines={1}>{p.label}</Text>
                </Pressable>
              ))}
            </View>
          ) : null}
        </View>
      ) : null}
      <View style={styles.grid}>
        {SUGGESTIONS.map((s) => (
          <Pressable
            key={s.label}
            onPress={() => (s.label === 'Help with my account' ? setAccountOpen((open) => !open) : runSuggestion(s.prompt))}
            style={({ pressed }) => [styles.suggestion, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel={s.label}
          >
            <Ionicons name={s.icon as any} size={20} color={colors.accent} />
            <Text style={styles.suggestionText}>{s.label}</Text>
          </Pressable>
        ))}
      </View>
      {accountOpen ? (
        <View style={styles.account}>
          <Text style={styles.sectionTitle}>How can I help with your account?</Text>
          {ACCOUNT_HELP.map((item) => (
            <Pressable key={item.label} onPress={() => runAccount(item)} style={styles.accountRow} accessibilityRole="button">
              <Ionicons name={item.icon as any} size={18} color={colors.accent} />
              <Text style={styles.accountText}>{item.label}</Text>
              <Ionicons name="chevron-forward" size={16} color={colors.textSubtle} />
            </Pressable>
          ))}
          <Text style={styles.support}>
            Still having trouble? Contact the Testimonies of Praise support team for further assistance.
          </Text>
          <Pressable onPress={() => void openSupport()} style={styles.supportButton} accessibilityRole="link" accessibilityLabel="Contact TOP support on KingsChat">
            <Ionicons name="chatbubbles-outline" size={18} color={colors.onAccent} />
            <Text style={styles.supportButtonText}>Contact @topappsupport on KingsChat</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );

  const renderCards = (cards: AssistantCard[]) => (
    <View style={{ gap: 6, marginTop: 8 }}>
      <Text style={styles.label}>Found in Testimonies of Praise</Text>
      {cards.map((c) => (
        <Pressable
          key={`${c.kind}-${c.id}-${c.startSec ?? ''}`}
          onPress={() => openCard(c)}
          style={({ pressed }) => [styles.card, pressed && styles.pressed]}
          accessibilityRole="link"
          accessibilityLabel={`${CARD_LABEL[c.kind]}: ${c.title}`}
        >
          <Text style={styles.label}>{CARD_LABEL[c.kind]}</Text>
          <Text style={styles.cardTitle} numberOfLines={2}>{c.title}</Text>
          {c.subtitle ? <Text style={styles.cardText} numberOfLines={1}>{c.subtitle}</Text> : null}
        </Pressable>
      ))}
    </View>
  );

  /** The answer as it streams in, or a "working" line until the first words arrive. */
  const liveFooter = busy ? (
    live && (live.text || live.cards.length) ? (
      <View style={styles.row} accessibilityLiveRegion="polite">
        <View style={[styles.bubble, styles.bot]}>
          {live.text ? <FormattedReply text={`${live.text}▍`} /> : <Text style={styles.label}>{phaseLabel(live.phase, live.tool)}</Text>}
          {live.cards.length ? renderCards(live.cards) : null}
        </View>
        <View style={styles.typing}>
          <ActivityIndicator size="small" color={colors.accent} />
          <Text style={styles.label}>{phaseLabel(live.phase, live.tool)}</Text>
          <Pressable onPress={stop} hitSlop={8} accessibilityRole="button" accessibilityLabel="Stop answering">
            <Text style={styles.stop}>Stop</Text>
          </Pressable>
        </View>
      </View>
    ) : (
      <View style={styles.typing} accessibilityLabel="Praxiom is working on your answer">
        <ActivityIndicator color={colors.accent} />
        <Text style={styles.label}>{phaseLabel(live?.phase ?? 'thinking', live?.tool)}</Text>
        <Pressable onPress={stop} hitSlop={8} accessibilityRole="button" accessibilityLabel="Stop answering">
          <Text style={styles.stop}>Stop</Text>
        </Pressable>
      </View>
    )
  ) : null;

  const renderTurn = ({ item, index }: { item: StoredTurn; index: number }) => {
    const isLast = index === turns.length - 1;
    return (
      <View style={[styles.row, item.role === 'user' && styles.rowMe]}>
        <View style={[styles.bubble, item.role === 'user' ? styles.me : styles.bot]}>
          {item.role === 'user' ? (
            <Text selectable style={[styles.text, { color: colors.onAccent }]}>{item.content}</Text>
          ) : (
            <FormattedReply text={item.content} />
          )}

          {!item.cards?.length && item.testimonies && item.testimonies.length > 0 ? (
            <View style={{ gap: 6, marginTop: 8 }}>
              <Text style={styles.label}>From the app</Text>
              {item.testimonies.map((tm) => (
                <Pressable key={tm.id} onPress={() => nav.navigate('TestimonyDetails', { id: tm.id })} style={styles.card} accessibilityRole="link">
                  <Text style={styles.cardTitle} numberOfLines={2}>{tm.title}</Text>
                  {tm.description ? <Text style={styles.cardText} numberOfLines={2}>{tm.description}</Text> : null}
                </Pressable>
              ))}
            </View>
          ) : null}

          {!item.cards?.length && item.clips && item.clips.length > 0 ? (
            <View style={{ gap: 6, marginTop: 8 }}>
              <Text style={styles.label}>Moments in videos</Text>
              {item.clips.map((c) => (
                <Pressable
                  key={`${c.testimonyId}-${c.startSec}`}
                  onPress={() => nav.navigate('TestimonyDetails', { id: c.testimonyId, startAt: c.startSec })}
                  style={styles.card}
                  accessibilityRole="link"
                  accessibilityLabel={`Watch ${c.title} at ${c.startLabel}`}
                >
                  <Text style={styles.cardTitle} numberOfLines={2}>{c.title}</Text>
                  {c.description ? <Text style={styles.cardText} numberOfLines={2}>{c.description}</Text> : null}
                  <Text style={styles.linkText}>Watch at {c.startLabel}</Text>
                </Pressable>
              ))}
            </View>
          ) : null}

          {item.cards && item.cards.length > 0 ? renderCards(item.cards) : null}

          {item.interrupted ? (
            <Text style={styles.interrupted}>{item.interrupted === 'stopped' ? 'Stopped before the answer finished.' : 'The connection was lost before the answer finished.'}</Text>
          ) : null}

          {item.sources && item.sources.length > 0 ? (
            <View style={{ gap: 6, marginTop: 8 }}>
              <Text style={styles.label}>From the web (not from the app)</Text>
              {item.sources.filter((s) => isWebUrl(s.url)).map((s) => (
                <Pressable key={s.url} onPress={() => void Linking.openURL(s.url)} style={styles.card} accessibilityRole="link">
                  <Text style={styles.cardTitle} numberOfLines={2}>{s.title}</Text>
                  <Text style={styles.linkText} numberOfLines={1}>{s.url}</Text>
                </Pressable>
              ))}
            </View>
          ) : null}

          {item.navigate ? (
            <Pressable onPress={() => openScreen(item.navigate!)} style={styles.open} accessibilityRole="button">
              <Ionicons name="arrow-forward-circle-outline" size={18} color={colors.accent} />
              <Text style={styles.openText}>Open this screen</Text>
            </Pressable>
          ) : null}

          {item.memoryProposal && active ? (
            <View style={styles.memory} accessibilityLabel={`Praxiom offers to remember: ${item.memoryProposal.text}`}>
              <Text style={styles.label}>Remember this?</Text>
              <Text style={styles.cardTitle}>{item.memoryProposal.text}</Text>
              {item.memoryProposal.state === 'pending' ? (
                <View style={styles.memoryActions}>
                  <Pressable
                    onPress={() => void answerMemory(active.id, item, true)}
                    disabled={memoryBusy !== null}
                    style={({ pressed }) => [styles.memorySave, pressed && styles.pressed]}
                    accessibilityRole="button"
                    accessibilityLabel="Save this to Praxiom memory"
                  >
                    {memoryBusy === item.id ? <ActivityIndicator size="small" color={colors.onAccent} /> : <Text style={styles.memorySaveText}>Save</Text>}
                  </Pressable>
                  <Pressable onPress={() => void answerMemory(active.id, item, false)} disabled={memoryBusy !== null} hitSlop={8} accessibilityRole="button">
                    <Text style={styles.openText}>Not now</Text>
                  </Pressable>
                </View>
              ) : (
                <Pressable onPress={() => nav.navigate('PraxiomMemory')} accessibilityRole="link">
                  <Text style={styles.cardText}>{item.memoryProposal.state === 'saved' ? 'Saved to Praxiom memory. Manage it here.' : 'Not saved.'}</Text>
                </Pressable>
              )}
            </View>
          ) : null}

          {item.role === 'assistant' ? (
            <View style={styles.turnActions}>
              <Pressable onPress={() => void copy(item)} hitSlop={8} style={styles.copy} accessibilityRole="button" accessibilityLabel="Copy response">
                <Ionicons name={copiedId === item.id ? 'checkmark' : 'copy-outline'} size={14} color={colors.textMuted} />
                <Text style={styles.copyText}>{copiedId === item.id ? 'Copied' : 'Copy'}</Text>
              </Pressable>
              {canSpeak ? (
                <Pressable
                  onPress={() => toggleSpeaking(item)}
                  hitSlop={8}
                  style={styles.copy}
                  accessibilityRole="button"
                  accessibilityLabel={speakingId === item.id ? 'Stop reading aloud' : 'Read aloud'}
                >
                  <Ionicons name={speakingId === item.id ? 'stop-circle-outline' : 'volume-medium-outline'} size={14} color={speakingId === item.id ? colors.accent : colors.textMuted} />
                  <Text style={[styles.copyText, speakingId === item.id && { color: colors.accent }]}>{speakingId === item.id ? 'Stop' : 'Listen'}</Text>
                </Pressable>
              ) : null}
            </View>
          ) : null}
        </View>
        <Text style={styles.time}>{timeLabel(item.at)}</Text>

        {isLast && item.role === 'assistant' && !busy ? (
          <View style={styles.chips}>
            {FOLLOW_UPS.map((f) => (
              <Pressable key={f.label} onPress={() => void send(f.prompt)} style={styles.chip} accessibilityRole="button">
                <Text style={styles.chipText}>{f.label}</Text>
              </Pressable>
            ))}
          </View>
        ) : null}
      </View>
    );
  };

  return (
    <Screen>
      <TopBar
        title="Praxiom"
        onBack={() => nav.goBack()}
        right={
          <View style={styles.headerActions}>
            {active ? (
              <Pressable onPress={() => deleteChat(active)} hitSlop={10} accessibilityRole="button" accessibilityLabel="Delete this chat">
                <Ionicons name="trash-outline" size={20} color={colors.textMuted} />
              </Pressable>
            ) : null}
            <Pressable onPress={newChat} hitSlop={10} accessibilityRole="button" accessibilityLabel="New chat">
              <Ionicons name="create-outline" size={20} color={colors.textMuted} />
            </Pressable>
            <Pressable onPress={() => setHistoryOpen(true)} hitSlop={10} accessibilityRole="button" accessibilityLabel="Chat history">
              <Ionicons name="time-outline" size={20} color={colors.textMuted} />
            </Pressable>
            <Pressable onPress={() => nav.navigate('PraxiomMemory')} hitSlop={10} accessibilityRole="button" accessibilityLabel="Praxiom memory">
              <Ionicons name="bulb-outline" size={20} color={colors.textMuted} />
            </Pressable>
          </View>
        }
      />
      <View style={styles.status}>
        <View style={[styles.dot, busy && { backgroundColor: colors.accent }]} />
        <Text style={styles.statusText}>{busy ? phaseLabel(live?.phase ?? 'thinking', live?.tool) : 'Ready'}</Text>
        {uid ? <Text style={styles.storage}>Chats are saved to your account.</Text> : null}
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <FlatList
          ref={listRef}
          onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: true })}
          keyboardDismissMode="on-drag"
          data={turns}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          ListHeaderComponent={turns.length === 0 ? welcome : null}
          renderItem={renderTurn}
          ListFooterComponent={liveFooter}
        />

        {error ? (
          <View style={styles.errorRow} accessibilityRole="alert">
            <Text style={styles.error}>{error}</Text>
            {lastQuestion.current && !busy ? (
              <Pressable onPress={() => void send(lastQuestion.current!)} accessibilityRole="button">
                <Text style={styles.retry}>Retry</Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}

        <View style={[styles.composer, { marginBottom: keyboardLift }]}>
          <TextInput
            ref={inputRef}
            value={listening && heard ? withTranscript(typedBefore.current, heard, MAX_CHARS) : input}
            onChangeText={setInput}
            placeholder={listening ? 'Listening…' : 'Ask a question…'}
            placeholderTextColor={listening ? colors.accent : colors.textSubtle}
            multiline
            maxLength={MAX_CHARS}
            style={styles.input}
            editable={!busy && !listening}
            accessibilityLabel="Message the assistant"
          />
          {canListen ? (
            <Pressable
              onPress={() => void toggleListening()}
              disabled={busy}
              style={[styles.mic, listening && styles.micOn, busy && { opacity: 0.4 }]}
              accessibilityRole="button"
              accessibilityLabel={listening ? 'Stop listening' : 'Ask by voice'}
              accessibilityState={{ selected: listening }}
            >
              <Ionicons name={listening ? 'stop' : 'mic-outline'} size={20} color={listening ? colors.onAccent : colors.accent} />
            </Pressable>
          ) : null}
          <Pressable
            onPress={() => void send()}
            disabled={busy || !input.trim()}
            style={[styles.send, (busy || !input.trim()) && { opacity: 0.4 }]}
            accessibilityRole="button"
            accessibilityLabel="Send"
          >
            <Ionicons name="send" size={18} color={colors.onAccent} />
          </Pressable>
        </View>
      </KeyboardAvoidingView>

      <Modal visible={historyOpen} animationType="slide" onRequestClose={() => setHistoryOpen(false)}>
        <Screen>
          <TopBar title="Chat history" onBack={() => setHistoryOpen(false)} />
          <View style={styles.searchRow}>
            <Ionicons name="search-outline" size={18} color={colors.textSubtle} />
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="Search chats"
              placeholderTextColor={colors.textSubtle}
              style={styles.searchInput}
              accessibilityLabel="Search saved chats"
            />
          </View>
          <ScrollView contentContainerStyle={styles.historyList}>
            {groups.length === 0 ? (
              <Text style={styles.empty}>{uid ? 'No saved chats yet. Ask a question to start one.' : 'Sign in to save your chats.'}</Text>
            ) : null}
            {groups.map((group) => (
              <View key={group.label} style={{ gap: 8 }}>
                <Text style={styles.groupLabel}>{group.label}</Text>
                {group.items.map((c) =>
                  renamingId === c.id ? (
                    <View key={c.id} style={styles.renameRow}>
                      <TextInput
                        value={renameText}
                        onChangeText={setRenameText}
                        style={styles.renameInput}
                        maxLength={80}
                        autoFocus
                        accessibilityLabel="Chat name"
                        onSubmitEditing={saveRename}
                      />
                      <Pressable onPress={saveRename} accessibilityRole="button">
                        <Text style={styles.retry}>Save</Text>
                      </Pressable>
                    </View>
                  ) : (
                    <View key={c.id} style={styles.historyRow}>
                      <Pressable style={{ flex: 1, gap: 2 }} onPress={() => openChat(c)} accessibilityRole="button" accessibilityLabel={`Open ${c.title}`}>
                        <Text style={styles.cardTitle} numberOfLines={1}>{c.title}</Text>
                        <Text style={styles.cardText} numberOfLines={1}>{previewOf(c)}</Text>
                        <Text style={styles.time}>{timeLabel(c.updatedAt)}</Text>
                      </Pressable>
                      <Pressable
                        hitSlop={8}
                        onPress={() => {
                          setRenamingId(c.id);
                          setRenameText(c.title);
                        }}
                        accessibilityRole="button"
                        accessibilityLabel={`Rename ${c.title}`}
                      >
                        <Ionicons name="pencil-outline" size={18} color={colors.textMuted} />
                      </Pressable>
                      <Pressable hitSlop={8} onPress={() => deleteChat(c)} accessibilityRole="button" accessibilityLabel={`Delete ${c.title}`}>
                        <Ionicons name="trash-outline" size={18} color={colors.textMuted} />
                      </Pressable>
                    </View>
                  ),
                )}
              </View>
            ))}
            <Text style={styles.privacy}>
              Chats are saved to your account, so they appear on every device you sign in on. Only you can see them.
            </Text>
          </ScrollView>
        </Screen>
      </Modal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  status: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 16, paddingVertical: 6 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.success ?? colors.textSubtle },
  statusText: { ...t.caption, color: colors.textMuted },
  storage: { ...t.caption, color: colors.textSubtle, marginLeft: 'auto' },
  list: { padding: 16, gap: 14, flexGrow: 1 },
  welcome: { gap: 10, paddingVertical: 12 },
  briefing: { gap: 8, padding: 12, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  liveCard: { borderColor: colors.accent },
  hello: { ...t.h2, color: colors.text },
  howCan: { ...t.body, color: colors.text },
  hint: { ...t.small, color: colors.textMuted, marginBottom: 6 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  suggestion: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 10, borderRadius: radius.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.borderSoft },
  suggestionText: { ...t.small, color: colors.text, fontWeight: '600' },
  pressed: { opacity: 0.7 },
  account: { gap: 8, marginTop: 8, padding: 12, borderRadius: radius.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.borderSoft },
  sectionTitle: { ...t.small, color: colors.text, fontWeight: '700' },
  accountRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 },
  accountText: { ...t.small, color: colors.text, flex: 1 },
  support: { ...t.caption, color: colors.textMuted, marginTop: 4 },
  supportButton: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 8, marginTop: 6, paddingHorizontal: 14, paddingVertical: 10, borderRadius: radius.md, backgroundColor: colors.accent },
  supportButtonText: { ...t.small, color: colors.onAccent, fontWeight: '700' },
  row: { gap: 4, maxWidth: '100%' },
  rowMe: { alignItems: 'flex-end' },
  bubble: { maxWidth: '88%', padding: 12, borderRadius: radius.md, gap: 4 },
  me: { backgroundColor: colors.accent },
  bot: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.borderSoft },
  time: { ...t.caption, color: colors.textSubtle, paddingHorizontal: 4 },
  copy: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', marginTop: 4 },
  copyText: { ...t.caption, color: colors.textMuted },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 16, borderWidth: 1, borderColor: colors.accent },
  chipText: { ...t.caption, color: colors.accent, fontWeight: '700' },
  text: { ...t.body, color: colors.text },
  label: { ...t.caption, color: colors.textSubtle, fontWeight: '700' },
  card: { padding: 10, borderRadius: radius.sm, backgroundColor: colors.bg, borderWidth: 1, borderColor: colors.border, gap: 2 },
  cardTitle: { ...t.small, color: colors.text, fontWeight: '700' },
  cardText: { ...t.caption, color: colors.textMuted },
  linkText: { ...t.caption, color: colors.accent },
  open: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 },
  memory: { gap: 6, marginTop: 10, padding: 12, borderRadius: radius.md, borderWidth: 1, borderColor: colors.accent, backgroundColor: colors.accentSoft },
  memoryActions: { flexDirection: 'row', alignItems: 'center', gap: 16, marginTop: 4 },
  memorySave: { minWidth: 72, alignItems: 'center', paddingVertical: 8, paddingHorizontal: 16, borderRadius: radius.pill, backgroundColor: colors.accent },
  memorySaveText: { ...t.small, color: colors.onAccent, fontWeight: '800' },
  openText: { ...t.small, color: colors.accent, fontWeight: '700' },
  typing: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 8 },
  stop: { ...t.small, color: colors.danger, fontWeight: '700' },
  interrupted: { ...t.caption, color: colors.textSubtle, fontStyle: 'italic', marginTop: 6 },
  errorRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, paddingHorizontal: 16, paddingVertical: 8 },
  error: { ...t.small, color: colors.danger, flex: 1 },
  retry: { ...t.small, color: colors.accent, fontWeight: '800' },
  composer: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, padding: 12, borderTopWidth: 1, borderTopColor: colors.borderSoft },
  input: { flex: 1, maxHeight: 120, minHeight: 44, color: colors.text, backgroundColor: colors.surface, borderRadius: radius.md, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15 },
  send: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  mic: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  micOn: { backgroundColor: colors.accent },
  turnActions: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: 8, margin: 16, paddingHorizontal: 12, borderRadius: radius.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.borderSoft },
  searchInput: { flex: 1, color: colors.text, paddingVertical: 10, fontSize: 15 },
  historyList: { padding: 16, paddingTop: 0, gap: 16 },
  groupLabel: { ...t.caption, color: colors.textSubtle, fontWeight: '700', textTransform: 'uppercase' },
  historyRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: radius.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.borderSoft },
  renameRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 8, borderRadius: radius.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.accent },
  renameInput: { flex: 1, color: colors.text, fontSize: 15, paddingVertical: 6 },
  empty: { ...t.small, color: colors.textMuted, textAlign: 'center', marginTop: 24 },
  privacy: { ...t.caption, color: colors.textSubtle, textAlign: 'center', marginTop: 8 },
});
