# Render report: T.O.P. commercial (human-led opener, 60 s)

Rendered with Remotion 4.0.549 (headless Chrome, H.264 CRF 16), 4 CPU cores, 22 min for all three.
Audio was then loudness-normalised to -16 LUFS (AAC 320 kb/s, 48 kHz); the video stream was copied unchanged.

| File | Resolution | FPS | Frames | Duration | Audio | Loudness | Size |
|---|---|---|---|---|---|---|---|
| TOP-Commercial-16x9.mp4 | 3840×2160 | 30 | 1920 | 64.0 s | AAC 48 kHz stereo | −16.0 LUFS, true peak −1.4 dBFS | 115 MB |
| TOP-Commercial-9x16.mp4 | 2160×3840 | 30 | 1920 | 64.0 s | AAC 48 kHz stereo | −16.0 LUFS, true peak −1.4 dBFS | 114 MB |
| TOP-Commercial-1x1.mp4  | 2160×2160 | 30 | 1920 | 64.0 s | AAC 48 kHz stereo | −16.0 LUFS, true peak −1.4 dBFS | 85 MB |

## This version: human-led opener
- **New opener (0–10.2 s, `src/opener/HumanOpener.tsx`):**
  - three scenes: atmosphere, human story montage, revelation
  - kinetic text for each narration line
  - logo revealed by light on "Welcome to Testimonies of Praise app", then a light sweep into the app
  - film grain, light leaks at the cuts, warm grade
  - original orchestral bed (strings and piano), riser and impact
  - The app's song enters with the logo.
- **FOOTAGE: placeholders.** Envato Elements was not reachable or licensed from the build
  environment, so the six footage slots (A1, B1–B4, C1) show labelled FOOTAGE PLACEHOLDER frames.
  See `stock-footage-checklist.md`. Licensed clips added to `public/assets/stock-footage/`
  replace them on the next render. The reusable `FootageClip` component handles source, start,
  speed, framing per format, grade and overlays.
- **NARRATION: partly recorded.** The opener's new lines are on screen only; see
  `voiceover-script.md`. The recorded lines "Every testimony carries a story" and "Welcome to
  Testimonies of Praise app" are used in the opener. The app section starts at 10.2 s, with its
  pauses shortened slightly (2.5 s in total) to keep the film at 60 s.
- **Not used:** GSAP, Three.js and Lottie are not installed. The opener uses Remotion's
  frame-based animation with CSS and SVG, which renders deterministically.

## Previous version
- Owner's first voiceover; QR code, search sequence and URL call-to-action ending (still in use).

## Earlier changes
- Real app screenshots on the phones (personal details removed); the app's own song as music.

## Checks performed
- ffprobe + full frame count: resolution, 30 fps, 1920 frames, 64.0 s for all three.
- Full decode with ffmpeg: no errors.
- blackdetect: no black frames. silencedetect: no silence.
- Loudness / true peak measured after normalisation (above).
- Visual review: stills of all 18 shots in all three formats, plus frames during the motion.
  Fixes made during review: headline overlapping phones in square/portrait, identical screens in
  the downloads line-up, badge overlapping the captions, logo clutter behind the opening headline.

## Known limitations
- My T.O.P., Downloads and Referrals screens are recreations; marked on screen.
- The song plays at low level under the voice; if it has vocals they may compete slightly.
- The search page is a generic Google-style page with no search-engine logo.
- Logo source is 600 px wide, so it is slightly soft in the 4K logo shots.
- Audio checked by measurement, not by listening.
