/**
 * The parts of Praxiom voice that do not need a phone: what to read aloud, and what to say when listening fails.
 * Tested in Node (tests/praxiomVoice.test.mjs).
 */

/** Android's speech engine refuses very long text; answers are short anyway. */
export const MAX_SPEAK_CHARS = 3000;

/** The answer as it should sound: no list dashes, links, cursor or symbols read out loud. */
export function speakableText(reply: string): string {
  return String(reply ?? '')
    .replace(/▍/g, '')
    .replace(/\bhttps?:\/\/\S+/gi, '')
    .replace(/^\s*[-•*]\s+/gm, '')
    .replace(/[*_#`>]+/g, '')
    .replace(/([.!?:;,])\s*\n+\s*/g, '$1 ')
    .replace(/\s*\n+\s*/g, '. ')
    .replace(/\.\s*\./g, '.')
    .replace(/\s{2,}/g, ' ')
    .trim()
    .slice(0, MAX_SPEAK_CHARS);
}

export type VoiceErrorCode =
  | 'aborted'
  | 'audio-capture'
  | 'interrupted'
  | 'bad-grammar'
  | 'language-not-supported'
  | 'network'
  | 'no-speech'
  | 'not-allowed'
  | 'service-not-allowed'
  | 'busy'
  | 'client'
  | 'speech-timeout'
  | 'unknown'
  | 'unavailable'
  | string;

/** A short message for the person, or null when there is nothing to say (they stopped it themselves). */
export function voiceErrorMessage(code: VoiceErrorCode): string | null {
  switch (code) {
    case 'aborted':
      return null;
    case 'no-speech':
    case 'speech-timeout':
      return "I didn't hear anything. Tap the microphone and try again.";
    case 'not-allowed':
      return 'Microphone access is off. Allow it in your phone settings to talk to Praxiom.';
    case 'service-not-allowed':
    case 'language-not-supported':
    case 'unavailable':
      return 'Voice input is not available on this phone. You can type your question instead.';
    case 'network':
      return 'Voice input needs a connection on this phone. Check your internet, or type your question.';
    case 'audio-capture':
    case 'busy':
    case 'interrupted':
      return 'The microphone is busy. Close other apps using it and try again.';
    default:
      return 'Voice input did not work. Please try again or type your question.';
  }
}

/** Adds what was heard to what is already typed, without doubling spaces. Capped at the message limit. */
export function withTranscript(typed: string, heard: string, max = 1000): string {
  const a = typed.trim();
  const b = heard.trim();
  return (a && b ? `${a} ${b}` : a || b).slice(0, max);
}
