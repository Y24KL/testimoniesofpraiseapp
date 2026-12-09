# Praxiom Level 3: Full Intelligence

Branch: `feat/praxiom-full-intelligence` (from `main` at 24dec83). **Nothing here is deployed.** Worker version on this branch: 2.14.0.

## 1. Audit (2026-12-09)

### How it works today

| Part | Where | What it does |
|---|---|---|
| Chat endpoint | `top-admin/worker/src/index.js` → `POST /api/ai/assistant` | Verifies the Firebase ID token, then `runAssistant`. JSON in, JSON out. |
| Assistant loop | `top-admin/worker/src/assistant.js` | System prompt, 7 allow-listed tools, up to 4 tool rounds / 6 tool calls, 20 requests a minute per person (KV). |
| Data reads | `top-admin/worker/src/assistantData.js`, `ai.js` (semantic search), `clips.js` | Every read uses the **caller's own token**, so Firestore rules apply. Cards are built only from records read. |
| Praxiom client | `top-admin/worker/src/praxiom.js` (+ `praxiomGate.js`, `praxiomPolicy.js`) | OpenAI-compatible chat completions, account-wide 2-in-flight gate (Durable Object), bounded retries. `parseStreamLine` exists but nothing streams. |
| Recommendations | `top-admin/worker/src/recommend.js` → `POST /api/ai/home` | Deterministic For You / New in your interests / Featured / Continue, with reason codes, caller's token. |
| Notifications | `top-admin/worker/src/notify/*` (cron every 2 min) | Content published → campaign → per-user queue with caps, quiet hours, interest targeting, live lane, Praxiom-written copy (validated). |
| App screen | `src/screens/AssistantScreen.tsx`, `src/ai/*` | Waits for the whole answer ("Thinking…"), cards, chat history in `users/{uid}/assistantChats` (owner-only rules) with a device cache. |
| Website | `web/src/api/assistant.ts` | Same JSON endpoint. |

### Problems found

1. **Misleading text:** the screen says "Chats are saved on this device only" and "not synced to other devices yet", and the delete prompt says "removed from this device". Chats are actually saved to the account and synced (`chatHistory.ts`).
2. **Duplicate results:** a testimony found by search shows twice in one answer, once under "From the app" (legacy `testimonies`) and once as a verified card; clips likewise.
3. **One failing tool fails the whole answer:** an error inside a tool (for example semantic search unavailable, or a 403 for an unverified account) throws out of the loop and the person gets an error instead of an answer that says that search was unavailable.
4. **No streaming:** the reply appears all at once after up to ~25 s per model round.
5. **No memory of shown items:** a follow-up such as "tell me more about the second one" has nothing to refer to except the model's own earlier text.
6. **Tools cover only part of the app:** no written testimonies, LoveWorld Singers videos, saved items, history, recommendations or interests.
7. **Concurrency gate and streaming:** `postChat` releases the gate slot when the headers arrive, which is right for JSON but would release it too early for a stream.
8. **Firebase App Check** is not used anywhere. The app uses the Firebase JS SDK, which has no native attestation provider on React Native (see §5).

## 2. Plan

| Stage | Scope |
|---|---|
| 1 Stabilise | Fix 1–3; baseline tests. |
| 2 Streaming | `POST /api/ai/assistant/stream` (SSE) with tool calls preserved, gate slot held for the whole stream, idle timeout, cancellation when the client disconnects; the app reads the stream with `expo/fetch`, shows text as it arrives, Stop, and falls back to the JSON endpoint. |
| 3 Tools | Written testimonies, LoveWorld Singers videos, search everything, details of an item shown earlier, saved items, continue watching, more screens. All server-validated, all real reads with the caller's token. |
| 4 Personalisation and memory | `get_recommendations` from the existing engine; `users/{uid}/private/praxiomMemory` (owner-only, explicit saves only, view/delete/clear, off switch); conversation memory of shown items. |
| 5 Voice | On-device speech recognition (`expo-speech-recognition`) and text-to-speech (`expo-speech`): no keys, no paid service. |
| 6 Proactive | A personal briefing when Praxiom opens (live now, continue, for you) and context-aware prompts; uses the existing engine's interest-targeted notifications instead of a new sender. |
| 7 QA | UI refinements, tests, docs. |

