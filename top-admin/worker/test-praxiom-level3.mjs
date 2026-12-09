/**
 * Praxiom Level 3 tests: stability, streaming, new tools, memory, recommendations and the briefing.
 * Praxiom (the model) and Firestore are replaced by fakes here, because neither can be reached from a test run;
 * the fakes follow the real wire formats (OpenAI-style chat completions and SSE, Firestore REST rows).
 *
 *   node test-praxiom-level3.mjs
 */
import assert from 'node:assert/strict';
import { assistantStreamResponse, runAssistant } from './src/assistant.js';
import { mergeToolCallDeltas, parseStreamChunk, praxiomChatStream } from './src/praxiom.js';
import { acquireChatSlot } from './src/praxiomGate.js';
import { readJsonLimited, AI_MAX_BODY_BYTES } from './src/index.js';
import { resetLocalGateForTests } from './src/praxiomGate.js';

let passed = 0;
const test = async (name, fn) => {
  resetLocalGateForTests();
  await fn();
  passed += 1;
  console.log(`  ✔ ${name}`);
};

const kv = new Map();
export const env = {
  PRAXIOM_API_KEY: 'px_test_key',
  FIREBASE_PROJECT_ID: 'demo-top',
  OTP_KV: { get: async (k) => kv.get(k) ?? null, put: async (k, v) => void kv.set(k, v), delete: async (k) => void kv.delete(k) },
};
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const toolTurn = (...calls) =>
  json({ choices: [{ message: { role: 'assistant', content: null, tool_calls: calls.map((c, i) => ({ id: `call_${i}`, type: 'function', function: { name: c.name, arguments: JSON.stringify(c.args || {}) } })) }, finish_reason: 'tool_calls' }] });
const textTurn = (text) => json({ choices: [{ message: { role: 'assistant', content: text }, finish_reason: 'stop' }] });
function scripted(turns) {
  const sent = [];
  let i = 0;
  return {
    sent,
    fetchFn: async (_url, init) => {
      sent.push(JSON.parse(init.body));
      if (i >= turns.length) throw new Error('script exhausted');
      return turns[i++]();
    },
  };
}
const toolResults = (body) => body.messages.filter((m) => m.role === 'tool').map((m) => JSON.parse(m.content));

console.log('Praxiom Level 3');

await test('a failing tool does not fail the answer: the model is told the tool is unavailable', async () => {
  const px = scripted([() => toolTurn({ name: 'search_testimonies', args: { query: 'healing' } }), () => textTurn('Search is unavailable right now, sorry.')]);
  const out = await runAssistant(env, 'Bearer t', 'u-fail', [{ role: 'user', content: 'healing testimonies' }], {
    fetchFn: px.fetchFn,
    semanticSearch: async () => {
      throw Object.assign(new Error('vector index down'), { code: 'vector_search_failed' });
    },
  });
  assert.equal(out.reply, 'Search is unavailable right now, sorry.');
  assert.deepEqual(toolResults(px.sent[1]), [{ error: 'tool_unavailable' }]);
  assert.equal(out.cards.length, 0);
});

await test('a permission error from Firestore reaches the model as not_permitted', async () => {
  const px = scripted([() => toolTurn({ name: 'search_articles', args: { query: 'news' } }), () => textTurn('Please verify your account first.')]);
  await runAssistant(env, 'Bearer t', 'u-denied', [{ role: 'user', content: 'news' }], {
    fetchFn: px.fetchFn,
    searchArticles: async () => {
      throw Object.assign(new Error('denied'), { code: 'firestore_search_denied' });
    },
  });
  assert.deepEqual(toolResults(px.sent[1]), [{ error: 'not_permitted' }]);
});

