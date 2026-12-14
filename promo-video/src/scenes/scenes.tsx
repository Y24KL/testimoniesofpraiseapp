import React from 'react';
import { AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { C, FONT, GOLD_GRAD, Glass, Icon, RiseText, clamp, ease, useLayout, useSpring } from '../ui/kit';
import { Dust } from '../ui/stage';
import { Phone } from '../ui/phone';
import { AssistantScreen, ListenScreen, LiveScreen, MyTopScreen, ReferralScreen, TestimoniesScreen } from '../ui/screens';

// ---------------------------------------------------------------- 1. Opening (0-5 s)
export const Opening: React.FC = () => {
  const f = useCurrentFrame();
  const { kind, u } = useLayout();
  const push = interpolate(f, [0, 160], [1.08, 1], clamp);
  const l1 = interpolate(f, [70, 82], [1, 0], clamp);
  const size = (kind === 'land' ? 84 : kind === 'port' ? 76 : 70) * u;
  const flare = interpolate(f, [0, 40, 150], [0, 1, 0.5], clamp);
  return (
    <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', transform: `scale(${push})` }}>
      {/* horizontal anamorphic light streak */}
      <div style={{ position: 'absolute', top: '50%', left: '-10%', right: '-10%', height: 2 * u, marginTop: -size * 1.1, background: `linear-gradient(90deg, rgba(0,0,0,0), rgba(255,224,138,${0.8 * flare}), rgba(0,0,0,0))`, boxShadow: `0 0 ${30 * u}px rgba(245,197,66,${0.6 * flare})` }} />
      <Dust count={24} boost={1.3} />
      <div style={{ position: 'relative', width: '86%', display: 'flex', justifyContent: 'center' }}>
        <div style={{ position: 'absolute', opacity: l1, textAlign: 'center' }}>
          <RiseText text="Every testimony carries a story." size={size} align="center" delay={10} stagger={5} />
        </div>
        <div style={{ position: 'absolute', textAlign: 'center' }}>
          {f >= 76 && <RiseText text="Every story can inspire faith." size={size} align="center" delay={78} stagger={5} gold />}
        </div>
      </div>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- 2. Intro / logo reveal (5-11 s)
export const Intro: React.FC = () => {
  const f = useCurrentFrame();
  const { kind, u, W, H } = useLayout();
  const s = useSpring(6, 16, 1);
  const logoW = (kind === 'land' ? 600 : kind === 'port' ? 860 : 560) * u;
  const glow = interpolate(f, [0, 30, 180], [0, 1, 0.7], clamp);
  const sweepX = interpolate(f, [26, 70], [-60, 160], clamp);
  const iconS = useSpring(80, 16);
  const url = staticFile('logo.webp');
  return (
    <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ position: 'absolute', width: Math.max(W, H) * 0.9, height: Math.max(W, H) * 0.9, borderRadius: '50%', background: `radial-gradient(circle, rgba(245,197,66,${0.28 * glow}) 0%, rgba(122,31,162,${0.3 * glow}) 30%, rgba(0,0,0,0) 62%)` }} />
      {/* rotating rays behind the logo */}
      <div style={{ position: 'absolute', width: logoW * 2.2, height: logoW * 2.2, opacity: 0.35 * glow, transform: `rotate(${f * 0.15}deg)`, background: 'repeating-conic-gradient(from 0deg, rgba(255,224,138,0.22) 0deg 3deg, rgba(0,0,0,0) 3deg 15deg)', WebkitMaskImage: 'radial-gradient(circle, #000 15%, transparent 60%)', maskImage: 'radial-gradient(circle, #000 15%, transparent 60%)' }} />
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 26 * u, transform: `translateY(${kind === 'port' ? -60 * u : -30 * u}px)` }}>
        <div style={{ position: 'relative', width: logoW, height: logoW * (431 / 600), transform: `scale(${0.82 + 0.18 * s})`, opacity: s }}>
          <Img src={url} style={{ width: '100%', height: '100%', filter: `drop-shadow(0 ${20 * u}px ${40 * u}px rgba(0,0,0,0.6))` }} />
          {/* gold light sweep clipped to the logo shape */}
          <div style={{ position: 'absolute', inset: 0, WebkitMaskImage: `url(${url})`, maskImage: `url(${url})`, WebkitMaskSize: '100% 100%', maskSize: '100% 100%', background: `linear-gradient(110deg, rgba(255,255,255,0) ${sweepX - 12}%, rgba(255,250,230,0.85) ${sweepX}%, rgba(255,255,255,0) ${sweepX + 12}%)`, mixBlendMode: 'screen' }} />
        </div>
        <div style={{ textAlign: 'center' }}>
          {f > 40 && <RiseText text="Welcome to" size={(kind === 'land' ? 38 : 44) * u} weight={600} color={C.muted} align="center" delay={42} />}
          {f > 50 && <RiseText text="Testimonies of Praise" size={(kind === 'land' ? 76 : kind === 'port' ? 84 : 70) * u} align="center" delay={52} gold />}
        </div>
      </div>
      {/* app icon chip (portrait has the room for it) */}
      {kind === 'port' && <div style={{ position: 'absolute', bottom: H * 0.2, opacity: iconS, transform: `translateY(${(1 - iconS) * 30 * u}px)` }}>
        <Glass radius={22 * u} style={{ display: 'flex', alignItems: 'center', gap: 14 * u, padding: `${12 * u}px ${22 * u}px ${12 * u}px ${12 * u}px` }}>
          <Img src={staticFile('icon.png')} style={{ width: 52 * u, height: 52 * u, borderRadius: 13 * u }} />
          <span style={{ fontFamily: FONT, fontWeight: 700, fontSize: 24 * u, color: C.text }}>The T.O.P. app</span>
        </Glass>
      </div>}
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- Feature template (scenes 3-8)
type Callout = { icon: string; text: string };
const Feature: React.FC<{
  dur: number;
  eyebrowIcon: string;
  eyebrow: string;
  headline: string;
  sub: string;
  screen: React.ReactNode;
  callouts: Callout[];
  mirror?: boolean;
  extra?: React.ReactNode;
}> = ({ dur, eyebrowIcon, eyebrow, headline, sub, screen, callouts, mirror, extra }) => {
  const f = useCurrentFrame();
  const { kind, u, W, H } = useLayout();
  const phoneIn = useSpring(0, 20, 1);
  const drift = interpolate(f, [0, dur], [0, 1], clamp);
  const eb = useSpring(4);

  const textBlock = (align: 'left' | 'center', hs: number, maxW: number) => (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: align === 'center' ? 'center' : 'flex-start', gap: 18 * u, maxWidth: maxW }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 * u, opacity: eb, transform: `translateX(${(1 - eb) * -20 * u}px)` }}>
        <div style={{ width: 46 * u, height: 46 * u, borderRadius: 14 * u, background: GOLD_GRAD, display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: `0 0 ${24 * u}px rgba(245,197,66,0.45)` }}>
          <Icon name={eyebrowIcon} size={24 * u} color={C.onGold} />
        </div>
        <span style={{ fontFamily: FONT, fontWeight: 800, fontSize: 24 * u, letterSpacing: 4 * u, color: C.gold, textTransform: 'uppercase' }}>{eyebrow}</span>
      </div>
      <RiseText text={headline} size={hs} align={align} delay={8} />
      <div style={{ fontFamily: FONT, fontSize: hs * 0.36, fontWeight: 500, color: C.muted, lineHeight: 1.4, textAlign: align, opacity: interpolate(f, [24, 40], [0, 1], clamp), maxWidth: maxW }}>{sub}</div>
    </div>
  );

  const callBoxes = (positions: React.CSSProperties[], scale = 1) =>
    callouts.map((c, i) => {
      const s = useSpring(30 + i * 14, 16);
      const bob = Math.sin(f / 26 + i * 2) * 6 * u;
      return (
        <div key={c.text} style={{ position: 'absolute', ...positions[i], opacity: s, transform: `translateY(${(1 - s) * 30 * u + bob}px) scale(${scale})` }}>
          <Glass radius={20 * u} style={{ display: 'flex', alignItems: 'center', gap: 12 * u, padding: `${14 * u}px ${20 * u}px` }}>
            <Icon name={c.icon} size={26 * u} color={C.gold} />
            <span style={{ fontFamily: FONT, fontWeight: 700, fontSize: 22 * u, color: C.text, whiteSpace: 'nowrap' }}>{c.text}</span>
          </Glass>
        </div>
      );
    });

  if (kind === 'land') {
    const ph = H * 0.84;
    const phoneLeft = mirror ? W * 0.12 : W * 0.6;
    return (
      <AbsoluteFill>
        <div style={{ position: 'absolute', left: mirror ? W * 0.5 : W * 0.075, top: 0, bottom: 0, display: 'flex', alignItems: 'center' }}>{textBlock('left', 78 * u, W * 0.42)}</div>
        <div style={{ position: 'absolute', left: phoneLeft + (1 - phoneIn) * (mirror ? -120 : 120) * u, top: H * 0.08 - drift * 10 * u, opacity: phoneIn }}>
          <Phone height={ph} dur={dur} tiltFrom={mirror ? 16 : -16} tiltTo={mirror ? 6 : -6}>{screen}</Phone>
        </div>
        {callBoxes(
          mirror
            ? [{ left: W * 0.345, top: H * 0.17 }, { left: W * 0.345, top: H * 0.7 }]
            : [{ left: W * 0.455, top: H * 0.16 }, { left: W * 0.83, top: H * 0.62 }],
        )}
        {extra}
      </AbsoluteFill>
    );
  }
  if (kind === 'port') {
    const ph = H * 0.52;
    return (
      <AbsoluteFill>
        <div style={{ position: 'absolute', left: W * 0.08, right: W * 0.08, top: H * 0.085, display: 'flex', justifyContent: 'center' }}>{textBlock('center', 76 * u, W * 0.84)}</div>
        <div style={{ position: 'absolute', left: 0, right: 0, top: H * 0.33 + (1 - phoneIn) * 160 * u - drift * 12 * u, display: 'flex', justifyContent: 'center', opacity: phoneIn }}>
          <Phone height={ph} dur={dur} tiltFrom={-12} tiltTo={-4}>{screen}</Phone>
        </div>
        {callBoxes([{ left: W * 0.04, top: H * 0.43 }, { right: W * 0.04, top: H * 0.66 }])}
        {extra}
      </AbsoluteFill>
    );
  }
  // square: headline top-left, phone right, cropped by the bottom edge
  const ph = H * 0.92;
  return (
    <AbsoluteFill>
      <div style={{ position: 'absolute', left: W * 0.07, top: H * 0.1, width: W * 0.45 }}>{textBlock('left', 56 * u, W * 0.45)}</div>
      <div style={{ position: 'absolute', left: W * 0.54 + (1 - phoneIn) * 100 * u, top: H * 0.12 - drift * 14 * u, opacity: phoneIn }}>
        <Phone height={ph} dur={dur} tiltFrom={-18} tiltTo={-8}>{screen}</Phone>
      </div>
      {callBoxes([{ left: W * 0.07, top: H * 0.6 }, { left: W * 0.2, top: H * 0.73 }], 0.95)}
      {extra}
    </AbsoluteFill>
  );
};

