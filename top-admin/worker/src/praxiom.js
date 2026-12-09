/**
 * Praxiom Cloud client (see https://cloud.praxiomai.io/docs). OpenAI-compatible chat completions.
 *  - The key is the Worker secret PRAXIOM_API_KEY and is only ever sent to cloud.praxiomai.io.
 *  - Every call takes a slot from the account-wide gate (2 chats in progress per account, per the docs).
 *  - Transient failures are retried a bounded number of times, honouring Retry-After (see praxiomPolicy.js).
 *  - Errors are mapped to the app's own messages. There is no fallback to another AI provider.
 *  - Message content, replies and keys are never logged. Only status codes and error codes are.
 */
import { AIEndpointError } from './ai.js';
import { acquireChatSlot } from './praxiomGate.js';
import { parseRetryAfter, retryDecision } from './praxiomPolicy.js';

export const PRAXIOM_BASE_URL = 'https://cloud.praxiomai.io/v1';
export const PRAXIOM_MODEL = 'praxiom';
export const PRAXIOM_TIMEOUT_MS = 25000;
export const PRAXIOM_MAX_ATTEMPTS = 2;
export const PRAXIOM_RETRY_BUDGET_MS = 20000;

const defaultSleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Maps a Praxiom HTTP error to the error the app shows. The body is read only for its error code. */
export async function praxiomError(response) {
  let code = '';
  try {
    code = (await response.json())?.error?.code || '';
  } catch {
    code = '';
  }
  const status = response.status;
  console.error('[praxiom] HTTP', status, code);
  const error = mapProviderError(status, code);
  // Kept for retry decisions only. These never reach the client.
  error.providerCode = code;
  error.retryAfterMs = parseRetryAfter(response.headers?.get?.('Retry-After'));
  return error;
}

function mapProviderError(status, code) {
  if (status === 402 || code === 'insufficient_credit') {
    return new AIEndpointError(503, 'provider_balance', 'The assistant is out of AI credit. Please tell the administrator.');
  }
  if (status === 401 || code === 'invalid_api_key') {
    return new AIEndpointError(502, 'provider_auth_error', 'The assistant key needs checking. Please tell the administrator.');
  }
  if (status === 429) {
    return new AIEndpointError(429, 'provider_rate_limit', 'The assistant is busy. Please wait a moment and try again.');
  }
  if (status === 503 || code === 'model_unavailable') {
    return new AIEndpointError(503, 'provider_unavailable', 'The assistant is temporarily unavailable. Please try again shortly.');
  }
  if (status === 400 && code === 'context_length_exceeded') {
    return new AIEndpointError(400, 'context_too_long', 'That conversation is too long. Please start a new chat.');
  }
  if (status === 400) {
    return new AIEndpointError(400, 'provider_request_error', 'The assistant could not read that request. Please rephrase and try again.');
  }
  return new AIEndpointError(502, 'provider_error', `The assistant could not complete this request (code ${status}).`);
}

/**
 * POST to /chat/completions with a timeout and a gate slot. Returns the fetch response (not yet read).
 * `options.idempotencyKey` (8–128 characters, letters, digits, . _ : -) makes a retry safe for billing.
 */
export async function postChat(env, body, { fetchFn = fetch, signal, idempotencyKey, leaseId, sleep = defaultSleep } = {}) {
  if (!env.PRAXIOM_API_KEY) {
    throw new AIEndpointError(503, 'assistant_not_configured', 'The assistant is not available right now.');
  }
  const slot = await acquireChatSlot(env, leaseId || crypto.randomUUID(), { sleep });
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), PRAXIOM_TIMEOUT_MS);
  if (signal) signal.addEventListener('abort', () => controller.abort(), { once: true });
  try {
    const headers = { Authorization: `Bearer ${env.PRAXIOM_API_KEY}`, 'Content-Type': 'application/json' };
    if (idempotencyKey) headers['Idempotency-Key'] = idempotencyKey;
    const response = await fetchFn(`${PRAXIOM_BASE_URL}/chat/completions`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ ...body, model: PRAXIOM_MODEL }),
      signal: controller.signal,
    });
    if (!response.ok) throw await praxiomError(response);
    return response;
  } catch (error) {
    if (error instanceof AIEndpointError) throw error;
    if (error?.name === 'AbortError') {
      throw new AIEndpointError(504, 'provider_timeout', 'The assistant took too long. Please try again.');
    }
    throw new AIEndpointError(502, 'provider_unavailable', 'The assistant is temporarily unavailable.');
  } finally {
    clearTimeout(timer);
    await slot.release();
  }
}

/**
 * One non-streaming chat turn. Returns the assistant message (text and any tool calls) and the token usage
 * that Praxiom reports, so the caller can record it. Transient failures are retried (see praxiomPolicy.js).
 */
