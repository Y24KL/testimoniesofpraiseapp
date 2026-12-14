# Render report: T.O.P. commercial (voiceover cut, 64 s)

Rendered with Remotion 4.0.549 (headless Chrome, H.264 CRF 16), 4 CPU cores, 22 min for all three.
Audio was then loudness-normalised to -16 LUFS (AAC 320 kb/s, 48 kHz); the video stream was copied unchanged.

| File | Resolution | FPS | Frames | Duration | Audio | Loudness | Size |
|---|---|---|---|---|---|---|---|
| TOP-Commercial-16x9.mp4 | 3840×2160 | 30 | 1920 | 64.0 s | AAC 48 kHz stereo | −16.0 LUFS, true peak −1.4 dBFS | 115 MB |
| TOP-Commercial-9x16.mp4 | 2160×3840 | 30 | 1920 | 64.0 s | AAC 48 kHz stereo | −16.0 LUFS, true peak −1.4 dBFS | 114 MB |
| TOP-Commercial-1x1.mp4  | 2160×2160 | 30 | 1920 | 64.0 s | AAC 48 kHz stereo | −16.0 LUFS, true peak −1.4 dBFS | 85 MB |

## This version
- The owner's ElevenLabs voiceover drives the whole cut: shot cuts, captions and kinetic
  headlines follow its phrases (see voiceover-script.md).
- New ending: QR code scene (44.9 s), search sequence typing www.testimoniesofpraiseapp.com/#/download
  in time with the voice (50.3 s), then URL + QR held on screen (56.8–64 s). The QR code was decoded and
  opens the app's LoveWorld App Store page.
- Extra sound design: keystrokes per typed character, mouse clicks, Enter, word pops, scan beep, risers.
- Length is 64 s (was 60 s) so the QR code and URL stay up long enough to scan and read.

## Style
Rebuilt to follow the requested reference promo: 18 shots with hard cuts; purple-gradient and
light studio backgrounds (stripes, split, paper-cut waves, wedges); front-facing phones that slide
in and settle; three-phone line-ups; a 360-degree turntable; stacked solid / outline / gold
uppercase headlines built word by word.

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
