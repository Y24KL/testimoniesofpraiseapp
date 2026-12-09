/**
 * A small Server-Sent Events parser for Praxiom's streaming answers (POST /api/ai/assistant/stream).
 * Text arrives in arbitrary pieces; push() them in order and each complete event is passed to onEvent.
 * Comment lines (": ping") are ignored. Data is JSON; an event whose data is not JSON is skipped.
 * Pure (no React Native imports), so it is tested in tests/assistantStream.test.mjs.
 */
export interface SseEvent {
  type: string;
  data: unknown;
}

export function createSseParser(onEvent: (event: SseEvent) => void) {
  let buffer = '';
  let type = 'message';
  let data: string[] = [];

  const dispatch = () => {
    if (data.length) {
      try {
        onEvent({ type, data: JSON.parse(data.join('\n')) });
      } catch {
        // Not JSON: not one of ours. Skip it.
      }
    }
    type = 'message';
    data = [];
  };

  const line = (raw: string) => {
    if (raw === '') return dispatch();
    if (raw.startsWith(':')) return;
    const colon = raw.indexOf(':');
    const field = colon < 0 ? raw : raw.slice(0, colon);
    let value = colon < 0 ? '' : raw.slice(colon + 1);
    if (value.startsWith(' ')) value = value.slice(1);
    if (field === 'event') type = value || 'message';
    else if (field === 'data') data.push(value);
  };

  return {
    push(text: string) {
      buffer += text;
      let nl: number;
      while ((nl = buffer.search(/\r\n|\n|\r/)) >= 0) {
        const sep = buffer[nl] === '\r' && buffer[nl + 1] === '\n' ? 2 : 1;
        line(buffer.slice(0, nl));
        buffer = buffer.slice(nl + sep);
      }
    },
    /** Call when the stream ends: a final event without a trailing blank line is still delivered. */
    end() {
      if (buffer) line(buffer);
      buffer = '';
      dispatch();
    },
  };
}
