import React from 'react';
import { Easing, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';

/** Brand tokens, copied from the app's src/constants/theme.ts. */
export const C = {
  primary: '#4B006E',
  primaryDark: '#2E0044',
  primaryLight: '#7A1FA2',
  gold: '#F5C542',
  goldLight: '#FFE08A',
  goldDeep: '#D99A1E',
  onGold: '#2A0040',
  bg: '#12001C',
  surface: '#1C0829',
  surfaceRaised: '#251035',
  card: '#2A1240',
  border: '#3A2253',
  text: '#FFFFFF',
  muted: '#CDBBDD',
  subtle: '#9C86B3',
  live: '#FF3B4E',
  success: '#3DDC97',
};
export const GOLD_GRAD = `linear-gradient(135deg, ${C.goldLight}, ${C.gold} 45%, ${C.goldDeep})`;
export const FONT = 'Jakarta, system-ui, sans-serif';

export type Kind = 'land' | 'port' | 'square';
export function useLayout() {
  const { width, height } = useVideoConfig();
  const kind: Kind = width > height ? 'land' : height > width ? 'port' : 'square';
  // u = one "design pixel" relative to a 1080-px short side
  const u = Math.min(width, height) / 1080;
  return { kind, W: width, H: height, u };
}

export const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
export const ease = Easing.bezier(0.22, 1, 0.36, 1);

/** 0→1 eased progress between two local frames. */
export function useProg(from: number, to: number, easing = ease) {
  const f = useCurrentFrame();
  return interpolate(f, [from, to], [0, 1], { ...clamp, easing });
}

export function useSpring(delay = 0, damping = 18, mass = 0.8) {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  return spring({ frame: f - delay, fps, config: { damping, mass } });
}

/** Ionicons SVG used as a mask so it can take any colour. */
export const Icon: React.FC<{ name: string; size: number; color?: string; style?: React.CSSProperties }> = ({ name, size, color = C.text, style }) => {
  const url = `url(${staticFile(`icons/${name}.svg`)})`;
  return (
    <div
      style={{
        width: size,
        height: size,
        backgroundColor: color,
        WebkitMaskImage: url,
        maskImage: url,
        WebkitMaskSize: 'contain',
        WebkitMaskRepeat: 'no-repeat',
        WebkitMaskPosition: 'center',
        flexShrink: 0,
        ...style,
      }}
    />
  );
};

/** Word-by-word rising headline. */
export const RiseText: React.FC<{
  text: string;
  delay?: number;
  size: number;
  weight?: number;
  color?: string;
  gold?: boolean;
  align?: 'left' | 'center';
  stagger?: number;
  lineHeight?: number;
  maxWidth?: number;
}> = ({ text, delay = 0, size, weight = 800, color = C.text, gold, align = 'left', stagger = 3, lineHeight = 1.08, maxWidth }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const words = text.split(' ');
  return (
    <div style={{ fontFamily: FONT, fontSize: size, fontWeight: weight, lineHeight, textAlign: align, maxWidth, letterSpacing: -size * 0.02 }}>
      {words.map((w, i) => {
        const s = spring({ frame: f - delay - i * stagger, fps, config: { damping: 20, mass: 0.7 } });
        return (
          <span key={i} style={{ display: 'inline-block', overflow: 'hidden', verticalAlign: 'top', paddingBottom: size * 0.12, marginBottom: -size * 0.12 }}>
            <span
              style={{
                display: 'inline-block',
                transform: `translateY(${(1 - s) * 105}%)`,
                opacity: s,
                color: gold ? 'transparent' : color,
                backgroundImage: gold ? GOLD_GRAD : undefined,
                WebkitBackgroundClip: gold ? 'text' : undefined,
                backgroundClip: gold ? 'text' : undefined,
              }}
            >
              {w}
              {i < words.length - 1 ? ' ' : ''}
            </span>
          </span>
        );
      })}
    </div>
  );
};

/** Frosted glass panel (no backdrop blur: cheap at 4K and stable across frames). */
export const Glass: React.FC<{ style?: React.CSSProperties; children?: React.ReactNode; radius?: number }> = ({ style, children, radius = 24 }) => (
  <div
    style={{
      borderRadius: radius,
      background: 'linear-gradient(160deg, rgba(255,255,255,0.13), rgba(255,255,255,0.04) 60%, rgba(122,31,162,0.10))',
      border: '1px solid rgba(255,255,255,0.16)',
      boxShadow: '0 30px 60px rgba(8,0,14,0.55), inset 0 1px 0 rgba(255,255,255,0.22)',
      ...style,
    }}
  >
    {children}
  </div>
);
