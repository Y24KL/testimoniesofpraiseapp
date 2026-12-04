# TOP Referral & Recognition Programme

Members invite friends with a permanent code (`TOP-7K9M2QX`) or a link
(`https://testimoniesofpraiseapp.com/r/TOP-7K9M2QX`). When an invited person creates a **new, verified** account,
it is attributed to the member who invited them, and the member earns recognition badges.

There are **no** cash rewards, commissions, wallets, points, subscriptions or anything redeemable. Badges are
recognition only.

The audit that came before this work is in `docs/REFERRAL_AUDIT.md`.

## 1. Architecture

```
 Mobile app (src/referrals)                       Website (web/)                Admin Portal (top-admin/web)
  ├ link capture (before navigation)               /r/{code} landing page        Growth > Referrals
  ├ pending code in AsyncStorage                    (public code check)            (admin endpoints,
  ├ claim after sign-in gates                                                       audit log via rules)
  └ Invite Friends dashboard + badge modal
                 │  Firebase ID token                     │ no token                  │ admin's ID token
                 ▼                                        ▼                           ▼
        Cloudflare Worker  top-push-relay  ── /api/referrals/* (src/referrals) ─────────────────────
          verifies the ID token itself, checks the account in Identity Toolkit, reads the email check
          from KV, and writes Firestore with the service account using optimistic transactions
                 │
                 ▼
        Firestore: referralProfiles · referralCodes · referrals · referralBadgeAwards · referralAuditLog
                   settings/referralProgram           (clients cannot write any of these)
```

**Why the Worker and not Cloud Functions** (decided with the owner): the Firebase project is on the Spark plan,
where Cloud Functions cannot be deployed. Also, the app's email verification lives in the Worker's KV store, which
a Cloud Function cannot read. The Worker already verifies ID tokens and holds the service account, so it does
the privileged writes. The endpoints are named after the functions in the brief, and errors use HttpsError-style
codes, so a later move to Cloud Functions is a thin wrapper around `top-admin/worker/src/referrals/core.js`.

**Concurrency.** The store (`src/notify/firestoreStore.js`) commits atomically with preconditions: a document must
still be at the version that was read, or must not exist yet. A claim reads the invitee's referral record, the
code, the referrer's profile and their badge awards, then commits everything at once. If anything changed in
between, the commit fails as a whole and the claim retries from fresh reads, with a short random pause, up to
12 times. This is what makes two simultaneous claims count once, and many simultaneous sign-ups on one code
each count exactly once. It was tested on the Firestore emulator with 20 simultaneous requests.

## 2. Collections

All writes come from the Worker. Timestamps are Firestore server timestamps (`REQUEST_TIME` transforms).

| Collection | Id | Fields |
|---|---|---|
| `referralProfiles` | member uid | `referralCode`, `status` (`active`/`disabled`), `successfulReferrals`, `badgesEarned`, `createdAt`, `updatedAt` |
| `referralCodes` | the code | `ownerUid`, `active`, `createdAt` (+ `deactivatedAt`, `deactivatedBy`, `replacedBy` when an admin acts) |
| `referrals` | **new member's uid** (so one attribution per account) | `referrerUid`, `referredUid`, `referralCode`, `attributionSource` (`deep_link`/`manual_code`), `status: "qualified"`, `createdAt`, `qualifiedAt` |
| `referralBadgeAwards` | `{uid}_{badgeId}` (so once per member) | `userId`, `badgeId`, `badgeName`, `referralThreshold`, `referralsAtAward`, `awardedAt` |
| `referralAuditLog` | random | `adminUid`, `action`, `target`, `reason`, `details`, `createdAt` |
| `settings/referralProgram` | — | `enabled`, `eligibilityDays`, `badges[]`, `updatedBy`, `updatedAt` |

`badgesEarned` on the profile is the only addition to the brief's schema; it lets admins rank referrers without
reading every award. No email, phone number or profile detail is copied into any referral document.
Server-written analytics events go to `analyticsEvents` with fixed ids, so they are never duplicated.

## 3. Endpoints (Worker, `top-admin/worker/src/referrals/routes.js`)