export const Testimonies: React.FC = () => (
  <Feature
    dur={210}
    eyebrowIcon="videocam"
    eyebrow="Testimonies"
    headline="Watch. Read. Share."
    sub="Video and written testimonies, and a place to share what God has done."
    screen={<TestimoniesScreen />}
    callouts={[
      { icon: 'play-circle', text: 'Video testimonies' },
      { icon: 'document-text-outline', text: 'Written testimonies' },
    ]}
  />
);

export const Live: React.FC = () => (
  <Feature
    dur={210}
    mirror
    eyebrowIcon="radio"
    eyebrow="Live"
    headline="Be part of the moment."
    sub="Watch live broadcasts and join the conversation in live chat."
    screen={<LiveScreen />}
    callouts={[
      { icon: 'radio', text: 'Live broadcasts' },
      { icon: 'chatbubbles-outline', text: 'Live chat' },
    ]}
  />
);

export const Listen: React.FC = () => (
  <Feature
    dur={210}
    eyebrowIcon="headset"
    eyebrow="Listen"
    headline="Faith in your ears."
    sub="TOP Radio and audio testimonies, wherever you are."
    screen={<ListenScreen />}
    callouts={[
      { icon: 'radio', text: 'TOP Radio' },
      { icon: 'headset', text: 'Audio testimonies' },
    ]}
  />
);

