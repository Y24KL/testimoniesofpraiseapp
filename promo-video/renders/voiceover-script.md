# Testimonies of Praise: 60-second commercial, voiceover script

**Status: PLACEHOLDER. No narration has been recorded or generated.**
No text-to-speech credentials were available in the build environment, so the
rendered videos carry music, sound effects and burned-in subtitles, but no voice.
The timeline, captions and music level are already set up for narration (see
"Adding the voice" below).

**Voice direction:** warm, confident, mature male voice; sincere and conversational,
not a movie-trailer read. A natural Nigerian / West African English delivery suits
the brand. Leave short breaths at the logo reveals (5 s and 54 s).

**Pronunciation:** "Testimonies of Praise" in full; "TOP" read as one word ("top"),
as the app writes "TOP Radio"; "My T.O.P." read as "My T-O-P"; "Praxiom" = PRAK-see-um.

| Time | Scene | Narration (≈ 2.4 words/s) |
|---|---|---|
| 00:00.4 – 00:04.8 | Opening | Every testimony carries a story. Every story can inspire faith. |
| 00:06.4 – 00:10.6 | App introduction | Welcome to Testimonies of Praise. |
| 00:11.3 – 00:17.6 | Testimonies | Discover inspiring video and written testimonies, and share what God has done. |
| 00:18.4 – 00:24.6 | Live | Watch live broadcasts and take part in the experience. |
| 00:25.4 – 00:31.6 | Listen | Listen to TOP Radio and audio testimonies wherever you are. |
| 00:32.4 – 00:38.6 | Praxiom AI | Meet Praxiom AI, your intelligent guide to discovering more across TOP. |
| 00:39.4 – 00:45.6 | My T.O.P. and Downloads | Save what inspires you, and download supported content for offline access. |
| 00:46.4 – 00:53.6 | Referrals | Invite friends with your personal referral code, and earn recognition badges for successful referrals. |
| 00:54.4 – 00:59.7 | Closing | Testimonies of Praise. Discover. Experience. Share. Download today. |

Total: 98 words.

## Adding the voice

1. Record or generate one 60-second WAV (48 kHz) that follows the timings above
   (the subtitle files hold the exact in/out times).
2. Save it as `promo-video/public/audio/voiceover.wav`.
3. In `promo-video/src/Commercial.tsx` set `HAS_VOICEOVER = true`. The song then drops to about a third of its volume under the voice; if the song's vocals compete with the narration, lower it further there.
4. Re-render: `cd promo-video && npm run render`.

The app repository already has an ElevenLabs workflow (`scripts/generate-voiceovers.ts`);
the same voice used there can be used here once an API key is available.
