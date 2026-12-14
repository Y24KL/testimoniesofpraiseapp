import React from 'react';
import { AbsoluteFill, Easing, interpolate, useCurrentFrame } from 'remotion';
import { clamp } from '../ui/kit';
import { OP } from './timing';

/**
 * Hand-over to the commercial: a broad gold light band sweeps diagonally across
 * while the camera pushes into the logo; the frame warms toward white-gold so the
 * next shot's zoom-flash entrance continues the same light (no black frame).
 */
export const OpenerTransition: React.FC = () => {
  const f = useCurrentFrame();
  const { sweep, end } = OP;
  if (f < sweep) return null;
  const p = interpolate(f, [sweep, end + 10], [-40, 140], { ...clamp, easing: Easing.inOut(Easing.cubic) });
  const warm = interpolate(f, [sweep + 4, end + 4], [0, 0.55], { ...clamp, easing: Easing.in(Easing.quad) });
  return (
    <>
      <AbsoluteFill style={{ mixBlendMode: 'screen', background: `linear-gradient(120deg, rgba(0,0,0,0) ${p - 22}%, rgba(245,197,66,0.45) ${p - 8}%, rgba(255,246,220,0.95) ${p}%, rgba(245,197,66,0.45) ${p + 8}%, rgba(0,0,0,0) ${p + 22}%)` }} />
      <AbsoluteFill style={{ background: '#FFF1CF', opacity: warm }} />
    </>
  );
};
