/**
 * The app's SSE parser for Praxiom streaming (src/ai/sse.ts), fed the way a network delivers text: in arbitrary
 * pieces. Run: node --experimental-strip-types --no-warnings tests/assistantStream.test.mjs
 */
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { test } from 'node:test';

// The app's modules import each other without file extensions (Metro resolves those). Same for Node, here only.
register(
  'data:text/javascript,' +
    encodeURIComponent(`
import { existsSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, resolve as join } from 'node:path';
const SRC = ${JSON.stringify(new URL('../src/', import.meta.url).pathname)};
export async function resolve(spec, ctx, next) {
  let base = null;
  if (spec.startsWith('@/')) base = SRC + spec.slice(2);
  else if ((spec.startsWith('./') || spec.startsWith('../')) && ctx.parentURL?.startsWith('file:') && !/\\.[cm]?[jt]sx?$/.test(spec)) base = join(dirname(fileURLToPath(ctx.parentURL)), spec);
  if (base) for (const ext of ['.ts', '.tsx', '/index.ts']) if (existsSync(base + ext)) return next(pathToFileURL(base + ext).href, ctx);
  return next(spec, ctx);
}`),
);
const { createSseParser } = await import('../src/ai/sse.ts');
const { runAssistantStream, AssistantError, AssistantInterrupted } = await import('../src/ai/streamCore.ts');
// The Worker's real streaming response (top-admin/worker), with Praxiom and the data reads faked.
const { assistantStreamResponse } = await import('../top-admin/worker/src/assistant.js');

const collect = (pieces, { end = true } = {}) => {
  const events = [];
  const p = createSseParser((e) => events.push(e));
  for (const piece of pieces) p.push(piece);
  if (end) p.end();
  return events;
};

const WORKER_STREAM =
  'event: status\ndata: {"phase":"thinking"}\n\n' +
  ': ping\n\n' +
  'event: delta\ndata: {"text":"Hel"}\n\n' +
  'event: delta\ndata: {"text":"lo"}\n\n' +
  'event: done\ndata: {"reply":"Hello","cards":[]}\n\n';

test('events arrive whole however the text is split', () => {
  const whole = collect([WORKER_STREAM]);
  for (const size of [1, 3, 7, 16]) {
    const pieces = [];
    for (let i = 0; i < WORKER_STREAM.length; i += size) pieces.push(WORKER_STREAM.slice(i, i + size));
    assert.deepEqual(collect(pieces), whole, `split every ${size}`);
  }
  assert.deepEqual(whole.map((e) => e.type), ['status', 'delta', 'delta', 'done']);
  assert.equal(whole.filter((e) => e.type === 'delta').map((e) => e.data.text).join(''), 'Hello');
});

test('ping comments are ignored and CRLF line endings work', () => {
  const events = collect([': ping\r\n\r\nevent: delta\r\ndata: {"text":"a"}\r\n\r\n']);
  assert.deepEqual(events, [{ type: 'delta', data: { text: 'a' } }]);
});

test('a last event without the closing blank line is delivered on end(), not before', () => {
  const pieces = ['event: done\ndata: {"reply":"x"}'];
  assert.deepEqual(collect(pieces, { end: false }), []);
  assert.deepEqual(collect(pieces), [{ type: 'done', data: { reply: 'x' } }]);
});

test('an event whose data is not JSON is skipped, and the next one still arrives', () => {
  const events = collect(['event: delta\ndata: {broken\n\nevent: delta\ndata: {"text":"ok"}\n\n']);
  assert.deepEqual(events, [{ type: 'delta', data: { text: 'ok' } }]);
});

test('an event without a type is a "message"', () => {
  assert.deepEqual(collect(['data: {"a":1}\n\n']), [{ type: 'message', data: { a: 1 } }]);
});

// ---------------- the app's stream reader against the Worker's real SSE output ----------------
const enc = new TextEncoder();
const workerEnv = {
  PRAXIOM_API_KEY: 'px_test',
  FIREBASE_PROJECT_ID: 'demo-top',
  OTP_KV: { get: async () => null, put: async () => {}, delete: async () => {} },
};
const praxiomSse = (lines, { delayMs = 0, hang = false } = {}) =>
  new Response(
    new ReadableStream({
      async start(c) {
        for (const l of lines) {
          if (delayMs) await new Promise((r) => setTimeout(r, delayMs));
          try {
            c.enqueue(enc.encode(`data: ${l}\n\n`));
          } catch {
            return;
          }
        }
        if (!hang) c.close();
      },
    }),
    { headers: { 'Content-Type': 'text/event-stream' } },
  );
const text = (...pieces) => [...pieces.map((t) => JSON.stringify({ choices: [{ delta: { content: t } }] })), JSON.stringify({ choices: [{ delta: {}, finish_reason: 'stop' }] }), '[DONE]'];
const tool = (name, args) => [JSON.stringify({ choices: [{ delta: { tool_calls: [{ index: 0, id: 'c1', type: 'function', function: { name, arguments: JSON.stringify(args) } }] } }] }), JSON.stringify({ choices: [{ delta: {}, finish_reason: 'tool_calls' }] }), '[DONE]'];
const normalize = (d) => ({ reply: String(d?.reply ?? ''), cards: Array.isArray(d?.cards) ? d.cards : [] });

