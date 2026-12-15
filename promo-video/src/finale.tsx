/**
 * The call-to-action ending, timed to the owner's narration:
 *   QrShot      44.87 s  "Scan the QR code on your screen to download the app on LoveWorld App Store today,"
 *   SearchShot  50.27 s  "or visit www.testimoniesofpraiseapp.com/#/download" (typed into a search page)
 *   FinalShot   56.80 s  URL + QR code held on screen; "Thank you, and God bless you."
 *
 * The search page is a generic, Google-style search UI (no third-party logo).
 */
import React from 'react';
import { AbsoluteFill, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import timeline from './timeline.json';
import { C, FONT, GOLD_GRAD, Icon, clamp, ease, useLayout, useSpring } from './ui/kit';
import { BgPurple, Line, Shot, Stack, Tag } from './mg';

type K = 'land' | 'port' | 'square';
const pick = <T,>(k: K, land: T, port: T, square: T) => (k === 'land' ? land : k === 'port' ? port : square);
const fit = (lines: Line[], width: number, max: number) => Math.min(max, width / (Math.max(...lines.map((l) => l.t.length)) * 0.78));

const URL_TEXT = timeline.typing.text; // www.testimoniesofpraiseapp.com/#/download
export const QR_START = timeline.cuts.QR;
export const SEARCH_START = timeline.cuts.SEARCH;
export const FINAL_START = timeline.cuts.FINAL;
const QR_DUR = SEARCH_START - QR_START;
const SEARCH_DUR = FINAL_START - SEARCH_START;
const FINAL_DUR = timeline.durationInFrames - FINAL_START;
/** seconds on the master clock -> frame relative to a shot */
const rel = (sec: number, start: number) => sec * 30 - start;

// ---------------------------------------------------------------- QR card
/** The owner's QR code (opens the app's LoveWorld App Store page) on a white card with a quiet zone. */
const QrCard: React.FC<{ size: number; delay?: number; scan?: [number, number] }> = ({ size, delay = 0, scan }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: f - delay, fps, config: { damping: 14, mass: 0.9, stiffness: 120 } });
  const glow = 0.35 + 0.25 * Math.sin(f / 9);
  const pad = size * 0.07;
  const sweep = scan ? interpolate(f, scan, [0, 1], { ...clamp, easing: ease }) : 1;
  const scanOn = scan ? f >= scan[0] && f <= scan[1] + 4 : false;
  const found = scan ? interpolate(f, [scan[1], scan[1] + 6, scan[1] + 18], [0, 1, 0], clamp) : 0;
  const br = size * 0.18; // corner bracket length
  const bracket = (pos: React.CSSProperties, rot: number) => (
    <div style={{ position: 'absolute', width: br, height: br, borderTop: `${size * 0.022}px solid ${C.gold}`, borderLeft: `${size * 0.022}px solid ${C.gold}`, borderTopLeftRadius: size * 0.05, transform: `rotate(${rot}deg)`, ...pos }} />
  );
  const out = -size * 0.06 - (1 - Math.min(1, s)) * size * 0.12;
  return (
    <div style={{ position: 'relative', width: size, height: size, transform: `scale(${0.6 + 0.4 * s}) rotate(${(1 - s) * -8}deg)`, opacity: Math.min(1, s * 1.6) }}>
      <div style={{ position: 'absolute', inset: -size * 0.04, borderRadius: size * 0.1, background: GOLD_GRAD, boxShadow: `0 0 ${size * 0.18}px rgba(245,197,66,${glow}), 0 ${size * 0.05}px ${size * 0.1}px rgba(10,0,20,0.5)` }} />
      <div style={{ position: 'absolute', inset: 0, borderRadius: size * 0.08, background: '#FFFFFF', padding: pad, overflow: 'hidden' }}>
        <Img src={staticFile('qr.jpg')} style={{ width: '100%', height: '100%', display: 'block' }} />
        {scanOn && (
          <div style={{ position: 'absolute', left: 0, right: 0, top: pad + sweep * (size - pad * 2) - size * 0.01, height: size * 0.02, background: 'rgba(245,197,66,0.9)', boxShadow: `0 0 ${size * 0.05}px rgba(245,197,66,0.9)` }} />
        )}
        <div style={{ position: 'absolute', inset: 0, background: `rgba(61,220,151,${found * 0.18})` }} />
      </div>
      {bracket({ left: out, top: out }, 0)}
      {bracket({ right: out, top: out }, 90)}
      {bracket({ right: out, bottom: out }, 180)}
      {bracket({ left: out, bottom: out }, 270)}
    </div>
  );
};