| Endpoint | Who | Body → result |
|---|---|---|
| `POST /api/referrals/getOrCreateReferralCode` | member | → `{ code, link, status, created }` |
| `POST /api/referrals/claimReferral` | member | `{ code, source }` → `{ status: qualified \| already_qualified }` |
| `POST /api/referrals/getReferralDashboard` | member | → own code, link, counts, badges, progress, history (date + source only), invite window |
| `POST /api/referrals/adminGetReferralMetrics` | admin | `{ days }` → totals, daily trend, top 25 referrers, programme |
| `POST /api/referrals/adminListReferrals` | admin | one of `referrerUid` / `referredUid` / `referralCode` / `attributionSource`, `limit`, `cursor` |
| `POST /api/referrals/adminManageReferralCode` | admin | `{ code, action: deactivate \| reactivate \| reissue, reason }` |
| `POST /api/referrals/adminManageReferralProgram` | admin | `{ enabled?, eligibilityDays?, badges?, reason }` |
| `GET /api/referrals/check?code=` | public | `{ code, valid, reason }` (never the owner) |

The caller is always the verified Firebase ID token. Counts, owners, badge ids and verification flags are never
read from the request. Admin endpoints check `admins/{uid}` with the service account (the portal's own model).
Error bodies are `{ error, code, reason }`, for example `412 failed-precondition outside_window`.

## 4. Claim rules (`claimReferral`)

In order:

1. A signed-in caller, a known `source`, and a well-formed code (normalised: `top 7k9m2qx` → `TOP-7K9M2QX`).
2. If the caller already has a referral record: the same code returns `already_qualified` (retries are no-ops);
   a different code returns `already-exists / already_referred`.
3. The programme is on.
4. **Identity:**
   - **KingsChat:** a `kc_` uid whose session came from a Worker-minted custom token
     (`sign_in_provider == "custom"`). No email code is needed.
   - A `kc_` uid any other way is refused (`kingschat_unverified`).
   - **Email:** the Worker's 6-digit check has passed (a KV `trust:{uid}:*` or verified `otp:{uid}` record), or
     Firebase marks the email verified (for example Google).
5. **New account:** the Auth record's `createdAt` (Identity Toolkit, server side) is within `eligibilityDays`
   (default 7) of the server clock.
6. **Onboarding:** email accounts must have `users/{uid}.profileStatus == "complete"`. KingsChat accounts skip the
   profile form by design.
7. Then, in one transaction:
   - the code exists and is active, and is not the caller's own
   - the referrer's profile is active and still holds this code
   - the referrer's count goes up by 1
   - any badges whose threshold is now reached, and not yet awarded, are created

## 5. Badges

| Badge | Threshold |
|---|---|
| First Invitation | 1 |
| Good News Messenger | 5 |
| Praise Ambassador | 10 |
| Community Builder | 25 |
| TOP Champion | 50 |

- **Defined in `settings/referralProgram`**, with the defaults above in
  `top-admin/worker/src/referrals/config.js`. Admins edit them in Growth > Referrals > Controls: thresholds,
  names, descriptions, icons, adding badges (up to 20) and the eligibility window (1–30 days).
- **The app reads definitions from the dashboard response**, so new badges need no app update. Unknown icons
  fall back to a ribbon.
- **Never awarded twice:** each award has a fixed id, and a badge is awarded only when the count reaches its
  threshold during a claim. Lowering a threshold does not award anyone straight away: badges are checked on
  each member's next referral. Badges removed from the configuration stay on members' shelves.

## 6. App attribution lifecycle (`src/referrals/`)

| Step | What happens |
|---|---|
| Link opened (cold start or while running, signed in or out) | `linking.ts` (`getInitialURL` / `subscribe`) and `ReferralCoordinator` pass every URL to `captureReferralUrl` **before navigation**. Invitation links are saved to AsyncStorage (`top:referral:pending:v1`, 30-day expiry) and never reach the navigator, so nothing is dropped while signed out. `referral_link_opened` is logged once per URL. |
| Manual code | Sign-up form: *Invitation code (optional)*, pre-filled from a link. Welcome screen: *Have an invitation code?* (for KingsChat, before the browser hand-off). Invite Friends: *Were you invited?* while the window is open. |
| Claim | `ReferralCoordinator` claims once the person is signed in **and** past the email code **and** past the profile form (KingsChat: immediately after the custom-token sign-in). |
| Outcome | `outcome.ts`: qualified → thank-you; final refusals (not new, invalid, disabled, own code, already linked, paused) → clear the code and explain; temporary problems (not verified yet, busy, offline) → keep it and retry next time. Sign-in is never blocked. |
| Badges | Invite Friends and a once-per-session check show a *Badge unlocked* modal for each new badge (tracked per account on the device). |

**Analytics events:**

- From the app: `referral_link_opened`, `referral_code_applied`, `referral_link_shared`.
- From the Worker (exactly once each): `referral_code_generated`, `referral_qualified`, `referral_badge_awarded`.

### Website (`web/`)

The website follows the same lifecycle with its own code: `web/src/referral.ts`, `web/src/api/referrals.ts`,
`web/src/referrals/*` and `web/src/pages/InvitePage.tsx`.

- **Landing page:** `/r/{code}` saves a usable code in `localStorage` (`top:referral:pending:v1`, 30 days) and
  offers **Join on the website**.
- **Sign-up:** the form has *Invitation code (optional)*, pre-filled from the landing page. A code typed there is
  also kept before the KingsChat redirect.
- **Claim:** `ReferralCoordinator` (mounted in `App.tsx`) claims once the visitor is signed in, past the email
  code and past the profile form. A short notice shows the result.
- **Invite Friends:** Profile > **Invite Friends** (`/#/invite`) has the code, link and copy buttons; sharing to
  WhatsApp, Telegram and KingsChat (through the device share sheet, or by copying the message); counts, the next
  badge, the badge gallery and history; and *Were you invited?* while the window is open.
- **Badges:** a *Badge unlocked* dialog appears once per badge in each browser.
- **Analytics:** the website logs the same events as the app.

Local testing: `VITE_USE_EMULATORS=1` makes the website use the Firebase emulators. It is off by default, so
production builds are unaffected.

## 7. Security (`top-admin/firestore.rules`, the deployed file)

- Every referral collection: `allow write: if false`. Only the Worker's service account writes, and it
  bypasses rules. Admins cannot write from the client either; admin changes go through the audited Worker.
- **Member reads:**
  - own `referralProfiles/{uid}`
  - own `referrals/{uid}` (who invited *them*)
  - own badge awards
- **No member reads:** `list` (collection-wide reads) is admins only, and `referralCodes` is admins only, so a
  code's owner is never exposed.
- `referralAuditLog` is admin-read only. `settings/referralProgram` is readable when signed in and writable by
  nobody.
- The existing `users/{uid}` rules already fix which keys a member may write, so referral fields cannot be added
  to a profile. `backend-reference/firestore.rules` is reference-only and was not changed.
- **Indexes** (`top-admin/firebase.indexes.json`) on `referrals`: `(referrerUid, qualifiedAt desc)`,
  `(referralCode, qualifiedAt desc)` and `(attributionSource, qualifiedAt desc)`.

## 8. Domain association (manual: needs real values)

The invitation domain is `testimoniesofpraiseapp.com`. The Worker already uses it as the site URL and allows it
as an origin. I could not reach it from the build session to confirm what serves it.

1. **SPA rewrite for `/r/*`.** The website is a hash-routed static app. Configure the host to serve
   `index.html` for `/r/*` (Render: Redirects/Rewrites, source `/r/*`, destination `/index.html`, action
   Rewrite). `main.tsx` then turns `/r/{code}` into `/#/r/{code}`.
2. **Association files.** Get the release key's SHA-256 (`npm run apk:check -- app.apk` on an EAS-built APK, or
   `npx eas-cli credentials -p android`). Get the Apple Team ID from developer.apple.com → Membership. Then run:
   ```bash
   node scripts/write-app-link-files.mjs --sha256 AA:BB:…:FF --team-id ABCDE12345
   ```
   This writes `web/public/.well-known/assetlinks.json` and `apple-app-site-association`. Add Google Play's
   app-signing key as a second `--sha256` if you use Play App Signing.
