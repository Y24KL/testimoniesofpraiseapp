# Referral & Recognition Programme: Phase 0 audit

Audited on the `claude/amazing-hawking-qfg0d6` branch at `da49d63` (same commit as `main`). Everything below
comes from the code, not the READMEs.

## 1. Architecture

| Part | Where | Notes |
|---|---|---|
| Mobile app | `src/` (Expo SDK 54, React Native 0.81) | Firebase JS SDK for Auth and Firestore; `@/` path alias |
| Public website | `web/` (Vite + React 19) | Hash router (`/#/live`) so it runs on a static host with no rewrites (`web/src/router.ts`) |
| Admin Portal | `top-admin/web/` (Vite + React 19) | Glass design system, `nav.ts` drives the sidebar, Worker calls with the admin's ID token |
| Server | `top-admin/worker/` (Cloudflare Worker `top-push-relay`, v2.12.0) | Email codes, trusted devices, KingsChat sign-in, notification engine, AI, support messages |
| Firebase | project `testimoniesofpraiseapp`, **Spark (free) plan** | Auth + Firestore. Cloud Functions are not deployed |
| Reference only | `backend-reference/` | Starting points; its README says "NOT part of the app" |

**Decision (confirmed by the owner):** the referral server logic runs in the Worker, not in Cloud Functions.
Cloud Functions need the Blaze plan, and an email account's verified state lives in the Worker's KV store,
which a Cloud Function cannot read. The Worker already has privileged Firestore access through the
`FIREBASE_SERVICE_ACCOUNT` secret (`src/firestoreRest.js`, `src/googleAuth.js`) and verifies Firebase ID
tokens itself (`src/auth.js`, `verifyFirebaseToken`).

## 2. Authentication and verification

- **Email/password** (`src/auth/AuthContext.tsx`): `createUserWithEmailAndPassword`, then a 6-digit code from the
  Worker (`/auth/otp/send`, `/auth/otp/verify`). Verification is stored **in Cloudflare KV** as a trusted-device
  record `trust:{uid}:{installationId}` (`top-admin/worker/src/auth.js`). The Worker does **not** set Firebase
  `emailVerified`, so the Firebase flag cannot be relied on for these accounts.
- **KingsChat** (`src/auth/kingschat.ts`, `top-admin/worker/src/kingschat.js`): an in-app browser login, a
  one-time handoff redeemed at the Worker, then `signInWithCustomToken`. The Worker mints the custom token
  with the service account for uid `kc_…`. Only holders of the service account can mint custom tokens, so a
  verified ID token with `firebase.sign_in_provider == "custom"` and a `kc_` uid is a trustworthy KingsChat
  identity. KingsChat accounts skip the email code and the profile form.
- **Session gate** (`src/navigation/RootNavigator.tsx`): signed out → Welcome/EmailAuth; not verified →
  VerifyEmail; profile pending → ProfileCompletion; new account → FirstTimeWelcome; then NotificationPrimer;
  then the app.

## 3. Registration lifecycle

`register()` creates the Auth user, sets the display name, writes `users/{uid}` with `profileStatus`
`complete` (profile collected on the sign-up form) or `pending`, then sends the first code. A referral claim for
an email account can therefore run only after: verified code (KV trust record) **and** `profileStatus ==
"complete"`. The account creation time is read on the server from the Identity Toolkit `accounts:lookup`
API (already used by `lookupAuthUsers` in `src/support.js`), never from the client.

## 4. Deep links

`src/navigation/linking.ts` handles only the custom scheme `testimoniesofpraise://` and states that links
arriving while signed out are dropped (the navigator does not mount app screens until sign-in). There are no
HTTPS app links, no Android `intentFilters` and no iOS `associatedDomains` in `app.config.ts`.

## 5. Firestore rules and deployment

- **Deployed rules: `top-admin/firestore.rules`.** `top-admin/firebase.json` deploys it (and
  `top-admin/firebase.indexes.json`); `npm run test:rules` tests it; project id `testimoniesofpraiseapp`
  (`top-admin/worker/wrangler.toml`, `eas.json`). There is no committed `.firebaserc` (only
  `top-admin/.firebaserc.example`), so the project is chosen at deploy time.
- **`backend-reference/firestore.rules` is not deployed** (reference file). It is left unchanged.
- Admin model: `isAdmin()` = a document exists at `admins/{uid}`. The portal checks the same document.
- `users/{uid}` rules already restrict writes to fixed key lists, so a user cannot add referral fields there.
- There is no `settings/{doc}` wildcard, so a referral settings document can be made server-write-only.

## 6. Analytics and admin

- Mobile analytics: `track()` in `src/analytics/index.ts` writes `analyticsEvents` (rules allow names matching
  `^[a-z][a-z0-9_]{0,47}$`, ≤ 12 params). Admin dashboard reads the latest 300 events.
- Admin Portal: route union in `top-admin/web/src/types.ts`, pages switched in `App.tsx`, sidebar groups in
  `nav.ts`, Worker URL from `VITE_WORKER_URL`. The Worker's existing admin gate (`verifyAdmin` in
  `src/index.js`) is indirect: it tests whether the caller can read an admin-only collection. Referral admin
  endpoints instead read `admins/{uid}` directly with the service account, the same model as the rules.

## 7. Files to modify

Worker: `src/firestoreRest.js` (transactions, server timestamps), `src/auth.js` (return the sign-in provider),
`src/index.js` (routes), new `src/referrals/*`, new `test-referrals.mjs`. Rules and indexes:
`top-admin/firestore.rules`, `top-admin/firebase.indexes.json`, new `tests/referrals.rules.test.mjs`.
Mobile: `src/navigation/linking.ts`, `RootNavigator.tsx`, `types.ts`, `src/screens/ProfileScreen.tsx`,
`EmailAuthScreen.tsx`, `WelcomeScreen.tsx`, `App.tsx`, new `src/referrals/*`, new screen, `app.config.ts`.
Web: `web/src/main.tsx`, `router.ts`, `App.tsx`, new landing page. Admin: `types.ts`, `nav.ts`, `App.tsx`, new page.

## 8. Migration and deployment (summary; full steps in `docs/REFERRAL_SYSTEM.md`)

1. Deploy Firestore rules and indexes from `top-admin/` (indexes take minutes to build).
2. Deploy the Worker (`wrangler deploy`). No new secrets are needed.
3. Publish the website with the `/r/*` rewrite and the `.well-known` files filled in with the real release
   SHA-256 fingerprint and Apple Team ID.
4. Deploy the Admin Portal.
5. Build a new native app with EAS (new intent filters and associated domains need a native build).

No data migration is needed: referral documents are created on first use, and existing members get a code
the first time they open Invite Friends.
