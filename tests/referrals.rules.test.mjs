/**
 * Firestore security-rules tests for the Referral & Recognition Programme.
 *   npm run test:rules
 *
 * Referral data is written only by the Worker with the service account (it bypasses rules), so for clients
 * every write must fail, members may read only their own records, and admins may read everything.
 */
import { readFileSync } from 'node:fs';
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { collection, deleteDoc, doc, getDoc, getDocs, query, serverTimestamp, setDoc, updateDoc, where } from 'firebase/firestore';

const rules = readFileSync(new URL('../top-admin/firestore.rules', import.meta.url), 'utf8');
const env = await initializeTestEnvironment({ projectId: 'demo-top-referrals', firestore: { rules } });
const alice = env.authenticatedContext('alice').firestore(); // a referrer
const bob = env.authenticatedContext('bob').firestore(); // invited by alice
const eve = env.authenticatedContext('eve').firestore(); // an unrelated member
const admin = env.authenticatedContext('admin1').firestore();
const anon = env.unauthenticatedContext().firestore();

const CODE = 'TOP-7K9M2QX';
const reset = async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    const t = new Date();
    await setDoc(doc(db, 'admins/admin1'), { role: 'admin' });
    await setDoc(doc(db, 'users/bob'), { profileStatus: 'complete' });
    await setDoc(doc(db, 'referralProfiles/alice'), { referralCode: CODE, status: 'active', successfulReferrals: 1, badgesEarned: 1, createdAt: t, updatedAt: t });
    await setDoc(doc(db, `referralCodes/${CODE}`), { ownerUid: 'alice', active: true, createdAt: t });
    await setDoc(doc(db, 'referrals/bob'), { referrerUid: 'alice', referredUid: 'bob', referralCode: CODE, attributionSource: 'deep_link', status: 'qualified', createdAt: t, qualifiedAt: t });
    await setDoc(doc(db, 'referralBadgeAwards/alice_first_invitation'), { userId: 'alice', badgeId: 'first_invitation', badgeName: 'First Invitation', referralThreshold: 1, referralsAtAward: 1, awardedAt: t });
    await setDoc(doc(db, 'referralAuditLog/log1'), { adminUid: 'admin1', action: 'code.deactivate', target: 'TOP-2345678', reason: 'spam', createdAt: t });
    await setDoc(doc(db, 'settings/referralProgram'), { enabled: true, eligibilityDays: 7, badges: [] });
  });
};

let passed = 0;
const test = async (name, fn) => {
  await reset();
  await fn();
  passed += 1;
  console.log(`  ✔ ${name}`);
};

console.log('referral rules');

await test('16. members cannot create or edit codes, counts, referrals or badges', async () => {
  // Claim someone else's code, or mint one.
  await assertFails(setDoc(doc(eve, `referralCodes/${CODE}`), { ownerUid: 'eve', active: true, createdAt: serverTimestamp() }));
  await assertFails(setDoc(doc(eve, 'referralCodes/TOP-ABCDEFG'), { ownerUid: 'eve', active: true, createdAt: serverTimestamp() }));
  await assertFails(updateDoc(doc(alice, `referralCodes/${CODE}`), { active: true }));
  // Inflate a count or flip a status, even on one's own profile.
  await assertFails(updateDoc(doc(alice, 'referralProfiles/alice'), { successfulReferrals: 50 }));
  await assertFails(setDoc(doc(eve, 'referralProfiles/eve'), { referralCode: 'TOP-ABCDEFG', status: 'active', successfulReferrals: 99 }));
  // Self-award a badge.
  await assertFails(setDoc(doc(alice, 'referralBadgeAwards/alice_top_champion'), { userId: 'alice', badgeId: 'top_champion', badgeName: 'TOP Champion', referralThreshold: 50, referralsAtAward: 50, awardedAt: serverTimestamp() }));
  // Create, re-point, rewrite or delete a referral record.
  await assertFails(setDoc(doc(eve, 'referrals/eve'), { referrerUid: 'alice', referredUid: 'eve', referralCode: CODE, attributionSource: 'manual_code', status: 'qualified' }));
  await assertFails(updateDoc(doc(bob, 'referrals/bob'), { referrerUid: 'eve' }));
  await assertFails(updateDoc(doc(alice, 'referrals/bob'), { referredUid: 'eve' }));
  await assertFails(deleteDoc(doc(bob, 'referrals/bob')));
  await assertFails(deleteDoc(doc(alice, 'referralBadgeAwards/alice_first_invitation')));
  // Programme settings and the audit log.
  await assertFails(setDoc(doc(alice, 'settings/referralProgram'), { enabled: true, eligibilityDays: 365, badges: [] }));
  await assertFails(setDoc(doc(alice, 'referralAuditLog/x'), { adminUid: 'alice', action: 'x' }));
  // Referral fields cannot be smuggled onto the user profile either.
  await assertFails(updateDoc(doc(bob, 'users/bob'), { referrerUid: 'eve', successfulReferrals: 10 }));
});