// ---------------- streaming ----------------
const enc = new TextEncoder();
/** A Praxiom SSE response. `parts` are raw strings sent as separate network chunks (they may split lines). */
function sse(parts, { delayMs = 0, hang = false } = {}) {
  let cancelled = false;
  const body = new ReadableStream({
    async start(c) {
      for (const p of parts) {
        if (cancelled) return;
        if (delayMs) await new Promise((r) => setTimeout(r, delayMs));
        c.enqueue(enc.encode(p));
      }
      if (!hang) c.close();
    },
    cancel() {
      cancelled = true;
    },
  });
  return new Response(body, { status: 200, headers: { 'Content-Type': 'text/event-stream' } });
}
const d = (obj) => `data: ${JSON.stringify(obj)}\n\n`;
const textChunks = (...pieces) => [...pieces.map((t) => d({ choices: [{ delta: { content: t } }] })), d({ choices: [{ delta: {}, finish_reason: 'stop' }] }), d({ choices: [], usage: { total_tokens: 7 } }), 'data: [DONE]\n\n'];
const toolChunks = (name, argsJson) => {
  const half = Math.floor(argsJson.length / 2);
  return [
    d({ choices: [{ delta: { tool_calls: [{ index: 0, id: 'call_a', type: 'function', function: { name, arguments: '' } }] } }] }),
    d({ choices: [{ delta: { tool_calls: [{ index: 0, function: { arguments: argsJson.slice(0, half) } }] } }] }),
    d({ choices: [{ delta: { tool_calls: [{ index: 0, function: { arguments: argsJson.slice(half) } }] } }] }),
    d({ choices: [{ delta: {}, finish_reason: 'tool_calls' }] }),
    'data: [DONE]\n\n',
  ];
};
/** Reads an SSE response from the Worker into [{ type, data }]. */
async function readEvents(response) {
  const text = await response.text();
  return text
    .split('\n\n')
    .filter((b) => b.startsWith('event:'))
    .map((b) => {
      const [ev, data] = b.split('\n');
      return { type: ev.slice(7), data: JSON.parse(data.slice(6)) };
    });
}

await test('stream chunks: text, tool-call fragments, finish reason and [DONE] are read', async () => {
  assert.deepEqual(parseStreamChunk('data: {"choices":[{"delta":{"content":"Hi"}}]}').text, 'Hi');
  assert.equal(parseStreamChunk('data: {"choices":[{"delta":{},"finish_reason":"tool_calls"}]}').finishReason, 'tool_calls');
  assert.equal(parseStreamChunk('data: [DONE]').done, true);
  assert.equal(parseStreamChunk(': ping'), null);
  const calls = mergeToolCallDeltas([], [
    { index: 0, id: 'c1', function: { name: 'search_', arguments: '{"que' } },
    { index: 0, function: { name: 'testimonies', arguments: 'ry":"joy"}' } },
    { index: 1, id: 'c2', function: { name: 'get_live_status', arguments: '{}' } },
  ]);
  assert.deepEqual(calls.map((c) => [c.id, c.function.name, c.function.arguments]), [['c1', 'search_testimonies', '{"query":"joy"}'], ['c2', 'get_live_status', '{}']]);
});

await test('praxiomChatStream passes text on as it arrives, even when a line is split across chunks', async () => {
  const raw = textChunks('Hello', ', world').join('');
  const parts = [raw.slice(0, 17), raw.slice(17, 40), raw.slice(40)];
  const seen = [];
  let sentBody;
  const out = await praxiomChatStream(env, { messages: [{ role: 'user', content: 'hi' }] }, {
    fetchFn: async (_u, init) => {
      sentBody = JSON.parse(init.body);
      return sse(parts);
    },
    onText: (t) => seen.push(t),
  });
  assert.equal(sentBody.stream, true);
  assert.deepEqual(seen, ['Hello', ', world']);
  assert.equal(out.text, 'Hello, world');
  assert.deepEqual(out.toolCalls, []);
  assert.deepEqual(out.usage, { total_tokens: 7 });
});

await test('praxiomChatStream rebuilds streamed tool calls', async () => {
  const out = await praxiomChatStream(env, { messages: [] }, { fetchFn: async () => sse(toolChunks('search_articles', '{"query":"youth camp"}')) });
  assert.equal(out.toolCalls.length, 1);
  assert.equal(out.toolCalls[0].function.name, 'search_articles');
  assert.deepEqual(JSON.parse(out.toolCalls[0].function.arguments), { query: 'youth camp' });
  assert.equal(out.finishReason, 'tool_calls');
});

await test('if Praxiom answers with JSON instead of a stream, the whole answer is passed on', async () => {
  const seen = [];
  const out = await praxiomChatStream(env, { messages: [] }, { fetchFn: async () => textTurn('All at once.'), onText: (t) => seen.push(t) });
  assert.deepEqual(seen, ['All at once.']);
  assert.equal(out.text, 'All at once.');
});

await test('a busy provider is retried before any text is sent, never after', async () => {
  let calls = 0;
  const out = await praxiomChatStream(env, { messages: [] }, {
    sleep: async () => {},
    fetchFn: async () => (++calls === 1 ? json({ error: { code: 'rate_limited' } }, 429) : sse(textChunks('ok'))),
  });
  assert.equal(calls, 2);
  assert.equal(out.text, 'ok');
});

await test('a stream that goes quiet ends with a timeout and frees its gate slot', async () => {
  await assert.rejects(
    praxiomChatStream(env, { messages: [] }, { idleMs: 60, fetchFn: async () => sse([d({ choices: [{ delta: { content: 'a' } }] })], { hang: true }) }),
    (e) => e.code === 'provider_timeout',
  );
  // Both slots are free again.
  const a = await acquireChatSlot(env, 'x1', { waitMs: 50 });
  const b = await acquireChatSlot(env, 'x2', { waitMs: 50 });
  await a.release();
  await b.release();
});

