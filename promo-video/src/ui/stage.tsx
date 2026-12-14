import React from 'react';
import { AbsoluteFill, interpolate, random, useCurrentFrame } from 'remotion';
import { C, FONT, clamp, useLayout } from './kit';
import timeline from '../timeline.json';

/** Continuous background for the whole film, so scene changes never cut to black. */
export const Backdrop: React.FC = () => {
  const f = useCurrentFrame();
  const { W, H, u } = useLayout();
  const orbs = [
    { x: 0.2, y: 0.3, r: 0.75, c: 'rgba(122,31,162,0.55)', sp: 0.006, ph: 0 },
    { x: 0.8, y: 0.7, r: 0.85, c: 'rgba(75,0,110,0.7)', sp: 0.005, ph: 2 },
    { x: 0.65, y: 0.15, r: 0.5, c: 'rgba(245,197,66,0.10)', sp: 0.008, ph: 4 },
  ];
  const D = Math.max(W, H);
  return (
    <AbsoluteFill style={{ background: C.bg, overflow: 'hidden' }}>
      {orbs.map((o, i) => {
        const x = (o.x + 0.08 * Math.sin(f * o.sp + o.ph)) * W;
        const y = (o.y + 0.06 * Math.cos(f * o.sp * 1.3 + o.ph)) * H;
        const r = o.r * D;
        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: x - r / 2,
              top: y - r / 2,
              width: r,
              height: r,
              borderRadius: '50%',
              background: `radial-gradient(circle, ${o.c} 0%, rgba(0,0,0,0) 65%)`,
            }}
          />
        );
      })}
      {/* soft light rays from the top */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background: `conic-gradient(from ${180 + 8 * Math.sin(f / 90)}deg at 50% -10%, rgba(0,0,0,0) 0deg, rgba(255,224,138,0.06) 8deg, rgba(0,0,0,0) 16deg, rgba(0,0,0,0) 26deg, rgba(255,224,138,0.04) 32deg, rgba(0,0,0,0) 40deg, rgba(0,0,0,0) 320deg, rgba(255,224,138,0.05) 330deg, rgba(0,0,0,0) 340deg)`,
        }}
      />
      <Dust count={46} />
      <AbsoluteFill style={{ background: `radial-gradient(ellipse at center, rgba(0,0,0,0) 45%, rgba(6,0,10,0.75) 100%)` }} />
      <div style={{ position: 'absolute', inset: 0, boxShadow: `inset 0 0 ${200 * u}px rgba(0,0,0,0.5)` }} />
    </AbsoluteFill>
  );
};

/** Sparse gold dust: slow rise, gentle twinkle. */
export const Dust: React.FC<{ count: number; boost?: number }> = ({ count, boost = 1 }) => {
  const f = useCurrentFrame();
  const { W, H, u } = useLayout();
  return (
    <>
      {new Array(count).fill(0).map((_, i) => {
        const sx = random(`x${i}`);
        const sy = random(`y${i}`);
        const sz = random(`s${i}`);
        const speed = 0.4 + random(`v${i}`) * 1.2;
        const y = (((sy * H - f * speed * u) % (H + 40)) + H + 40) % (H + 40) - 20;
        const x = sx * W + Math.sin(f / 50 + i) * 12 * u;
        const tw = 0.35 + 0.65 * Math.abs(Math.sin(f / (20 + sz * 30) + i));
        const size = (1.5 + sz * 3.5) * u;
        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: x,
              top: y,
              width: size,
              height: size,
              borderRadius: '50%',
              background: '#FFE7A3',
              opacity: Math.min(1, tw * 0.75 * boost),
              boxShadow: `0 0 ${size * 4}px ${size}px rgba(245,197,66,0.45)`,
            }}
          />
        );
      })}
    </>
  );
};

/** Diagonal gold light sweep that covers each scene change. */
export const Sweep: React.FC<{ at: number; dur?: number; strength?: number }> = ({ at, dur = 26, strength = 1 }) => {
  const f = useCurrentFrame();
  const { W, H } = useLayout();
  const p = interpolate(f, [at - dur / 2, at + dur / 2], [0, 1], clamp);
  if (p <= 0 || p >= 1) return null;
  const band = Math.max(W, H) * 0.5;
  const x = interpolate(p, [0, 1], [-band * 1.5, W + band * 0.5]);
  const a = Math.sin(Math.PI * p) * 0.55 * strength;
  return (
    <AbsoluteFill style={{ pointerEvents: 'none', mixBlendMode: 'screen' }}>
      <div
        style={{
          position: 'absolute',
          top: -H * 0.5,
          left: x,
          width: band,
          height: H * 2,
          transform: 'rotate(18deg)',
          background: `linear-gradient(90deg, rgba(0,0,0,0), rgba(245,197,66,${a * 0.5}) 40%, rgba(255,240,200,${a}) 50%, rgba(245,197,66,${a * 0.5}) 60%, rgba(0,0,0,0))`,
        }}
      />
    </AbsoluteFill>
  );
};

/** Burned-in subtitles from timeline.json (same data as the SRT files). */
export const Captions: React.FC = () => {
  const f = useCurrentFrame();
  const { kind, u, H } = useLayout();
  const t = f / timeline.fps;
  const all = timeline.scenes.flatMap((s) => s.captions as { text: string; from: number; to: number; burn?: boolean }[]).filter((c) => c.burn !== false);
  const cur = all.find((c) => t >= c.from && t < c.to);
  if (!cur) return null;
  const fi = interpolate(t, [cur.from, cur.from + 0.15, cur.to - 0.12, cur.to], [0, 1, 1, 0], clamp);
  const size = kind === 'land' ? 34 * u : kind === 'port' ? 40 * u : 34 * u;
  const bottom = kind === 'land' ? 0.065 * H : kind === 'port' ? 0.075 * H : 0.055 * H;
  return (
    <AbsoluteFill style={{ justifyContent: 'flex-end', alignItems: 'center', paddingBottom: bottom, pointerEvents: 'none' }}>
      <div
        style={{
          opacity: fi,
          transform: `translateY(${(1 - fi) * 8 * u}px)`,
          fontFamily: FONT,
          fontWeight: 600,
          fontSize: size,
          color: C.text,
          padding: `${0.35 * size}px ${0.7 * size}px`,
          borderRadius: 0.5 * size,
          background: 'rgba(14,0,24,0.72)',
          border: '1px solid rgba(255,255,255,0.10)',
          maxWidth: kind === 'land' ? '70%' : '86%',
          textAlign: 'center',
          lineHeight: 1.3,
        }}
      >
        {cur.text}
      </div>
    </AbsoluteFill>
  );
};
