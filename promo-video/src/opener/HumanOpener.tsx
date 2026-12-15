/**
 * Human-led cinematic opener (0 - 10.2 s): show the experience before the technology.
 *
 *   SCENE 1  0.0-3.0 s  ATMOSPHERE    A1 wide congregation, hands raised
 *                       "ACROSS THE WORLD / COUNTLESS LIVES / ARE BEING TRANSFORMED"
 *   SCENE 2  3.0-6.0 s  HUMAN STORY   B1-B4 montage (close / medium / close / wide)
 *                       "THROUGH FAITH" "THROUGH PRAYER" "THROUGH THE POWER" "OF A TESTIMONY"
 *   SCENE 3  6.0-8.3 s  REVELATION    C1 hands lifted in light
 *                       "EVERY TESTIMONY CARRIES A STORY. AND EVERY STORY DESERVES TO BE SHARED."
 *            8.3 s      logo revealed by light on "Welcome to Testimonies of Praise app"
 *            9.7 s      light sweep into the app (first app shot at 10.2 s)
 *
 * Footage comes from FootageClip (licensed clips, or labelled placeholders until added).
 */
import React from 'react';
import { AbsoluteFill, Easing, Sequence, interpolate, useCurrentFrame } from 'remotion';
import { C, FONT, clamp, useLayout } from '../ui/kit';
import { CinematicBackground } from './CinematicBackground';
import { CLIPS, Clip } from './footage';
import { FilmGrain, FootageClip, LightLeak } from './FootageClip';
import { GoldenParticleSystem } from './GoldenParticleSystem';
import { KineticStatement } from './KineticTypography';
import { LensFlare, LogoReveal } from './LogoReveal';
import { OpenerTransition } from './OpenerTransition';
import { OP } from './timing';
import { VolumetricLight } from './VolumetricLight';

const ease = Easing.bezier(0.16, 1, 0.3, 1);
const XF = 5; // frames of dissolve under each cut

/** A block of words that rise in one after another; listed words are gold. */
const Words: React.FC<{ lines: string[]; at: number; out: number; gold?: string[]; size: number; small?: string; align?: 'left' | 'center' }> = ({ lines, at, out, gold = [], size, small, align = 'center' }) => {
  const f = useCurrentFrame();
  const o = interpolate(f, [out - 8, out], [1, 0], clamp);
  let k = 0;
  return (
    <div style={{ fontFamily: FONT, textAlign: align, opacity: o, transform: `translateY(${(1 - o) * -size * 0.2}px)` }}>
      {small && (
        <div style={{ fontWeight: 700, fontSize: size * 0.28, letterSpacing: `${interpolate(f, [at, at + 24], [0.6, 0.32], { ...clamp, easing: ease })}em`, color: C.gold, opacity: interpolate(f, [at, at + 10], [0, 1], clamp), marginBottom: size * 0.18 }}>
          {small}
        </div>
      )}
      {lines.map((line, li) => (
        <div key={li} style={{ display: 'flex', justifyContent: align === 'center' ? 'center' : 'flex-start', gap: size * 0.26, fontWeight: 800, fontSize: size, lineHeight: 1.04, textTransform: 'uppercase', letterSpacing: '-0.01em', whiteSpace: 'nowrap' }}>
          {line.split(' ').map((w, wi) => {
            const d = at + (small ? 8 : 0) + (k++) * 4;
            const t = interpolate(f, [d, d + 14], [0, 1], { ...clamp, easing: ease });
            const isGold = gold.includes(w.toLowerCase().replace(/[.,]/g, ''));
            return (
              <span key={wi} style={{ display: 'block', overflow: 'hidden', paddingBottom: size * 0.06 }}>
                <span style={{ display: 'block', transform: `translateY(${(1 - t) * 105}%)`, color: isGold ? C.gold : '#fff', textShadow: '0 4px 24px rgba(0,0,0,0.55)' }}>
                  {w}
                </span>
              </span>
            );
          })}
        </div>
      ))}
    </div>
  );
};

/** One footage shot on the master clock, dissolving in over XF frames. */
const Shot: React.FC<{ clip: Clip; from: number; to: number }> = ({ clip, from, to }) => {
  const f = useCurrentFrame();
  const o = interpolate(f, [from, from + XF], [0, 1], clamp);
  return (
    <Sequence from={from} durationInFrames={to - from + XF} layout="none">
      <AbsoluteFill style={{ opacity: from === 0 ? 1 : o }}>
        <FootageClip clip={clip} dur={to - from + XF} />
      </AbsoluteFill>
    </Sequence>
  );
};