3. **Serve both files** at `https://testimoniesofpraiseapp.com/.well-known/…` over HTTPS, with
   `Content-Type: application/json` and no redirect. On Render, add a header rule for
   `/.well-known/apple-app-site-association`.
4. **App config** (`app.config.ts`, already done):
   - `android.intentFilters` for https `testimoniesofpraiseapp.com` and `www.` with `pathPrefix /r/` and
     `autoVerify: true`
   - `ios.associatedDomains` `applinks:testimoniesofpraiseapp.com` and `applinks:www.…`
   - the custom scheme, permissions and plugins are unchanged

   **A new native EAS build is required** before intent filters and associated domains take effect. On iOS, EAS
   adds the Associated Domains capability to the App ID.
5. **Until verification works,** links open the website landing page, which shows the code for manual entry. The
   code is never assumed to survive an app-store install.

## 9. Configuration

| Where | Variable | Default |
|---|---|---|
| Worker | `REFERRAL_LINK_BASE` (optional) | `https://testimoniesofpraiseapp.com` |
| Worker | existing `FIREBASE_SERVICE_ACCOUNT`, `FIREBASE_PROJECT_ID`, `OTP_KV` | already configured |
| Website | `VITE_ANDROID_STORE_URL`, `VITE_ANDROID_STORE_LABEL`, `VITE_IOS_STORE_URL` (optional) | LoveWorld App Store link; no iPhone link until set |

