#!/usr/bin/env node
/**
 * Writes the domain-association files that make https://testimoniesofpraiseapp.com/r/{code} open the app:
 *
 *   web/public/.well-known/assetlinks.json            Android App Links (autoVerify)
 *   web/public/.well-known/apple-app-site-association iOS Universal Links
 *
 * Both must contain REAL values, so this script asks for them instead of guessing:
 *
 *   node scripts/write-app-link-files.mjs --sha256 <release-key SHA-256> [--sha256 <another>] [--team-id <Apple Team ID>]
 *
 *   SHA-256: the T.O.P release signing key. Read it from an EAS-built APK with
 *            `npm run apk:check -- path/to/app.apk`, or from `npx eas-cli credentials -p android`.
 *            If the app is also distributed through Google Play with Play App Signing, add Play's
 *            app-signing key SHA-256 as a second --sha256.
 *   Team ID: 10 characters, from developer.apple.com → Membership. Without it only assetlinks.json is written.
 *
 * Then deploy the website. The host must serve both files over HTTPS with Content-Type application/json and
 * no redirect (see docs/REFERRAL_SYSTEM.md).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const PACKAGE = 'com.testimoniesofpraise.app';
const BUNDLE_ID = 'com.testimoniesofpraise.app';
const args = process.argv.slice(2);
const values = (flag) => args.flatMap((a, i) => (a === flag && args[i + 1] ? [args[i + 1]] : []));
const outDir = resolve(values('--out')[0] || join(import.meta.dirname, '..', 'web', 'public', '.well-known'));

const fail = (msg) => {
  console.error(`✖ ${msg}`);
  process.exit(1);
};

const sha = values('--sha256').map((s) => s.trim().toUpperCase());
if (!sha.length) fail('Give at least one --sha256 (the release key fingerprint, 32 colon-separated bytes).');
for (const s of sha) {
  if (!/^([0-9A-F]{2}:){31}[0-9A-F]{2}$/.test(s)) fail(`“${s}” is not a SHA-256 fingerprint (expected 32 bytes like AB:CD:…).`);
}
const team = values('--team-id')[0]?.trim().toUpperCase();
if (team !== undefined && !/^[A-Z0-9]{10}$/.test(team)) fail(`“${team}” is not an Apple Team ID (10 letters/digits).`);

mkdirSync(outDir, { recursive: true });
const assetlinks = [
  {
    relation: ['delegate_permission/common.handle_all_urls'],
    target: { namespace: 'android_app', package_name: PACKAGE, sha256_cert_fingerprints: sha },
  },
];
writeFileSync(join(outDir, 'assetlinks.json'), `${JSON.stringify(assetlinks, null, 2)}\n`);
console.log(`✔ ${join(outDir, 'assetlinks.json')} (${sha.length} fingerprint${sha.length === 1 ? '' : 's'})`);

if (team) {
  const appId = `${team}.${BUNDLE_ID}`;
  const aasa = {
    applinks: {
      details: [
        // iOS 13+: appIDs + components. iOS 12 and older read appID + paths.
        { appIDs: [appId], components: [{ '/': '/r/*', comment: 'TOP invitation links' }], appID: appId, paths: ['/r/*'] },
      ],
    },
  };
  writeFileSync(join(outDir, 'apple-app-site-association'), `${JSON.stringify(aasa, null, 2)}\n`);
  console.log(`✔ ${join(outDir, 'apple-app-site-association')} (${appId})`);
} else {
  console.log('ℹ No --team-id: apple-app-site-association was not written (iOS Universal Links stay off).');
}
