/**
 * Motion-graphics kit for the clean "app promo" look: studio backgrounds,
 * stacked solid/outline kinetic headlines, slide-in phones, push-in shots.
 */
import React from 'react';
import { AbsoluteFill, Sequence, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { C, FONT, clamp, ease, useLayout } from './ui/kit';

export const LIGHT = '#F7F1FB';
export const LILAC = '#E9DCF3';
export const VIOLET = '#7A1FA2';

// ---------------------------------------------------------------- backgrounds
export const BgPurple: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: `linear-gradient(170deg, #8E35BE 0%, ${VIOLET} 28%, ${C.primary} 62%, ${C.primaryDark} 100%)` }}>
      <AbsoluteFill style={{ background: `radial-gradient(ellipse at ${50 + Math.sin(f / 60) * 6}% 25%, rgba(255,255,255,0.16), rgba(255,255,255,0) 55%)` }} />
    </AbsoluteFill>
  );
};

export const BgLight: React.FC<{ stripes?: boolean }> = ({ stripes }) => {
  const f = useCurrentFrame();
  const { W, H } = useLayout();
  const p = Math.max(W, H) * 0.075;
  return (
    <AbsoluteFill style={{ background: `radial-gradient(ellipse at 45% 35%, #FFFFFF 0%, ${LIGHT} 55%, #EADFF2 100%)` }}>
      {stripes && (
        <AbsoluteFill
          style={{
            backgroundImage: `repeating-linear-gradient(135deg, ${LILAC} 0px, ${LILAC} ${p * 0.42}px, rgba(0,0,0,0) ${p * 0.42}px, rgba(0,0,0,0) ${p}px)`,
            backgroundPosition: `${f * 0.6}px 0px`,
            opacity: 0.9,
          }}
        />
      )}
    </AbsoluteFill>
  );
};

/** Purple left / light right, with a soft white wave band where they meet. */
export const BgSplit: React.FC<{ flip?: boolean }> = ({ flip }) => {
  const f = useCurrentFrame();
  const { kind } = useLayout();
  const vertical = kind === 'port';
  const d = vertical
    ? `M0 ${42 + Math.sin(f / 40) * 1.2} C 30 36, 70 50, 100 42 L100 100 L0 100 Z`
    : `M${46 + Math.sin(f / 40) * 1.2} 0 C 38 30, 56 70, 48 100 L100 100 L100 0 Z`;
  return (
    <AbsoluteFill style={{ background: `linear-gradient(160deg, ${VIOLET}, ${C.primary} 60%, ${C.primaryDark})`, transform: flip ? 'scaleX(-1)' : undefined }}>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}>
        <path d={vertical ? `M0 ${38 + Math.sin(f / 40)} C 30 32, 70 46, 100 38 L100 100 L0 100 Z` : `M${42 + Math.sin(f / 40)} 0 C 34 30, 52 70, 44 100 L100 100 L100 0 Z`} fill="#FFFFFF" opacity={0.35} />
        <path d={d} fill={LIGHT} />
      </svg>
    </AbsoluteFill>
  );
};

/** Purple field with layered paper-cut waves through the middle. */
export const BgWave: React.FC = () => {
  const f = useCurrentFrame();
  const y = (b: number, a: number) => b + Math.sin(f / 35 + a) * 1.5;
  return (
    <AbsoluteFill>
      <BgPurple />
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}>
        <path d={`M0 ${y(52, 0)} C 20 ${y(44, 1)}, 40 ${y(60, 2)}, 60 ${y(52, 3)} S 90 ${y(44, 4)}, 100 ${y(50, 5)} L100 ${y(74, 1)} C 80 ${y(80, 2)}, 60 ${y(68, 3)}, 40 ${y(76, 4)} S 10 ${y(80, 5)}, 0 ${y(72, 0)} Z`} fill="#FFFFFF" opacity={0.22} />
        <path d={`M0 ${y(58, 2)} C 25 ${y(52, 3)}, 45 ${y(66, 4)}, 65 ${y(58, 5)} S 92 ${y(52, 0)}, 100 ${y(57, 1)} L100 ${y(68, 2)} C 75 ${y(72, 3)}, 55 ${y(62, 4)}, 35 ${y(70, 5)} S 8 ${y(72, 0)}, 0 ${y(66, 1)} Z`} fill={LIGHT} opacity={0.9} />
      </svg>
    </AbsoluteFill>
  );
};