export const Praxiom: React.FC = () => (
  <Feature
    dur={210}
    mirror
    eyebrowIcon="sparkles"
    eyebrow="Praxiom AI"
    headline="Your guide across TOP."
    sub="Ask Praxiom to find testimonies, recommend what to watch next and more."
    screen={<AssistantScreen />}
    callouts={[
      { icon: 'search', text: 'Find a testimony' },
      { icon: 'sparkles', text: 'Recommend something' },
    ]}
  />
);

export const MyTop: React.FC = () => (
  <Feature
    dur={210}
    eyebrowIcon="bookmark"
    eyebrow="My T.O.P. · Downloads"
    headline="Keep what inspires you."
    sub="Save favourites and download supported content for offline access."
    screen={<MyTopScreen />}
    callouts={[
      { icon: 'heart', text: 'Saved' },
      { icon: 'cloud-download-outline', text: 'Offline access' },
    ]}
  />
);

export const Referrals: React.FC = () => {
  const f = useCurrentFrame();
  const { u, W, H, kind } = useLayout();
  const burst = interpolate(f, [150, 170, 230], [0, 1, 0.6], clamp);
  const pop = interpolate(f, [150, 172], [0, 1], { ...clamp, easing: ease });
  const cx = kind === 'port' ? W * 0.8 : W * 0.25;
  const cy = kind === 'port' ? H * 0.36 : H * 0.47;
  const r = 70 * u;
  return (
    <Feature
      dur={240}
      mirror
      eyebrowIcon="gift"
      eyebrow="Referrals"
      headline="Invite friends. Earn badges."
      sub="Share your personal referral code and earn recognition badges for successful referrals."
      screen={<ReferralScreen />}
      callouts={[
        { icon: 'share-social', text: 'Your referral code' },
        { icon: 'ribbon', text: 'Recognition badges' },
      ]}
      extra={
        kind === 'land' ? null : (
          <div style={{ position: 'absolute', left: cx - r, top: cy - r, width: r * 2, height: r * 2, opacity: pop, transform: `scale(${0.4 + 0.6 * pop})` }}>
            <div style={{ position: 'absolute', inset: -r, borderRadius: '50%', background: `repeating-conic-gradient(rgba(255,224,138,${0.35 * burst}) 0deg 6deg, rgba(0,0,0,0) 6deg 24deg)`, transform: `rotate(${f}deg)`, WebkitMaskImage: 'radial-gradient(circle, #000 30%, transparent 70%)', maskImage: 'radial-gradient(circle, #000 30%, transparent 70%)' }} />
            {/* the badge that just unlocked on screen, enlarged */}
            <div style={{ position: 'absolute', inset: r * 0.15, borderRadius: '50%', background: GOLD_GRAD, display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: `0 0 ${40 * u}px rgba(245,197,66,0.6)` }}>
              <Icon name="star" size={r * 0.8} color={C.onGold} />
            </div>
          </div>
        )
      }
    />
  );
};

