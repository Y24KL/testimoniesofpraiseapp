import React from 'react';
import { Easing, Img, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { C, FONT, Icon, clamp } from './kit';

export const SCREEN_W = 390;
export const SCREEN_H = 844;

/**
 * Clean product-render smartphone (front-facing by default, like a studio
 * mock-up). `height` is the on-canvas height. Screen content is laid out at
 * 390 x 844 logical points and scaled. `spin` = [fromFrame, toFrame] turns the
 * device a full 360 degrees, showing its back half-way.
 */
export const Phone: React.FC<{
  height: number;
  children: React.ReactNode;
  tilt?: number;
  roll?: number;
  spin?: [number, number];
  light?: boolean;
  float?: boolean;
  style?: React.CSSProperties;
}> = ({ height, children, tilt = 0, roll = 0, spin, light, float = true, style }) => {
  const f = useCurrentFrame();
  const bezel = height * 0.016;
  const h = height;
  const w = (h - bezel * 2) * (SCREEN_W / SCREEN_H) + bezel * 2;
  const scale = (h - bezel * 2) / SCREEN_H;
  const spinDeg = spin ? interpolate(f, spin, [0, 360], { ...clamp, easing: Easing.bezier(0.65, 0, 0.35, 1) }) : 0;
  const floatY = float ? Math.sin(f / 28) * h * 0.008 : 0;
  const radius = w * 0.15;
  const shadow = light
    ? `0 ${h * 0.05}px ${h * 0.08}px rgba(60,20,90,0.28), 0 ${h * 0.01}px ${h * 0.02}px rgba(60,20,90,0.18)`
    : `0 ${h * 0.05}px ${h * 0.09}px rgba(10,0,20,0.55)`;
  const face: React.CSSProperties = { position: 'absolute', inset: 0, borderRadius: radius, backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden' };
  return (
    <div style={{ perspective: h * 4, width: w, height: h, ...style }}>
      <div
        style={{
          width: w,
          height: h,
          transform: `translateY(${floatY}px) rotateZ(${roll}deg) rotateY(${tilt + spinDeg}deg)`,
          transformStyle: 'preserve-3d',
          position: 'relative',
        }}
      >
        {/* front */}
        <div style={{ ...face, background: 'linear-gradient(140deg, #3a3340, #0d0a10 40%, #26202b)', boxShadow: shadow, padding: bezel * 0.3 }}>
          <div style={{ width: '100%', height: '100%', borderRadius: radius * 0.97, background: '#050208', padding: bezel * 0.7 }}>
            <div style={{ width: '100%', height: '100%', borderRadius: radius * 0.86, overflow: 'hidden', position: 'relative', background: C.bg }}>
              <div style={{ width: SCREEN_W, height: SCREEN_H, transform: `scale(${scale})`, transformOrigin: 'top left', position: 'relative', fontFamily: FONT, color: C.text }}>
                {children}
                <StatusBar />
              </div>
              <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(120deg, rgba(255,255,255,0) 30%, rgba(255,255,255,0.07) 38%, rgba(255,255,255,0) 52%)', pointerEvents: 'none' }} />
            </div>
          </div>
        </div>
        {/* back */}
        <div style={{ ...face, transform: 'rotateY(180deg)', background: `linear-gradient(150deg, ${C.primaryLight}, ${C.primary} 55%, ${C.primaryDark})`, boxShadow: shadow, border: `${bezel * 0.5}px solid #1a1320` }}>
          <div style={{ position: 'absolute', left: w * 0.08, top: w * 0.08, width: w * 0.42, height: w * 0.42, borderRadius: w * 0.11, background: 'rgba(0,0,0,0.25)', boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.15)' }}>
            {[[0.08, 0.08], [0.08, 0.5], [0.5, 0.29]].map(([x, y], i) => (
              <div key={i} style={{ position: 'absolute', left: `${x * 100}%`, top: `${y * 100}%`, width: '40%', height: '40%', borderRadius: '50%', background: 'radial-gradient(circle, #2a2a33 30%, #0b0b0f 70%)', border: '1px solid #444' }} />
            ))}
          </div>
          <Img src={staticFile('logo.webp')} style={{ position: 'absolute', left: '22%', width: '56%', top: '48%' }} />
        </div>
      </div>
    </div>
  );
};

const StatusBar: React.FC = () => (
  <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 50, display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 30px 0', fontSize: 15, fontWeight: 700 }}>
    <span>9:41</span>
    <div style={{ position: 'absolute', left: '50%', top: 11, width: 120, height: 34, marginLeft: -60, borderRadius: 20, background: '#000' }} />
    <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
      <div style={{ display: 'flex', gap: 2, alignItems: 'flex-end' }}>
        {[5, 7, 9, 11].map((hh) => (
          <div key={hh} style={{ width: 3, height: hh, background: '#fff', borderRadius: 1 }} />
        ))}
      </div>
      <div style={{ width: 24, height: 12, borderRadius: 3, border: '1.5px solid #fff', padding: 1.5 }}>
        <div style={{ width: '75%', height: '100%', background: '#fff', borderRadius: 1 }} />
      </div>
    </div>
  </div>
);

/** The app's six-tab bar (src/navigation/TabNavigator.tsx). */
const TABS: [string, string][] = [
  ['Home', 'home'],
  ['Testimonies', 'videocam'],
  ['Live', 'radio'],
  ['Listen', 'headset'],
  ['Assistant', 'sparkles'],
  ['Downloads', 'download'],
];
export const TabBar: React.FC<{ active: string }> = ({ active }) => (
  <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 84, background: C.surface, borderTop: `1px solid ${C.border}`, display: 'flex', justifyContent: 'space-around', paddingTop: 10 }}>
    {TABS.map(([label, icon]) => {
      const on = label === active;
      return (
        <div key={label} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, width: 62 }}>
          <Icon name={on ? icon : icon === 'sparkles' ? 'sparkles' : `${icon}-outline`} size={22} color={on ? C.gold : C.subtle} />
          <span style={{ fontSize: 10, fontWeight: on ? 700 : 500, color: on ? C.gold : C.subtle }}>{label}</span>
        </div>
      );
    })}
  </div>
);

