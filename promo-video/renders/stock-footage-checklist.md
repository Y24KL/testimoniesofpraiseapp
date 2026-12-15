# Stock footage acquisition checklist (opener, 0–10 s)

**Status: NOT ACQUIRED.** Envato Elements needs a paid subscription login, and the build
environment cannot reach it, so no footage was downloaded. The current renders show clearly
labelled **FOOTAGE PLACEHOLDER** frames in these six slots. They are not final footage.

## How to add a clip

1. Download the clip from Envato Elements with your subscription. Register the licence for this
   project ("Testimonies of Praise commercial"). Use the full-resolution download, not a watermarked preview.
2. Save it under exactly the file name below (MP4, H.264, 4K or 1080p, 25–60 fps).
3. Re-render: `cd promo-video && npm run render`. The render script picks up every clip present
   and replaces its placeholder automatically (`scripts/check_footage.py`).
4. Fine-tune in `src/opener/footage.ts` if needed:
   - `from`: start point in seconds
   - `rate`: speed (0.6–0.8 for slow motion from 50/60 fps sources)
   - `focus`: framing for each format
   - `grade`: colour

## Clips

| Slot | On screen | Length used | File (in `promo-video/public/`) | Envato Elements search |
|---|---|---|---|---|
| A1 | 0.0–3.0 s, wide: large congregation worshipping, hands raised, warm stage light, slow camera move | 3.2 s | `assets/stock-footage/scene1-atmosphere/A1-congregation-hands-raised.mp4` | [african church worship cinematic](https://elements.envato.com/stock-video/african+church+worship+cinematic) · [congregation hands raised](https://elements.envato.com/stock-video/congregation+worshipping+hands+raised) |
| B1 | 3.0–3.77 s, close-up: woman worshipping, eyes closed | 0.9 s | `assets/stock-footage/scene2-human-story/B1-woman-worshipping-eyes-closed.mp4` | [woman praying close up cinematic](https://elements.envato.com/stock-video/woman+praying+close+up+cinematic) · [emotional christian worship](https://elements.envato.com/stock-video/emotional+christian+worship) |
| B2 | 3.77–4.5 s, medium: people praying together | 0.9 s | `assets/stock-footage/scene2-human-story/B2-people-praying-together.mp4` | [hands lifted in prayer](https://elements.envato.com/stock-video/hands+lifted+in+prayer) · [international church worship](https://elements.envato.com/stock-video/international+church+worship) |
| B3 | 4.5–5.27 s, close-up: joyful person expressing gratitude | 0.9 s | `assets/stock-footage/scene2-human-story/B3-joyful-gratitude.mp4` | [joyful woman praising god](https://elements.envato.com/stock-video/joyful+woman+praising+god) · [people celebrating testimony](https://elements.envato.com/stock-video/people+celebrating+testimony) |
| B4 | 5.27–6.0 s, wide: congregation singing / people embracing | 0.9 s | `assets/stock-footage/scene2-human-story/B4-congregation-singing.mp4` | [church congregation singing](https://elements.envato.com/stock-video/church+congregation+singing) · [christian worship concert cinematic](https://elements.envato.com/stock-video/christian+worship+concert+cinematic) |
| C1 | 6.0–8.3 s, hands lifted against warm backlight, calm, room for text in the centre | 2.5 s | `assets/stock-footage/scene3-revelation/C1-hands-lifted-light.mp4` | [christian thanksgiving worship](https://elements.envato.com/stock-video/christian+thanksgiving+worship) · [hands lifted in prayer](https://elements.envato.com/stock-video/hands+lifted+in+prayer) |

Optional alternates if a slot needs replacing: "pastor preaching congregation", "Christian
worship concert cinematic".

The search links follow Envato's usual URL pattern. If one doesn't open, paste the search words
into the Elements search box.

## Selection notes (from the creative brief)

- **Footage quality:**
  - Prefer real 4K video with natural skin tones, genuine expressions and cinematic light.
  - Leave clear space in the centre or lower third for text.
- **Coherence:**
  - Pick clips with similar warm stage lighting so the montage feels like one event.
  - Vary the framing (wide, close, medium, close, wide); avoid four near-identical worship shots.
- **Framing for vertical and square:** for B1 and B3 (close-ups), check that the face stays in frame. Adjust `focus.port` and `focus.square` in `footage.ts` if needed.
- **Avoid:** watermarked previews, exaggerated or staged-looking expressions, and visible logos or brands.
- **Grading:** a light grade is already applied (slight contrast, warm highlights, purple only in the deep corners). Skin tones are not tinted.