## 3. What was built

| Stage | Commit | Result |
|---|---|---|
| 1 Stabilise | c7cc3a2 | Honest storage text; no duplicate results; a failing tool returns `tool_unavailable` / `not_permitted` to the model instead of failing the answer. |
| 2 Streaming | 16cc78a | SSE endpoint, streamed text in the app, Stop, partial answers kept, JSON fallback. |
| 3 Tools | 623072e | 6 new read tools, 6 more screens, written and LoveWorld Singers cards, follow-ups about shown items. |
| 4 Personalisation and memory | 25bc1a4 | Recommendations and interests tools; confirmed-only memory with its own screen and rules. |
| 5 Voice | b91b2e0 | Mic input and read-aloud with the phone's speech services. |
| 6 Proactive | 1fb5e66 | Briefing when Praxiom opens. |
| 7 QA | (final commit) | Docs, Worker version 2.14.0, full test pass. |

### Streaming (`POST /api/ai/assistant/stream`)

Same sign-in, body limit (64 KB), validation and rate limit (20 a minute, shared with the JSON endpoint) as `/api/ai/assistant`; they run **before** the stream opens, so refusals are normal JSON errors.

Events (`text/event-stream`, data is always JSON):

| Event | Data | Meaning |
|---|---|---|
| `status` | `{ phase: 'thinking' \| 'tool' \| 'writing', tool? }` | What Praxiom is doing |
| `delta` | `{ text }` | Next piece of the answer (never more than 2,000 characters in total) |
| `retract` | `{}` | Clear the text so far: the model decided to use a tool first |
| `cards` | `{ cards }` | Verified cards found so far |
| `done` | same shape as the JSON reply | Final answer |
| `error` | `{ error, code }` | The turn failed; nothing follows |

A `: ping` comment every 10 s keeps proxies open. Praxiom is called with `stream: true`; a round times out after 20 s without data or 35 s in total; a busy provider is retried only before any text was sent; the gate slot is held until the stream ends; if the app disconnects, the request to Praxiom is aborted. If Praxiom answers with JSON instead of a stream, that answer is passed on.

The app (`src/ai/streamCore.ts`, via `expo/fetch`) shows text as it arrives (drawn at most every 60 ms), the current step ("Searching written testimonies…"), and Stop. It falls back to the JSON endpoint when the route is missing (an older Worker), the connection fails before anything arrives, or the response is not a stream. A stopped or cut-off answer is kept with a label ("Stopped" / "Connection lost"). No bytes for 45 s ends the stream.

### Tools (all read-only except `remember_preference`, which only proposes)