const StorePill: React.FC<{ size: number; delay: number }> = ({ size, delay }) => {
  const s = useSpring(delay, 13, 0.8);
  return (
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: size * 0.45, padding: `${size * 0.5}px ${size * 1.1}px`, borderRadius: size * 2, background: GOLD_GRAD, color: C.onGold, fontFamily: FONT, fontWeight: 800, fontSize: size, opacity: Math.min(1, s * 1.5), transform: `translateY(${(1 - s) * size}px) scale(${0.85 + 0.15 * s})`, boxShadow: `0 ${size * 0.3}px ${size * 0.8}px rgba(10,0,20,0.45)`, whiteSpace: 'nowrap' }}>
      <Icon name="download" size={size * 1.1} color={C.onGold} />
      LoveWorld App Store
    </div>
  );
};

// ---------------------------------------------------------------- 1. QR
export const QrShot: React.FC = () => {
  const { kind, W, H, u } = useLayout();
  const lines: Line[] = [{ t: 'Scan the' }, { t: 'QR code', s: 'gold' }];
  const toDl = Math.round(rel(timeline.inner.toDownload, QR_START)); // "to download the app on LoveWorld App Store today"
  const scan: [number, number] = [8, Math.round(rel(timeline.sfx.scan[0], QR_START))];
  const sub = (size: number) => (
    <div style={{ fontFamily: FONT, fontWeight: 700, fontSize: size, color: C.muted, opacity: interpolate(useCurrentFrame(), [toDl - 4, toDl + 6], [0, 1], clamp), marginTop: size * 0.9, marginBottom: size * 0.6 }}>
      to download the app on
    </div>
  );
  if (kind === 'port') {
    const q = W * 0.7;
    return (
      <Shot dur={QR_DUR} push={0.02}>
        <BgPurple />
        <AbsoluteFill style={{ alignItems: 'center', paddingTop: H * 0.07 }}>
          <Tag text="Download today" theme="dark" size={30 * u} />
          <Stack lines={lines} size={130 * u} theme="dark" align="center" delay={2} lineGap={10} />
          <div style={{ height: H * 0.045 }} />
          <QrCard size={q} delay={4} scan={scan} />
          {sub(40 * u)}
          <StorePill size={44 * u} delay={toDl + 6} />
        </AbsoluteFill>
      </Shot>
    );
  }
  const q = H * pick(kind, 0.66, 0, 0.5);
  return (
    <Shot dur={QR_DUR} push={0.02}>
      <BgPurple />
      <div style={{ position: 'absolute', left: W * 0.07, top: H * pick(kind, 0.26, 0, 0.24), width: W * pick(kind, 0.46, 0, 0.4) }}>
        <Tag text="Download today" theme="dark" size={pick(kind, 26, 26, 20) * u} />
        <Stack lines={lines} size={fit(lines, W * pick(kind, 0.44, 0, 0.38), pick(kind, 150, 150, 104))} theme="dark" delay={2} lineGap={10} />
        {sub(pick(kind, 36, 36, 28) * u)}
        <StorePill size={pick(kind, 38, 38, 28) * u} delay={toDl + 6} />
      </div>
      <div style={{ position: 'absolute', left: W * pick(kind, 0.72, 0, 0.71) - q / 2, top: H * 0.47 - q / 2 }}>
        <QrCard size={q} delay={4} scan={scan} />
      </div>
    </Shot>
  );
};

