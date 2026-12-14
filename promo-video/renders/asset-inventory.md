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

## Supplied by the app owner

| Asset | Source | Used in |
|---|---|---|
| Real app screenshots: Home, Testimonies, Watch Live, Listen, Menu, Praxiom, Welcome | Screenshots sent by the owner; prepared in `public/screens/` | Phone screens in shots 1-12 |
| Voiceover | The owner's ElevenLabs narration (voice "Brian"), supplied as an MP3 | Whole film (`public/audio/voiceover.mp3`) |
| QR code (opens https://web.lwappstore.com/share/lW-APP-Y26-PZ9765, the app's LoveWorld App Store page; decoded and checked) | Supplied by the owner | QR, final call-to-action (`public/qr.jpg`) |
| Music: the app's own song | `assets/audio/tutorial-bed.mp3` (the team's own recording; ownership confirmed in `docs/VOICEOVERS.md`), first 64 s, 2.5 s fade-out, ducked under the voice, loudness-normalised | Whole film (`public/audio/song.wav`) |

Privacy edits to the screenshots: first name removed from the Home greeting; profile photo and
name on the Menu replaced with a neutral avatar; the Welcome screenshot's phone status bar
(personal notification icons) cropped off.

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
| Back-up music bed (not used in the current cut) | Synthesised by `scripts/make_audio.py` (`public/audio/music.wav`) |
| Sound effects (whooshes, impacts, UI taps, chime, riser) | Synthesised by `scripts/make_audio.py` |
| Studio backgrounds, kinetic headlines, phone mock-ups (incl. back and 360-degree spin), badge pop | Remotion/CSS components in `src/mg.tsx`, `src/shots.tsx`, `src/ui/` |
| App screen recreations (My T.O.P., Downloads, Referrals only; marked "Illustrative screens") | `src/ui/screens.tsx`, built from the app's own labels, colours and layout |
| Thumbnails | Abstract brand-colour gradients (no real or invented testimony imagery) |
| UI icons | Ionicons 7 (MIT), the same icon family the app uses |

## Missing / to be supplied

| Item | Why it matters | Current stand-in |
|---|---|---|
| **Screenshots of My T.O.P., Downloads and Referrals** | Not among the supplied screenshots | Recreated screens, labelled on screen "Illustrative screens" |
| **High-resolution logo** (vector or ≥2000 px) | The logo is 600 px wide, so it is upscaled about 2–2.5× in the 4K masters and is slightly soft | `assets/logo.webp` |
| **Verified download destination** (store links or website) | So the CTA can name a URL or QR code | CTA reads "Download today" only |

## Search sequence
A generic, Google-style search page and browser window, drawn in code. No search-engine logo or
trademark is used. The single result shown is for the app's own download page; its text is
descriptive, not a quote from a real results page.
