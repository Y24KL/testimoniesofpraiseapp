/**
 * The checks on a Praxiom memory, without Firebase, so they are tested in Node. They repeat the Worker's
 * checks (top-admin/worker/src/memory.js); tests/praxiomMemory.test.mjs runs both on the same examples.
 */
export const MEMORY_MAX_ITEMS = 20;
export const MEMORY_MAX_CHARS = 200;
const MEMORY_MIN_CHARS = 3;

export interface MemoryItem {
  id: string;
  text: string;
  at: number;
}

export interface PraxiomMemory {
  enabled: boolean;
  items: MemoryItem[];
}

const EMAIL = /[^\s@]+@[^\s@]+\.[a-z]{2,}/i;
const URL_LIKE = /\b(?:https?:\/\/|www\.)\S+/i;
const SECRET = /\b(?:password|passcode|passwd|pin(?: code)?|otp|one[- ]time (?:code|password)|verification code|security code|secret|api[- ]?key|access token|token|cvv|cvc|seed phrase|recovery phrase)\b/i;
const PAYMENT = /\b(?:bank account|account number|acct(?:\.|ount)? no|iban|swift|sort code|routing number|credit card|debit card|card number|expiry date|bvn)\b/i;
const ID_DOC = /\b(?:passport|national id|nin|social security|ssn|driver'?s licen[cs]e)\b/i;
const CONTROL = /[\u0000-\u001f\u007f-\u009f]/g;

export type SensitiveReason = 'contact' | 'link' | 'secret' | 'payment' | 'id_document' | 'number';

export function sensitiveReason(text: string): SensitiveReason | null {
  const t = String(text ?? '');
  if (EMAIL.test(t)) return 'contact';
  if (URL_LIKE.test(t)) return 'link';
  if (SECRET.test(t)) return 'secret';
  if (PAYMENT.test(t)) return 'payment';
  if (ID_DOC.test(t)) return 'id_document';
  for (const run of t.match(/[+(]?\d[\d\s().-]*\d/g) || []) if (run.replace(/\D/g, '').length >= 7) return 'number';
  return null;
}

export const SENSITIVE_MESSAGE: Record<SensitiveReason, string> = {
  contact: 'Praxiom does not keep email addresses or contact details.',
  link: 'Praxiom does not keep links.',
  secret: 'Praxiom never keeps passwords, PINs or codes.',
  payment: 'Praxiom never keeps payment or bank details.',
  id_document: 'Praxiom does not keep ID document details.',
  number: 'Praxiom does not keep phone, card or account numbers.',
};

const clean = (v: string) => v.replace(CONTROL, ' ').replace(/\s+/g, ' ').trim();

export function checkMemoryText(raw: unknown): { ok: true; text: string } | { ok: false; message: string } {
  if (typeof raw !== 'string') return { ok: false, message: 'There is nothing to remember.' };
  const text = clean(raw);
  if (text.length < MEMORY_MIN_CHARS) return { ok: false, message: 'There is nothing to remember.' };
  if (text.length > MEMORY_MAX_CHARS) return { ok: false, message: `Keep it under ${MEMORY_MAX_CHARS} characters.` };
  const sensitive = sensitiveReason(text);
  if (sensitive) return { ok: false, message: SENSITIVE_MESSAGE[sensitive] };
  return { ok: true, text };
}

/** The stored document, checked: anything malformed or sensitive is left out. */
export function readMemory(data: unknown): PraxiomMemory {
  const d = (data && typeof data === 'object' ? data : {}) as { enabled?: unknown; items?: unknown };
  const items: MemoryItem[] = [];
  for (const raw of Array.isArray(d.items) ? d.items : []) {
    if (items.length >= MEMORY_MAX_ITEMS) break;
    const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
    const checked = checkMemoryText(r.text);
    if (!checked.ok) continue;
    items.push({ id: typeof r.id === 'string' && r.id ? r.id.slice(0, 40) : `m${items.length}`, text: checked.text, at: typeof r.at === 'number' ? r.at : 0 });
  }
  return { enabled: d.enabled !== false, items };
}