export const HumanOpener: React.FC = () => {
  const f = useCurrentFrame();
  const { kind, W, H, u } = useLayout();
  const [m1, m2, m3, m4, m5] = OP.montage; // 90 113 135 158 180
  const { reveal, sweep, end } = OP;
  const land = kind === 'land';
  const big = (land ? 104 : kind === 'port' ? 96 : 82) * u;
  const fitSize = (longest: number, max: number) => Math.min(max, (W * 0.86) / (longest * 0.66));
  // brand layer fades up under the reveal flash
  const brand = interpolate(f, [reveal - 10, reveal], [0, 1], clamp);
  const push = interpolate(f, [sweep, end + 16], [1, 1.5], { ...clamp, easing: Easing.in(Easing.cubic) });
  const dark = interpolate(f, [0, 14], [1, 0], clamp);
  const scrim = 'linear-gradient(180deg, rgba(0,0,0,0) 35%, rgba(8,0,14,0.72) 100%)';

  return (
    <AbsoluteFill style={{ background: '#000', overflow: 'hidden' }}>
      {/* ---------------- footage */}
      <Shot clip={CLIPS.A1} from={0} to={m1} />
      <Shot clip={CLIPS.B1} from={m1} to={m2} />
      <Shot clip={CLIPS.B2} from={m2} to={m3} />
      <Shot clip={CLIPS.B3} from={m3} to={m4} />
      <Shot clip={CLIPS.B4} from={m4} to={m5} />
      <Shot clip={CLIPS.C1} from={m5} to={reveal + 4} />
      {f < reveal + 6 && <AbsoluteFill style={{ background: scrim }} />}
      {[m1, m2, m3, m4, m5].map((at, i) => (
        <LightLeak key={at} at={at} len={i === 0 || i === 4 ? 18 : 10} side={i % 2 ? 'right' : 'left'} />
      ))}
      {f < reveal + 6 && <FilmGrain opacity={0.09} />}

      {/* ---------------- scene 1: atmosphere */}
      {f < m1 + 2 && (
        <div style={{ position: 'absolute', left: land ? W * 0.07 : 0, right: land ? undefined : 0, bottom: H * (land ? 0.14 : 0.16), display: 'flex', justifyContent: land ? 'flex-start' : 'center' }}>
          <Words small="ACROSS THE WORLD" lines={kind === 'port' ? ['Countless lives', 'are being', 'transformed'] : ['Countless lives', 'are being transformed']} gold={['transformed']} at={8} out={m1} size={fitSize(kind === 'port' ? 15 : 21, big)} align={land ? 'left' : 'center'} />
        </div>
      )}

      {/* ---------------- scene 2: the human story (one phrase per shot) */}
      {f >= m1 && f < m5 + 2 &&
        [
          [['Through faith'], m1, m2, ['faith']],
          [['Through prayer'], m2, m3, ['prayer']],
          [['Through the power'], m3, m4, []],
          [['of a testimony'], m4, m5, ['testimony']],
        ].map(([lines, a, b, g]) =>
          f >= (a as number) && f < (b as number) + 2 ? (
            <AbsoluteFill key={a as number} style={{ alignItems: 'center', justifyContent: 'flex-end', paddingBottom: H * (land ? 0.14 : 0.18) }}>
              <Words lines={lines as string[]} at={(a as number) + 1} out={(b as number) + 2} gold={g as string[]} size={fitSize(18, big * 1.05)} />
            </AbsoluteFill>
          ) : null,
        )}

      {/* ---------------- brand reveal */}
      {f >= reveal - 12 && (
        <AbsoluteFill style={{ opacity: brand, transform: `scale(${push})` }}>
          <CinematicBackground />
          <VolumetricLight />
          <GoldenParticleSystem />
          <LogoReveal />
          <LensFlare />
          <FilmGrain opacity={0.05} />
        </AbsoluteFill>
      )}

      {/* ---------------- scene 3: the statement, over C1 */}
      <KineticStatement lines={['Every testimony', 'carries a story.', 'And every story', 'deserves to be shared.']} gold={['shared']} start={m5} end={reveal - 4} stagger={0.55} />

      <OpenerTransition />
      <AbsoluteFill style={{ background: '#000', opacity: dark }} />
    </AbsoluteFill>
  );
};
