/**
 * Cinematic opener (0 - 7.94 s), timed to the narration:
 *   ACT 1  0.0-1.0 s   darkness; atmosphere, light and particles wake up (no voice yet)
 *          1.0 s       "Every testimony carries a story."   (kinetic type, in the dark space)
 *          3.2 s       "Every story can inspire faith."     light starts to converge
 *   ACT 2  5.62 s      REVEAL on "Welcome to Testimonies of Praise": energy trails and particles
 *                      converge, flash + shockwave + anamorphic streak, logo revealed by light
 *   ACT 3  5.6-7.4 s   logo hero, gold light sweep
 *   ACT 4  7.4-7.94 s  camera push and gold light sweep hand over to the next scene
 *
 * Everything is driven by useCurrentFrame() and seeded random(), so renders are
 * deterministic. Built with Remotion + CSS/SVG only (no GSAP / Three.js installed,
 * and none needed for this look).
 */
import React from 'react';
import { AbsoluteFill, Easing, interpolate, useCurrentFrame } from 'remotion';
import { clamp, useLayout } from '../ui/kit';
import { CinematicBackground } from './CinematicBackground';
import { EnergyTrails, GoldenParticleSystem } from './GoldenParticleSystem';
import { KineticStatement } from './KineticTypography';
import { LensFlare, LogoReveal } from './LogoReveal';
import { OpenerTransition } from './OpenerTransition';
import { OP } from './timing';
import { VolumetricLight } from './VolumetricLight';

export const CinematicOpener: React.FC = () => {
  const f = useCurrentFrame();
  const { W, H } = useLayout();
  // virtual camera: slow travel forward, then a push into the logo at the hand-over
  const drift = interpolate(f, [0, OP.end], [1, 1.07], clamp);
  const push = interpolate(f, [OP.sweep, OP.end + 16], [1, 1.55], { ...clamp, easing: Easing.in(Easing.cubic) });
  const camX = Math.sin(f / 70) * W * 0.006;
  const camY = Math.cos(f / 90) * H * 0.005;
  const dark = interpolate(f, [0, 34], [1, 0], { ...clamp, easing: Easing.out(Easing.quad) });

  return (
    <AbsoluteFill style={{ background: '#000', overflow: 'hidden' }}>
      <AbsoluteFill style={{ transform: `translate(${camX}px, ${camY}px) scale(${drift * push})` }}>
        <CinematicBackground />
        <VolumetricLight />
        <GoldenParticleSystem />
        <EnergyTrails />
        <LogoReveal />
        <LensFlare />
      </AbsoluteFill>
      {/* type sits outside the camera push so it stays crisp and steady */}
      <KineticStatement lines={['Every testimony', 'carries a story']} gold="story" start={OP.line1} end={OP.line2 - 8} />
      <KineticStatement lines={['Every story', 'can inspire faith']} gold="faith" start={OP.line2} end={OP.reveal - 6} />
      <OpenerTransition />
      <AbsoluteFill style={{ background: '#000', opacity: dark }} />
    </AbsoluteFill>
  );
};
