# T.O.P. 64-second commercial (Remotion)

A standalone video project, kept separate from the mobile app. Nothing in it is
imported by the app, and nothing in the app was changed to make it.

## Commands

```bash
cd promo-video
npm install
npm run studio          # preview and edit in Remotion Studio
npm run audio           # regenerate the original music + SFX (needs python3, numpy, scipy)
npm run preview         # half-size previews -> renders/previews/
npm run render          # 4K masters -> renders/TOP-Commercial-{16x9,9x16,1x1}.mp4
python3 scripts/make_subs.py   # SRT + VTT subtitles -> renders/
```

`scripts/render.sh` uses the pre-installed headless Chrome when it exists; elsewhere Remotion downloads its own.

## Structure

```
src/timeline.json      single source of truth: scene timings, narration, captions, SFX cues
src/Root.tsx           three compositions (1920x1080, 1080x1920, 1080x1080) rendered at --scale=2
src/Commercial.tsx     assembly: 18 shots with hard cuts, captions, footnote, audio
src/shots.tsx          the montage: 18 shots, each laid out for 16:9, 9:16 and 1:1
src/mg.tsx             motion-graphics kit: studio backgrounds, solid/outline kinetic headlines, slide-ins
src/ui/kit.tsx         brand tokens (from the app's theme.ts), icon, text animation, glass panel
src/ui/stage.tsx       burned-in captions (plus unused earlier backdrop pieces)
src/ui/phone.tsx       studio smartphone mock-up (front/back, 360-degree spin), status bar, tab bar
src/ui/screens.tsx     simplified recreations of the real app screens
scripts/make_audio.py  original synthesised music bed and sound effects
```

## Voiceover

The narration is the owner's ElevenLabs recording (`public/audio/voiceover.mp3`, voice "Brian",
58.6 s). The whole timeline in `src/timeline.json` (shot cuts, captions, kinetic text,
typing, SFX cues) is timed to it; see `renders/voiceover-script.md` for the transcript and timings.
The ending (QR code, search sequence, URL + QR hold) is in `src/finale.tsx`.

## Style

Modelled on a clean app-promo reference: fast montage (19 shots in 64 s, hard cuts),
alternating purple-gradient and light studio backgrounds (stripes, split, paper-cut waves,
wedges), front-facing phones that slide in and settle, three-phone line-ups, a 360-degree
turntable, and big uppercase headlines that mix solid, outline-only and gold words.
