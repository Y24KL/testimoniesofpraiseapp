/**
 * The commercial as a fast montage of 18 shots with hard cuts, in the style of
 * the reference promo: studio backgrounds, front-facing phones that slide in
 * and settle, phone line-ups, a 360-degree turntable, and stacked solid/outline
 * kinetic headlines.
 */
import React from 'react';
import { AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { C, FONT, GOLD_GRAD, Icon, clamp, ease, useLayout, useSpring } from './ui/kit';
import { Phone } from './ui/phone';
import { AssistantScreen, ListenScreen, LiveScreen, MyTopScreen, ReferralScreen, SplashScreen, TestimoniesScreen, WelcomeScreen } from './ui/screens';
import { BgLight, BgPurple, BgSplit, BgWave, BgWedges, Clock, Line, Shot, Stack, Tag, useEnter } from './mg';

const PW = 0.479; // phone width / height
type K = 'land' | 'port' | 'square';
const pick = <T,>(k: K, land: T, port: T, square: T) => (k === 'land' ? land : k === 'port' ? port : square);

/** Font size that fits the longest line into `width`. */
const fit = (lines: Line[], width: number, max: number) => Math.min(max, width / (Math.max(...lines.map((l) => l.t.length)) * 0.78));

/** A phone centred at (x, y), sliding in from a side and settling. */
const P: React.FC<{
  x: number;
  y: number;
  h: number;
  from?: 'left' | 'right' | 'bottom' | 'top' | 'none';
  delay?: number;
  tilt?: number;
  roll?: number;
  spin?: [number, number];
  light?: boolean;
  z?: number;
  children: React.ReactNode;
}> = ({ x, y, h, from = 'bottom', delay = 0, tilt, roll, spin, light, z, children }) => {
  const { W } = useLayout();
  const e = useEnter(delay, from, from === 'left' || from === 'right' ? W * 0.6 : h * 0.6);
  return (
    <div style={{ position: 'absolute', left: x - (h * PW) / 2, top: y - h / 2, zIndex: z, ...e }}>
      <Phone height={h} tilt={tilt} roll={roll} spin={spin} light={light}>
        {children}
      </Phone>
    </div>
  );
};

const TextAt: React.FC<{ x: number; y: number; w: number; anchor?: 'left' | 'center'; children: React.ReactNode }> = ({ x, y, w, anchor = 'left', children }) => (
  <div style={{ position: 'absolute', left: anchor === 'center' ? x - w / 2 : x, top: y, width: w, display: 'flex', flexDirection: 'column', alignItems: anchor === 'center' ? 'center' : 'flex-start' }}>{children}</div>
);

// ================================================================ OPENING
const S1: React.FC = () => {
  const { kind, W, H } = useLayout();
  const lines: Line[] = [{ t: 'Every testimony' }, { t: 'carries a story', s: 'outline' }];
  const h = pick(kind, H * 0.74, H * 0.5, H * 0.7);
  const size = fit(lines, W * pick(kind, 0.8, 0.9, 0.9), pick(kind, 150, 120, 110));
  const p = interpolate(useCurrentFrame(), [0, 72], [0, 1], clamp);
  return (
    <Shot dur={72} push={0.06}>
      <BgPurple />
      <div style={{ opacity: 0.45 }}>
        <P x={W / 2} y={H / 2 + (1 - p) * 20} h={h} from="none">
          <SplashScreen grow={[0, 40]} />
        </P>
      </div>
      <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center' }}>
        <Stack lines={lines} size={size} theme="dark" align="center" delay={8} lineGap={10} />
      </AbsoluteFill>
    </Shot>
  );
};

const S2: React.FC = () => {
  const { kind, W, H } = useLayout();
  const lines: Line[] = [{ t: 'Every story' }, { t: 'can inspire', s: 'outline' }, { t: 'faith', s: 'gold' }];
  if (kind === 'land') {
    const h = H * 0.8;
    return (
      <Shot dur={78}>
        <BgLight stripes />
        <TextAt x={W * 0.07} y={H * 0.27} w={W * 0.46}>
          <Stack lines={lines} size={fit(lines, W * 0.44, 140)} theme="light" delay={4} />
        </TextAt>
        <P x={W * 0.64} y={H / 2} h={h} from="right" delay={2} light>
          <WelcomeScreen />
        </P>
        <P x={W * 0.84} y={H / 2 + H * 0.04} h={h} from="right" delay={10} light>
          <Clock at={20}><TestimoniesScreen /></Clock>
        </P>
      </Shot>
    );
  }
  const h = pick(kind, H * 0.5, H * 0.5, H * 0.66);
  return (
    <Shot dur={78}>
      <BgLight stripes />
      <TextAt x={W * 0.08} y={H * pick(kind, 0.1, 0.1, 0.08)} w={W * 0.84}>
        <Stack lines={lines} size={fit(lines, W * 0.84, kind === 'port' ? 150 : 110)} theme="light" delay={4} />
      </TextAt>
      <P x={W * 0.36} y={H * pick(kind, 0.66, 0.66, 0.7)} h={h} from="right" delay={2} light>
        <WelcomeScreen />
      </P>
      <P x={W * 0.7} y={H * pick(kind, 0.69, 0.69, 0.74)} h={h} from="right" delay={10} light>
        <Clock at={20}><TestimoniesScreen /></Clock>
      </P>
    </Shot>
  );
};

// ================================================================ INTRO
const S3: React.FC = () => {
  const { kind, W, H } = useLayout();
  const h = pick(kind, H * 0.8, H * 0.55, H * 0.78);
  return (
    <Shot dur={90} push={0.03}>
      <BgLight />
      <P x={W / 2} y={H * 0.5} h={h} from="bottom" spin={[6, 78]} light>
        <SplashScreen />
      </P>
    </Shot>
  );
};

const S4: React.FC = () => {
  const { kind, W, H } = useLayout();
  const lines: Line[] = [{ t: 'Welcome to', s: 'outline' }, { t: 'Testimonies' }, { t: 'of Praise', s: 'gold' }];
  if (kind === 'land') {
    return (
      <Shot dur={90}>
        <BgPurple />
        <TextAt x={W * 0.07} y={H * 0.25} w={W * 0.5}>
          <Stack lines={lines} size={fit(lines, W * 0.5, 150)} theme="dark" delay={6} />
        </TextAt>
        <P x={W * 0.74} y={H / 2} h={H * 0.84} from="right">
          <SplashScreen grow={[4, 34]} />
        </P>
      </Shot>
    );
  }
  return (
    <Shot dur={90}>
      <BgPurple />
      <TextAt x={W * 0.08} y={H * pick(kind, 0.08, 0.08, 0.1)} w={W * pick(kind, 0.84, 0.84, 0.5)}>
        <Stack lines={lines} size={fit(lines, W * pick(kind, 0.84, 0.84, 0.5), 150)} theme="dark" delay={6} />
      </TextAt>
      <P x={pick(kind, W / 2, W / 2, W * 0.76)} y={H * pick(kind, 0.66, 0.66, 0.56)} h={H * pick(kind, 0.52, 0.52, 0.82)} from={kind === 'square' ? 'right' : 'bottom'}>
        <SplashScreen grow={[4, 34]} />
      </P>
    </Shot>
  );
};

// ================================================================ TESTIMONIES
const S5: React.FC = () => {
  const { kind, W, H } = useLayout();
  const lines: Line[] = [{ t: 'Watch.' }, { t: 'Read.', s: 'outline' }, { t: 'Share.', s: 'gold' }];
  if (kind === 'port') {
    return (
      <Shot dur={105}>
        <BgSplit />
        <TextAt x={W * 0.08} y={H * 0.08} w={W * 0.84}>
          <Tag text="Testimonies" theme="dark" size={30} />
          <Stack lines={lines} size={150} theme="dark" delay={4} />
        </TextAt>
        <P x={W * 0.33} y={H * 0.7} h={H * 0.46} from="left" roll={-6} light>
          <Clock at={30}><TestimoniesScreen /></Clock>
        </P>
        <P x={W * 0.69} y={H * 0.73} h={H * 0.46} from="right" delay={6} roll={6} light>
          <Clock at={120}><TestimoniesScreen /></Clock>
        </P>
      </Shot>
    );
  }
  const h = H * pick(kind, 0.82, 0, 0.7);
  return (
    <Shot dur={105}>
      <BgSplit />
      <TextAt x={W * 0.07} y={H * pick(kind, 0.24, 0, 0.12)} w={W * 0.4}>
        <Tag text="Testimonies" theme="dark" size={pick(kind, 26, 26, 22)} />
        <Stack lines={lines} size={pick(kind, 150, 150, fit(lines, W * 0.4, 104))} theme="dark" delay={4} />
      </TextAt>
      <P x={W * pick(kind, 0.62, 0, 0.6)} y={H * 0.52} h={h} from="bottom" roll={-5} light>
        <Clock at={30}><TestimoniesScreen /></Clock>
      </P>
      <P x={W * pick(kind, 0.82, 0, 0.88)} y={H * 0.56} h={h} from="bottom" delay={6} roll={5} light>
        <Clock at={120}><TestimoniesScreen /></Clock>
      </P>
    </Shot>
  );
};

/** Three phones in a row: the outer two slide in from the sides and settle. */
const Lineup: React.FC<{ dur: number; bg: React.ReactNode; light?: boolean; screens: React.ReactNode[]; headline?: Line[]; theme?: 'dark' | 'light' }> = ({ dur, bg, light, screens, headline, theme = 'light' }) => {
  const { kind, W, H } = useLayout();
  const hasText = !!headline && kind !== 'land';
  const h = Math.min(H * pick(kind, 0.8, 0.62, hasText ? 0.62 : 0.76), (W * 0.9) / 3 / PW);
  const gap = h * PW * 1.08;
  const y = hasText ? H * pick(kind, 0.5, 0.62, 0.64) : H * 0.5;
  return (
    <Shot dur={dur}>
      {bg}
      {hasText && headline && (
        <TextAt x={W / 2} y={H * pick(kind, 0, 0.1, 0.07)} w={W * 0.9} anchor="center">
          <Stack lines={headline} size={fit(headline, W * 0.86, kind === 'port' ? 130 : 96)} theme={theme} align="center" delay={6} />
        </TextAt>
      )}
      <P x={W / 2 - gap} y={y + h * 0.03} h={h} from="left" delay={3} light={light}>{screens[0]}</P>
      <P x={W / 2} y={y} h={h} from="bottom" light={light} z={2}>{screens[1]}</P>
      <P x={W / 2 + gap} y={y + h * 0.03} h={h} from="right" delay={3} light={light}>{screens[2]}</P>
    </Shot>
  );
};

const S6: React.FC = () => (
  <Lineup
    dur={105}
    bg={<BgLight stripes />}
    light
    headline={[{ t: 'Stories of' }, { t: 'faithfulness', s: 'outline' }]}
    screens={[
      <Clock key="a" at={60}><TestimoniesScreen /></Clock>,
      <WelcomeScreen key="b" />,
      <Clock key="c" at={140}><TestimoniesScreen /></Clock>,
    ]}
  />
);

// ================================================================ LIVE
const S7: React.FC = () => (
  <Lineup
    dur={100}
    bg={<BgWave />}
    theme="dark"
    headline={[{ t: 'Watch' }, { t: 'live', s: 'gold' }]}
    screens={[
      <Clock key="a" at={20}><ListenScreen /></Clock>,
      <Clock key="b" at={40}><LiveScreen /></Clock>,
      <Clock key="c" at={30}><TestimoniesScreen /></Clock>,
    ]}
  />
);

/** Centre phone with two phones sliding in behind it, plus a headline. */
const S8: React.FC = () => {
  const { kind, W, H } = useLayout();
  const lines: Line[] = [{ t: 'Be part of' }, { t: 'the moment', s: 'outline' }];
  const land = kind === 'land';
  const h = H * pick(kind, 0.8, 0.5, 0.62);
  const cx = land ? W * 0.74 : W / 2;
  const cy = H * pick(kind, 0.5, 0.66, 0.64);
  return (
    <Shot dur={110}>
      <BgLight />
      {land ? (
        <TextAt x={W * 0.06} y={H * 0.3} w={W * 0.38}>
          <Tag text="Live" theme="light" size={26} />
          <Stack lines={lines} size={fit(lines, W * 0.38, 140)} theme="light" delay={8} />
        </TextAt>
      ) : (
        <TextAt x={W / 2} y={H * pick(kind, 0, 0.08, 0.06)} w={W * 0.9} anchor="center">
          <Stack lines={lines} size={fit(lines, W * 0.86, 140)} theme="light" align="center" delay={8} />
        </TextAt>
      )}
      <div style={{ opacity: 0.85 }}>
        <P x={cx - h * PW * 0.62} y={cy + h * 0.04} h={h * 0.86} from="left" delay={14} light>
          <Clock at={110}><LiveScreen /></Clock>
        </P>
        <P x={cx + h * PW * 0.62} y={cy + h * 0.04} h={h * 0.86} from="right" delay={14} light>
          <Clock at={150}><LiveScreen /></Clock>
        </P>
      </div>
      <P x={cx} y={cy} h={h} from="bottom" light z={2}>
        <Clock at={60}><LiveScreen /></Clock>
      </P>
    </Shot>
  );
};

// ================================================================ LISTEN
/** Headline beside (landscape) or above a single hovering phone. */
const Hero: React.FC<{ dur: number; tag: string; lines: Line[]; theme: 'dark' | 'light'; bg: React.ReactNode; screen: React.ReactNode; mirror?: boolean; light?: boolean }> = ({ dur, tag, lines, theme, bg, screen, mirror, light }) => {
  const { kind, W, H } = useLayout();
  if (kind === 'land') {
    return (
      <Shot dur={dur}>
        {bg}
        <TextAt x={mirror ? W * 0.48 : W * 0.07} y={H * 0.27} w={W * 0.46}>
          <Tag text={tag} theme={theme} size={26} />
          <Stack lines={lines} size={fit(lines, W * 0.46, 150)} theme={theme} delay={6} />
        </TextAt>
        <P x={mirror ? W * 0.27 : W * 0.74} y={H / 2} h={H * 0.84} from={mirror ? 'left' : 'right'} light={light}>
          {screen}
        </P>
      </Shot>
    );
  }
  const sq = kind === 'square';
  return (
    <Shot dur={dur}>
      {bg}
      <TextAt x={W * 0.07} y={H * (sq ? 0.1 : 0.08)} w={W * (sq ? 0.5 : 0.86)}>
        <Tag text={tag} theme={theme} size={sq ? 22 : 30} />
        <Stack lines={lines} size={fit(lines, W * (sq ? 0.5 : 0.86), sq ? 110 : 150)} theme={theme} delay={6} />
      </TextAt>
      <P x={sq ? W * 0.76 : W / 2} y={H * (sq ? 0.56 : 0.67)} h={H * (sq ? 0.82 : 0.52)} from={sq ? 'right' : 'bottom'} light={light}>
        {screen}
      </P>
    </Shot>
  );
};

const S9: React.FC = () => (
  <Hero dur={100} tag="Listen" lines={[{ t: 'Listen' }, { t: 'wherever', s: 'outline' }, { t: 'you are', s: 'gold' }]} theme="dark" bg={<BgPurple />} screen={<Clock at={40}><ListenScreen /></Clock>} />
);

/** Centre headline framed by phones cropped at both edges. */
const Flank: React.FC<{ dur: number; lines: Line[]; left: React.ReactNode; right: React.ReactNode }> = ({ dur, lines, left, right }) => {
  const { kind, W, H } = useLayout();
  const h = H * pick(kind, 0.86, 0.42, 0.66);
  const size = fit(lines, W * pick(kind, 0.5, 0.74, 0.6), pick(kind, 130, 130, 100));
  const textY = pick(kind, H * 0.5 - size * lines.length * 0.5, H * 0.08, H * 0.1);
  return (
    <Shot dur={dur}>
      <BgWedges />
      <TextAt x={W / 2} y={textY} w={W * 0.9} anchor="center">
        <Stack lines={lines} size={size} theme="light" align="center" delay={8} lineGap={8} />
      </TextAt>
      <P x={pick(kind, W * 0.1, W * 0.22, W * 0.12)} y={H * pick(kind, 0.55, 0.72, 0.78)} h={h} from="left" roll={-8} light>{left}</P>
      <P x={pick(kind, W * 0.9, W * 0.78, W * 0.88)} y={H * pick(kind, 0.45, 0.76, 0.74)} h={h} from="right" delay={4} roll={8} light>{right}</P>
    </Shot>
  );
};

const S10: React.FC = () => (
  <Flank
    dur={110}
    lines={[{ t: 'TOP Radio' }, { t: '& audio', s: 'outline' }, { t: 'testimonies', s: 'gold' }]}
    left={<Clock at={90}><ListenScreen /></Clock>}
    right={<Clock at={10}><ListenScreen /></Clock>}
  />
);

// ================================================================ PRAXIOM
const S11: React.FC = () => (
  <Hero dur={100} tag="Praxiom AI" lines={[{ t: 'Meet', s: 'outline' }, { t: 'Praxiom AI', s: 'gold' }]} theme="dark" bg={<BgWave />} screen={<Clock at={40}><AssistantScreen /></Clock>} />
);

/** Two phones drifting with gentle opposite tilts. */
const Duo: React.FC<{ dur: number; bg: React.ReactNode; a: React.ReactNode; b: React.ReactNode; lines?: Line[]; theme?: 'dark' | 'light' }> = ({ dur, bg, a, b, lines, theme = 'light' }) => {
  const { kind, W, H } = useLayout();
  const f = useCurrentFrame();
  const sway = Math.sin(f / 30) * 2;
  const hasText = !!lines && kind !== 'land';
  const h = H * pick(kind, 0.84, 0.5, hasText ? 0.62 : 0.8);
  const y = hasText ? H * pick(kind, 0.5, 0.66, 0.64) : H * 0.52;
  return (
    <Shot dur={dur}>
      {bg}
      {lines && (kind === 'land' ? (
        <TextAt x={W * 0.06} y={H * 0.3} w={W * 0.36}>
          <Stack lines={lines} size={fit(lines, W * 0.36, 120)} theme={theme} delay={8} />
        </TextAt>
      ) : (
        <TextAt x={W / 2} y={H * pick(kind, 0, 0.08, 0.06)} w={W * 0.9} anchor="center">
          <Stack lines={lines} size={fit(lines, W * 0.86, 130)} theme={theme} align="center" delay={8} />
        </TextAt>
      ))}
      <P x={kind === 'land' && lines ? W * 0.56 : W * 0.5 - h * PW * 0.58} y={y + h * 0.02} h={h} from="left" roll={-6 + sway} light>{a}</P>
      <P x={kind === 'land' && lines ? W * 0.8 : W * 0.5 + h * PW * 0.58} y={y - h * 0.02} h={h} from="right" delay={5} roll={6 - sway} light>{b}</P>
    </Shot>
  );
};

const S12: React.FC = () => (
  <Duo
    dur={110}
    bg={<BgLight stripes />}
    lines={[{ t: 'Your guide' }, { t: 'across TOP', s: 'outline' }]}
    a={<Clock at={70}><AssistantScreen /></Clock>}
    b={<Clock at={150}><AssistantScreen /></Clock>}
  />
);

// ================================================================ MY T.O.P. + DOWNLOADS
const S13: React.FC = () => {
  const { kind, W, H } = useLayout();
  const lines: Line[] = [{ t: 'Save it.' }, { t: 'Keep it.', s: 'outline' }, { t: 'Offline.', s: 'gold' }];
  if (kind === 'port') {
    return (
      <Shot dur={100}>
        <BgSplit />
        <TextAt x={W * 0.08} y={H * 0.08} w={W * 0.84}>
          <Tag text="My T.O.P. · Downloads" theme="dark" size={30} />
          <Stack lines={lines} size={140} theme="dark" delay={4} />
        </TextAt>
        <P x={W * 0.33} y={H * 0.72} h={H * 0.44} from="left" roll={-6} light>
          <Clock at={0}><MyTopScreen /></Clock>
        </P>
        <P x={W * 0.69} y={H * 0.75} h={H * 0.44} from="right" delay={6} roll={6} light>
          <Clock at={120}><MyTopScreen /></Clock>
        </P>
      </Shot>
    );
  }
  const h = H * pick(kind, 0.82, 0, 0.7);
  return (
    <Shot dur={100}>
      <BgSplit />
      <TextAt x={W * 0.07} y={H * pick(kind, 0.24, 0, 0.12)} w={W * 0.42}>
        <Tag text="My T.O.P. · Downloads" theme="dark" size={pick(kind, 24, 24, 18)} />
        <Stack lines={lines} size={pick(kind, 140, 140, fit(lines, W * 0.4, 92))} theme="dark" delay={4} />
      </TextAt>
      <P x={W * pick(kind, 0.62, 0, 0.6)} y={H * 0.52} h={h} from="bottom" roll={-5} light>
        <Clock at={0}><MyTopScreen /></Clock>
      </P>
      <P x={W * pick(kind, 0.82, 0, 0.88)} y={H * 0.56} h={h} from="bottom" delay={6} roll={5} light>
        <Clock at={120}><MyTopScreen /></Clock>
      </P>
    </Shot>
  );
};

/** Three-phone build: one already there, then a second, then a third. */
const S14: React.FC = () => {
  const { kind, W, H } = useLayout();
  const lines: Line[] = [{ t: 'Offline' }, { t: 'access', s: 'outline' }];
  const hasText = kind !== 'land';
  const h = Math.min(H * pick(kind, 0.8, 0.6, 0.62), (W * 0.9) / 3 / PW);
  const gap = h * PW * 1.08;
  const y = hasText ? H * pick(kind, 0.5, 0.62, 0.64) : H * 0.5;
  return (
    <Shot dur={110}>
      <BgLight />
      {hasText && (
        <TextAt x={W / 2} y={H * pick(kind, 0, 0.1, 0.07)} w={W * 0.9} anchor="center">
          <Stack lines={lines} size={fit(lines, W * 0.86, 140)} theme="light" align="center" delay={6} />
        </TextAt>
      )}
      <P x={W / 2 - gap} y={y} h={h} from="none" light>
        <Clock at={40}><MyTopScreen /></Clock>
      </P>
      <P x={W / 2} y={y} h={h} from="right" delay={14} light>
        <Clock at={110}><MyTopScreen /></Clock>
      </P>
      <P x={W / 2 + gap} y={y} h={h} from="right" delay={30} light>
        <Clock at={200}><MyTopScreen /></Clock>
      </P>
    </Shot>
  );
};

// ================================================================ REFERRALS
const S15: React.FC = () => (
  <Hero
    dur={120}
    tag="Referrals"
    lines={[{ t: 'Invite' }, { t: 'friends', s: 'outline' }, { t: 'with your code', s: 'gold' }]}
    theme="dark"
    bg={<BgWave />}
    mirror
    screen={<Clock at={30}><ReferralScreen /></Clock>}
  />
);

const S16: React.FC = () => {
  const f = useCurrentFrame();
  const { kind, W, H, u } = useLayout();
  const pop = useSpring(40, 11, 0.8);
  const r = 70 * u;
  const bx = W / 2;
  const by = pick(kind, H * 0.2, H * 0.42, H * 0.52);
  return (
    <>
      <Flank
        dur={120}
        lines={[{ t: 'Earn' }, { t: 'recognition', s: 'outline' }, { t: 'badges', s: 'gold' }]}
        left={<Clock at={120}><ReferralScreen /></Clock>}
        right={<Clock at={175}><ReferralScreen /></Clock>}
      />
      {/* badge pop, as unlocked in the app (BadgeUnlockedModal) */}
      <div style={{ position: 'absolute', left: bx - r, top: by - r, width: r * 2, height: r * 2, transform: `scale(${pop}) rotate(${(1 - pop) * -40}deg)` }}>
        <div style={{ position: 'absolute', inset: -r * 0.7, borderRadius: '50%', background: `repeating-conic-gradient(rgba(245,197,66,0.45) 0deg 6deg, rgba(0,0,0,0) 6deg 22deg)`, transform: `rotate(${f}deg)`, WebkitMaskImage: 'radial-gradient(circle, #000 35%, transparent 70%)', maskImage: 'radial-gradient(circle, #000 35%, transparent 70%)' }} />
        <div style={{ position: 'absolute', inset: 0, borderRadius: '50%', background: GOLD_GRAD, display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: `0 ${12 * u}px ${30 * u}px rgba(120,60,0,0.35)` }}>
          <Icon name="star" size={r * 0.9} color={C.onGold} />
        </div>
      </div>
    </>
  );
};

// ================================================================ CLOSING
const S17: React.FC = () => {
  const { kind, W, H } = useLayout();
  return (
    <Shot dur={80} push={0.08}>
      <BgLight stripes />
      <P x={W / 2} y={H / 2} h={H * pick(kind, 0.82, 0.56, 0.8)} from="none" spin={[0, 62]} light>
        <SplashScreen />
      </P>
    </Shot>
  );
};

const S18: React.FC = () => {
  const f = useCurrentFrame();
  const { kind, W, H, u } = useLayout();
  const s = useSpring(2, 13, 1);
  const logoW = pick(kind, 560, 820, 560) * u;
  const words: Line[] = [{ t: 'Discover.' }, { t: 'Experience.', s: 'outline' }, { t: 'Share.', s: 'gold' }];
  const btn = useSpring(52, 14);
  const sweep = interpolate(f, [10, 50], [-60, 160], clamp);
  const url = staticFile('logo.webp');
  const row = kind !== 'port';
  return (
    <Shot dur={100} push={0.03}>
      <BgPurple />
      <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', gap: 26 * u, flexDirection: 'column', paddingBottom: H * 0.06 }}>
        <div style={{ position: 'relative', width: logoW, height: logoW * (431 / 600), transform: `scale(${0.7 + 0.3 * s})`, opacity: Math.min(1, s * 1.5) }}>
          <Img src={url} style={{ width: '100%', height: '100%', filter: `drop-shadow(0 ${16 * u}px ${30 * u}px rgba(20,0,30,0.55))` }} />
          <div style={{ position: 'absolute', inset: 0, WebkitMaskImage: `url(${url})`, maskImage: `url(${url})`, WebkitMaskSize: '100% 100%', maskSize: '100% 100%', background: `linear-gradient(110deg, rgba(255,255,255,0) ${sweep - 12}%, rgba(255,250,230,0.8) ${sweep}%, rgba(255,255,255,0) ${sweep + 12}%)`, mixBlendMode: 'screen' }} />
        </div>
        {row ? (
          <div style={{ display: 'flex', gap: 28 * u }}>
            {words.map((w, i) => (
              <Stack key={i} lines={[w]} size={pick(kind, 76, 76, 60) * u} theme="dark" delay={20 + i * 8} />
            ))}
          </div>
        ) : (
          <Stack lines={words} size={110 * u} theme="dark" align="center" delay={20} lineGap={8} leading={1.05} />
        )}
        <div style={{ opacity: btn, transform: `scale(${0.85 + 0.15 * btn})`, padding: `${20 * u}px ${48 * u}px`, borderRadius: 60 * u, background: GOLD_GRAD, color: C.onGold, fontFamily: FONT, fontWeight: 800, fontSize: 38 * u, display: 'flex', alignItems: 'center', gap: 14 * u, boxShadow: `0 ${12 * u}px ${30 * u}px rgba(10,0,20,0.45)` }}>
          <Icon name="download" size={36 * u} color={C.onGold} />
          Download today
        </div>
      </AbsoluteFill>
    </Shot>
  );
};

/** Shot list: [component, start frame, duration]. Cuts are hard, as in the reference. */
export const SHOTS: [React.FC, number, number][] = [
  [S1, 0, 72],
  [S2, 72, 78],
  [S3, 150, 90],
  [S4, 240, 90],
  [S5, 330, 105],
  [S6, 435, 105],
  [S7, 540, 100],
  [S8, 640, 110],
  [S9, 750, 100],
  [S10, 850, 110],
  [S11, 960, 100],
  [S12, 1060, 110],
  [S13, 1170, 100],
  [S14, 1270, 110],
  [S15, 1380, 120],
  [S16, 1500, 120],
  [S17, 1620, 80],
  [S18, 1700, 100],
];
