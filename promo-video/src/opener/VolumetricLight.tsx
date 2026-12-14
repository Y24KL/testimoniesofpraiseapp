import React from 'react';
import { AbsoluteFill, Easing, interpolate, useCurrentFrame } from 'remotion';
import { clamp } from '../ui/kit';
import { OP } from './timing';

/**
 * Volumetric-style light: soft shafts falling through the haze (act 1), a golden
 * source that grows and concentrates at the centre (act 2), and god rays that
 * open out at the reveal.
 */
export const VolumetricLight: React.FC = () => {
  const f = useCurrentFrame();
  const { reveal } = OP;
  const grow = interpolate(f, [10, reveal], [0, 1], { ...clamp, easing: Easing.in(Easing.quad) });
  const flash = interpolate(f, [reveal - 2, reveal + 2, reveal + 26], [0, 1, 0], clamp);
  const settle = interpolate(f, [reveal, reveal + 30], [0, 1], clamp);
  const rays = interpolate(f, [reveal - 30, reveal, reveal + 60], [0, 0.55, 0.22], clamp);
  const shafts = interpolate(f, [0, 50, reveal, reveal + 20], [0, 0.5, 0.35, 0.15], clamp);
  const core = 4 + grow * 16 + flash * 40 - settle * 6;

  return (
    <AbsoluteFill style={{ mixBlendMode: 'screen' }}>
      {/* light shafts through haze, slowly sweeping */}
      <AbsoluteFill
        style={{
          opacity: shafts,
          background: [0, 1, 2]
            .map((i) => {
              const a = 18 + i * 14 + Math.sin(f / (60 + i * 15)) * 4;
              const x = 30 + i * 18;
              return `linear-gradient(${a}deg, rgba(0,0,0,0) ${x - 6}%, rgba(214,170,255,0.10) ${x}%, rgba(0,0,0,0) ${x + 7}%)`;
            })
            .join(','),
        }}
      />
      {/* god rays from the source */}
      <AbsoluteFill
        style={{
          opacity: rays,
          background: 'repeating-conic-gradient(from 0deg at 50% 48%, rgba(255,226,150,0.55) 0deg 1.4deg, rgba(0,0,0,0) 1.4deg 9deg)',
          transform: `rotate(${f * 0.08}deg) scale(1.6)`,
          WebkitMaskImage: 'radial-gradient(circle at 50% 48%, #000 0%, rgba(0,0,0,0.5) 22%, transparent 55%)',
          maskImage: 'radial-gradient(circle at 50% 48%, #000 0%, rgba(0,0,0,0.5) 22%, transparent 55%)',
        }}
      />
      {/* the golden source */}
      <AbsoluteFill
        style={{
          background: `radial-gradient(circle at 50% 48%, rgba(255,248,225,${0.25 + grow * 0.6 + flash * 0.15}) 0%, rgba(245,197,66,${0.18 + grow * 0.4}) ${core * 0.35}%, rgba(122,31,162,${0.1 + grow * 0.15}) ${core}%, rgba(0,0,0,0) ${core * 2.2}%)`,
          opacity: 0.35 + grow * 0.65,
        }}
      />
      <AbsoluteFill style={{ background: '#FFF3D0', opacity: flash * 0.55 }} />
    </AbsoluteFill>
  );
};
