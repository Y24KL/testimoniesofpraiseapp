import React from 'react';
import { AbsoluteFill, Easing, interpolate, random, useCurrentFrame } from 'remotion';
import { clamp } from '../ui/kit';
import { useLayout } from '../ui/kit';
import { OP } from './timing';

type P = { x: number; y: number; z: number; s: number; ph: number; tw: number };
const N = 90;
const PARTS: P[] = Array.from({ length: N }, (_, i) => ({
  x: random(`x${i}`) * 2 - 1,
  y: random(`y${i}`) * 2 - 1,
  z: 0.25 + random(`z${i}`) * 1.5,
  s: 0.5 + random(`s${i}`) * 1.2,
  ph: random(`p${i}`) * Math.PI * 2,
  tw: 0.04 + random(`t${i}`) * 0.08,
}));

/**
 * Golden dust in 3D: the camera travels slowly forward through it (perspective
 * projection, near particles larger and softer = depth of field). Before the
 * reveal the dust is drawn in towards the light in a slow spiral; at the reveal
 * it bursts outward, then a fine calm dust remains.
 */
export const GoldenParticleSystem: React.FC = () => {
  const f = useCurrentFrame();
  const { W, H, u } = useLayout();
  const { reveal } = OP;
  const cx = W / 2;
  const cy = H * 0.48;
  const K = Math.max(W, H) * 0.42;
  const pull = interpolate(f, [reveal - 55, reveal], [0, 1], { ...clamp, easing: Easing.in(Easing.cubic) });
  const burst = interpolate(f, [reveal, reveal + 45], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  const appear = interpolate(f, [6, 50], [0, 1], clamp);
  return (
    <AbsoluteFill style={{ mixBlendMode: 'screen' }}>
      {PARTS.map((p, i) => {
        // forward camera travel, wrapping depth
        let z = p.z - f * 0.0035;
        z = ((z - 0.2) % 1.5 + 1.5) % 1.5 + 0.2;
        const wob = Math.sin(f * 0.03 + p.ph) * 0.03;
        let x = (p.x + wob) / z;
        let y = (p.y + Math.cos(f * 0.025 + p.ph) * 0.03 - f * 0.0006) / z;
        // spiral convergence into the light
        const ang = pull * 2.2;
        const k = 1 - pull * 0.985;
        const rx = (x * Math.cos(ang) - y * Math.sin(ang)) * k;
        const ry = (x * Math.sin(ang) + y * Math.cos(ang)) * k;
        // burst at the reveal
        const out = 1 + burst * (2.2 + p.s);
        x = rx * out;
        y = ry * out;
        const sx = cx + x * K;
        const sy = cy + y * K;
        const near = 1 / z; // 0.6 .. 5
        const size = (2.2 + p.s * 2.4) * near * u * (1 + pull * 0.6);
        const soft = Math.min(0.85, 0.25 + near * 0.12); // nearer = softer (out of focus)
        const twinkle = 0.6 + 0.4 * Math.sin(f * p.tw * 3 + p.ph);
        const fadeAfter = f > reveal ? interpolate(f, [reveal, reveal + 40], [1, i % 3 === 0 ? 0.35 : 0], clamp) : 1;
        const o = appear * twinkle * Math.min(1, 1.6 / near + 0.15) * fadeAfter;
        if (o < 0.02 || sx < -60 || sx > W + 60 || sy < -60 || sy > H + 60) return null;
        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: sx - size,
              top: sy - size,
              width: size * 2,
              height: size * 2,
              borderRadius: '50%',
              opacity: o,
              background: `radial-gradient(circle, rgba(255,246,214,1) 0%, rgba(245,197,66,0.9) ${(1 - soft) * 35}%, rgba(245,197,66,0) 70%)`,
            }}
          />
        );
      })}
    </AbsoluteFill>
  );
};

/** Golden energy trails spiralling into the light just before the reveal. */
export const EnergyTrails: React.FC = () => {
  const f = useCurrentFrame();
  const { W, H } = useLayout();
  const { reveal } = OP;
  const start = reveal - 48;
  if (f < start || f > reveal + 14) return null;
  const cx = W / 2;
  const cy = H * 0.48;
  const R = Math.max(W, H) * 0.62;
  const fade = interpolate(f, [reveal, reveal + 14], [1, 0], clamp);
  return (
    <svg width={W} height={H} style={{ position: 'absolute', inset: 0, mixBlendMode: 'screen', opacity: fade }}>
      <defs>
        <linearGradient id="trail" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#F5C542" stopOpacity="0" />
          <stop offset="0.7" stopColor="#F5C542" stopOpacity="0.8" />
          <stop offset="1" stopColor="#FFF6D6" stopOpacity="1" />
        </linearGradient>
      </defs>
      {[0, 1, 2, 3, 4].map((i) => {
        // logarithmic spiral from the edge into the centre
        const a0 = (i / 5) * Math.PI * 2 + 0.4;
        const pts: [number, number][] = [];
        const steps = 60;
        let len = 0;
        for (let s = 0; s <= steps; s++) {
          const t = s / steps;
          const r = R * Math.pow(1 - t, 1.6);
          const a = a0 + t * 3.2;
          const pt: [number, number] = [cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.82];
          if (s > 0) len += Math.hypot(pt[0] - pts[s - 1][0], pt[1] - pts[s - 1][1]);
          pts.push(pt);
        }
        const head = interpolate(f, [start + i * 3, reveal], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });
        const tail = 0.3 * len;
        const off = tail - head * len; // comet segment ends at head * len
        const d = `M${pts.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' L')}`;
        return (
          <g key={i}>
            <path d={d} fill="none" stroke="#F5C542" strokeOpacity={0.18} strokeWidth={10} strokeLinecap="round" strokeDasharray={`${tail} ${len * 2}`} strokeDashoffset={off} />
            <path d={d} fill="none" stroke="#FFF1C4" strokeOpacity={0.9} strokeWidth={2.2} strokeLinecap="round" strokeDasharray={`${tail} ${len * 2}`} strokeDashoffset={off} />
          </g>
        );
      })}
    </svg>
  );
};
