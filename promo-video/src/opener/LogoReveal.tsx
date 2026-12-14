import React from 'react';
import { AbsoluteFill, Easing, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { clamp, useLayout } from '../ui/kit';
import { OP } from './timing';

/**
 * The original logo (public/logo.webp, unaltered) revealed by light: it is
 * unmasked from the centre outward while overexposed, then settles to its true
 * colours; a gold light sweep crosses it once. Glow is kept low so the artwork
 * stays crisp.
 */
export const LogoReveal: React.FC = () => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { kind, W, H, u } = useLayout();
  const { reveal } = OP;
  if (f < reveal - 1) return null;
  const url = staticFile('logo.webp');
  const w = (kind === 'land' ? 560 : kind === 'port' ? 640 : 520) * u; // source art is 600 px wide: keep upscaling modest
  const h = w * (431 / 600);
  const s = spring({ frame: f - reveal, fps, config: { damping: 16, mass: 1, stiffness: 90 } });
  const r = interpolate(f, [reveal, reveal + 18], [-20, 120], { ...clamp, easing: Easing.out(Easing.cubic) });
  const expose = interpolate(f, [reveal, reveal + 30], [2.4, 1], { ...clamp, easing: Easing.out(Easing.quad) });
  const sweep = interpolate(f, [reveal + 14, reveal + 46], [-30, 140], { ...clamp, easing: Easing.inOut(Easing.cubic) });
  const glow = interpolate(f, [reveal, reveal + 40], [0.55, 0.22], clamp);
  const mask = `radial-gradient(circle at 50% 50%, #000 ${r}%, transparent ${r + 18}%)`;
  return (
    <div style={{ position: 'absolute', left: W / 2 - w / 2, top: H * 0.48 - h / 2, width: w, height: h, transform: `scale(${0.9 + 0.1 * s})` }}>
      <div style={{ position: 'absolute', inset: 0, WebkitMaskImage: mask, maskImage: mask }}>
        <Img src={url} style={{ width: '100%', height: '100%', filter: `brightness(${expose}) drop-shadow(0 0 ${22 * u}px rgba(245,197,66,${glow})) drop-shadow(0 ${14 * u}px ${26 * u}px rgba(10,0,20,0.6))` }} />
        <div style={{ position: 'absolute', inset: 0, WebkitMaskImage: `url(${url})`, maskImage: `url(${url})`, WebkitMaskSize: '100% 100%', maskSize: '100% 100%', background: `linear-gradient(105deg, rgba(255,255,255,0) ${sweep - 14}%, rgba(255,248,225,0.85) ${sweep}%, rgba(255,255,255,0) ${sweep + 14}%)`, mixBlendMode: 'screen' }} />
      </div>
    </div>
  );
};

/** Lens effects at the reveal: anamorphic streak, shockwave ring and soft ghosts along the flare axis. */
export const LensFlare: React.FC = () => {
  const f = useCurrentFrame();
  const { W, H, u } = useLayout();
  const { reveal } = OP;
  if (f < reveal - 4 || f > reveal + 60) return null;
  const t = f - reveal;
  const streak = interpolate(t, [-4, 0, 30], [0, 1, 0], clamp);
  const ring = interpolate(t, [0, 34], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  const ghost = interpolate(t, [0, 6, 50], [0, 0.5, 0], clamp);
  const cy = H * 0.48;
  const R = Math.max(W, H) * 0.7 * ring;
  return (
    <AbsoluteFill style={{ mixBlendMode: 'screen' }}>
      <div style={{ position: 'absolute', left: 0, right: 0, top: cy - 3 * u, height: 6 * u, opacity: streak, background: 'linear-gradient(90deg, rgba(255,214,120,0), rgba(255,226,160,0.9) 35%, #FFFFFF 50%, rgba(255,226,160,0.9) 65%, rgba(255,214,120,0))', boxShadow: `0 0 ${30 * u}px rgba(245,197,66,0.8)` }} />
      <div style={{ position: 'absolute', left: W / 2 - R, top: cy - R, width: R * 2, height: R * 2, borderRadius: '50%', border: `${Math.max(1, 3 * u * (1 - ring))}px solid rgba(255,230,170,${0.7 * (1 - ring)})` }} />
      {[0.35, 0.6, 1.35, 1.6].map((k, i) => {
        const x = W / 2 + (W * 0.5 - W / 2 + (k - 1) * W * 0.32);
        const y = cy + (k - 1) * H * 0.08;
        const r = (18 + i * 14) * u;
        return <div key={i} style={{ position: 'absolute', left: x - r, top: y - r, width: r * 2, height: r * 2, borderRadius: '50%', opacity: ghost * (0.4 + (i % 2) * 0.3), background: 'radial-gradient(circle, rgba(255,220,150,0.35), rgba(180,90,255,0.12) 60%, rgba(0,0,0,0) 72%)' }} />;
      })}
    </AbsoluteFill>
  );
};
