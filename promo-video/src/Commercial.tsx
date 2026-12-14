import React from 'react';
import { AbsoluteFill, Audio, Sequence, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { loadFont } from '@remotion/fonts';
import timeline from './timeline.json';
import { C, FONT, clamp, useLayout } from './ui/kit';
import { Captions } from './ui/stage';
import { ILLUSTRATIVE, SHOTS } from './shots';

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
      {SHOTS.map(([Comp, from, dur], i) => (
        <Sequence key={i} from={from} durationInFrames={dur} name={`shot ${i + 1}`}>
          <Comp />
        </Sequence>
      ))}
      <Footnote />
      <Captions />
      {/* The owner's ElevenLabs narration ("Brian") drives the whole timeline. */}
      <Audio src={staticFile(timeline.voiceover)} volume={1} />
      <Audio src={staticFile('audio/song.wav')} volume={(f) => (f < 1752 ? 0.22 : interpolate(f, [1752, 1776], [0.22, 0.5], clamp))} />
      <Audio src={staticFile('audio/sfx.wav')} volume={0.55} />
    </AbsoluteFill>
  );
};
