# Render report: T.O.P. 60-second commercial (motion-graphics cut, real app screens)

Rendered with Remotion 4.0.549 (headless Chrome, H.264 CRF 16), 4 CPU cores, 18 min for all three.
Audio was then re-encoded 1.5 dB quieter (AAC 320 kb/s, 48 kHz); the video stream was copied unchanged.
The source volumes in `src/Commercial.tsx` were lowered to match, so re-renders come out at the same level.

| File | Resolution | FPS | Frames | Duration | Video bitrate | Audio | Loudness | Size |
|---|---|---|---|---|---|---|---|---|
| TOP-Commercial-16x9.mp4 | 3840×2160 | 30 | 1800 | 60.0 s | 14.3 Mb/s | AAC 48 kHz stereo | −18.0 LUFS, true peak −1.8 dBFS | 105 MB |
| TOP-Commercial-9x16.mp4 | 2160×3840 | 30 | 1800 | 60.0 s | 13.9 Mb/s | AAC 48 kHz stereo | −18.0 LUFS, true peak −1.8 dBFS | 102 MB |
| TOP-Commercial-1x1.mp4  | 2160×2160 | 30 | 1800 | 60.0 s | 9.9 Mb/s  | AAC 48 kHz stereo | −18.0 LUFS, true peak −1.8 dBFS | 74 MB |

## Style
Rebuilt to follow the requested reference promo: 18 shots with hard cuts; purple-gradient and
light studio backgrounds (stripes, split, paper-cut waves, wedges); front-facing phones that slide
in and settle; three-phone line-ups; a 360-degree turntable; stacked solid / outline / gold
uppercase headlines built word by word.

## This version
- Phones now show the owner's real app screenshots (Home, Testimonies, Watch Live, Listen, Menu,
  Praxiom, Welcome), with personal details removed (see asset-inventory.md).
- Music is the app's own song (`assets/audio/tutorial-bed.mp3`, first 60 s) instead of the
  synthesised bed. Sound effects are unchanged.
- "Illustrative screens" footnote now shows only on the My T.O.P., Downloads and Referrals shots,
  which are still recreations (no screenshots of those screens were supplied).

## Checks performed
- ffprobe + full frame count: resolution, 30 fps, 1800 frames, 60.0 s for all three.
- Full decode with ffmpeg: no errors.
- blackdetect: no black frames. silencedetect: no silence.
- Loudness / true peak measured after the audio fix (above).
- Visual review: stills of all 18 shots in all three formats, plus frames during the motion.
  Fixes made during review: headline overlapping phones in square/portrait, identical screens in
  the downloads line-up, badge overlapping the captions, logo clutter behind the opening headline.

## Known limitations
- **No voiceover**: placeholder only (no ElevenLabs key in this session). See voiceover-script.md.
- My T.O.P., Downloads and Referrals screens are recreations; marked on screen.
- The song may contain vocals; if a voiceover is added, check it does not clash.
- Logo source is 600 px wide, so it is slightly soft in the 4K logo shots.
- Audio checked by measurement, not by listening.
