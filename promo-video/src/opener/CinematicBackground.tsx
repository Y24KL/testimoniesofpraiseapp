import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { clamp } from '../ui/kit';
import { OP } from './timing';

/** Deep atmospheric purple space: layered haze clouds drifting at different depths, plus a vignette. */
export const CinematicBackground: React.FC = () => {
  const f = useCurrentFrame();
  const lift = interpolate(f, [0, OP.reveal], [0.35, 1], clamp);
  const after = interpolate(f, [OP.reveal, OP.reveal + 20], [0, 1], clamp);
  const cloud = (x: number, y: number, r: number, c: string, sx: number, sy: number) => {
    const px = x + Math.sin(f / sx) * 4;
    const py = y + Math.cos(f / sy) * 3;
    return `radial-gradient(ellipse ${r}% ${r * 0.7}% at ${px}% ${py}%, ${c}, rgba(0,0,0,0) 70%)`;
  };
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ background: 'radial-gradient(ellipse 120% 90% at 50% 50%, #2E0044 0%, #1A0029 45%, #12001C 75%, #07000C 100%)' }} />
      <AbsoluteFill
        style={{
          opacity: lift,
          background: [
            cloud(22, 30, 55, 'rgba(122,31,162,0.35)', 60, 80),
            cloud(78, 68, 60, 'rgba(75,0,110,0.55)', 75, 55),
            cloud(60, 20, 40, 'rgba(160,60,200,0.18)', 95, 70),
            cloud(30, 80, 45, 'rgba(46,0,68,0.6)', 85, 65),
          ].join(','),
        }}
      />
      {/* warm bloom from the light source once the logo is revealed */}
      <AbsoluteFill style={{ opacity: after * 0.55, background: 'radial-gradient(ellipse 60% 50% at 50% 48%, rgba(245,197,66,0.22), rgba(122,31,162,0.12) 45%, rgba(0,0,0,0) 75%)' }} />
      <AbsoluteFill style={{ background: 'radial-gradient(ellipse 85% 75% at 50% 50%, rgba(0,0,0,0) 55%, rgba(5,0,10,0.75) 100%)' }} />
    </AbsoluteFill>
  );
};
