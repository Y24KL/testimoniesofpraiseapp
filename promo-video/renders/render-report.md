# Render report: T.O.P. commercial (cinematic opener, 60 s)

Rendered with Remotion 4.0.549 (headless Chrome, H.264 CRF 16), 4 CPU cores, 22 min for all three.
Audio was then loudness-normalised to -16 LUFS (AAC 320 kb/s, 48 kHz); the video stream was copied unchanged.

| File | Resolution | FPS | Frames | Duration | Audio | Loudness | Size |
|---|---|---|---|---|---|---|---|
| TOP-Commercial-16x9.mp4 | 3840×2160 | 30 | 1920 | 64.0 s | AAC 48 kHz stereo | −16.0 LUFS, true peak −1.4 dBFS | 115 MB |
| TOP-Commercial-9x16.mp4 | 2160×3840 | 30 | 1920 | 64.0 s | AAC 48 kHz stereo | −16.0 LUFS, true peak −1.4 dBFS | 114 MB |
| TOP-Commercial-1x1.mp4  | 2160×2160 | 30 | 1920 | 64.0 s | AAC 48 kHz stereo | −16.0 LUFS, true peak −1.4 dBFS | 85 MB |

## This version
- New voiceover (second ElevenLabs take, 55.6 s), placed 1.0 s in; the whole cut is retimed to it.
  Length back to 60 s.
- Cinematic opener (0-7.9 s, `src/opener/`): dark atmospheric space, volumetric light, 3D golden
  dust with depth of field, kinetic type for the two opening lines, energy trails converging,
  logo revealed by light on "Welcome", lens streak and shockwave, light-sweep hand-over.
  Own sound design: sub-bass drone, orchestral riser, shimmer, reveal impact, sweep.
  Built with Remotion + CSS/SVG (GSAP, Three.js and Lottie are not installed and were not needed).
- Sound effects about half as loud as before. "EXPERIENCE" on the logo card is now solid white.
- Scene transitions and calmer motion from the previous version are kept.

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