// ---------------------------------------------------------------- 2. SEARCH
const Cursor: React.FC<{ x: number; y: number; size: number; down: number }> = ({ x, y, size, down }) => (
  <div style={{ position: 'absolute', left: x, top: y, width: size, height: size * 1.5, transform: `scale(${1 - down * 0.15})`, transformOrigin: 'top left', zIndex: 10 }}>
    {down > 0 && <div style={{ position: 'absolute', left: -size * 0.6, top: -size * 0.6, width: size * 1.2, height: size * 1.2, borderRadius: '50%', border: `${size * 0.08}px solid rgba(122,31,162,${down})`, transform: `scale(${1.6 - down * 0.6})` }} />}
    <svg viewBox="0 0 20 30" width={size} height={size * 1.5} style={{ filter: `drop-shadow(0 ${size * 0.1}px ${size * 0.15}px rgba(0,0,0,0.35))` }}>
      <path d="M1 1 L1 24 L7 18.5 L11 28 L15 26.3 L11 17 L19 17 Z" fill="#111" stroke="#fff" strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  </div>
);

/** How many characters of the URL are typed by local frame f. */
function typedCount(f: number) {
  let n = 0;
  for (const [a, b, t0, t1] of timeline.typing.parts) {
    const s0 = rel(t0, SEARCH_START);
    const s1 = rel(t1, SEARCH_START);
    if (f >= s0) n = Math.max(n, Math.min(b, a + Math.floor(((f - s0) / (s1 - s0)) * (b - a) + 1)));
  }
  return Math.min(n, URL_TEXT.length);
}

/** Virtual page sizes; the page is drawn at this size and scaled into the browser window. */
const PAGE = { land: [1280, 720], port: [600, 700], square: [1000, 820] } as const;

