/**
 * Praxiom Level 3 tests: stability, streaming, new tools, memory, recommendations and the briefing.
 * Praxiom (the model) and Firestore are replaced by fakes here, because neither can be reached from a test run;
 * the fakes follow the real wire formats (OpenAI-style chat completions and SSE, Firestore REST rows).
 *
 *   node test-praxiom-level3.mjs
 */
import assert from 'node:assert/strict';
import { runAssistant } from './src/assistant.js';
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

console.log(`\nPraxiom Level 3: ${passed} tests passed`);
