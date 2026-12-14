# Render report: T.O.P. 60-second commercial

Rendered with Remotion 4.0.549 (headless Chrome, H.264 CRF 16, AAC 320 kb/s), 4 CPU cores, 26 min total for all three.

| File | Resolution | FPS | Frames | Duration | Video bitrate | Audio | Loudness | Size |
|---|---|---|---|---|---|---|---|---|
| TOP-Commercial-16x9.mp4 | 3840×2160 | 30 | 1800 | 60.0 s | 12.9 Mb/s | AAC 48 kHz stereo | −16.2 LUFS, peak −1.9 dBFS | 95 MB |
| TOP-Commercial-9x16.mp4 | 2160×3840 | 30 | 1800 | 60.0 s | 14.2 Mb/s | AAC 48 kHz stereo | −16.2 LUFS, peak −1.9 dBFS | 105 MB |
| TOP-Commercial-1x1.mp4  | 2160×2160 | 30 | 1800 | 60.0 s | 9.4 Mb/s  | AAC 48 kHz stereo | −16.2 LUFS, peak −1.9 dBFS | 70 MB |

## Checks performed
- ffprobe: resolution, frame rate, frame count (1800) and duration confirmed for all three.
- Full decode with ffmpeg: no errors in any file.
- blackdetect: no black frames in any file.
- silencedetect (preview): sound runs continuously; the only quiet stretch is the final music fade, which was then shortened to 0.8 s.
- Visual review: stills from all 9 scenes in all 3 formats, frames at every scene change, and full-resolution 4K crops. Layout fixes made during review: call-outs overlapping the phone, the square-format phone cropped at the right edge, the badge burst floating with nothing in it, and the intro chip colliding with the title.
- Subtitles: burned in, plus SRT/VTT side-car files built from the same timeline data.

## Known limitations
- **No voiceover**: placeholder only (no TTS credentials). See voiceover-script.md.
- App screens are simplified recreations, not captures; marked on screen with "App screens simplified for illustration".
- Logo source is 600 px wide, so it is slightly soft when upscaled in the 4K logo reveals.
- No motion blur (cost at 4K); motion is eased to stay smooth without it.
- Audio was checked by measurement (loudness, peaks, silence), not by listening.