export const SearchShot: React.FC = () => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { kind, W, H, u } = useLayout();
  const [pw, ph] = PAGE[kind];
  const click = rel(timeline.typing.click, SEARCH_START);
  const enter = rel(timeline.typing.enter, SEARCH_START);
  const rClick = rel(timeline.typing.resultClick, SEARCH_START);
  const results = f >= enter + 3;
  const n = typedCount(f);
  const typed = URL_TEXT.slice(0, n);
  const caret = Math.floor(f / 8) % 2 === 0 || (f > click && n < URL_TEXT.length && f < enter);

  // window
  const win = spring({ frame: f, fps, config: { damping: 16, mass: 0.8, stiffness: 120 } });
  const winW = W * pick(kind, 0.84, 0.92, 0.9);
  const winH = H * pick(kind, 0.8, 0.52, 0.8);
  const bar = winH * 0.075;
  const scale = Math.min(winW / pw, (winH - bar) / ph);
  // camera: push in on the search box while typing, release for the results, then dive into the result
  const zoomIn = interpolate(f, [click, click + 14], [1, pick(kind, 1.32, 1.18, 1.25)], { ...clamp, easing: ease });
  const zoomOut = interpolate(f, [enter - 1, enter + 3], [0, 1], { ...clamp, easing: ease });
  const dive = interpolate(f, [rClick + 1, SEARCH_DUR], [0, 1], { ...clamp, easing: (t) => t * t * t });
  const cam = zoomIn + (1 - zoomIn) * zoomOut;
  const rz = interpolate(f, [enter + 4, enter + 16], [1, pick(kind, 1.45, 1.25, 1.4)], { ...clamp, easing: ease });
  const boxY = ph * pick(kind, 0.5, 0.45, 0.5);

  // page coordinates
  const boxW = pw * pick(kind, 0.62, 0.9, 0.78);
  const boxH = 64;
  const boxX = (pw - boxW) / 2;
  const fs = pick(kind, 26, 22, 26);
  const resTitleX = pick(kind, 180, 30, 90);
  const resTitleY = 300;

  // cursor path (page coordinates)
  const cur = results
    ? {
        x: interpolate(f, [enter + 4, rClick - 2], [pw * 0.7, resTitleX + 160], { ...clamp, easing: ease }),
        y: interpolate(f, [enter + 4, rClick - 2], [ph * 0.75, resTitleY + 22], { ...clamp, easing: ease }),
      }
    : {
        x: interpolate(f, [0, click - 1], [pw * 0.82, boxX + 140], { ...clamp, easing: ease }),
        y: interpolate(f, [0, click - 1], [ph * 0.85, boxY + 14], { ...clamp, easing: ease }),
      };
  const downA = interpolate(f, [click, click + 3, click + 10], [0, 1, 0], clamp);
  const downB = interpolate(f, [rClick, rClick + 3, rClick + 10], [0, 1, 0], clamp);
  const showCursor = results ? f < SEARCH_DUR : f < click + 16;
  const keycap = interpolate(f, [enter - 2, enter + 2, enter + 10, enter + 16], [0, 1, 1, 0], clamp);
  const hover = results && f > rClick - 6;

  const boxShadow = f >= click ? '0 4px 18px rgba(32,33,36,0.22)' : '0 1px 6px rgba(32,33,36,0.18)';
  const Box: React.FC<{ w: number; h: number; text: string; size: number; showCaret: boolean }> = ({ w, h, text, size, showCaret }) => (
    <div style={{ width: w, height: h, borderRadius: h / 2, background: '#fff', border: '1px solid #dfe1e5', boxShadow, display: 'flex', alignItems: 'center', padding: `0 ${h * 0.35}px`, gap: h * 0.25, fontFamily: FONT, fontSize: size, color: '#202124' }}>
      <Icon name="search" size={h * 0.36} color="#9aa0a6" />
      <div style={{ flex: 1, whiteSpace: 'nowrap', overflow: 'hidden', display: 'flex', alignItems: 'center', fontWeight: 600, justifyContent: text.length * size * 0.56 > w - h * 1.6 ? 'flex-end' : 'flex-start' }}>
        <span>{text}</span>
        {showCaret && <span style={{ display: 'inline-block', width: 2, height: size * 1.15, background: '#1a73e8', marginLeft: 1 }} />}
      </div>
      <Icon name="mic" size={h * 0.4} color="#4285f4" />
    </div>
  );

  const page = results ? (
    <div style={{ position: 'absolute', inset: 0, background: '#fff', fontFamily: FONT }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 24, padding: kind === 'port' ? '24px 24px 0' : '26px 36px 0' }}>
        {kind !== 'port' && <div style={{ fontWeight: 800, fontSize: 30, color: '#5f6368', letterSpacing: -0.5 }}>Search</div>}
        <Box w={kind === 'port' ? pw - 48 : pw * 0.56} h={50} text={URL_TEXT} size={kind === 'port' ? 17 : 19} showCaret={false} />
      </div>
      <div style={{ display: 'flex', gap: 28, padding: `18px ${resTitleX}px 0`, fontSize: 17, color: '#5f6368', borderBottom: '1px solid #ebebeb' }}>
        {['All', 'Images', 'Videos', 'News'].map((t, i) => (
          <div key={t} style={{ paddingBottom: 12, color: i === 0 ? '#1a73e8' : undefined, borderBottom: i === 0 ? '3px solid #1a73e8' : '3px solid transparent', fontWeight: i === 0 ? 700 : 500 }}>{t}</div>
        ))}
      </div>
      {(() => {
        const r = spring({ frame: f - enter - 3, fps, config: { damping: 18 } });
        return (
          <div style={{ position: 'absolute', left: resTitleX, top: resTitleY - 70, width: pw - resTitleX - 36, opacity: r, transform: `translateY(${(1 - r) * 20}px)` }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 10 }}>
              <div style={{ width: 34, height: 34, borderRadius: '50%', background: '#f1f3f4', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
                <Img src={staticFile('icon.png')} style={{ width: 28, height: 28, borderRadius: 6 }} />
              </div>
              <div>
                <div style={{ fontSize: 16, color: '#202124', fontWeight: 600 }}>Testimonies of Praise</div>
                <div style={{ fontSize: 14, color: '#4d5156' }}>https://www.testimoniesofpraiseapp.com › download</div>
              </div>
            </div>
            <div style={{ fontSize: kind === 'port' ? 26 : 28, color: hover ? '#681da8' : '#1a0dab', fontWeight: 600, textDecoration: hover ? 'underline' : 'none', lineHeight: 1.25 }}>Download the Testimonies of Praise app</div>
            <div style={{ fontSize: 17, color: '#4d5156', marginTop: 8, lineHeight: 1.5 }}>Get the Testimonies of Praise app on the LoveWorld App Store. Scan the QR code or visit the download page.</div>
          </div>
        );
      })()}
    </div>
  ) : (
    <div style={{ position: 'absolute', inset: 0, background: '#fff', fontFamily: FONT }}>
      <div style={{ position: 'absolute', left: 0, right: 0, top: boxY - pick(kind, 150, 170, 150), display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 14 }}>
        <Icon name="search" size={64} color="#4B006E" />
        <div style={{ fontWeight: 800, fontSize: 84, color: '#3c4043', letterSpacing: -3 }}>Search</div>
      </div>
      <div style={{ position: 'absolute', left: boxX, top: boxY }}>
        <Box w={boxW} h={boxH} text={typed} size={fs} showCaret={f >= click && caret} />
        {n >= 4 && (
          <div style={{ marginTop: 6, width: boxW, borderRadius: 18, background: '#fff', boxShadow: '0 4px 12px rgba(32,33,36,0.18)', padding: '8px 0' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 16, padding: '10px 22px', fontSize: fs * 0.8, color: '#202124', background: '#f1f3f4' }}>
              <Icon name="search" size={fs * 0.8} color="#9aa0a6" />
              <span style={{ whiteSpace: 'nowrap', overflow: 'hidden' }}>{typed}</span>
            </div>
          </div>
        )}
        {n < 4 && (
          <div style={{ display: 'flex', justifyContent: 'center', gap: 14, marginTop: 34 }}>
            <div style={{ padding: '12px 22px', background: '#f8f9fa', border: '1px solid #f8f9fa', borderRadius: 6, fontSize: 17, color: '#3c4043' }}>Search</div>
          </div>
        )}
      </div>
    </div>
  );

  const winScale = 0.85 + 0.15 * win;
  return (
    <AbsoluteFill style={{ overflow: 'hidden' }}>
      <BgPurple />
      <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', transform: `scale(${1 + dive * 2.4})`, transformOrigin: `50% ${pick(kind, 46, 40, 46)}%` }}>
        <div style={{ width: winW, height: winH, borderRadius: 18, overflow: 'hidden', background: '#fff', boxShadow: '0 30px 80px rgba(10,0,20,0.55)', transform: `scale(${winScale}) translateY(${(1 - win) * 60}px)`, opacity: Math.min(1, win * 1.6) }}>
          {/* browser chrome */}
          <div style={{ height: bar, background: '#ececf1', display: 'flex', alignItems: 'center', gap: bar * 0.2, padding: `0 ${bar * 0.35}px` }}>
            {['#ff5f57', '#febc2e', '#28c840'].map((c) => (
              <div key={c} style={{ width: bar * 0.24, height: bar * 0.24, borderRadius: '50%', background: c }} />
            ))}
            <div style={{ flex: 1, height: bar * 0.58, marginLeft: bar * 0.3, borderRadius: bar, background: '#fff', display: 'flex', alignItems: 'center', gap: bar * 0.15, padding: `0 ${bar * 0.3}px`, fontFamily: FONT, fontSize: bar * 0.27, color: '#5f6368' }}>
              <Icon name="lock-closed" size={bar * 0.26} color="#5f6368" />
              {results ? 'search results' : 'new tab'}
            </div>
          </div>
          <div style={{ position: 'relative', width: winW, height: winH - bar, overflow: 'hidden' }}>
            <div style={{ position: 'absolute', left: (winW - pw) / 2, top: (winH - bar - ph) / 2, width: pw, height: ph, transform: `scale(${scale})` }}>
              <div style={{ position: 'absolute', inset: 0, transform: results ? `scale(${rz})` : `scale(${cam})`, transformOrigin: results ? `${resTitleX}px ${resTitleY}px` : `50% ${(boxY / ph) * 100}%` }}>
                {page}
                {showCursor && <Cursor x={cur.x} y={cur.y} size={26} down={results ? downB : downA} />}
              </div>
            </div>
          </div>
        </div>
        {/* Enter key pop */}
        <div style={{ position: 'absolute', left: '50%', top: pick(kind, '80%', '84%', '82%'), transform: `translate(-50%, 0) scale(${0.6 + 0.4 * keycap})`, opacity: keycap, fontFamily: FONT, fontWeight: 800, fontSize: 36 * u, color: C.onGold, background: GOLD_GRAD, padding: '0.35em 0.9em', borderRadius: '0.4em', boxShadow: '0 0.15em 0 #b07a10, 0 0.5em 1em rgba(10,0,20,0.4)' }}>
          Enter ↵
        </div>
      </AbsoluteFill>
      <AbsoluteFill style={{ background: '#2E0044', opacity: interpolate(f, [SEARCH_DUR - 8, SEARCH_DUR], [0, 1], clamp) }} />
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- 3. FINAL
const UrlBar: React.FC<{ width: number; size: number; delay: number; split?: boolean }> = ({ width, size, delay, split }) => {
  const f = useCurrentFrame();
  const s = useSpring(delay, 14, 0.8);
  const sweep = interpolate(f, [delay + 10, delay + 40], [-20, 120], clamp);
  const [host, path] = [URL_TEXT.slice(0, URL_TEXT.indexOf('/')), URL_TEXT.slice(URL_TEXT.indexOf('/'))];
  return (
    <div style={{ width, transform: `scale(${0.8 + 0.2 * s})`, opacity: Math.min(1, s * 1.5), position: 'relative', borderRadius: size * 1.2, background: '#fff', padding: `${size * 0.55}px ${size * 0.8}px`, display: 'flex', alignItems: 'center', gap: size * 0.5, boxShadow: `0 0 0 ${size * 0.12}px ${C.gold}, 0 ${size * 0.4}px ${size}px rgba(10,0,20,0.5)`, overflow: 'hidden' }}>
      <Icon name="lock-closed" size={size * 0.9} color={C.primary} />
      <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: size, color: C.primaryDark, lineHeight: 1.15, letterSpacing: -size * 0.01, whiteSpace: 'nowrap' }}>
        {split ? (
          <>
            {host}
            <br />
            <span style={{ color: C.primaryLight }}>{path}</span>
          </>
        ) : (
          <>
            {host}
            <span style={{ color: C.primaryLight }}>{path}</span>
          </>
        )}
      </div>
      <div style={{ position: 'absolute', inset: 0, background: `linear-gradient(110deg, rgba(255,255,255,0) ${sweep - 10}%, rgba(245,197,66,0.35) ${sweep}%, rgba(255,255,255,0) ${sweep + 10}%)` }} />
    </div>
  );
};

