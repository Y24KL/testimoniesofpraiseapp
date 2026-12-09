# Praxiom Level 3: Full Intelligence

Branch: `feat/praxiom-full-intelligence` (from `main` at 24dec83). Nothing here is deployed.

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