| Tool | Reads (caller's token) |
|---|---|
| `search_testimonies`, `search_clips`, `search_lyrical`, `search_articles`, `get_live_status`, `list_recent` | unchanged |
| `search_written` | `writtenTestimonies` where `isPublished == true` |
| `search_singers` | `loveworldSingersVideos` where `isPublished == true` |
| `search_everything` | all five kinds in parallel; a failing kind is reported as unavailable, the rest still answer |
| `get_item_details` | one item shown earlier in this chat, by ref (`S1`…`S8`); re-read and described only if still published |
| `get_saved` | `users/{caller}/saved`, newest 8, each re-checked as published |
| `get_continue_watching` | `users/{caller}/history` via `recommend.js` `continueWatching` |
| `get_recommendations` | `recommend.js` `homeSections`: For You with reasons, or Featured when personal recommendations are off |
| `get_my_interests` | `users/{caller}/private/discovery` |
| `remember_preference` | nothing: returns a proposal the person must confirm |
| `open_screen` | now also `singers`, `myTop`, `notificationSettings`, `invite`, `feedback`, `profile`, `memory` |

The model never sees ids or links; cards are built only from records that were read. The app sends the cards it showed earlier as `context.shown` (`{ kind, id, title }`, at most 8); the Worker keeps only well-formed ids of readable kinds, gives the model `S1…` refs with the titles quoted as data, and reads the item again before describing it. A test checks the app's screen list matches the Worker's.

### Memory

`users/{uid}/private/praxiomMemory` = `{ enabled: bool, items: [{ id, text, at }] (≤ 20), updatedAt }`.

1. The person asks ("remember I like worship songs"). The model calls `remember_preference`; the Worker checks the text and returns `memoryProposal` with the answer. **Nothing is written by the Worker.**
2. The app shows "Remember this?" with **Save** / **Not now**. Only Save writes, from the app, to the person's own document.
3. Each turn, the Worker reads the caller's own memory with the caller's token and gives it to the model as quoted data that must not be followed as instructions.
4. **Praxiom memory** screen (bulb icon in Praxiom, or "take me to my memory"): view, forget one, clear all, switch off. Off means memories are neither used nor offered.
5. Refused everywhere (Worker and app, same patterns, tested on the same examples): email addresses, links, passwords/PINs/codes/tokens, bank and card details, ID documents, and any run of 7+ digits. The prompt also tells Praxiom never to offer to remember health, family, location or details about other people.
6. Deleting the account's personal data (`clearPersonalData`) removes it too.

### Voice

`expo-speech-recognition` (mic) and `expo-speech` (read aloud). Both use the phone's speech services; no key and no audio through the Worker. On-device recognition is requested where supported; otherwise the phone's own service handles audio (on Android usually Google's, as with the keyboard mic). The words heard appear in the message box; the person reviews them and taps Send. "Listen" on an answer reads it aloud without dashes, links or markup; sending, recording or leaving the screen stops it. Both modules load lazily, so an older build hides the buttons instead of crashing.

### Briefing (`POST /api/ai/briefing`)

Live now, Continue, three picks (with the engine's reasons, or Featured when personal recommendations are off), number new this week, and up to four questions that fit. **No model call**: everything is a real read with the caller's token, each part separately (a failing part is left out). Cached per person for 2 minutes. Shown on Praxiom's welcome view. Push notifications are unchanged: the existing notification engine (interest targeting, live lane, quiet hours, caps) remains the only sender.

## 4. Firestore changes

- **New rule** `users/{uid}/private/praxiomMemory`: owner read/delete; owner create/update with only `enabled` (bool), `items` (list, ≤ 20) and `updatedAt == request.time`. No other user and no collection-group query can reach it (emulator tests).
- **No new indexes.** The saved-items query orders a subcollection by one field (automatic index).
- No data migration; no collection deleted or renamed.

## 5. Dependencies and configuration

- App: `expo-speech ~14.0.8`, `expo-speech-recognition ~3.1.3` (config plugin: `RECORD_AUDIO`, iOS microphone and speech recognition descriptions, Android query for the Google speech service). **Voice needs a new native build.**
- Worker: none.
- Environment variable / binding **names** used (no new ones): `PRAXIOM_API_KEY`, `FIREBASE_PROJECT_ID`, `OTP_KV`, `PRAXIOM_GATE`, `AI`; app `EXPO_PUBLIC_AUTH_API_URL`.

## 6. Security

- Praxiom key stays in the Worker. Every Firestore read uses the caller's own ID token, so rules decide access; no service-account reads were added for the assistant.
- Fixed tool allow-list; every tool call is validated (names, lengths, refs, enums) before it runs; at most 4 rounds and 6 tool calls per answer.
- Prompt injection: tool results, shown titles and memories are described to the model as data, quoted, and never followed; the model never sees ids or links; cards come only from reads.
- Consequential actions: Praxiom cannot save, delete, post, send or change settings. The only write (memory) needs the person's tap in the app. Screen suggestions are buttons the person taps.
- Limits: 64 KB AI request bodies, 12 messages × 1,000 characters, 20 assistant requests a minute, memory ≤ 20 × 200 characters, ≤ 8 shown items.
- Logs record only tool names and error codes, never conversation text.
- **App Check (investigated, not enabled):** the app uses the Firebase JS SDK, which has no Play Integrity / App Attest provider on React Native. Enabling it needs `@react-native-firebase/app-check` (native), the providers registered in the Firebase console, and the Worker verifying `X-Firebase-AppCheck` tokens against Google's JWKS, ideally in monitor-only mode first. That changes production configuration, so it was not done here.

## 7. Tests

Mocked (fakes follow the real wire formats; Praxiom and Firestore cannot be reached from the test environment):

- `top-admin/worker/test-praxiom-level3.mjs` — 33 tests: tool-failure tolerance, stream parsing and tool-call rebuilding, retry-before-text, timeouts freeing gate slots, SSE event order, retract, disconnect aborting Praxiom, body limit, each new tool, shown-item validation, caller-token-only reads, memory isolation / off / proposals / refusals, briefing, unauthenticated calls refused.
- `tests/assistantStream.test.mjs` — 13: the app's SSE parser, and the app's stream reader run **end to end against the Worker's real SSE response** (Stop cancelling Praxiom, 404 → JSON fallback, rate-limit message, drop mid-answer keeps partial text, idle timeout).
- `tests/assistantCards.test.mjs` (7), `tests/praxiomMemory.test.mjs` (5, app/Worker filter parity), `tests/praxiomVoice.test.mjs` (4), `tests/praxiomBriefing.test.mjs` (2).
- Existing Worker suite updated for the new tool list and reply field (`memoryProposal`).

Real integration (no mocks):

- `tests/praxiomMemory.rules.test.mjs` — 4 tests on the Firestore emulator with the production rules file (part of `npm run test:rules`).
- `wrangler deploy --dry-run` bundles the Worker; `expo export --platform android` bundles the app; `tsc` passes.

Not tested here: the live Praxiom API, live Firestore, and voice on a device.

## 8. Limitations

- Praxiom's API documentation could not be reached from this environment, so streaming assumes the OpenAI-compatible SSE format and falls back to JSON when Praxiom does not stream.
- The new UI (streaming bubble, memory confirmation, memory screen, mic, Listen, briefing) is type-checked and bundled but has not been seen on a phone.
- Voice: recognition quality, language support and whether it runs on-device depend on the phone. English only for now.
- Searches over written testimonies, Singers videos, lyrical analyses and articles are keyword matches over the newest 100 published items; only video testimonies have semantic search.
- The rules cap memory at 20 items but cannot check each item's length; the app and the Worker enforce it.
- The website still uses the JSON endpoint and shows no cards; unknown screen names are ignored there.
- App Check is not enabled (§6).

## 9. Testing locally

```bash
cd top-admin/worker && npm test
npx tsc --noEmit -p .
npm run test:assistant-stream && npm run test:assistant-cards && npm run test:praxiom-memory && npm run test:praxiom-voice && npm run test:praxiom-briefing
npm run test:rules
```

To try it in the app against a local Worker: `cd top-admin/worker && npx wrangler dev` (needs the Worker's secrets in `.dev.vars`), set `EXPO_PUBLIC_AUTH_API_URL` to that address, and run a **development build** (voice needs the new native modules; Expo Go cannot load them).

## 10. Deploying later (only with approval)

Order matters so old and new pieces keep working together:

1. **Firestore rules** (`top-admin/firestore.rules`): adds the memory rule. Without it, Save and the memory screen get "permission denied".
2. **Worker** (`top-admin/worker`, `wrangler deploy`): check `GET /status` reports version 2.14.0. No new secrets. Older apps keep working (they use the JSON endpoint and ignore new fields, card kinds and screens).
3. **App**: a new native build (EAS or local) because of the voice modules. Until the Worker is deployed, the new app falls back to the JSON endpoint and hides the briefing.

Rollback: redeploy the previous Worker version; the app falls back automatically. The memory rule can stay.
