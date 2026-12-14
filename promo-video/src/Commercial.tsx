import React from 'react';
import { AbsoluteFill, Audio, Sequence, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { loadFont } from '@remotion/fonts';
import timeline from './timeline.json';
import { C, FONT, clamp, useLayout } from './ui/kit';
import { Captions } from './ui/stage';
import { SHOTS } from './shots';

for (const [w, file] of [
  ['400', 'PlusJakartaSans_400Regular.ttf'],
  ['600', 'PlusJakartaSans_600SemiBold.ttf'],
  ['700', 'PlusJakartaSans_700Bold.ttf'],
  ['800', 'PlusJakartaSans_800ExtraBold.ttf'],
] as const) {
  loadFont({ family: 'Jakarta', url: staticFile(`fonts/${file}`), weight: w });
}

/**
 * Narration. No TTS credentials were available when this was built, so the
 * voiceover is a PLACEHOLDER: drop a 60 s narration file at
 * public/audio/voiceover.wav (aligned to timeline.json captions) and set this to
 * true. Music then ducks automatically.
 */
export const HAS_VOICEOVER = false;

const Footnote: React.FC = () => {
  const f = useCurrentFrame();
  const { u, kind } = useLayout();
  const o = interpolate(f, [330, 350, 1600, 1620], [0, 1, 1, 0], clamp);
  return (
    <div style={{ position: 'absolute', right: 24 * u, top: kind === 'land' ? 20 * u : 24 * u, fontFamily: FONT, fontSize: 14 * u, color: C.subtle, opacity: o * 0.8 }}>
      App screens simplified for illustration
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
      <Audio src={staticFile('audio/music.wav')} volume={HAS_VOICEOVER ? 0.45 : 0.76} />
      <Audio src={staticFile('audio/sfx.wav')} volume={0.67} />
      {HAS_VOICEOVER ? <Audio src={staticFile('audio/voiceover.wav')} volume={1} /> : null}
    </AbsoluteFill>
  );
};