export async function praxiomChat(env, { messages, tools, maxTokens = 700, temperature = 0.3 }, options = {}) {
  const body = {
    messages,
    max_tokens: maxTokens,
    temperature,
    ...(tools?.length ? { tools } : {}),
  };
  const maxAttempts = options.maxAttempts ?? PRAXIOM_MAX_ATTEMPTS;
  const budgetMs = options.budgetMs ?? PRAXIOM_RETRY_BUDGET_MS;
  const sleep = options.sleep ?? defaultSleep;
  const started = Date.now();
  for (let attempt = 1; ; attempt += 1) {
    try {
      const response = await postChat(env, body, { ...options, sleep });
      const data = await response.json();
      const choice = data?.choices?.[0];
      const message = choice?.message;
      if (!message) throw new AIEndpointError(502, 'empty_answer', 'The assistant did not return an answer. Please try again.');
      return {
        text: typeof message.content === 'string' ? message.content.trim() : '',
        toolCalls: Array.isArray(message.tool_calls) ? message.tool_calls : [],
        finishReason: choice.finish_reason || null,
        usage: data.usage || null,
      };
    } catch (error) {
      const decision = retryDecision(error, { attempt, maxAttempts, elapsedMs: Date.now() - started, budgetMs });
      if (!decision.retry) throw error;
      await sleep(decision.waitMs);
    }
  }
}

/**
 * Parses one line of an SSE stream from Praxiom. Returns { text, usage, done } for the caller to act on.
 * The last chunk before [DONE] carries usage and an empty choices list.
 */
export function parseStreamLine(line) {
  const chunk = parseStreamChunk(line);
  return chunk && { done: chunk.done, text: chunk.text, usage: chunk.usage };
}

/**
 * Like parseStreamLine, plus the pieces a tool-calling turn streams: `toolCalls` (fragments in the OpenAI delta
 * format: { index, id?, function: { name?, arguments? } }) and `finishReason`.
 */
export function parseStreamChunk(line) {
  if (typeof line !== 'string' || !line.startsWith('data:')) return null;
  const payload = line.slice(5).trim();
  if (payload === '[DONE]') return { done: true, text: '', usage: null, toolCalls: [], finishReason: null };
  let chunk;
  try {
    chunk = JSON.parse(payload);
  } catch {
    return null;
  }
  const choice = chunk?.choices?.[0];
  const text = choice?.delta?.content;
  return {
    done: false,
    text: typeof text === 'string' ? text : '',
    usage: chunk?.usage || null,
    toolCalls: Array.isArray(choice?.delta?.tool_calls) ? choice.delta.tool_calls : [],
    finishReason: typeof choice?.finish_reason === 'string' ? choice.finish_reason : null,
  };
}

/** Joins streamed tool-call fragments (by index) into complete tool calls, in order. */
export function mergeToolCallDeltas(acc, deltas) {
  for (const d of deltas) {
    const index = Number.isInteger(d?.index) ? d.index : acc.length;
    const call = (acc[index] ||= { id: '', type: 'function', function: { name: '', arguments: '' } });
    if (typeof d.id === 'string' && d.id) call.id = d.id;
    if (typeof d.function?.name === 'string') call.function.name += d.function.name;
    if (typeof d.function?.arguments === 'string') call.function.arguments += d.function.arguments;
  }
  return acc;
}

export const STREAM_IDLE_MS = 20000;
/** Under the gate's 40 s lease, so a streaming call never outlives its slot. */
export const STREAM_TOTAL_MS = 35000;

/**
 * One streaming chat turn. `onText(delta)` is called as text arrives. Returns the same shape as praxiomChat
 * ({ text, toolCalls, finishReason, usage }), so the assistant loop treats both alike.
 *  - The gate slot is held until the stream has been read to the end (not just until the headers arrive).
 *  - Timeouts: no data for STREAM_IDLE_MS, or longer than STREAM_TOTAL_MS overall.
 *  - `signal` (the client went away) aborts the upstream request at once.
 *  - Transient failures are retried only before any text has been passed on, so nothing is shown twice.
 *  - If Praxiom answers with plain JSON instead of a stream, that answer is passed on whole.
 */
