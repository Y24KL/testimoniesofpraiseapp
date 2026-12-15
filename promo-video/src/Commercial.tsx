import React from 'react';
import { AbsoluteFill, Audio, Sequence, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { loadFont } from '@remotion/fonts';
import timeline from './timeline.json';
import { C, FONT, clamp, useLayout } from './ui/kit';
import { Captions } from './ui/stage';
import { ILLUSTRATIVE, SHOTS } from './shots';
import { NO_TRANSITION, TRANS, Transition } from './transitions';

for (const [w, file] of [
  ['400', 'PlusJakartaSans_400Regular.ttf'],
  ['600', 'PlusJakartaSans_600SemiBold.ttf'],
  ['700', 'PlusJakartaSans_700Bold.ttf'],
  ['800', 'PlusJakartaSans_800ExtraBold.ttf'],
] as const) {
  loadFont({ family: 'Jakarta', url: staticFile(`fonts/${file}`), weight: w });
}

const Footnote: React.FC = () => {
  const f = useCurrentFrame();
  const { u, kind } = useLayout();
  const [a, b] = ILLUSTRATIVE;
  const o = interpolate(f, [a, a + 10, b - 10, b], [0, 1, 1, 0], clamp);
  return (
    <div style={{ position: 'absolute', right: 24 * u, top: kind === 'land' ? 20 * u : 24 * u, fontFamily: FONT, fontSize: 14 * u, color: C.subtle, opacity: o * 0.8 }}>
      Illustrative screens
    </div>
  );
};

export const Commercial: React.FC = () => {
  return (
    <AbsoluteFill style={{ background: C.bg, fontFamily: FONT }}>
      {SHOTS.map(([Comp, from, dur], i) => {
        const last = i === SHOTS.length - 1;
        // the outgoing shot keeps playing underneath while the next one transitions in
        const into = i + 1 < SHOTS.length && !NO_TRANSITION.includes(i + 1);
        return (
          <Sequence key={i} from={from} durationInFrames={dur + (into && !last ? TRANS : 0)} name={`shot ${i + 1}`}>
            {i === 0 || NO_TRANSITION.includes(i) ? <Comp /> : <Transition kind={i}><Comp /></Transition>}
          </Sequence>
        );
      })}
      <Footnote />
      <Captions />
      {/* The owner's ElevenLabs narration ("Brian") drives the whole timeline. */}
      {/* Narration: the owner's ElevenLabs take, laid out by scripts/build_voiceover.py */}
      <Audio src={staticFile(timeline.voiceover)} volume={1} />
      {/* The app's own song enters with the brand reveal; the opener has its own orchestral bed in sfx.wav */}
      <Sequence from={276} layout="none">
        <Audio src={staticFile('audio/song.wav')} volume={(f) => interpolate(f + 276, [276, 310, 1716, 1740, 1770, 1800], [0, 0.22, 0.22, 0.45, 0.45, 0], clamp)} />
      </Sequence>
      <Audio src={staticFile('audio/sfx.wav')} volume={0.3} />
    </AbsoluteFill>
  );
};
