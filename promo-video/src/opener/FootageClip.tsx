/**
 * Reusable footage shot: plays a licensed stock clip with per-format framing,
 * a gentle grade, a slow camera push and optional overlays. If the clip file has
 * not been added yet, it renders a clearly labelled PLACEHOLDER instead (never
 * presented as final footage).
 */
import React from 'react';
import { AbsoluteFill, OffthreadVideo, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { C, FONT, clamp, useLayout } from '../ui/kit';
import available from './footage-available.json';
import { Clip } from './footage';

const HAVE = new Set<string>(available as string[]);

export const FootageClip: React.FC<{ clip: Clip; dur: number; children?: React.ReactNode }> = ({ clip, dur, children }) => {
  const f = useCurrentFrame();
  const { kind } = useLayout();
  const z = interpolate(f, [0, dur], clip.zoom, clamp);
  const g = clip.grade;
  const filter = `brightness(${g.brightness ?? 1}) contrast(${g.contrast ?? 1}) saturate(${g.saturate ?? 1})`;
  const has = HAVE.has(clip.file);
  return (
    <AbsoluteFill style={{ overflow: 'hidden', background: '#0B0410' }}>
      <AbsoluteFill style={{ transform: `scale(${z})` }}>
        {has ? (
          <OffthreadVideo
            src={staticFile(clip.file)}
            startFrom={Math.round(clip.from * 30)}
            playbackRate={clip.rate}
            muted
            style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: clip.focus[kind], filter }}
          />
        ) : (
          <Placeholder clip={clip} />
        )}
      </AbsoluteFill>
      {/* warm highlights (soft-light) and a hint of royal purple only in the deep corners */}
      <AbsoluteFill style={{ mixBlendMode: 'soft-light', background: `radial-gradient(ellipse 70% 60% at 50% 35%, rgba(255,196,110,${g.warmth ?? 0}), rgba(0,0,0,0) 70%)` }} />
      <AbsoluteFill style={{ background: 'radial-gradient(ellipse 95% 85% at 50% 50%, rgba(0,0,0,0) 55%, rgba(30,0,45,0.55) 100%)' }} />
      {!has && <PlaceholderLabel clip={clip} />}
      {children}
    </AbsoluteFill>
  );
};

const PlaceholderLabel: React.FC<{ clip: Clip }> = ({ clip }) => {
  const { u, kind } = useLayout();
  const s = kind === 'port' ? 1.15 : 1;
  return (
      <div style={{ position: 'absolute', left: 36 * u, top: 36 * u, maxWidth: '62%', fontFamily: FONT, color: '#fff', textShadow: '0 2px 8px rgba(0,0,0,0.6)' }}>
        <div style={{ display: 'inline-block', fontSize: 16 * u * s, fontWeight: 800, letterSpacing: 2 * u, padding: `${5 * u}px ${12 * u}px`, borderRadius: 6 * u, background: '#C0392B', marginBottom: 10 * u }}>
          FOOTAGE PLACEHOLDER · {clip.id}
        </div>
        <div style={{ fontSize: 18 * u * s, fontWeight: 700, lineHeight: 1.3 }}>{clip.shot}</div>
        <div style={{ fontSize: 14 * u * s, fontWeight: 600, color: C.goldLight, marginTop: 6 * u }}>Envato Elements: “{clip.search}”</div>
      </div>
  );
};

/** Labelled stand-in for a missing licensed clip: soft stage-light bokeh plus the clip's brief. */
const Placeholder: React.FC<{ clip: Clip }> = ({ clip }) => {
  const f = useCurrentFrame();
  const seed = clip.id.charCodeAt(0) + clip.id.charCodeAt(1);
  const blobs = Array.from({ length: 9 }, (_, i) => {
    const x = (seed * 37 + i * 71) % 100;
    const y = 20 + ((seed * 13 + i * 29) % 60);
    const r = 8 + ((seed + i * 17) % 14);
    const dx = Math.sin(f / 40 + i) * 2;
    const c = i % 3 === 0 ? 'rgba(255,200,120,0.35)' : i % 3 === 1 ? 'rgba(255,150,90,0.22)' : 'rgba(170,90,220,0.22)';
    return `radial-gradient(circle at ${x + dx}% ${y}%, ${c}, rgba(0,0,0,0) ${r}%)`;
  });
  return (
    <AbsoluteFill style={{ background: [...blobs, 'linear-gradient(180deg, #3A1A1A 0%, #1E0E1A 55%, #0E0610 100%)'].join(',') }}>
    </AbsoluteFill>
  );
};

/** Animated film grain from pre-made tiles (public/fx), cheap at 4K. */
export const FilmGrain: React.FC<{ opacity?: number }> = ({ opacity = 0.07 }) => {
  const f = useCurrentFrame();
  const i = f % 6;
  const ox = (f * 97) % 384;
  const oy = (f * 61) % 384;
  return (
    <AbsoluteFill
      style={{
        backgroundImage: `url(${staticFile(`fx/grain-${i}.png`)})`,
        backgroundSize: '384px 384px',
        backgroundPosition: `${ox}px ${oy}px`,
        mixBlendMode: 'overlay',
        opacity,
        pointerEvents: 'none',
      }}
    />
  );
};

/** Warm light leak that flares over a cut at frame `at`. */
export const LightLeak: React.FC<{ at: number; len?: number; side?: 'left' | 'right' }> = ({ at, len = 14, side = 'left' }) => {
  const f = useCurrentFrame();
  const o = interpolate(f, [at - len / 2, at, at + len / 2], [0, 1, 0], clamp);
  if (o <= 0) return null;
  const x = side === 'left' ? 10 + (f - at) * 2 : 90 - (f - at) * 2;
  return (
    <AbsoluteFill
      style={{
        mixBlendMode: 'screen',
        opacity: o,
        background: `radial-gradient(ellipse 45% 80% at ${x}% 40%, rgba(255,170,80,0.75), rgba(255,120,60,0.25) 40%, rgba(0,0,0,0) 70%), radial-gradient(ellipse 30% 50% at ${100 - x}% 70%, rgba(245,197,66,0.35), rgba(0,0,0,0) 70%)`,
      }}
    />
  );
};
