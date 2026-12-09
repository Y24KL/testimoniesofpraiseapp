/**
 * Praxiom voice: talk to Praxiom (speech to text) and hear its answers (text to speech). Both use the phone's own
 * speech services through expo-speech-recognition and expo-speech: no API key, and nothing passes through the
 * T.O.P. Worker. On-device recognition is used when the phone supports it; otherwise the phone's speech service
 * (on Android usually Google's) handles the audio, as with any keyboard microphone.
 *
 * Both are native modules. A build made before they were added does not have them, so they are loaded lazily
 * and every function here reports "not available" instead of crashing. The mic and speaker buttons then hide.
 */
import { voiceErrorMessage } from '@/ai/voiceText';

type Recognition = typeof import('expo-speech-recognition');
type SpeechModule = typeof import('expo-speech');

let recognition: Recognition | null | undefined;
let speech: SpeechModule | null | undefined;

function loadRecognition(): Recognition | null {
  if (recognition === undefined) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      recognition = require('expo-speech-recognition') as Recognition;
    } catch {
      recognition = null;
    }
  }
  return recognition;
}

function loadSpeech(): SpeechModule | null {
  if (speech === undefined) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      speech = require('expo-speech') as SpeechModule;
    } catch {
      speech = null;
    }
  }
  return speech;
}

export function voiceInputAvailable(): boolean {
  try {
    return loadRecognition()?.ExpoSpeechRecognitionModule.isRecognitionAvailable() === true;
  } catch {
    return false;
  }
}

export function readAloudAvailable(): boolean {
  return loadSpeech() !== null;
}

export interface ListenHandlers {
  /** The words heard so far (replaced as recognition improves). */
  onPartial: (text: string) => void;
  /** The final words. Called at most once. */
  onFinal: (text: string) => void;
  /** Listening ended, with a message for the person when it failed (null when they stopped it). */
  onEnd: (error: string | null) => void;
}

export interface Listening {
  /** Stop listening and keep what was heard. */
  stop: () => void;
  /** Stop listening and drop what was heard. */
  cancel: () => void;
}

/** Asks for the microphone (once) and starts listening. Returns null when voice input cannot start. */
export async function startListening(handlers: ListenHandlers, lang = 'en-US'): Promise<Listening | null> {
  const mod = loadRecognition();
  if (!mod) {
    handlers.onEnd(voiceErrorMessage('unavailable'));
    return null;
  }
  const rec = mod.ExpoSpeechRecognitionModule;
  const permission = await rec.requestPermissionsAsync().catch(() => null);
  if (!permission?.granted) {
    handlers.onEnd(voiceErrorMessage('not-allowed'));
    return null;
  }

  let finished = false;
  let cancelled = false;
  let finalSent = false;
  let lastHeard = '';
  const subs: { remove: () => void }[] = [];
  const finish = (error: string | null) => {
    if (finished) return;
    finished = true;
    for (const s of subs) s.remove();
    if (!cancelled && !finalSent && lastHeard) {
      finalSent = true;
      handlers.onFinal(lastHeard);
    }
    handlers.onEnd(cancelled ? null : error);
  };

  subs.push(
    rec.addListener('result', (e) => {
      if (cancelled) return;
      const text = e.results[0]?.transcript?.trim() ?? '';
      if (!text) return;
      lastHeard = text;
      if (e.isFinal) {
        finalSent = true;
        handlers.onFinal(text);
      } else handlers.onPartial(text);
    }),
    rec.addListener('error', (e) => finish(voiceErrorMessage(e.error))),
    rec.addListener('end', () => finish(null)),
  );

  try {
    rec.start({
      lang,
      interimResults: true,
      continuous: false,
      maxAlternatives: 1,
      addsPunctuation: true,
      // Keep the audio on the phone where it can be.
      requiresOnDeviceRecognition: safe(() => rec.supportsOnDeviceRecognition(), false),
    });
  } catch {
    finish(voiceErrorMessage('unavailable'));
    return null;
  }

  return {
    stop: () => safe(() => rec.stop(), undefined),
    cancel: () => {
      cancelled = true;
      safe(() => rec.abort(), undefined);
      finish(null);
    },
  };
}

function safe<T>(fn: () => T, fallback: T): T {
  try {
    return fn();
  } catch {
    return fallback;
  }
}

/** Reads text aloud. Stops anything already being read. `onDone` runs when it finishes or is stopped. */
export function speak(text: string, onDone: () => void): boolean {
  const mod = loadSpeech();
  if (!mod || !text) return false;
  try {
    mod.stop();
    mod.speak(text, { language: 'en', onDone, onStopped: onDone, onError: onDone });
    return true;
  } catch {
    return false;
  }
}

export function stopSpeaking(): void {
  const mod = loadSpeech();
  if (mod) safe(() => void mod.stop(), undefined);
}
