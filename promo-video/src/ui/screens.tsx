/**
 * Simplified recreations of real app screens. Labels, colours, tabs and layout
 * come from the app source (src/screens/*, src/constants/theme.ts). Content
 * titles are shown as neutral placeholder bars: no invented testimonies, names,
 * statistics or broadcasts.
 */
import React from 'react';
import { Img, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { C, GOLD_GRAD, Icon, clamp, ease } from './kit';
import { AppHeader, Art, Skel, TabBar, Tap } from './phone';

const Body: React.FC<{ children: React.ReactNode; top?: number }> = ({ children, top = 112 }) => (
  <div style={{ position: 'absolute', top, left: 0, right: 0, bottom: 84, overflow: 'hidden' }}>{children}</div>
);

const PlayBadge: React.FC<{ size?: number }> = ({ size = 46 }) => (
  <div style={{ width: size, height: size, borderRadius: size / 2, background: 'rgba(18,0,28,0.55)', border: '1.5px solid rgba(255,255,255,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
    <Icon name="play" size={size * 0.45} color="#fff" style={{ marginLeft: size * 0.06 }} />
  </div>
);

// ---------------------------------------------------------------- Testimonies
export const TestimoniesScreen: React.FC = () => {
  const f = useCurrentFrame();
  const scroll = interpolate(f, [20, 70], [0, -150], { ...clamp, easing: ease });
  const press = interpolate(f, [66, 72, 80], [1, 0.96, 1], clamp);
  const sheet = interpolate(f, [118, 140], [0, 1], { ...clamp, easing: ease });
  return (
    <div style={{ position: 'absolute', inset: 0, background: C.bg }}>
      <AppHeader title="Testimonies" />
      <Body>
        <div style={{ transform: `translateY(${scroll}px)`, padding: '8px 16px', display: 'flex', flexDirection: 'column', gap: 14 }}>
          {/* Read testimonies entry, as in TestimoniesScreen.tsx */}
          <div style={{ borderRadius: 18, padding: 16, background: `linear-gradient(135deg, ${C.primaryLight}, ${C.primary})`, display: 'flex', alignItems: 'center', gap: 14 }}>
            <div style={{ width: 46, height: 46, borderRadius: 14, background: GOLD_GRAD, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="document-text-outline" size={24} color={C.onGold} />
            </div>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 17, fontWeight: 800 }}>Read testimonies</div>
              <div style={{ fontSize: 13, color: C.muted, marginTop: 3 }}>Read stories of God’s faithfulness</div>
            </div>
          </div>
          {[0, 1, 2, 3].map((i) => (
            <div key={i} style={{ borderRadius: 18, background: C.card, overflow: 'hidden', border: `1px solid ${C.border}`, transform: i === 1 ? `scale(${press})` : undefined }}>
              <Art seed={i} style={{ height: 178, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <PlayBadge />
                <div style={{ position: 'absolute', right: 10, bottom: 10, fontSize: 11, fontWeight: 700, padding: '3px 8px', borderRadius: 8, background: 'rgba(0,0,0,0.55)' }}>VIDEO</div>
              </Art>
              <div style={{ padding: 14, display: 'flex', gap: 12, alignItems: 'center' }}>
                <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <Skel w="82%" h={12} o={0.32} />
                  <Skel w="46%" h={9} />
                </div>
                <Icon name="download-outline" size={22} color={C.gold} />
              </div>
            </div>
          ))}
        </div>
        <Tap at={72} x={195} y={300} />
      </Body>
      {/* Share your testimony call-out (ShareTestimonyScreen) */}
      <div style={{ position: 'absolute', left: 16, right: 16, bottom: 100, transform: `translateY(${(1 - sheet) * 140}px)`, opacity: sheet, borderRadius: 20, padding: 16, background: C.surfaceRaised, border: `1px solid ${C.border}`, boxShadow: '0 -10px 40px rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', gap: 12 }}>
        <div style={{ width: 42, height: 42, borderRadius: 21, background: GOLD_GRAD, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="heart" size={20} color={C.onGold} />
        </div>
        <div style={{ flex: 1, fontSize: 16, fontWeight: 800 }}>Share Your Testimony</div>
        <Icon name="send" size={20} color={C.gold} />
      </div>
      <Tap at={135} x={195} y={720} />
      <TabBar active="Testimonies" />
    </div>
  );
};

// ---------------------------------------------------------------- Live
export const LiveScreen: React.FC = () => {
  const f = useCurrentFrame();
  const pulse = 0.6 + 0.4 * Math.abs(Math.sin(f / 9));
  const chatIn = (i: number) => interpolate(f, [70 + i * 22, 84 + i * 22], [0, 1], { ...clamp, easing: ease });
  return (
    <div style={{ position: 'absolute', inset: 0, background: C.bg }}>
      <AppHeader title="Live" />
      <Body>
        <div style={{ padding: '4px 0' }}>
          {/* player */}
          <Art seed={1} style={{ height: 222, margin: '0 0 0 0' }}>
            {/* abstract stage lights, not a real broadcast */}
            {[0, 1, 2, 3, 4].map((i) => (
              <div
                key={i}
                style={{
                  position: 'absolute',
                  left: 40 + i * 75,
                  top: -40,
                  width: 60,
                  height: 300,
                  transformOrigin: 'top center',
                  transform: `rotate(${Math.sin(f / 30 + i) * 14}deg)`,
                  background: 'linear-gradient(180deg, rgba(255,224,138,0.35), rgba(255,224,138,0))',
                }}
              />
            ))}
            <div style={{ position: 'absolute', left: 12, top: 12, display: 'flex', alignItems: 'center', gap: 6, padding: '5px 10px', borderRadius: 8, background: C.live, fontSize: 12, fontWeight: 800 }}>
              <div style={{ width: 8, height: 8, borderRadius: 4, background: '#fff', opacity: pulse }} />
              LIVE NOW
            </div>
            <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 4, background: 'rgba(255,255,255,0.2)' }}>
              <div style={{ width: '100%', height: '100%', background: C.live }} />
            </div>
          </Art>
          <div style={{ padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: 8 }}>
            <Skel w="70%" h={14} o={0.34} />
            <Skel w="40%" h={10} />
          </div>
          {/* live chat (LiveChat.tsx) */}
          <div style={{ margin: '6px 16px', borderRadius: 18, background: C.surface, border: `1px solid ${C.border}`, padding: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 15, fontWeight: 800, marginBottom: 12 }}>
              <Icon name="chatbubbles-outline" size={18} color={C.gold} /> Live chat
            </div>
            {[0, 1, 2, 3].map((i) => (
              <div key={i} style={{ display: 'flex', gap: 10, alignItems: 'center', marginBottom: 12, opacity: chatIn(i), transform: `translateY(${(1 - chatIn(i)) * 12}px)` }}>
                <div style={{ width: 30, height: 30, borderRadius: 15, background: [C.primaryLight, C.goldDeep, C.primary, '#5a3a7a'][i] }} />
                <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <Skel w={70 + i * 9} h={8} o={0.3} />
                  <Skel w={`${80 - i * 12}%`} h={8} />
                </div>
              </div>
            ))}
            <div style={{ marginTop: 4, height: 42, borderRadius: 21, background: C.surfaceRaised, border: `1px solid ${C.border}`, display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 8px 0 16px' }}>
              <span style={{ fontSize: 13, color: C.subtle }}>Say something…</span>
              <div style={{ width: 30, height: 30, borderRadius: 15, background: GOLD_GRAD, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="send" size={15} color={C.onGold} />
              </div>
            </div>
          </div>
        </div>
        <Tap at={66} x={355} y={556} />
      </Body>
      <TabBar active="Live" />
    </div>
  );
};

// ---------------------------------------------------------------- Listen
export const ListenScreen: React.FC = () => {
  const f = useCurrentFrame();
  const playing = f > 60;
  return (
    <div style={{ position: 'absolute', inset: 0, background: C.bg }}>
      <AppHeader title="Listen" />
      <Body>
        <div style={{ padding: '6px 16px', display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* TOP RADIO card (ListenScreen.tsx) */}
          <div style={{ borderRadius: 22, padding: 18, background: `linear-gradient(150deg, ${C.primaryLight}, ${C.primary} 55%, ${C.primaryDark})`, border: `1px solid rgba(255,224,138,0.25)` }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '4px 10px', borderRadius: 8, background: 'rgba(255,59,78,0.9)', fontSize: 11, fontWeight: 800 }}>
                <div style={{ width: 7, height: 7, borderRadius: 4, background: '#fff' }} /> ON AIR
              </div>
              <Icon name="radio" size={22} color={C.gold} />
            </div>
            <div style={{ fontSize: 13, fontWeight: 800, letterSpacing: 2, color: C.gold, marginTop: 16 }}>TOP RADIO</div>
            {/* equaliser */}
            <div style={{ display: 'flex', alignItems: 'flex-end', gap: 4, height: 54, marginTop: 14 }}>
              {new Array(28).fill(0).map((_, i) => {
                const hh = playing ? 8 + Math.abs(Math.sin(f / 5 + i * 0.7) * Math.cos(f / 11 + i)) * 46 : 6;
                return <div key={i} style={{ flex: 1, height: hh, borderRadius: 2, background: i % 3 ? 'rgba(255,224,138,0.85)' : 'rgba(255,255,255,0.7)' }} />;
              })}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginTop: 16 }}>
              <div style={{ width: 56, height: 56, borderRadius: 28, background: GOLD_GRAD, display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 6px 18px rgba(245,197,66,0.35)' }}>
                <Icon name={playing ? 'pause' : 'play'} size={26} color={C.onGold} style={{ marginLeft: playing ? 0 : 3 }} />
              </div>
              <span style={{ fontSize: 13, color: C.muted }}>Keeps playing in the background</span>
            </div>
          </div>
          <div>
            <div style={{ fontSize: 19, fontWeight: 800 }}>Audio testimonies</div>
            <div style={{ fontSize: 13, color: C.subtle, marginTop: 4 }}>Listen any time, on demand.</div>
          </div>
          {[0, 1, 2].map((i) => (
            <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: 12, borderRadius: 16, background: C.card, border: `1px solid ${C.border}` }}>
              <Art seed={i + 2} style={{ width: 54, height: 54, borderRadius: 12, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="headset" size={22} color="rgba(255,255,255,0.85)" />
              </Art>
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 7 }}>
                <span style={{ fontSize: 11, fontWeight: 700, color: C.gold }}>Audio testimony</span>
                <Skel w={`${75 - i * 10}%`} h={10} o={0.3} />
              </div>
              <Icon name="play-circle" size={30} color={C.gold} />
            </div>
          ))}
        </div>
        <Tap at={60} x={44} y={255} />
      </Body>
      {/* mini player (src/audio/MiniPlayer.tsx) */}
      <div style={{ position: 'absolute', left: 10, right: 10, bottom: 92, height: 58, borderRadius: 16, background: C.surfaceRaised, border: `1px solid ${C.border}`, display: 'flex', alignItems: 'center', gap: 10, padding: '0 12px', opacity: playing ? 1 : 0 }}>
        <div style={{ width: 38, height: 38, borderRadius: 10, background: GOLD_GRAD, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="radio" size={20} color={C.onGold} />
        </div>
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 13, fontWeight: 800 }}>TOP Radio</div>
          <div style={{ fontSize: 11, color: C.subtle }}>Playing</div>
        </div>
        <Icon name="pause" size={22} color={C.text} />
      </div>
      <TabBar active="Listen" />
    </div>
  );
};

// ---------------------------------------------------------------- Praxiom AI
const PROMPT = 'Recommend something';
export const AssistantScreen: React.FC = () => {
  const f = useCurrentFrame();
  const typed = Math.floor(interpolate(f, [62, 108], [0, PROMPT.length], clamp));
  const sent = f >= 126;
  const answer = interpolate(f, [140, 190], [0, 1], clamp);
  const chips = ['Find a testimony', 'Recommend something', 'What is new this week?', 'Where can I watch live?'];
  return (
    <div style={{ position: 'absolute', inset: 0, background: C.bg }}>
      <AppHeader title="Praxiom" right={<Icon name="time-outline" size={22} color={C.text} />} />
      <Body>
        {!sent ? (
          <div style={{ padding: '30px 20px', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <div style={{ width: 84, height: 84, borderRadius: 42, background: GOLD_GRAD, display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: `0 0 ${30 + 10 * Math.sin(f / 8)}px rgba(245,197,66,0.5)` }}>
              <Icon name="sparkles" size={40} color={C.onGold} />
            </div>
            <div style={{ fontSize: 24, fontWeight: 800, marginTop: 22, textAlign: 'center' }}>How can I help you today?</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 26, justifyContent: 'center' }}>
              {chips.map((c, i) => {
                const pick = c === PROMPT && f > 56;
                return (
                  <div key={c} style={{ padding: '10px 14px', borderRadius: 20, fontSize: 14, fontWeight: 600, background: pick ? 'rgba(245,197,66,0.18)' : C.surfaceRaised, border: `1px solid ${pick ? C.gold : C.border}`, color: pick ? C.gold : C.text, opacity: interpolate(f, [8 + i * 5, 20 + i * 5], [0, 1], clamp) }}>
                    {c}
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div style={{ padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ alignSelf: 'flex-end', maxWidth: '75%', padding: '12px 16px', borderRadius: 18, borderBottomRightRadius: 6, background: GOLD_GRAD, color: C.onGold, fontSize: 15, fontWeight: 700 }}>{PROMPT}</div>
            <div style={{ display: 'flex', gap: 10 }}>
              <div style={{ width: 32, height: 32, borderRadius: 16, background: GOLD_GRAD, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <Icon name="sparkles" size={16} color={C.onGold} />
              </div>
              <div style={{ flex: 1, padding: 14, borderRadius: 18, borderTopLeftRadius: 6, background: C.surfaceRaised, border: `1px solid ${C.border}`, display: 'flex', flexDirection: 'column', gap: 9 }}>
                {[92, 84, 60].map((w, i) => (
                  <Skel key={i} w={`${w * Math.min(1, Math.max(0, answer * 3 - i))}%`} h={10} o={0.28} />
                ))}
              </div>
            </div>
            {/* "Found in Testimonies of Praise" result cards */}
            <div style={{ opacity: interpolate(f, [170, 190], [0, 1], clamp), marginLeft: 42 }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: C.gold, marginBottom: 8 }}>Found in Testimonies of Praise</div>
              {[0, 1].map((i) => (
                <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: 10, borderRadius: 14, background: C.card, border: `1px solid ${C.border}`, marginBottom: 8 }}>
                  <Art seed={i + 1} style={{ width: 64, height: 40, borderRadius: 8 }} />
                  <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <Skel w="80%" h={9} o={0.3} />
                    <Skel w="45%" h={7} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </Body>
      {/* composer */}
      <div style={{ position: 'absolute', left: 12, right: 12, bottom: 96, height: 50, borderRadius: 25, background: C.surfaceRaised, border: `1px solid ${C.border}`, display: 'flex', alignItems: 'center', padding: '0 6px 0 18px', gap: 8 }}>
        <span style={{ flex: 1, fontSize: 15, color: typed && !sent ? C.text : C.subtle }}>
          {!sent && typed ? PROMPT.slice(0, typed) : 'Ask me anything'}
          {!sent && typed > 0 && f % 20 < 10 ? '|' : ''}
        </span>
        <Icon name="mic" size={20} color={C.subtle} />
        <div style={{ width: 38, height: 38, borderRadius: 19, background: GOLD_GRAD, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="send" size={17} color={C.onGold} />
        </div>
      </div>
      <Tap at={60} x={195} y={410} />
      <Tap at={126} x={350} y={630} />
      <TabBar active="Assistant" />
    </div>
  );
};

// ---------------------------------------------------------------- My T.O.P. + Downloads
export const MyTopScreen: React.FC = () => {
  const f = useCurrentFrame();
  const toDownloads = interpolate(f, [100, 118], [0, 1], { ...clamp, easing: ease });
  const saved = f >= 60;
  const heart = interpolate(f, [60, 66, 74], [1, 1.35, 1], clamp);
  const prog = interpolate(f, [128, 190], [0, 1], clamp);
  return (
    <div style={{ position: 'absolute', inset: 0, background: C.bg, overflow: 'hidden' }}>
      <div style={{ position: 'absolute', inset: 0, transform: `translateX(${-toDownloads * 100}%)` }}>
        <AppHeader title="My T.O.P." />
        <Body>
          <div style={{ display: 'flex', gap: 8, padding: '6px 16px 14px' }}>
            {['Saved', 'Collections', 'History'].map((t, i) => (
              <div key={t} style={{ padding: '8px 16px', borderRadius: 18, fontSize: 14, fontWeight: 700, background: i === 0 ? GOLD_GRAD : C.surfaceRaised, color: i === 0 ? C.onGold : C.muted, border: i === 0 ? 'none' : `1px solid ${C.border}` }}>{t}</div>
            ))}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, padding: '0 16px' }}>
            {[0, 1, 2, 3].map((i) => (
              <div key={i} style={{ borderRadius: 16, overflow: 'hidden', background: C.card, border: `1px solid ${C.border}`, opacity: i === 0 ? (saved ? 1 : 0.0) : 1, transform: i === 0 ? `scale(${saved ? interpolate(f, [60, 72], [0.8, 1], clamp) : 0.8})` : undefined }}>
                <Art seed={i + 3} style={{ height: 112, display: 'flex', alignItems: 'flex-start', justifyContent: 'flex-end', padding: 8 }}>
                  <Icon name="heart" size={20} color={C.gold} style={{ transform: i === 0 ? `scale(${heart})` : undefined }} />
                </Art>
                <div style={{ padding: 10, display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <Skel w="85%" h={9} o={0.3} />
                  <Skel w="50%" h={7} />
                </div>
              </div>
            ))}
          </div>
        </Body>
        <Tap at={60} x={290} y={250} />
        <TabBar active="Home" />
      </div>
      <div style={{ position: 'absolute', inset: 0, transform: `translateX(${(1 - toDownloads) * 100}%)`, background: C.bg }}>
        <AppHeader title="Downloads" right={<Icon name="cloud-download-outline" size={22} color={C.text} />} />
        <Body>
          <div style={{ padding: '6px 16px', display: 'flex', flexDirection: 'column', gap: 12 }}>
            {[0, 1, 2].map((i) => {
              const p = i === 0 ? prog : 1;
              return (
                <div key={i} style={{ display: 'flex', gap: 12, alignItems: 'center', padding: 10, borderRadius: 16, background: C.card, border: `1px solid ${C.border}` }}>
                  <Art seed={i} style={{ width: 96, height: 60, borderRadius: 10 }} />
                  <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <Skel w="85%" h={10} o={0.3} />
                    <div style={{ height: 6, borderRadius: 3, background: C.surfaceRaised, overflow: 'hidden' }}>
                      <div style={{ width: `${p * 100}%`, height: '100%', background: p >= 1 ? C.success : GOLD_GRAD }} />
                    </div>
                    <span style={{ fontSize: 11, fontWeight: 700, color: p >= 1 ? C.success : C.gold }}>{p >= 1 ? 'Available offline' : `Downloading ${Math.round(p * 100)}%`}</span>
                  </div>
                  <Icon name={p >= 1 ? 'checkmark-circle' : 'download'} size={22} color={p >= 1 ? C.success : C.gold} />
                </div>
              );
            })}
          </div>
        </Body>
        <TabBar active="Downloads" />
      </div>
    </div>
  );
};

// ---------------------------------------------------------------- Referrals
export const ReferralScreen: React.FC = () => {
  const f = useCurrentFrame();
  const copied = f >= 66 && f < 110;
  const unlock = interpolate(f, [150, 168], [0, 1], { ...clamp, easing: ease });
  return (
    <div style={{ position: 'absolute', inset: 0, background: C.bg }}>
      <AppHeader title="Invite friends" right={<Icon name="share-social" size={22} color={C.text} />} />
      <Body>
        <div style={{ padding: '6px 16px', display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ borderRadius: 22, padding: 20, background: `linear-gradient(150deg, ${C.primaryLight}, ${C.primary} 60%, ${C.primaryDark})`, border: '1px solid rgba(255,224,138,0.3)' }}>
            <div style={{ fontSize: 12, fontWeight: 800, letterSpacing: 1.6, color: C.gold }}>YOUR INVITATION CODE</div>
            {/* TOP-7K9M2QX is the app's own example code (ReferralCodeEntry placeholder) */}
            <div style={{ fontSize: 34, fontWeight: 800, letterSpacing: 2, marginTop: 10 }}>TOP-7K9M2QX</div>
            <div style={{ display: 'flex', gap: 10, marginTop: 16 }}>
              <div style={{ flex: 1, height: 44, borderRadius: 22, background: GOLD_GRAD, color: C.onGold, fontWeight: 800, fontSize: 15, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
                <Icon name={copied ? 'checkmark-circle' : 'copy-outline'} size={18} color={C.onGold} />
                {copied ? 'Copied' : 'Copy code'}
              </div>
              <div style={{ flex: 1, height: 44, borderRadius: 22, border: `1.5px solid ${C.gold}`, color: C.gold, fontWeight: 800, fontSize: 15, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>Copy link</div>
            </div>
          </div>
          <div style={{ borderRadius: 18, padding: 16, background: C.card, border: `1px solid ${C.border}` }}>
            <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: 1.4, color: C.subtle }}>NEXT ACHIEVEMENT</div>
            <div style={{ height: 8, borderRadius: 4, background: C.surfaceRaised, marginTop: 12, overflow: 'hidden' }}>
              <div style={{ width: `${interpolate(f, [100, 150], [55, 100], clamp)}%`, height: '100%', background: GOLD_GRAD }} />
            </div>
          </div>
          <div style={{ fontSize: 19, fontWeight: 800 }}>Achievements</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12 }}>
            {['ribbon', 'star', 'medal', 'trophy'].map((ic, i) => {
              const on = i < 1 || (i === 1 && unlock > 0.5);
              const s = i === 1 ? 1 + Math.sin(unlock * Math.PI) * 0.25 : 1;
              return (
                <div key={ic} style={{ display: 'flex', justifyContent: 'center' }}>
                  <div
                    style={{
                      width: 64,
                      height: 64,
                      borderRadius: 32,
                      transform: `scale(${s})`,
                      background: on ? GOLD_GRAD : C.surface,
                      border: on ? 'none' : `1.5px solid ${C.border}`,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      boxShadow: on ? '0 0 22px rgba(245,197,66,0.45)' : 'none',
                      position: 'relative',
                    }}
                  >
                    <Icon name={ic} size={28} color={on ? C.onGold : C.subtle} />
                    {!on && (
                      <div style={{ position: 'absolute', right: -2, bottom: -2, width: 22, height: 22, borderRadius: 11, background: C.surfaceRaised, border: `1px solid ${C.border}`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <Icon name="lock-closed" size={11} color={C.muted} />
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
        <Tap at={66} x={110} y={155} />
      </Body>
      <TabBar active="Home" />
    </div>
  );
};

// ---------------------------------------------------------------- Splash + Welcome
export const SplashScreen: React.FC<{ grow?: [number, number] }> = ({ grow }) => {
  const f = useCurrentFrame();
  const s = grow ? interpolate(f, grow, [0.35, 1], { ...clamp, easing: ease }) : 1;
  return (
    <div style={{ position: 'absolute', inset: 0, background: `linear-gradient(180deg, ${C.primary}, ${C.primaryDark} 60%, #1a0026)`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <Img src={staticFile('logo.webp')} style={{ width: 300, transform: `scale(${s})` }} />
    </div>
  );
};

/** WelcomeScreen.tsx: logo, title, sign-in options. */
export const WelcomeScreen: React.FC = () => (
  <div style={{ position: 'absolute', inset: 0, background: `linear-gradient(180deg, ${C.primary}, ${C.bg} 70%)`, display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '120px 26px 0' }}>
    <Img src={staticFile('logo.webp')} style={{ width: 250 }} />
    <div style={{ fontSize: 26, fontWeight: 800, textAlign: 'center', marginTop: 28, lineHeight: 1.2 }}>Welcome to Testimonies of Praise</div>
    <div style={{ flex: 1 }} />
    <div style={{ width: '100%', height: 54, borderRadius: 27, background: GOLD_GRAD, color: C.onGold, fontWeight: 800, fontSize: 16, display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 12 }}>Continue with KingsChat</div>
    <div style={{ width: '100%', height: 54, borderRadius: 27, border: `1.5px solid ${C.gold}`, color: C.gold, fontWeight: 800, fontSize: 16, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>Sign in with email</div>
    <div style={{ fontSize: 13, color: C.muted, margin: '18px 0 60px' }}>
      Already have an account? <span style={{ color: C.gold, fontWeight: 700 }}>Sign in</span>
    </div>
  </div>
);