await test('16b. admins also cannot write referral data from the client (only the Worker can)', async () => {
  await assertFails(updateDoc(doc(admin, 'referralProfiles/alice'), { successfulReferrals: 2 }));
  await assertFails(updateDoc(doc(admin, `referralCodes/${CODE}`), { active: false }));
  await assertFails(setDoc(doc(admin, 'settings/referralProgram'), { enabled: false }));
  await assertFails(deleteDoc(doc(admin, 'referralAuditLog/log1')));
});

await test('17. members read only their own referral data; collection-wide reads are refused', async () => {
  await assertSucceeds(getDoc(doc(alice, 'referralProfiles/alice')));
  await assertFails(getDoc(doc(eve, 'referralProfiles/alice')));
  await assertFails(getDocs(collection(eve, 'referralProfiles')));
  // Codes: nobody but admins can look up who owns a code.
  await assertFails(getDoc(doc(alice, `referralCodes/${CODE}`)));
  await assertFails(getDoc(doc(eve, `referralCodes/${CODE}`)));
  await assertFails(getDocs(collection(eve, 'referralCodes')));
  // The invited member can see their own attribution; the referrer and others cannot read it directly.
  await assertSucceeds(getDoc(doc(bob, 'referrals/bob')));
  await assertFails(getDoc(doc(eve, 'referrals/bob')));
  await assertFails(getDocs(collection(eve, 'referrals')));
  await assertFails(getDocs(query(collection(alice, 'referrals'), where('referrerUid', '==', 'alice'))));
  // Badges: own awards only.
  await assertSucceeds(getDoc(doc(alice, 'referralBadgeAwards/alice_first_invitation')));
  await assertFails(getDoc(doc(eve, 'referralBadgeAwards/alice_first_invitation')));
  await assertFails(getDocs(collection(eve, 'referralBadgeAwards')));
  await assertFails(getDoc(doc(alice, 'referralAuditLog/log1')));
  // Signed-out visitors see nothing.
  await assertFails(getDoc(doc(anon, 'referralProfiles/alice')));
  await assertFails(getDoc(doc(anon, 'settings/referralProgram')));
});

await test('the programme settings are readable by signed-in members (badge definitions)', async () => {
  await assertSucceeds(getDoc(doc(eve, 'settings/referralProgram')));
});

await test('admins can read every referral collection for the portal', async () => {
  for (const c of ['referralProfiles', 'referralCodes', 'referrals', 'referralBadgeAwards', 'referralAuditLog']) {
    await assertSucceeds(getDocs(collection(admin, c)));
  }
  await assertSucceeds(getDoc(doc(admin, `referralCodes/${CODE}`)));
});

await env.cleanup();
console.log(`referral rules: ${passed} tests passed`);