The Worker's service account must be able to call Identity Toolkit `accounts:lookup`. The support feature
already does this. No new secrets are required.

## 10. Tests

| Command | Covers |
|---|---|
| `cd top-admin/worker && node test-referrals.mjs` (also in `npm test`) | 27 tests: codes, every claim rule, concurrency, badges at 1/5/10/25/50, no double awards, dashboard privacy, admin checks and audit, HTTP with real token verification |
| `npm run test:rules` | adds `tests/referrals.rules.test.mjs` (rules) and `top-admin/worker/test-referrals-emulator.mjs` (the real REST store on the emulator, 20 concurrent requests) |
| `npm run test:referrals` | app attribution (links, pending store, signed-out and signed-in links, manual code, outcomes) and the website's landing page, pending store and claim outcomes |

## 11. Deployment sequence

1. **Firestore** (from `top-admin/`, after checking the target project):
   ```bash
   firebase deploy --only firestore:rules,firestore:indexes
   ```
   Wait until the three new `referrals` indexes show as *Enabled*.
2. **Worker** (from `top-admin/worker`):
   ```bash
   npx wrangler deploy
   ```
   This is version 2.13.0 and needs no new secrets.
3. **Association files:** run `scripts/write-app-link-files.mjs` with the real values (section 8).
4. **Website:** build (`npm --prefix web run build`), deploy, add the `/r/*` rewrite and the AASA header, and check:
   ```bash
   curl -i https://testimoniesofpraiseapp.com/.well-known/assetlinks.json
   ```
5. **Admin Portal:** build and deploy `top-admin/web` as usual.
6. **App:** a new EAS build with a higher `versionCode`/`buildNumber`, signed with the release key. Check the APK
   with `npm run apk:check`. Then confirm verification with
   `adb shell pm get-app-links com.testimoniesofpraise.app` (Android) and by tapping a link in Notes (iOS).

## 12. Rollback

- **Pause without deploying:** Growth > Referrals > Controls > *Pause programme*. Claims and new codes stop
  (`program_paused`); existing data stays.
- **Worker:** redeploy 2.12.0. The app treats the referral endpoints as unavailable and keeps pending codes; it
  never blocks sign-in.
- **Rules:** the referral blocks are additive. Redeploying the previous rules makes the referral collections
  unreadable to clients (the default deny); no other feature depends on them.
- **App:** older builds ignore invitation links. New builds degrade gracefully if the endpoints are missing.
- **Data:** nothing existing was migrated or deleted. The referral collections are separate and can be left in
  place. Data Management's export and reset do not include them (they were not added to its collection list).
