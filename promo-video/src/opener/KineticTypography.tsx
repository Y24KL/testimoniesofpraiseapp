import React from 'react';
import { AbsoluteFill, Easing, interpolate, useCurrentFrame } from 'remotion';
import { C, FONT, clamp, useLayout } from '../ui/kit';

const ease = Easing.bezier(0.16, 1, 0.3, 1);

/**
 * Two-line cinematic statement. Letters fade and rise in a staggered wave while
 * the tracking tightens from wide to set; one accent word is gold. Thin gold rules
 * draw in above and below. The line exits upward with tracking opening slightly.
 */
export const KineticStatement: React.FC<{ lines: string[]; gold: string[]; start: number; end: number; stagger?: number }> = ({ lines, gold, start, end, stagger = 1.1 }) => {
  const f = useCurrentFrame();
  const { W, kind, u } = useLayout();
  if (f < start - 1 || f > end + 1) return null;
  const longest = Math.max(...lines.map((l) => l.length));
  const size = Math.min(pick(kind, 92, 84, 74) * u, (W * 0.84) / (longest * 0.78));
  const out = interpolate(f, [end - 10, end], [0, 1], { ...clamp, easing: Easing.in(Easing.cubic) });
  const track = interpolate(f, [start, start + 26], [0.42, 0.08], { ...clamp, easing: ease }) + out * 0.12;
  const rule = interpolate(f, [start + 4, start + 26], [0, 1], { ...clamp, easing: ease });
  let k = 0;
  return (
    <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', paddingBottom: '4%', opacity: 1 - out, transform: `translateY(${-out * size * 0.4}px)` }}>
      <div style={{ width: W * 0.36 * rule, height: Math.max(1.5, 2 * u), background: `linear-gradient(90deg, rgba(245,197,66,0), ${C.gold}, rgba(245,197,66,0))`, marginBottom: size * 0.42, opacity: 0.85 }} />
      {lines.map((line, li) => (
        <div key={li} style={{ fontFamily: FONT, fontWeight: 800, fontSize: size, lineHeight: 1.12, textTransform: 'uppercase', letterSpacing: `${track}em`, whiteSpace: 'nowrap', textAlign: 'center', color: '#FFFFFF', textShadow: `0 ${4 * u}px ${24 * u}px rgba(10,0,20,0.6)` }}>
          {line.split(' ').map((word, wi, arr) => {
            const isGold = gold.includes(word.toLowerCase().replace(/[.,]/g, ''));
            return (
              <span key={wi} style={{ color: isGold ? C.gold : undefined }}>
                {word.split('').map((ch, ci) => {
                  const d = start + 2 + (k++) * stagger + li * 4;
                  const t = interpolate(f, [d, d + 16], [0, 1], { ...clamp, easing: ease });
                  return (
                    <span key={ci} style={{ display: 'inline-block', opacity: t, transform: `translateY(${(1 - t) * 0.38}em) scale(${1.04 - 0.04 * t})` }}>
                      {ch}
                    </span>
                  );
                })}
                {wi < arr.length - 1 ? ' ' : ''}
              </span>
            );
          })}
        </div>
      ))}
      <div style={{ width: W * 0.36 * rule, height: Math.max(1.5, 2 * u), background: `linear-gradient(90deg, rgba(245,197,66,0), ${C.gold}, rgba(245,197,66,0))`, marginTop: size * 0.42, opacity: 0.85 }} />
    </AbsoluteFill>
  );
};

const pick = <T,>(k: 'land' | 'port' | 'square', land: T, port: T, square: T) => (k === 'land' ? land : k === 'port' ? port : square);