export const AppHeader: React.FC<{ title: string; right?: React.ReactNode }> = ({ title, right }) => (
  <div style={{ position: 'absolute', top: 54, left: 0, right: 0, height: 52, display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 20px' }}>
    <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
      <Icon name="menu" size={24} color={C.text} />
      <span style={{ fontSize: 24, fontWeight: 800, letterSpacing: -0.4 }}>{title}</span>
    </div>
    <div style={{ display: 'flex', gap: 16, alignItems: 'center' }}>
      {right ?? (
        <>
          <Icon name="search" size={22} color={C.text} />
          <Icon name="notifications-outline" size={22} color={C.text} />
        </>
      )}
    </div>
  </div>
);

/** Neutral placeholder text bar: the film never invents testimony titles or names. */
export const Skel: React.FC<{ w: number | string; h?: number; o?: number; style?: React.CSSProperties }> = ({ w, h = 10, o = 0.16, style }) => (
  <div style={{ width: w, height: h, borderRadius: h / 2, background: `rgba(255,255,255,${o})`, ...style }} />
);

/** Abstract artwork used in place of real thumbnails. */
export const Art: React.FC<{ seed: number; style?: React.CSSProperties; children?: React.ReactNode }> = ({ seed, style, children }) => {
  const hues = [
    ['#7A1FA2', '#2E0044', '#F5C542'],
    ['#4B006E', '#12001C', '#FFE08A'],
    ['#5a1580', '#1C0829', '#D99A1E'],
    ['#3a0a5a', '#251035', '#F5C542'],
  ][seed % 4];
  return (
    <div
      style={{
        position: 'relative',
        overflow: 'hidden',
        background: `radial-gradient(circle at ${30 + (seed * 17) % 40}% ${35 + (seed * 11) % 30}%, ${hues[2]}55 0%, rgba(0,0,0,0) 40%), linear-gradient(${120 + seed * 25}deg, ${hues[0]}, ${hues[1]})`,
        ...style,
      }}
    >
      {children}
    </div>
  );
};

/** A finger-tap ripple shown when the UI is "touched". */
export const Tap: React.FC<{ at: number; x: number; y: number }> = ({ at, x, y }) => {
  const f = useCurrentFrame();
  const p = interpolate(f, [at - 6, at, at + 14], [0, 1, 2], clamp);
  if (p <= 0 || p >= 2) return null;
  const s = p < 1 ? 0.6 + 0.4 * p : 1 + (p - 1) * 0.8;
  const o = p < 1 ? p * 0.9 : (2 - p) * 0.9;
  return (
    <div style={{ position: 'absolute', left: x - 22, top: y - 22, width: 44, height: 44, borderRadius: 22, background: 'rgba(255,255,255,0.35)', border: '2px solid rgba(255,255,255,0.7)', transform: `scale(${s})`, opacity: o, zIndex: 50 }} />
  );
};