// ---------------------------------------------------------------- 9. Closing (54-60 s)
export const Closing: React.FC = () => {
  const f = useCurrentFrame();
  const { kind, u, W, H } = useLayout();
  const s = useSpring(14, 14, 1.1);
  const logoW = (kind === 'land' ? 620 : kind === 'port' ? 820 : 640) * u;
  const url = staticFile('logo.webp');
  const sweepX = interpolate(f, [30, 80], [-60, 160], clamp);
  const words = ['Discover.', 'Experience.', 'Share.'];
  const btn = useSpring(110, 15);
  const glow = interpolate(f, [0, 20], [0, 1], clamp);
  return (
    <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ position: 'absolute', width: Math.max(W, H), height: Math.max(W, H), borderRadius: '50%', background: `radial-gradient(circle, rgba(245,197,66,${0.22 * glow}) 0%, rgba(122,31,162,${0.35 * glow}) 28%, rgba(0,0,0,0) 60%)` }} />
      <Dust count={30} boost={1.4} />
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 30 * u }}>
        <div style={{ position: 'relative', width: logoW, height: logoW * (431 / 600), transform: `scale(${0.85 + 0.15 * s})`, opacity: s }}>
          <Img src={url} style={{ width: '100%', height: '100%', filter: `drop-shadow(0 ${20 * u}px ${50 * u}px rgba(0,0,0,0.65))` }} />
          <div style={{ position: 'absolute', inset: 0, WebkitMaskImage: `url(${url})`, maskImage: `url(${url})`, WebkitMaskSize: '100% 100%', maskSize: '100% 100%', background: `linear-gradient(110deg, rgba(255,255,255,0) ${sweepX - 12}%, rgba(255,250,230,0.85) ${sweepX}%, rgba(255,255,255,0) ${sweepX + 12}%)`, mixBlendMode: 'screen' }} />
        </div>
        <div style={{ display: 'flex', gap: 26 * u, flexDirection: kind === 'port' ? 'column' : 'row', alignItems: 'center' }}>
          {words.map((w, i) => {
            const o = interpolate(f, [50 + i * 14, 64 + i * 14], [0, 1], clamp);
            return (
              <span key={w} style={{ fontFamily: FONT, fontWeight: 800, fontSize: (kind === 'land' ? 58 : 62) * u, color: i === 1 ? 'transparent' : C.text, backgroundImage: i === 1 ? GOLD_GRAD : undefined, WebkitBackgroundClip: i === 1 ? 'text' : undefined, opacity: o, transform: `translateY(${(1 - o) * 24 * u}px)`, letterSpacing: -1 * u }}>
                {w}
              </span>
            );
          })}
        </div>
        <div style={{ opacity: btn, transform: `scale(${0.9 + 0.1 * btn})`, marginTop: 8 * u, padding: `${20 * u}px ${48 * u}px`, borderRadius: 60 * u, background: GOLD_GRAD, color: C.onGold, fontFamily: FONT, fontWeight: 800, fontSize: 36 * u, display: 'flex', alignItems: 'center', gap: 14 * u, boxShadow: `0 ${12 * u}px ${40 * u}px rgba(245,197,66,0.4)` }}>
          <Icon name="download" size={34 * u} color={C.onGold} />
          Download today
        </div>
      </div>
    </AbsoluteFill>
  );
};
