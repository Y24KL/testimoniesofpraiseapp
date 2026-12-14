import React from 'react';
import { AbsoluteFill, Audio, Sequence, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { loadFont } from '@remotion/fonts';
import timeline from './timeline.json';
import { C, FONT, clamp, useLayout } from './ui/kit';
import { Backdrop, Captions, Sweep } from './ui/stage';
import { Closing, Intro, Listen, Live, MyTop, Opening, Praxiom, Referrals, Testimonies } from './scenes/scenes';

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

const SCENES: Record<string, React.FC> = {
  opening: Opening,
  intro: Intro,
  testimonies: Testimonies,
  live: Live,
  listen: Listen,
  praxiom: Praxiom,
  mytop: MyTop,
  referrals: Referrals,
  closing: Closing,
};

const X = timeline.transitionFrames;

/** Cross-dissolve with a gentle push so every scene hands over to the next. */
const SceneWrap: React.FC<{ dur: number; first: boolean; last: boolean; children: React.ReactNode }> = ({ dur, first, last, children }) => {
  const f = useCurrentFrame();
  const inP = first ? 1 : interpolate(f, [0, X], [0, 1], clamp);
  const outP = last ? 1 : interpolate(f, [dur, dur + X], [1, 0], clamp);
  const scale = interpolate(f, [0, X], [first ? 1 : 1.04, 1], clamp) * interpolate(f, [dur, dur + X], [1, 0.97], clamp);
  return <AbsoluteFill style={{ opacity: Math.min(inP, outP), transform: `scale(${scale})` }}>{children}</AbsoluteFill>;
};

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
      <Backdrop />
      {timeline.scenes.map((s, i) => {
        const Comp = SCENES[s.id];
        const first = i === 0;
        const last = i === timeline.scenes.length - 1;
        // each scene starts X frames early (overlap) except the first
        const from = first ? 0 : s.start - X / 2;
        const dur = s.dur + (first ? 0 : X / 2);
        return (
          <Sequence key={s.id} from={from} durationInFrames={dur + (last ? 0 : X / 2) + 1} name={s.id}>
            <SceneWrap dur={dur - X / 2} first={first} last={last}>
              <Comp />
            </SceneWrap>
          </Sequence>
        );
      })}
      {timeline.scenes.slice(1).map((s) => (
        <Sweep key={s.id} at={s.start} strength={s.id === 'closing' || s.id === 'intro' ? 1.3 : 0.8} />
      ))}
      <Footnote />
      <Captions />
      <Audio src={staticFile('audio/music.wav')} volume={HAS_VOICEOVER ? 0.5 : 0.9} />
      <Audio src={staticFile('audio/sfx.wav')} volume={0.8} />
      {HAS_VOICEOVER ? <Audio src={staticFile('audio/voiceover.wav')} volume={1} /> : null}
    </AbsoluteFill>
  );
};
