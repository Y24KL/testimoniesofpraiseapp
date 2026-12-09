/**
 * Reading Praxiom's streamed answer (POST /api/ai/assistant/stream). Pure: the fetch function, the reply
 * checker and the fallback are passed in, so tests/assistantStream.test.mjs runs it against the Worker's real
 * SSE response in Node. The app passes expo/fetch, which can read a response body as it arrives.
 */
import { parseCards, type AssistantCard } from './cards';
import { createSseParser } from './sse';

export class AssistantError extends Error {}

/** The connection dropped after part of the answer arrived. `partial` is the text received so far. */
export class AssistantInterrupted extends AssistantError {
  partial: string;
  constructor(message: string, partial: string) {
    super(message);
    this.partial = partial;
  }
}

export interface StreamHandlers {
  /** What Praxiom is doing: thinking, using a tool (with its name), or writing. */
  onStatus?: (status: { phase: string; tool?: string }) => void;
  /** The next piece of the answer. */
  onDelta?: (text: string) => void;
  /** Clear the text received so far (the model decided to look something up first). */
  onRetract?: () => void;
  /** Verified cards found so far. */
  onCards?: (cards: AssistantCard[]) => void;
}

/** No bytes at all (the Worker pings every 10 s) for this long means the connection is gone. */
export const STREAM_IDLE_MS = 45_000;

export interface StreamRequest<R> {
  url: string;
  token: string;
  body: unknown;
  handlers: StreamHandlers;
  signal?: AbortSignal;
  fetchImpl: typeof fetch;
  /** Checks the final answer (the "done" event, or a JSON reply). */
  normalize: (data: unknown) => R;
  /** The non-streaming request, used when streaming is not possible. */
  fallback: () => Promise<R>;
  idleMs?: number;
}

/**
 *  - Falls back to the JSON endpoint when streaming is not possible (an older Worker without the route, a
 *    proxy that buffers the response, or a connection that fails before anything arrived).
 *  - If the connection drops part-way, throws AssistantInterrupted with the text received so far.
 *  - `signal` stops it at once ("Stop"); the Worker then cancels its request to Praxiom.
 */
export async function runAssistantStream<R>(req: StreamRequest<R>): Promise<R> {
  const { handlers, signal } = req;
  const controller = new AbortController();
  // Stopping also cancels the body reader, so a read that is waiting returns at once whatever the fetch
  // implementation does with the signal once the response has arrived.
  let reader: ReadableStreamDefaultReader<Uint8Array> | null = null;
  const stop = () => {
    controller.abort();
    reader?.cancel().catch(() => undefined);
  };
  signal?.addEventListener('abort', stop);
  let idle: ReturnType<typeof setTimeout> | null = null;
  let timedOut = false;
  const bump = () => {
    if (idle) clearTimeout(idle);
    idle = setTimeout(() => {
      timedOut = true;
      stop();
    }, req.idleMs ?? STREAM_IDLE_MS);
  };
  let received = false;
  let partial = '';

  try {
    bump();
    let response: Response;
    try {
      response = await req.fetchImpl(req.url, {
        method: 'POST',
        headers: { Authorization: `Bearer ${req.token}`, 'Content-Type': 'application/json', Accept: 'text/event-stream' },
        body: JSON.stringify(req.body),
        signal: controller.signal,
      });
    } catch (e) {
      if (signal?.aborted) throw e;
      if (timedOut) throw new AssistantInterrupted('The answer is taking too long. Please try again.', '');
      return await req.fallback(); // nothing arrived: try once without streaming
    }

    if (response.status === 404) return await req.fallback(); // a Worker without the streaming route
    const type = response.headers.get('Content-Type') || '';
    if (!response.ok || !type.includes('text/event-stream') || !response.body) {
      const data = (await response.json().catch(() => null)) as { error?: string } | null;
      if (!response.ok) throw new AssistantError(data?.error || 'The assistant is not available right now. Please try again.');
      return req.normalize(data);
    }

    let result: R | null = null;
    let failure: string | null = null;
    const parser = createSseParser(({ type: event, data }) => {
      const d = (data ?? {}) as Record<string, unknown>;
      if (event === 'status') handlers.onStatus?.({ phase: String(d.phase ?? ''), tool: typeof d.tool === 'string' ? d.tool : undefined });
      else if (event === 'delta' && typeof d.text === 'string') {
        partial += d.text;
        handlers.onDelta?.(d.text);
      } else if (event === 'retract') {
        partial = '';
        handlers.onRetract?.();
      } else if (event === 'cards') handlers.onCards?.(parseCards(d.cards));
      else if (event === 'done') result = req.normalize(d);
      else if (event === 'error') failure = typeof d.error === 'string' ? d.error : 'The assistant could not answer. Please try again.';
    });

    reader = response.body.getReader();
    if (controller.signal.aborted) reader.cancel().catch(() => undefined);
    const decoder = new TextDecoder();
    try {
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        received = true;
        bump();
        parser.push(decoder.decode(value, { stream: true }));
        if (result !== null || failure !== null) break;
      }
      parser.end();
    } finally {
      reader.cancel().catch(() => undefined);
    }
    if (signal?.aborted || timedOut) throw new Error('stopped'); // reported below
    if (failure !== null) throw new AssistantError(failure);
    if (result !== null) return result;
    throw new AssistantInterrupted('The connection was lost before the answer finished.', partial);
  } catch (e) {
    if (signal?.aborted) throw Object.assign(new Error('Stopped'), { name: 'AbortError' });
    if (timedOut) throw new AssistantInterrupted('The answer is taking too long. Please try again.', partial);
    if (e instanceof AssistantError) throw e;
    if (!received) return await req.fallback();
    throw new AssistantInterrupted('The connection was lost before the answer finished.', partial);
  } finally {
    if (idle) clearTimeout(idle);
    signal?.removeEventListener('abort', stop);
  }
}