await test('streamed turn: status, tool, cards, writing, text deltas, then done with the same shape as JSON', async () => {
  const turns = [() => sse(toolChunks('search_testimonies', '{"query":"healing"}')), () => sse(textChunks('I found ', 'one testimony.'))];
  let i = 0;
  const res = assistantStreamResponse(env, 'Bearer t', 'u-stream', [{ role: 'user', content: 'healing' }], { 'Access-Control-Allow-Origin': 'https://x' }, {
    fetchFn: async () => turns[i++](),
    semanticSearch: async () => ({ results: [{ id: 't1', title: 'Healed of asthma', description: 'A story' }] }),
  });
  assert.equal(res.headers.get('Content-Type'), 'text/event-stream; charset=utf-8');
  assert.equal(res.headers.get('Access-Control-Allow-Origin'), 'https://x');
  const events = await readEvents(res);
  assert.deepEqual(events.map((e) => e.type), ['status', 'status', 'cards', 'status', 'delta', 'delta', 'done']);
  assert.deepEqual(events[1].data, { phase: 'tool', tool: 'search_testimonies' });
  assert.equal(events[2].data.cards[0].id, 't1');
  assert.equal(events.filter((e) => e.type === 'delta').map((e) => e.data.text).join(''), 'I found one testimony.');
  const done = events.at(-1).data;
  assert.equal(done.reply, 'I found one testimony.');
  assert.equal(done.cards[0].deepLink, 'testimoniesofpraise://testimony/t1');
  assert.deepEqual(Object.keys(done).sort(), ['cards', 'clips', 'navigate', 'reply', 'sources', 'testimonies']);
});

await test('text streamed before a tool call is retracted, so it never ends up in the answer', async () => {
  const pre = [d({ choices: [{ delta: { content: 'Let me check. ' } }] }), ...toolChunks('get_live_status', '{}')];
  const turns = [() => sse(pre), () => sse(textChunks('We are not live right now.'))];
  let i = 0;
  const res = assistantStreamResponse(env, 'Bearer t', 'u-retract', [{ role: 'user', content: 'live?' }], {}, {
    fetchFn: async () => turns[i++](),
    liveStatus: async () => ({ isLive: false, title: '' }),
  });
  const types = (await readEvents(res)).map((e) => e.type);
  assert.deepEqual(types, ['status', 'delta', 'retract', 'status', 'status', 'delta', 'done']);
});

await test('a failed turn ends the stream with an error event and no done', async () => {
  const res = assistantStreamResponse(env, 'Bearer t', 'u-err', [{ role: 'user', content: 'hi' }], {}, { fetchFn: async () => json({ error: { code: 'insufficient_credit' } }, 402) });
  const events = await readEvents(res);
  assert.deepEqual(events.map((e) => e.type), ['status', 'error']);
  assert.equal(events[1].data.code, 'provider_balance');
});

await test('when the client disconnects, the upstream Praxiom request is aborted', async () => {
  let upstreamSignal;
  const res = assistantStreamResponse(env, 'Bearer t', 'u-gone', [{ role: 'user', content: 'hi' }], {}, {
    fetchFn: async (_u, init) => {
      upstreamSignal = init.signal;
      return sse([d({ choices: [{ delta: { content: 'a' } }] }), d({ choices: [{ delta: { content: 'b' } }] })], { delayMs: 30, hang: true });
    },
  });
  const reader = res.body.getReader();
  await reader.read(); // first event arrives
  await reader.cancel(); // the person pressed Stop / closed the app
  for (let k = 0; k < 20 && !upstreamSignal?.aborted; k += 1) await new Promise((r) => setTimeout(r, 20));
  assert.equal(upstreamSignal.aborted, true);
});

// ---------------- request limits ----------------
await test('AI request bodies over 64 KB are refused before parsing; malformed JSON reads as null', async () => {
  const big = new Request('https://w/api/ai/assistant', { method: 'POST', body: JSON.stringify({ messages: [{ role: 'user', content: 'x'.repeat(AI_MAX_BODY_BYTES) }] }) });
  assert.equal(typeof (await readJsonLimited(big, AI_MAX_BODY_BYTES)), 'symbol');
  assert.equal(await readJsonLimited(new Request('https://w', { method: 'POST', body: '{nope' }), AI_MAX_BODY_BYTES), null);
  assert.deepEqual(await readJsonLimited(new Request('https://w', { method: 'POST', body: '{"a":1}' }), AI_MAX_BODY_BYTES), { a: 1 });
});

console.log(`\nPraxiom Level 3: ${passed} tests passed`);