export async function praxiomChatStream(env, { messages, tools, maxTokens = 700, temperature = 0.3 }, options = {}) {
  const { fetchFn = fetch, signal, onText = () => {}, sleep = defaultSleep, idleMs = STREAM_IDLE_MS, totalMs = STREAM_TOTAL_MS } = options;
  const maxAttempts = options.maxAttempts ?? PRAXIOM_MAX_ATTEMPTS;
  const budgetMs = options.budgetMs ?? PRAXIOM_RETRY_BUDGET_MS;
  const body = {
    messages,
    max_tokens: maxTokens,
    temperature,
    stream: true,
    stream_options: { include_usage: true },
    ...(tools?.length ? { tools } : {}),
  };
  const started = Date.now();
  for (let attempt = 1; ; attempt += 1) {
    let sentText = false;
    try {
      return await streamOnce(env, body, {
        fetchFn,
        signal,
        sleep,
        idleMs,
        totalMs,
        onText: (t) => {
          sentText = true;
          onText(t);
        },
      });
    } catch (error) {
      if (sentText || signal?.aborted) throw error;
      const decision = retryDecision(error, { attempt, maxAttempts, elapsedMs: Date.now() - started, budgetMs });
      if (!decision.retry) throw error;
      await sleep(decision.waitMs);
    }
  }
}

async function streamOnce(env, body, { fetchFn, signal, sleep, idleMs, totalMs, onText }) {
  if (!env.PRAXIOM_API_KEY) {
    throw new AIEndpointError(503, 'assistant_not_configured', 'The assistant is not available right now.');
  }
  if (signal?.aborted) throw new AIEndpointError(499, 'client_closed', 'Stopped.');
  const slot = await acquireChatSlot(env, crypto.randomUUID(), { sleep });
  const controller = new AbortController();
  let reason = null;
  let reader = null;
  // Aborting the request also cancels a read that is waiting, so a silent stream cannot hang the Worker.
  const abort = (why) => {
    if (!reason) reason = why;
    controller.abort();
    reader?.cancel().catch(() => undefined);
  };
  const total = setTimeout(() => abort('timeout'), totalMs);
  let idle = setTimeout(() => abort('timeout'), idleMs);
  const bump = () => {
    clearTimeout(idle);
    idle = setTimeout(() => abort('timeout'), idleMs);
  };
  const onClientAbort = () => abort('client');
  if (signal) signal.addEventListener('abort', onClientAbort, { once: true });
  try {
    const response = await fetchFn(`${PRAXIOM_BASE_URL}/chat/completions`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.PRAXIOM_API_KEY}`, 'Content-Type': 'application/json', Accept: 'text/event-stream' },
      body: JSON.stringify({ ...body, model: PRAXIOM_MODEL }),
      signal: controller.signal,
    });
    if (!response.ok) throw await praxiomError(response);

    // Not a stream: pass the whole answer on in one piece.
    const type = response.headers?.get?.('Content-Type') || '';
    if (!type.includes('text/event-stream') || !response.body) {
      const data = await response.json();
      const message = data?.choices?.[0]?.message;
      if (!message) throw new AIEndpointError(502, 'empty_answer', 'The assistant did not return an answer. Please try again.');
      const text = typeof message.content === 'string' ? message.content.trim() : '';
      const toolCalls = Array.isArray(message.tool_calls) ? message.tool_calls : [];
      if (text && toolCalls.length === 0) onText(text);
      return { text, toolCalls, finishReason: data.choices[0].finish_reason || null, usage: data.usage || null };
    }

    reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let text = '';
    let finishReason = null;
    let usage = null;
    const toolCalls = [];
    let done = false;
    while (!done) {
      const { value, done: ended } = await reader.read();
      if (ended) break;
      bump();
      buffer += decoder.decode(value, { stream: true });
      let nl;
      while ((nl = buffer.indexOf('\n')) >= 0) {
        const line = buffer.slice(0, nl).replace(/\r$/, '');
        buffer = buffer.slice(nl + 1);
        const chunk = parseStreamChunk(line);
        if (!chunk) continue;
        if (chunk.done) {
          done = true;
          break;
        }
        if (chunk.usage) usage = chunk.usage;
        if (chunk.finishReason) finishReason = chunk.finishReason;
        if (chunk.toolCalls.length) mergeToolCallDeltas(toolCalls, chunk.toolCalls);
        if (chunk.text) {
          text += chunk.text;
          onText(chunk.text);
        }
      }
    }
    if (reason) throw new DOMException('aborted', 'AbortError');
    if (done) await reader.cancel().catch(() => undefined);
    return { text: text.trim(), toolCalls: toolCalls.filter((c) => c && c.function.name), finishReason, usage };
  } catch (error) {
    if (error instanceof AIEndpointError) throw error;
    if (reason === 'client') throw new AIEndpointError(499, 'client_closed', 'Stopped.');
    if (reason === 'timeout' || error?.name === 'AbortError') {
      throw new AIEndpointError(504, 'provider_timeout', 'The assistant took too long. Please try again.');
    }
    throw new AIEndpointError(502, 'provider_unavailable', 'The assistant is temporarily unavailable.');
  } finally {
    clearTimeout(total);
    clearTimeout(idle);
    if (signal) signal.removeEventListener('abort', onClientAbort);
    await slot.release();
  }
}
