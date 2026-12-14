# Asset inventory

## Taken from the app repository (unchanged)

| Asset | Source | Used in |
|---|---|---|
| Official logo (600×431 WebP) | `assets/logo.webp` | Intro and closing logo reveals |
| App icon (1024×1024) | `assets/icon.png` | Intro "The T.O.P. app" chip (portrait) |
| Plus Jakarta Sans 400/600/700/800 (OFL licence) | `assets/fonts/` | All typography |
| Brand colours | `src/constants/theme.ts` (#4B006E, #2E0044, #F5C542, #12001C, #7A1FA2, #D99A1E …) | Whole film |
| Tab bar labels and order | `src/navigation/TabNavigator.tsx` | Phone screens |
| Screen labels ("Read testimonies", "TOP RADIO", "ON AIR", "Keeps playing in the background", "Listen any time, on demand.", "How can I help you today?", suggestion chips, "Found in Testimonies of Praise", "Saved / Collections / History", "YOUR INVITATION CODE", "Copy code", "Copy link", "NEXT ACHIEVEMENT", "Achievements", "LIVE NOW", "Live chat") | `src/screens/*`, `src/components/*`, `src/referrals/*` | Phone screens |
| Example referral code `TOP-7K9M2QX` | placeholder text in `src/referrals/ReferralCodeEntry.tsx` | Referral screen |

## Feature evidence (only implemented features are shown)

| Feature | Evidence | Shown |
|---|---|---|
| Video + written testimonies | `TestimoniesScreen.tsx`, `WrittenTestimoniesScreen.tsx` | Yes |
| Share your testimony | `ShareTestimonyScreen.tsx`, `TestimonySubmissionForm.tsx` | Yes |
| Live + live chat | `LiveScreen.tsx`, `LiveCard.tsx`, `LiveChat.tsx` | Yes |
| TOP Radio + audio testimonies | `ListenScreen.tsx`, `src/audio/*`, `AudioTestimonyScreen.tsx` | Yes |
| Praxiom AI assistant | `AssistantScreen.tsx`, `src/ai/*` | Yes |
| My T.O.P. (Saved/Collections/History) | `MyTopScreen.tsx`, `src/library/*` | Yes |
| Offline downloads | `DownloadsScreen.tsx`, `src/downloads/*` | Yes |
| Referral code + badges | `ReferralDashboardScreen.tsx`, `src/referrals/*` | Yes |

## Created for this film (original)

| Asset | How |
|---|---|
| Music bed (D major, 100 BPM, light pop groove) | Synthesised from scratch by `scripts/make_audio.py`; no samples, no third-party recordings |
| Sound effects (whooshes, impacts, UI taps, chime, riser) | Synthesised by `scripts/make_audio.py` |
| Studio backgrounds, kinetic headlines, phone mock-ups (incl. back and 360-degree spin), badge pop | Remotion/CSS components in `src/mg.tsx`, `src/shots.tsx`, `src/ui/` |
| App screen recreations | `src/ui/screens.tsx`, built from the app's own labels, colours and layout |
| Thumbnails | Abstract brand-colour gradients (no real or invented testimony imagery) |
| UI icons | Ionicons 7 (MIT), the same icon family the app uses |

## Missing / to be supplied

| Item | Why it matters | Current stand-in |
|---|---|---|
| **Voiceover recording** | No TTS credentials in the build environment | Silent narration slot; script and timings in `voiceover-script.md` |
| **Real app screen recordings or screenshots** | No captures exist in the repo and the app needs Firebase config to run | Recreated screens, labelled on screen "App screens simplified for illustration" |
| **Real testimony thumbnails and titles** (approved for marketing) | Would make the testimony, live and downloads scenes more authentic | Neutral placeholder bars and abstract artwork |
| **High-resolution logo** (vector or ≥2000 px) | The logo is 600 px wide, so it is upscaled about 2–2.5× in the 4K masters and is slightly soft | `assets/logo.webp` |
| **Verified download destination** (store links or website) | So the CTA can name a URL or QR code | CTA reads "Download today" only |
| **Live broadcast footage** (approved) | The live player currently shows abstract stage light | Abstract animation, no real broadcast shown |