export const FinalShot: React.FC = () => {
  const f = useCurrentFrame();
  const { kind, W, H, u } = useLayout();
  const thanks = Math.max(2, Math.round(rel(timeline.inner.thank, FINAL_START)));
  const bless = Math.max(10, Math.round(rel(timeline.inner.bless, FINAL_START)));
  const intro = interpolate(f, [0, 10], [1, 0], clamp);
  const logo = useSpring(2, 14);
  const logoW = pick(kind, 300, 420, 260) * u;
  const Logo = (
    <Img src={staticFile('logo.webp')} style={{ width: logoW, height: logoW * (431 / 600), opacity: logo, transform: `scale(${0.8 + 0.2 * logo})`, filter: `drop-shadow(0 ${10 * u}px ${20 * u}px rgba(20,0,30,0.5))` }} />
  );
  const Thanks = (size: number, align: 'left' | 'center') => (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: align === 'center' ? 'center' : 'flex-start' }}>
      <Stack lines={[{ t: 'Thank you' }]} size={size} theme="dark" align={align} delay={thanks} />
      <Stack lines={[{ t: 'God bless you', s: 'gold' }]} size={size} theme="dark" align={align} delay={bless} />
    </div>
  );
  const ScanLabel = (size: number) => (
    <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: size, color: '#fff', letterSpacing: size * 0.12, textTransform: 'uppercase', marginTop: size * 1.1, textAlign: 'center' }}>
      Scan to download
    </div>
  );
  const chars = URL_TEXT.length;
  let body: React.ReactNode;
  if (kind === 'land') {
    const q = H * 0.5;
    const urlSize = Math.min(64, (W * 0.84 - 140) / (chars * 0.6)) * u;
    body = (
      <>
        <div style={{ position: 'absolute', left: W * 0.08, top: H * 0.1, display: 'flex', flexDirection: 'column', gap: 30 * u }}>
          {Logo}
          {Thanks(96 * u, 'left')}
        </div>
        <div style={{ position: 'absolute', left: W * 0.74 - q / 2, top: H * 0.08, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <QrCard size={q} delay={0} />
          {ScanLabel(26 * u)}
        </div>
        <div style={{ position: 'absolute', left: 0, right: 0, top: H * 0.79, display: 'flex', justifyContent: 'center' }}>
          <UrlBar width={W * 0.86} size={urlSize} delay={0} />
        </div>
      </>
    );
  } else if (kind === 'port') {
    const q = W * 0.62;
    body = (
      <AbsoluteFill style={{ alignItems: 'center', paddingTop: H * 0.05, gap: 0 }}>
        {Logo}
        <div style={{ height: H * 0.035 }} />
        <QrCard size={q} delay={0} />
        {ScanLabel(32 * u)}
        <div style={{ height: H * 0.04 }} />
        <UrlBar width={W * 0.92} size={Math.min(60, (W * 0.92 - 140) / (30 * 0.6)) * u} delay={0} split />
        <div style={{ height: H * 0.05 }} />
        {Thanks(100 * u, 'center')}
      </AbsoluteFill>
    );
  } else {
    const q = H * 0.44;
    body = (
      <>
        <div style={{ position: 'absolute', left: W * 0.07, top: H * 0.08, display: 'flex', flexDirection: 'column', gap: 22 * u }}>
          {Logo}
          {Thanks(48 * u, 'left')}
        </div>
        <div style={{ position: 'absolute', left: W * 0.74 - q / 2, top: H * 0.08, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <QrCard size={q} delay={0} />
          {ScanLabel(20 * u)}
        </div>
        <div style={{ position: 'absolute', left: 0, right: 0, top: H * 0.78, display: 'flex', justifyContent: 'center' }}>
          <UrlBar width={W * 0.9} size={Math.min(60, (W * 0.9 - 110) / (chars * 0.6)) * u} delay={0} />
        </div>
      </>
    );
  }
  return (
    <Shot dur={FINAL_DUR} push={0.015}>
      <BgPurple />
      {body}
      <AbsoluteFill style={{ background: '#2E0044', opacity: intro }} />
    </Shot>
  );
};
