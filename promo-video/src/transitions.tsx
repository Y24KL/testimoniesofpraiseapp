/**
 * Scene transitions. Each incoming shot animates in over TRANS frames on top of
 * the outgoing shot, which keeps playing underneath (see Commercial.tsx). The
 * incoming shot keeps its start frame, so narration sync is unchanged.
 */
import React from 'react';
import { AbsoluteFill, Easing, interpolate, useCurrentFrame } from 'remotion';
import { C, GOLD_GRAD, clamp } from './ui/kit';

export const TRANS = 16;
/** Shots (by index in SHOTS) that bring their own transition. */
export const NO_TRANSITION = [14];

const io = Easing.bezier(0.65, 0, 0.35, 1);
const p = (f: number, a: number, b: number) => interpolate(f, [a, b], [0, 1], { ...clamp, easing: io });

type Kind = 'panel' | 'circle' | 'slide' | 'zoom' | 'doors';
const ORDER: Kind[] = ['panel', 'circle', 'slide', 'zoom', 'doors'];

export const Transition: React.FC<{ kind: number; children: React.ReactNode }> = ({ kind, children }) => {
  const f = useCurrentFrame();
  const k = ORDER[(kind + 2) % ORDER.length]; // shot 1 (after the opener) gets the zoom-flash
  if (f >= TRANS + 2) return <>{children}</>;

  if (k === 'panel') {
    // gold panel sweeps across with a slanted edge, the new shot follows it
    const g = p(f, 0, TRANS - 5);
    const s = p(f, 4, TRANS);
    const poly = (t: number) => `polygon(${-20 + t * 140}% 0, ${-40 + t * 140}% 100%, -40% 100%, -20% 0)`;
    return (
      <>
        <AbsoluteFill style={{ background: GOLD_GRAD, clipPath: poly(g) }} />
        <AbsoluteFill style={{ clipPath: poly(s) }}>{children}</AbsoluteFill>
      </>
    );
  }
  if (k === 'circle') {
    const t = p(f, 0, TRANS);
    const ring = p(f, 0, TRANS - 3);
    return (
      <>
        <AbsoluteFill style={{ background: C.primary, clipPath: `circle(${ring * 80}% at 50% 50%)` }} />
        <AbsoluteFill style={{ clipPath: `circle(${t * 78}% at 50% 50%)` }}>{children}</AbsoluteFill>
      </>
    );
  }
  if (k === 'slide') {
    const t = p(f, 0, TRANS);
    return (
      <AbsoluteFill style={{ transform: `translateY(${(1 - t) * 100}%)`, boxShadow: '0 -30px 60px rgba(10,0,20,0.45)' }}>
        {children}
      </AbsoluteFill>
    );
  }
  if (k === 'zoom') {
    const t = p(f, 0, TRANS);
    const flash = interpolate(f, [0, TRANS * 0.4, TRANS], [0, 0.35, 0], clamp);
    return (
      <>
        <AbsoluteFill style={{ opacity: t, transform: `scale(${1.18 - 0.18 * t})` }}>{children}</AbsoluteFill>
        <AbsoluteFill style={{ background: '#FFF6DA', opacity: flash }} />
      </>
    );
  }
  // doors: opens from the centre line outward, with a thin gold seam
  const t = p(f, 0, TRANS);
  const half = (1 - t) * 50;
  return (
    <>
      <AbsoluteFill style={{ clipPath: `inset(0 ${half}% 0 ${half}%)` }}>{children}</AbsoluteFill>
      {[half, 100 - half].map((x, i) => (
        <div key={i} style={{ position: 'absolute', top: 0, bottom: 0, left: `calc(${x}% - 6px)`, width: 12, background: GOLD_GRAD, boxShadow: '0 0 24px rgba(245,197,66,0.8)' }} />
      ))}
    </>
  );
};