/** Light studio with angled purple wedges on both sides (frames a centre headline). */
export const BgWedges: React.FC = () => {
  const f = useCurrentFrame();
  const s = interpolate(f, [0, 20], [0, 1], { ...clamp, easing: ease });
  return (
    <AbsoluteFill>
      <BgLight />
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}>
        <path d={`M0 0 L${30 * s} 0 L${18 * s} 55 L${26 * s} 100 L0 100 Z`} fill={VIOLET} opacity={0.9} />
        <path d={`M100 0 L${100 - 26 * s} 0 L${100 - 17 * s} 48 L${100 - 30 * s} 100 L100 100 Z`} fill={C.primary} opacity={0.92} />
      </svg>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- shot wrapper
/** One shot: slow camera push-in; hard cuts between shots, as in the reference. */
export const Shot: React.FC<{ dur: number; push?: number; children: React.ReactNode }> = ({ dur, push = 0.045, children }) => {
  const f = useCurrentFrame();
  const s = interpolate(f, [0, dur], [1, 1 + push], clamp);
  return <AbsoluteFill style={{ transform: `scale(${s})`, overflow: 'hidden' }}>{children}</AbsoluteFill>;
};

/** Start a screen's own animation clock at `at` frames (so shots can show later UI states). */
export const Clock: React.FC<{ at: number; children: React.ReactNode }> = ({ at, children }) => (
  <Sequence from={-at} layout="none">
    {children}
  </Sequence>
);

/** Springy slide-in with a small settle, from a side or from below. */
export function useEnter(delay: number, from: 'left' | 'right' | 'bottom' | 'top' | 'none', dist: number) {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: f - delay, fps, config: { damping: 15, mass: 0.9, stiffness: 120 } });
  const d = (1 - s) * dist;
  const t = from === 'left' ? `translateX(${-d}px)` : from === 'right' ? `translateX(${d}px)` : from === 'bottom' ? `translateY(${d}px)` : from === 'top' ? `translateY(${-d}px)` : '';
  return { transform: `${t} scale(${0.94 + 0.06 * Math.min(1, s)})`, opacity: Math.min(1, s * 1.6) };
}

// ---------------------------------------------------------------- kinetic type
export type Line = { t: string; s?: 'solid' | 'outline' | 'gold' };

/**
 * Big uppercase stacked headline. Each word rises out of a mask with a small
 * scale settle; lines build one after another. Solid, outline-only and gold
 * lines mix like the reference.
 */
export const Stack: React.FC<{
  lines: Line[];
  size: number;
  theme: 'dark' | 'light';
  align?: 'left' | 'center' | 'right';
  delay?: number;
  lineGap?: number;
  wordGap?: number;
  leading?: number;
}> = ({ lines, size, theme, align = 'left', delay = 0, lineGap = 7, wordGap = 3, leading = 0.98 }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const ink = theme === 'dark' ? '#FFFFFF' : C.primary;
  const gold = theme === 'dark' ? C.gold : C.goldDeep;
  let k = 0;
  return (
    <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: size, lineHeight: leading, textTransform: 'uppercase', letterSpacing: -size * 0.025, textAlign: align }}>
      {lines.map((ln, li) => (
        <div key={li} style={{ whiteSpace: 'nowrap' }}>
          {ln.t.split(' ').map((w, wi) => {
            const d = delay + li * lineGap + wi * wordGap;
            k++;
            const s = spring({ frame: f - d, fps, config: { damping: 18, mass: 0.6, stiffness: 140 } });
            const style = ln.s ?? 'solid';
            return (
              <span key={wi} style={{ display: 'inline-block', overflow: 'hidden', verticalAlign: 'top', padding: `${size * 0.04}px ${size * 0.03}px ${size * 0.06}px`, margin: `-${size * 0.04}px -${size * 0.03}px -${size * 0.06}px` }}>
                <span
                  style={{
                    display: 'inline-block',
                    transform: `translateY(${(1 - s) * 110}%) scale(${0.92 + 0.08 * s})`,
                    transformOrigin: 'bottom left',
                    color: style === 'outline' ? 'transparent' : style === 'gold' ? gold : ink,
                    WebkitTextStroke: style === 'outline' ? `${Math.max(1.5, size * 0.022)}px ${ink}` : undefined,
                  }}
                >
                  {w}
                </span>
                {wi < ln.t.split(' ').length - 1 ? <span style={{ display: 'inline-block', width: size * 0.26 }} /> : null}
              </span>
            );
          })}
        </div>
      ))}
    </div>
  );
};

/** Small pill label above a headline (e.g. the feature name). */
export const Tag: React.FC<{ text: string; theme: 'dark' | 'light'; size: number; delay?: number }> = ({ text, theme, size, delay = 0 }) => {
  const f = useCurrentFrame();
  const o = interpolate(f, [delay, delay + 10], [0, 1], { ...clamp, easing: ease });
  return (
    <div
      style={{
        display: 'inline-block',
        fontFamily: FONT,
        fontWeight: 800,
        fontSize: size,
        letterSpacing: size * 0.18,
        textTransform: 'uppercase',
        padding: `${size * 0.45}px ${size * 0.9}px`,
        borderRadius: size * 2,
        color: theme === 'dark' ? C.onGold : '#FFFFFF',
        background: theme === 'dark' ? C.gold : C.primary,
        opacity: o,
        transform: `translateX(${(1 - o) * -size}px)`,
        marginBottom: size * 0.9,
      }}
    >
      {text}
    </div>
  );
};
