import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import fs from 'fs';

/**
 * Security TDD Verification Suite for Kinetik Dirty Dozen Payloads
 * Run with Firebase Emulator Suite when available.
 */
async function runSecurityAudit() {
  const testEnv = await initializeTestEnvironment({
    projectId: 'kinetik-security-audit',
    firestore: {
      rules: fs.readFileSync('firestore.rules', 'utf8'),
    },
  });

  const customerCtx = testEnv.authenticatedContext('cust_1', { email: 'cust@example.com', email_verified: true });
  const otherCustomerCtx = testEnv.authenticatedContext('cust_2', { email: 'other@example.com', email_verified: true });
  const spoofAdminCtx = testEnv.authenticatedContext('spoof_1', { email: 'alifavour05@gmail.com', email_verified: false });
  const merchantCtx = testEnv.authenticatedContext('merch_1', { email: 'store@example.com', email_verified: true });

  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await db.doc('merchants/atelier_acoustics').set({
      id: 'atelier_acoustics',
      ownerUid: 'merch_1',
      storeName: 'Atelier Acoustics',
      handle: 'atelier_acoustics',
      city: 'Zurich',
      specialty: 'Audio & Optics',
      bio: 'Verified hardware curation studio.',
      commissionRate: 12,
      turnaroundDays: 2,
      status: 'verified',
      listingsCount: 1,
      createdAt: new Date(),
    });
  });

  const now = new Date();
  // 1. Customer direct post injection -> FAIL
  await assertFails(customerCtx.firestore().doc('posts/p_illegal').set({
    id: 'p_illegal', merchantId: 'atelier_acoustics', merchantName: 'Atelier Acoustics',
    merchantHandle: 'atelier_acoustics', authorUid: 'cust_1', title: 'Illegal Post',
    caption: 'Should be blocked', category: 'Audio', condition: 'Brand New',
    price: 100, imageUrl: '/img.jpg', specs: ['Test'], visibility: 'public',
    likesCount: 0, commentsCount: 0, createdAt: now, updatedAt: now,
  }));

  // 2. Customer direct reel upload -> FAIL
  await assertFails(customerCtx.firestore().doc('reels/r_illegal').set({
    id: 'r_illegal', merchantId: 'atelier_acoustics', merchantName: 'Atelier Acoustics',
    merchantHandle: 'atelier_acoustics', authorUid: 'cust_1', title: 'Illegal Reel',
    caption: 'Blocked', category: 'Audio', price: 100, durationSec: 15,
    posterUrl: '/reel.jpg', audioTrack: 'Lo-Fi', visibility: 'public',
    likesCount: 0, viewsCount: 0, createdAt: now,
  }));

  // 3. Self-privilege escalation on signup -> FAIL
  await assertFails(customerCtx.firestore().doc('users/cust_1').set({
    uid: 'cust_1', displayName: 'Cust', email: 'cust@example.com', role: 'merchant',
    createdAt: now, updatedAt: now,
  }));

  // 4. Shadow field injection -> FAIL
  await assertFails(merchantCtx.firestore().doc('posts/p_shadow').set({
    id: 'p_shadow', merchantId: 'atelier_acoustics', merchantName: 'Atelier Acoustics',
    merchantHandle: 'atelier_acoustics', authorUid: 'merch_1', title: 'Legit',
    caption: 'With ghost field', category: 'Audio', condition: 'Brand New',
    price: 200, imageUrl: '/img.jpg', specs: ['Hi-Fi'], visibility: 'public',
    likesCount: 0, commentsCount: 0, isSponsored: true, createdAt: now, updatedAt: now,
  }));

  // 5. Email spoofing without email_verified -> FAIL
  await assertFails(spoofAdminCtx.firestore().doc('users/spoof_1').set({
    uid: 'spoof_1', displayName: 'Spoof', email: 'alifavour05@gmail.com', role: 'admin',
    createdAt: now, updatedAt: now,
  }));

  // 6. PII blanket read on another user -> FAIL
  await assertFails(otherCustomerCtx.firestore().doc('users/cust_1').get());

  // 7. Customer cannot publish CMS articles or mutate pages -> FAIL
  await assertFails(customerCtx.firestore().doc('articles/art_illegal').set({
    id: 'art_illegal', authorUid: 'cust_1', tag: 'Announcement', title: 'Fake News',
    summary: 'Should fail', body: 'Customers cannot publish articles.', imageUrl: '/img.jpg',
    visibility: 'public', createdAt: now, updatedAt: now,
  }));
  await assertFails(customerCtx.firestore().doc('pages/hero').set({
    id: 'hero', title: 'Hijacked', subtitle: 'Blocked', updatedBy: 'cust_1', updatedAt: now,
  }));

  // 8. Legit customer profile create -> SUCCEED
  await assertSucceeds(customerCtx.firestore().doc('users/cust_1').set({
    uid: 'cust_1', displayName: 'Customer One', email: 'cust@example.com', role: 'customer',
    createdAt: now, updatedAt: now,
  }));

  await testEnv.cleanup();
}

export { runSecurityAudit };