/** The app's request goes to the Worker's stream handler; Praxiom's answers come from `turns`. */
function workerFetch(turns, deps = {}, spy = {}) {
  let i = 0;
  return async (_url, init) => {
    const body = JSON.parse(init.body);
    const res = assistantStreamResponse(workerEnv, 'Bearer t', 'u1', body.messages, {}, {
      fetchFn: async (_u, upstream) => {
        spy.upstreamSignal = upstream.signal;
        return turns[i++]();
      },
      ...deps,
    });
    // Like a real network: the client's abort ends the body it is reading and cancels the Worker's side.
    const { readable, writable } = new TransformStream();
    res.body.pipeTo(writable, { signal: init.signal }).catch(() => {});
    return new Response(readable, { status: res.status, headers: res.headers });
  };
}
const request = (fetchImpl, extra = {}) => {
  const seen = { status: [], deltas: [], cards: [], retracts: 0, fallback: 0 };
  return {
    seen,
    run: runAssistantStream({
      url: 'https://w/api/ai/assistant/stream',
      token: 't',
      body: { messages: [{ role: 'user', content: 'healing' }] },
      handlers: {
        onStatus: (s) => seen.status.push(s.tool ? `${s.phase}:${s.tool}` : s.phase),
        onDelta: (t) => seen.deltas.push(t),
        onCards: (c) => seen.cards.push(c),
        onRetract: () => (seen.retracts += 1),
      },
      fetchImpl,
      normalize,
      fallback: async () => {
        seen.fallback += 1;
        return { reply: 'from JSON', cards: [] };
      },
      ...extra,
    }),
  };
};

test('end to end: tool status, cards, streamed text, and the final answer reach the app', async () => {
  const fetchImpl = workerFetch([() => praxiomSse(tool('search_testimonies', { query: 'healing' })), () => praxiomSse(text('Here is ', 'one.'))], {
    semanticSearch: async () => ({ results: [{ id: 't9', title: 'Healed', description: '' }] }),
  });
  const { run, seen } = request(fetchImpl);
  const out = await run;
  assert.equal(out.reply, 'Here is one.');
  assert.equal(out.cards[0].id, 't9');
  assert.deepEqual(seen.deltas, ['Here is ', 'one.']);
  assert.deepEqual(seen.status, ['thinking', 'tool:search_testimonies', 'writing']);
  assert.equal(seen.cards[0][0].kind, 'testimony');
  assert.equal(seen.fallback, 0);
});

test('Stop: the app aborts, and the Worker cancels its request to Praxiom', async () => {
  const spy = {};
  const lines = Array.from({ length: 50 }, (_, k) => JSON.stringify({ choices: [{ delta: { content: `w${k} ` } }] }));
  const fetchImpl = workerFetch([() => praxiomSse(lines, { delayMs: 15, hang: true })], {}, spy);
  const stop = new AbortController();
  const { run, seen } = request(fetchImpl, { signal: stop.signal });
  while (seen.deltas.length < 2) await new Promise((r) => setTimeout(r, 10));
  stop.abort();
  await assert.rejects(run, (e) => e.name === 'AbortError');
  for (let k = 0; k < 30 && !spy.upstreamSignal?.aborted; k += 1) await new Promise((r) => setTimeout(r, 20));
  assert.equal(spy.upstreamSignal.aborted, true, 'Praxiom request cancelled');
});

test('a Worker without the streaming route (404) falls back to the JSON endpoint', async () => {
  const { run, seen } = request(async () => new Response('{"error":"Unknown AI endpoint."}', { status: 404, headers: { 'Content-Type': 'application/json' } }));
  assert.equal((await run).reply, 'from JSON');
  assert.equal(seen.fallback, 1);
});

test('no connection at all falls back once to the JSON endpoint', async () => {
  const { run, seen } = request(async () => {
    throw new TypeError('Network request failed');
  });
  assert.equal((await run).reply, 'from JSON');
  assert.equal(seen.fallback, 1);
});

test('a refused request (rate limit, expired sign-in) shows the Worker’s message and does not fall back', async () => {
  const { run, seen } = request(async () => new Response('{"error":"You have reached the short-term AI request limit."}', { status: 429, headers: { 'Content-Type': 'application/json' } }));
  await assert.rejects(run, (e) => e instanceof AssistantError && /request limit/.test(e.message));
  assert.equal(seen.fallback, 0);
});

test('a connection that drops mid-answer keeps the partial text', async () => {
  const cut = async () =>
    new Response(enc.encode('event: status\ndata: {"phase":"thinking"}\n\nevent: delta\ndata: {"text":"Half an ans"}\n\n'), { headers: { 'Content-Type': 'text/event-stream' } });
  const { run } = request(cut);
  await assert.rejects(run, (e) => e instanceof AssistantInterrupted && e.partial === 'Half an ans');
});

test('a silent connection times out with the text received so far', async () => {
  const silent = async () =>
    new Response(new ReadableStream({ start(c) { c.enqueue(enc.encode('event: delta\ndata: {"text":"Hi"}\n\n')); } }), { headers: { 'Content-Type': 'text/event-stream' } });
  const { run } = request(silent, { idleMs: 80 });
  await assert.rejects(run, (e) => e instanceof AssistantInterrupted && e.partial === 'Hi' && /too long/.test(e.message));
});

test('a Praxiom error during the stream reaches the app as the Worker’s message', async () => {
  const fetchImpl = workerFetch([async () => new Response('{"error":{"code":"insufficient_credit"}}', { status: 402 })]);
  const { run } = request(fetchImpl);
  await assert.rejects(run, (e) => e instanceof AssistantError && /out of AI credit/.test(e.message));
});
