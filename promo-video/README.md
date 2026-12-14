# T.O.P. 60-second commercial (Remotion)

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
src/Commercial.tsx     assembly: backdrop, scenes, cross-dissolves, light sweeps, captions, audio
src/scenes/scenes.tsx  nine scenes; scenes 3-8 share one Feature layout with per-format compositions
src/ui/kit.tsx         brand tokens (from the app's theme.ts), icon, text animation, glass panel
src/ui/stage.tsx       continuous backdrop, gold dust, light sweep, burned-in captions
src/ui/phone.tsx       3D smartphone, status bar, app tab bar, header, tap ripple
src/ui/screens.tsx     simplified recreations of the real app screens
scripts/make_audio.py  original synthesised music bed and sound effects
```

## Voiceover

The narration is a **placeholder**: see `renders/voiceover-script.md` for the script and
how to drop in a recording (`public/audio/voiceover.wav` + `HAS_VOICEOVER = true`).
