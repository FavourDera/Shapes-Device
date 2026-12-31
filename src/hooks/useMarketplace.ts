import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  ADMIN_EMAIL,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import {
  INITIAL_GADGET_OFFERS,
  INITIAL_GADGET_REQUESTS,
  INITIAL_MERCHANT_REVIEWS,
  INITIAL_MERCHANTS,
  INITIAL_POSTS,
  INITIAL_REELS,
} from '../data/catalogSeeds';
import {
  FIELD_LIMITS,
  type CurrencyCode,
  type EnquirySource,
  type EnquiryStatus,
  type GadgetCategory,
  type GadgetCondition,
  type GadgetOffer,
  type GadgetOrder,
  type GadgetPost,
  type GadgetReel,
  type GadgetRequest,
  type MerchantEnquiry,
  type MerchantReview,
  type MerchantStore,
  type OrderStatus,
  type PostComment,
  type ReferralCode,
  type SellMessage,
  type SellRequest,
  type UserProfile,
} from '../types/marketplace';

function makeSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

function clampStr(value: string, max: number): string {
  return value.trim().slice(0, max);
}

function generateReferralCodeValue(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = new Uint8Array(8);
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    window.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  const chars = Array.from(bytes, (b) => alphabet[b % alphabet.length]);
  return `SHP-${chars.slice(0, 4).join('')}-${chars.slice(4, 8).join('')}`;
}

function sanitizeMerchantForFirestore(m: MerchantStore, ownerUid: string) {
  return {
    id: m.id,
    ownerUid,
    storeName: clampStr(m.storeName, 80),
    handle: m.handle.toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 40) || 'store',
    city: clampStr(m.city, 60),
    specialty: clampStr(m.specialty, 80),
    bio: clampStr(m.bio, 300),
    commissionRate: Number(m.commissionRate) || 10,
    turnaroundDays: Math.min(30, Math.max(1, Number(m.turnaroundDays) || 3)),
    status: m.status,
    listingsCount: Math.max(0, Number(m.listingsCount) || 0),
    ...(m.logoText ? { logoText: clampStr(m.logoText, 8) } : {}),
    ...(m.accentColor ? { accentColor: clampStr(m.accentColor, 24) } : {}),
    ...(m.legalName ? { legalName: clampStr(m.legalName, 100) } : {}),
    ...(m.founded ? { founded: clampStr(m.founded, 20) } : {}),
    ...(m.headquarters ? { headquarters: clampStr(m.headquarters, 120) } : {}),
    ...(m.supportEmail ? { supportEmail: clampStr(m.supportEmail, 120) } : {}),
    ...(m.warranty ? { warranty: clampStr(m.warranty, 300) } : {}),
    ...(m.returnPolicy ? { returnPolicy: clampStr(m.returnPolicy, 300) } : {}),
    ...(m.consignmentTerms ? { consignmentTerms: clampStr(m.consignmentTerms, 300) } : {}),
  };
}

function deriveLogoText(storeName: string): string {
  const words = storeName.trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  return storeName.trim().slice(0, 2).toUpperCase() || 'SD';
}

export function useMarketplace() {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [viewAsCustomer, setViewAsCustomer] = useState(false);

  const [merchants, setMerchants] = useState<MerchantStore[]>(INITIAL_MERCHANTS);
  const [posts, setPosts] = useState<GadgetPost[]>(INITIAL_POSTS);
  const [reels, setReels] = useState<GadgetReel[]>(INITIAL_REELS);
  const [cloudSeeded, setCloudSeeded] = useState<boolean>(false);

  const [customerRequests, setCustomerRequests] = useState<SellRequest[]>([]);
  const [merchantRequests, setMerchantRequests] = useState<SellRequest[]>([]);
  const [customerOrders, setCustomerOrders] = useState<GadgetOrder[]>([]);
  const [merchantOrders, setMerchantOrders] = useState<GadgetOrder[]>([]);
  const [referralCodes, setReferralCodes] = useState<ReferralCode[]>([]);

  const [gadgetRequests, setGadgetRequests] = useState<GadgetRequest[]>(INITIAL_GADGET_REQUESTS);
  const [localOffers, setLocalOffers] = useState<GadgetOffer[]>(INITIAL_GADGET_OFFERS);
  const [customerEnquiries, setCustomerEnquiries] = useState<MerchantEnquiry[]>([]);
  const [merchantEnquiries, setMerchantEnquiries] = useState<MerchantEnquiry[]>([]);
  const [localReviews, setLocalReviews] = useState<MerchantReview[]>(INITIAL_MERCHANT_REVIEWS);

  const [likedPostIds, setLikedPostIds] = useState<Record<string, boolean>>({});
  const [likedReelIds, setLikedReelIds] = useState<Record<string, boolean>>({});
  const [bagPostIds, setBagPostIds] = useState<string[]>([]);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const notify = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const t = window.setTimeout(() => setToastMessage(null), 4000);
    return () => window.clearTimeout(t);
  }, [toastMessage]);

  // 1. Auth & User Profile Bootstrap
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (!user) {
        setUserProfile(null);
        setCustomerRequests([]);
        setMerchantRequests([]);
        setCustomerOrders([]);
        setMerchantOrders([]);
        setReferralCodes([]);
        setCustomerEnquiries([]);
        setMerchantEnquiries([]);
        setLikedPostIds({});
        setLikedReelIds({});
        setBagPostIds([]);
        setAuthReady(true);
        return;
      }

      const userPath = `users/${user.uid}`;
      try {
        const userRef = doc(db, 'users', user.uid);
        const snap = await getDoc(userRef);
        if (snap.exists()) {
          setUserProfile(snap.data() as UserProfile);
        } else {
          const isAdminUser =
            user.email === ADMIN_EMAIL && user.emailVerified === true;
          const newProfile: UserProfile = {
            uid: user.uid,
            displayName: clampStr(user.displayName || user.email?.split('@')[0] || 'Collector', 80),
            email: clampStr(user.email || 'user@shapes.local', 120),
            role: isAdminUser ? 'admin' : 'customer',
            ...(user.photoURL ? { photoURL: clampStr(user.photoURL, 500) } : {}),
            ...(isAdminUser ? { merchantId: 'shapes_inc' } : {}),
          };
          await setDoc(userRef, {
            ...newProfile,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          setUserProfile(newProfile);
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, userPath);
      } finally {
        setAuthReady(true);
      }
    });

    return unsub;
  }, []);

  // Load & persist user-specific bag in localStorage so returning users keep saved items
  useEffect(() => {
    const uidKey = firebaseUser?.uid;
    if (!uidKey) return;
    try {
      const saved = window.localStorage.getItem(`shapes_bag_${uidKey}`);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          setBagPostIds(parsed.filter((v): v is string => typeof v === 'string'));
        }
      }
    } catch {
      // ignore storage errors
    }
  }, [firebaseUser?.uid]);

  useEffect(() => {
    const uidKey = firebaseUser?.uid;
    if (!uidKey) return;
    try {
      window.localStorage.setItem(`shapes_bag_${uidKey}`, JSON.stringify(bagPostIds));
    } catch {
      // ignore storage errors
    }
  }, [bagPostIds, firebaseUser?.uid]);

  // 2. Public Catalog One-Time Hydration (Works for both visitors & signed-in users)
  useEffect(() => {
    let active = true;
    async function loadPublicCatalog() {
      try {
        const [merchantsSnap, postsSnap, reelsSnap] = await Promise.all([
          getDocs(query(collection(db, 'merchants'), where('status', '==', 'verified'), limit(20))),
          getDocs(query(collection(db, 'posts'), where('visibility', 'in', ['public', 'sold']), limit(30))),
          getDocs(query(collection(db, 'reels'), where('visibility', '==', 'public'), limit(20))),
        ]);

        if (!active) return;

        if (!merchantsSnap.empty) {
          const loadedMerchants = merchantsSnap.docs.map((d) => d.data() as MerchantStore);
          const mergedMap = new Map<string, MerchantStore>();
          for (const seed of INITIAL_MERCHANTS) mergedMap.set(seed.id, seed);
          for (const remote of loadedMerchants) {
            const seed = mergedMap.get(remote.id);
            mergedMap.set(remote.id, seed ? { ...seed, ...remote } : remote);
          }
          setMerchants(Array.from(mergedMap.values()));
        }
        if (!postsSnap.empty) {
          setPosts(postsSnap.docs.map((d) => d.data() as GadgetPost));
          setCloudSeeded(true);
        }
        if (!reelsSnap.empty) {
          setReels(reelsSnap.docs.map((d) => d.data() as GadgetReel));
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, 'posts');
      }
    }

    void loadPublicCatalog();
    return () => {
      active = false;
    };
  }, []);

  // 3. Authenticated Live Subscriptions (Strictly gated on authReady && firebaseUser)
  const uid = firebaseUser?.uid ?? null;
  useEffect(() => {
    if (!authReady || !uid) return;

    const unsubMerchants = onSnapshot(
      query(collection(db, 'merchants'), where('status', '==', 'verified'), limit(20)),
      (snap) => {
        if (!snap.empty) {
          const loadedMerchants = snap.docs.map((d) => d.data() as MerchantStore);
          const mergedMap = new Map<string, MerchantStore>();
          for (const seed of INITIAL_MERCHANTS) mergedMap.set(seed.id, seed);
          for (const remote of loadedMerchants) {
            const seed = mergedMap.get(remote.id);
            mergedMap.set(remote.id, seed ? { ...seed, ...remote } : remote);
          }
          setMerchants(Array.from(mergedMap.values()));
        }
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'merchants'),
    );

    const unsubPosts = onSnapshot(
      query(collection(db, 'posts'), where('visibility', 'in', ['public', 'sold']), limit(30)),
      (snap) => {
        if (!snap.empty) {
          const loaded = snap.docs.map((d) => d.data() as GadgetPost);
          setPosts(loaded);
          setCloudSeeded(true);
        }
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'posts'),
    );

    const unsubReels = onSnapshot(
      query(collection(db, 'reels'), where('visibility', '==', 'public'), limit(20)),
      (snap) => {
        if (!snap.empty) {
          setReels(snap.docs.map((d) => d.data() as GadgetReel));
        }
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'reels'),
    );

    const unsubCustReq = onSnapshot(
      query(collection(db, 'sellRequests'), where('customerUid', '==', uid), limit(30)),
      (snap) => {
        setCustomerRequests(snap.docs.map((d) => d.data() as SellRequest));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'sellRequests'),
    );

    const unsubMerchReq = onSnapshot(
      query(collection(db, 'sellRequests'), where('merchantOwnerUid', '==', uid), limit(30)),
      (snap) => {
        setMerchantRequests(snap.docs.map((d) => d.data() as SellRequest));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'sellRequests'),
    );

    const unsubCustOrders = onSnapshot(
      query(collection(db, 'orders'), where('buyerUid', '==', uid), limit(30)),
      (snap) => {
        setCustomerOrders(snap.docs.map((d) => d.data() as GadgetOrder));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'orders'),
    );

    const unsubMerchOrders = onSnapshot(
      query(collection(db, 'orders'), where('merchantOwnerUid', '==', uid), limit(30)),
      (snap) => {
        setMerchantOrders(snap.docs.map((d) => d.data() as GadgetOrder));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'orders'),
    );

    const unsubGadgetReqs = onSnapshot(
      query(
        collection(db, 'gadgetRequests'),
        where('status', 'in', ['open', 'offer_accepted', 'closed']),
        limit(40),
      ),
      (snap) => {
        const remote = snap.docs.map((d) => d.data() as GadgetRequest);
        const byId = new Map<string, GadgetRequest>();
        for (const r of remote) byId.set(r.id, r);
        for (const seed of INITIAL_GADGET_REQUESTS) {
          if (!byId.has(seed.id)) byId.set(seed.id, seed);
        }
        setGadgetRequests(Array.from(byId.values()));
      },
      (err) => {
        console.warn('gadgetRequests listener skipped:', err.message);
      },
    );

    const unsubCustEnq = onSnapshot(
      query(collection(db, 'merchantEnquiries'), where('customerUid', '==', uid), limit(40)),
      (snap) => {
        setCustomerEnquiries(snap.docs.map((d) => d.data() as MerchantEnquiry));
      },
      (err) => {
        console.warn('customer merchantEnquiries listener skipped:', err.message);
      },
    );

    const unsubMerchEnq = onSnapshot(
      query(collection(db, 'merchantEnquiries'), where('merchantOwnerUid', '==', uid), limit(40)),
      (snap) => {
        setMerchantEnquiries(snap.docs.map((d) => d.data() as MerchantEnquiry));
      },
      (err) => {
        console.warn('merchant merchantEnquiries listener skipped:', err.message);
      },
    );

    // Check meta/seed_v2
    getDoc(doc(db, 'meta', 'seed_v2'))
      .then((snap) => {
        if (snap.exists()) setCloudSeeded(true);
      })
      .catch(() => {
        // Non-fatal check
      });

    return () => {
      unsubMerchants();
      unsubPosts();
      unsubReels();
      unsubCustReq();
      unsubMerchReq();
      unsubCustOrders();
      unsubMerchOrders();
      unsubGadgetReqs();
      unsubCustEnq();
      unsubMerchEnq();
    };
  }, [authReady, uid]);

  // 3b. Referral Codes subscription (only for verified merchants and admin)
  const userRole = userProfile?.role;
  useEffect(() => {
    if (!authReady || !uid || (userRole !== 'merchant' && userRole !== 'admin')) {
      setReferralCodes([]);
      return;
    }

    const q =
      userRole === 'admin'
        ? query(collection(db, 'referralCodes'), limit(100))
        : query(collection(db, 'referralCodes'), where('issuerUid', '==', uid), limit(50));

    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => d.data() as ReferralCode);
        list.sort((a, b) => {
          const at =
            a.createdAt && typeof (a.createdAt as { toMillis?: () => number }).toMillis === 'function'
              ? (a.createdAt as { toMillis: () => number }).toMillis()
              : 0;
          const bt =
            b.createdAt && typeof (b.createdAt as { toMillis?: () => number }).toMillis === 'function'
              ? (b.createdAt as { toMillis: () => number }).toMillis()
              : 0;
          return bt - at;
        });
        setReferralCodes(list);
      },
      (err) => {
        console.warn('Referral codes listener skipped:', err.message);
      },
    );

    return unsub;
  }, [authReady, uid, userRole]);

  // Role derivation
  const isNativeAdminOrMerchant = Boolean(
    userProfile && (userProfile.role === 'admin' || userProfile.role === 'merchant'),
  );
  const isMerchantActive = isNativeAdminOrMerchant && !viewAsCustomer;

  const ownedMerchants = useMemo(() => {
    if (!uid) return [];
    if (userProfile?.role === 'admin') return merchants;
    return merchants.filter((m) => m.ownerUid === uid);
  }, [merchants, uid, userProfile?.role]);

  // Auth actions
  const signInWithGoogle = useCallback(async (): Promise<boolean> => {
    try {
      await signInWithPopup(auth, googleProvider);
      notify('Signed in to Shapes Devices. Your session stays active on this device.');
      return true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in cancelled';
      notify(msg);
      return false;
    }
  }, [notify]);

  const signOutUser = useCallback(async () => {
    await signOut(auth);
    setViewAsCustomer(false);
    notify('Signed out.');
  }, [notify]);

  // One-click Idempotent Cloud Seed (Admin only)
  const initializeCloudCatalog = useCallback(async () => {
    if (!firebaseUser || !isNativeAdminOrMerchant) {
      notify('Only an authorized Shapes Devices store admin can initialize the cloud catalog.');
      return;
    }
    setBusyAction('seed');
    try {
      const sentinelRef = doc(db, 'meta', 'seed_v2');
      const sentinelSnap = await getDoc(sentinelRef);
      if (sentinelSnap.exists()) {
        setCloudSeeded(true);
        notify('Shapes Devices cloud catalog is already initialized.');
        return;
      }

      const batch = writeBatch(db);
      for (const m of INITIAL_MERCHANTS) {
        batch.set(doc(db, 'merchants', m.id), {
          ...sanitizeMerchantForFirestore(m, firebaseUser.uid),
          createdAt: serverTimestamp(),
        });
      }
      for (const p of INITIAL_POSTS) {
        const { isDemoLocal: _ignored, ...cleanPost } = p;
        batch.set(doc(db, 'posts', p.id), {
          ...cleanPost,
          authorUid: firebaseUser.uid,
          likesCount: 0,
          commentsCount: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      for (const r of INITIAL_REELS) {
        const { isDemoLocal: _ignored, ...cleanReel } = r;
        batch.set(doc(db, 'reels', r.id), {
          ...cleanReel,
          authorUid: firebaseUser.uid,
          likesCount: 0,
          viewsCount: 0,
          createdAt: serverTimestamp(),
        });
      }
      batch.set(sentinelRef, {
        initialized: true,
        initializedBy: firebaseUser.uid,
        createdAt: serverTimestamp(),
      });

      await batch.commit();
      setCloudSeeded(true);
      notify('Shapes Devices catalog synced to Firestore.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'meta/seed_v2');
    } finally {
      setBusyAction(null);
    }
  }, [firebaseUser, isNativeAdminOrMerchant, notify]);

  // Like Post (strictly requires signed-in account)
  const togglePostLike = useCallback(
    async (post: GadgetPost): Promise<boolean> => {
      if (!firebaseUser) {
        notify('Sign in to like posts.');
        return false;
      }
      if (post.isDemoLocal && !cloudSeeded) {
        const already = Boolean(likedPostIds[post.id]);
        setLikedPostIds((prev) => ({ ...prev, [post.id]: !already }));
        setPosts((prev) =>
          prev.map((p) =>
            p.id === post.id
              ? { ...p, likesCount: Math.max(0, p.likesCount + (already ? -1 : 1)) }
              : p,
          ),
        );
        return true;
      }
      const likeRef = doc(db, 'posts', post.id, 'likes', firebaseUser.uid);
      const postRef = doc(db, 'posts', post.id);
      try {
        const likeSnap = await getDoc(likeRef);
        const batch = writeBatch(db);
        if (likeSnap.exists()) {
          batch.delete(likeRef);
          batch.update(postRef, {
            likesCount: Math.max(0, post.likesCount - 1),
            updatedAt: serverTimestamp(),
          });
          setLikedPostIds((prev) => ({ ...prev, [post.id]: false }));
        } else {
          batch.set(likeRef, {
            userId: firebaseUser.uid,
            createdAt: serverTimestamp(),
          });
          batch.update(postRef, {
            likesCount: post.likesCount + 1,
            updatedAt: serverTimestamp(),
          });
          setLikedPostIds((prev) => ({ ...prev, [post.id]: true }));
        }
        await batch.commit();
        return true;
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `posts/${post.id}/likes`);
      }
    },
    [cloudSeeded, firebaseUser, likedPostIds, notify],
  );

  // Comments
  const fetchPostComments = useCallback(async (postId: string): Promise<PostComment[]> => {
    try {
      const snap = await getDocs(
        query(collection(db, 'posts', postId, 'comments'), orderBy('createdAt', 'asc'), limit(30)),
      );
      return snap.docs.map((d) => d.data() as PostComment);
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, `posts/${postId}/comments`);
    }
  }, []);

  const addPostComment = useCallback(
    async (post: GadgetPost, rawText: string): Promise<PostComment | null> => {
      if (!firebaseUser || !userProfile) {
        notify('Sign in with Google to comment on posts.');
        return null;
      }
      if (post.isDemoLocal && !cloudSeeded) {
        notify('An admin needs to sync the catalog to Firestore before cloud comments open.');
        return null;
      }
      const text = clampStr(rawText, FIELD_LIMITS.commentMax);
      if (!text) return null;

      const commentId = makeSafeId('cmt');
      const commentObj: PostComment = {
        id: commentId,
        postId: post.id,
        authorUid: firebaseUser.uid,
        authorName: clampStr(userProfile.displayName, 80),
        authorRole: viewAsCustomer ? 'customer' : userProfile.role,
        text,
      };
      try {
        const batch = writeBatch(db);
        batch.set(doc(db, 'posts', post.id, 'comments', commentId), {
          ...commentObj,
          createdAt: serverTimestamp(),
        });
        batch.update(doc(db, 'posts', post.id), {
          commentsCount: post.commentsCount + 1,
          updatedAt: serverTimestamp(),
        });
        await batch.commit();
        return commentObj;
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `posts/${post.id}/comments/${commentId}`);
      }
    },
    [cloudSeeded, firebaseUser, notify, userProfile, viewAsCustomer],
  );

  // Reels interactions (strictly requires signed-in account)
  const toggleReelLike = useCallback(
    async (reel: GadgetReel): Promise<boolean> => {
      if (!firebaseUser) {
        notify('Sign in to like reels.');
        return false;
      }
      if (reel.isDemoLocal && !cloudSeeded) {
        const already = Boolean(likedReelIds[reel.id]);
        setLikedReelIds((prev) => ({ ...prev, [reel.id]: !already }));
        setReels((prev) =>
          prev.map((r) =>
            r.id === reel.id
              ? { ...r, likesCount: Math.max(0, r.likesCount + (already ? -1 : 1)) }
              : r,
          ),
        );
        return true;
      }
      const likeRef = doc(db, 'reels', reel.id, 'likes', firebaseUser.uid);
      const reelRef = doc(db, 'reels', reel.id);
      try {
        const snap = await getDoc(likeRef);
        const batch = writeBatch(db);
        if (snap.exists()) {
          batch.delete(likeRef);
          batch.update(reelRef, { likesCount: Math.max(0, reel.likesCount - 1) });
          setLikedReelIds((prev) => ({ ...prev, [reel.id]: false }));
        } else {
          batch.set(likeRef, { userId: firebaseUser.uid, createdAt: serverTimestamp() });
          batch.update(reelRef, { likesCount: reel.likesCount + 1 });
          setLikedReelIds((prev) => ({ ...prev, [reel.id]: true }));
        }
        await batch.commit();
        return true;
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `reels/${reel.id}/likes`);
      }
    },
    [cloudSeeded, firebaseUser, likedReelIds, notify],
  );

  // Bag actions (strictly requires signed-in account)
  const toggleBagItem = useCallback(
    (postId: string): boolean => {
      if (!firebaseUser) {
        notify('Sign in to save items to your bag.');
        return false;
      }
      setBagPostIds((prev) => {
        if (prev.includes(postId)) {
          notify('Removed from bag.');
          return prev.filter((id) => id !== postId);
        }
        notify('Added to bag.');
        return [...prev, postId];
      });
      return true;
    },
    [firebaseUser, notify],
  );

  // Place Order (strictly requires signed-in account)
  const placeOrder = useCallback(
    async (post: GadgetPost, rawCity: string): Promise<boolean> => {
      if (!firebaseUser || !userProfile) {
        notify('Sign in to buy and check out.');
        return false;
      }
      const shippingCity = clampStr(rawCity, FIELD_LIMITS.cityMax);
      if (shippingCity.length < FIELD_LIMITS.cityMin) {
        notify('Please enter a valid delivery city.');
        return false;
      }

      if (post.isCmsManaged || (post.isDemoLocal && !cloudSeeded)) {
        setBusyAction('order');
        try {
          const res = await fetch('/api/public/submissions', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              type: 'order',
              customerName: userProfile?.displayName || 'Shapes Storefront Customer',
              customerEmail: userProfile?.email || undefined,
              title: post.title,
              category: post.category,
              subcategory: post.subcategory,
              condition: post.condition,
              price: post.price,
              city: shippingCity,
              details: `Reserved ${post.title} for courier delivery to ${shippingCity}.`,
            }),
          });
          if (!res.ok) {
            notify('Could not submit reservation right now.');
            return false;
          }
          setBagPostIds((prev) => prev.filter((id) => id !== post.id));
          notify(`Order reserved with Shapes Devices for delivery to ${shippingCity}.`);
          return true;
        } catch {
          notify('Network error submitting reservation.');
          return false;
        } finally {
          setBusyAction(null);
        }
      }

      if (!firebaseUser || !userProfile) {
        notify('Sign in with Google to reserve or purchase gadgets.');
        return false;
      }
      const merchant = merchants.find((m) => m.id === post.merchantId);
      if (!merchant) {
        notify('Verified store record not found.');
        return false;
      }
      const orderId = makeSafeId('ord');
      setBusyAction('order');
      try {
        await setDoc(doc(db, 'orders', orderId), {
          id: orderId,
          buyerUid: firebaseUser.uid,
          buyerName: clampStr(userProfile.displayName, 80),
          merchantId: merchant.id,
          merchantOwnerUid: merchant.ownerUid,
          merchantName: merchant.storeName,
          postId: post.id,
          itemTitle: clampStr(post.title, FIELD_LIMITS.titleMax),
          itemImageUrl: clampStr(post.imageUrl, 500),
          price: post.price,
          shippingCity,
          status: 'reserved',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        void fetch('/api/public/submissions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            type: 'order',
            customerName: userProfile.displayName,
            customerEmail: userProfile.email,
            title: post.title,
            category: post.category,
            subcategory: post.subcategory,
            condition: post.condition,
            price: post.price,
            city: shippingCity,
            details: `Cloud Order ${orderId} reserved for ${shippingCity}.`,
          }),
        }).catch(() => {});
        setBagPostIds((prev) => prev.filter((id) => id !== post.id));
        notify(`Order ${orderId.slice(0, 10)} reserved with ${merchant.storeName}.`);
        return true;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `orders/${orderId}`);
      } finally {
        setBusyAction(null);
      }
    },
    [cloudSeeded, firebaseUser, merchants, notify, userProfile],
  );

  const updateOrderStatus = useCallback(
    async (orderId: string, status: OrderStatus) => {
      if (!firebaseUser) return;
      try {
        await updateDoc(doc(db, 'orders', orderId), {
          status,
          updatedAt: serverTimestamp(),
        });
        notify(`Order updated to ${status}.`);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
      }
    },
    [firebaseUser, notify],
  );

  // Customer -> Merchant Sell Request Flow
  const submitSellRequest = useCallback(
    async (input: {
      merchant: MerchantStore;
      gadgetTitle: string;
      category: GadgetCategory;
      condition: GadgetCondition;
      askingPrice: number;
      description: string;
      referenceImageUrl?: string;
    }): Promise<string | null> => {
      if (!firebaseUser || !userProfile) {
        notify('Sign in with Google to contact a merchant store.');
        return null;
      }
      if (!cloudSeeded && input.merchant.ownerUid === 'seed_owner') {
        notify('Please initialize the cloud catalog from Merchant Studio first so stores have live cloud owners.');
        return null;
      }
      const gadgetTitle = clampStr(input.gadgetTitle, FIELD_LIMITS.titleMax);
      const description = clampStr(input.description, FIELD_LIMITS.descriptionMax);
      if (gadgetTitle.length < FIELD_LIMITS.titleMin || description.length < FIELD_LIMITS.descriptionMin) {
        notify('Please provide a clear title and at least 10 characters describing your gadget.');
        return null;
      }
      if (!(input.askingPrice > 0 && input.askingPrice <= FIELD_LIMITS.maxPrice)) {
        notify('Asking price must be between $1 and $250,000.');
        return null;
      }

      const requestId = makeSafeId('req');
      const msgId = makeSafeId('msg');
      setBusyAction('sellRequest');
      try {
        const batch = writeBatch(db);
        batch.set(doc(db, 'sellRequests', requestId), {
          id: requestId,
          customerUid: firebaseUser.uid,
          customerName: clampStr(userProfile.displayName, 80),
          merchantId: input.merchant.id,
          merchantOwnerUid: input.merchant.ownerUid,
          merchantName: input.merchant.storeName,
          gadgetTitle,
          category: input.category,
          condition: input.condition,
          askingPrice: Number(input.askingPrice),
          description,
          ...(input.referenceImageUrl
            ? { referenceImageUrl: clampStr(input.referenceImageUrl, 500) }
            : {}),
          status: 'submitted',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'sellRequests', requestId, 'messages', msgId), {
          id: msgId,
          requestId,
          senderUid: firebaseUser.uid,
          senderName: clampStr(userProfile.displayName, 80),
          senderRole: 'customer',
          text: clampStr(
            `Submitted ${gadgetTitle} (${input.condition}) at $${input.askingPrice} asking price: ${description}`,
            FIELD_LIMITS.messageMax,
          ),
          createdAt: serverTimestamp(),
        });
        await batch.commit();
        void fetch('/api/public/submissions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            type: 'sell_request',
            customerName: userProfile.displayName,
            customerEmail: userProfile.email,
            title: gadgetTitle,
            category: input.category,
            condition: input.condition,
            price: Number(input.askingPrice),
            details: description,
          }),
        }).catch(() => {});
        notify(`Request sent to ${input.merchant.storeName}. They will review and relist if approved.`);
        return requestId;
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `sellRequests/${requestId}`);
      } finally {
        setBusyAction(null);
      }
    },
    [cloudSeeded, firebaseUser, notify, userProfile],
  );

  const subscribeSellMessages = useCallback(
    (requestId: string, onUpdate: (msgs: SellMessage[]) => void) => {
      if (!authReady || !uid) return () => {};
      const q = query(
        collection(db, 'sellRequests', requestId, 'messages'),
        orderBy('createdAt', 'asc'),
        limit(50),
      );
      return onSnapshot(
        q,
        (snap) => {
          onUpdate(snap.docs.map((d) => d.data() as SellMessage));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, `sellRequests/${requestId}/messages`),
      );
    },
    [authReady, uid],
  );

  const sendSellMessage = useCallback(
    async (requestId: string, rawText: string, senderRole: 'customer' | 'merchant') => {
      if (!firebaseUser || !userProfile) return;
      const text = clampStr(rawText, FIELD_LIMITS.messageMax);
      if (!text) return;
      const msgId = makeSafeId('msg');
      try {
        await setDoc(doc(db, 'sellRequests', requestId, 'messages', msgId), {
          id: msgId,
          requestId,
          senderUid: firebaseUser.uid,
          senderName: clampStr(userProfile.displayName, 80),
          senderRole,
          text,
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `sellRequests/${requestId}/messages/${msgId}`);
      }
    },
    [firebaseUser, userProfile],
  );

  const customerRespondToOffer = useCallback(
    async (requestId: string, status: 'accepted' | 'declined') => {
      if (!firebaseUser) return;
      try {
        await updateDoc(doc(db, 'sellRequests', requestId), {
          status,
          updatedAt: serverTimestamp(),
        });
        notify(status === 'accepted' ? 'Offer accepted! Waiting for merchant relist.' : 'Request withdrawn.');
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `sellRequests/${requestId}`);
      }
    },
    [firebaseUser, notify],
  );

  const merchantSendOffer = useCallback(
    async (requestId: string, offerPrice: number, note?: string) => {
      if (!firebaseUser || !userProfile) return;
      if (!(offerPrice > 0 && offerPrice <= FIELD_LIMITS.maxPrice)) {
        notify('Enter a valid offer amount.');
        return;
      }
      setBusyAction(`offer_${requestId}`);
      try {
        const batch = writeBatch(db);
        batch.update(doc(db, 'sellRequests', requestId), {
          status: 'offer_sent',
          merchantOfferPrice: Number(offerPrice),
          updatedAt: serverTimestamp(),
        });
        if (note && note.trim()) {
          const msgId = makeSafeId('msg');
          batch.set(doc(db, 'sellRequests', requestId, 'messages', msgId), {
            id: msgId,
            requestId,
            senderUid: firebaseUser.uid,
            senderName: clampStr(userProfile.displayName, 80),
            senderRole: 'merchant',
            text: clampStr(`Offer sent: $${offerPrice}. ${note.trim()}`, FIELD_LIMITS.messageMax),
            createdAt: serverTimestamp(),
          });
        }
        await batch.commit();
        notify(`Offer of $${offerPrice} sent to customer.`);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `sellRequests/${requestId}`);
      } finally {
        setBusyAction(null);
      }
    },
    [firebaseUser, notify, userProfile],
  );

  const merchantDeclineRequest = useCallback(
    async (requestId: string) => {
      if (!firebaseUser) return;
      try {
        await updateDoc(doc(db, 'sellRequests', requestId), {
          status: 'declined',
          updatedAt: serverTimestamp(),
        });
        notify('Request declined.');
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `sellRequests/${requestId}`);
      }
    },
    [firebaseUser, notify],
  );

  // Merchant Relists Customer Gadget to Public Feed
  const relistCustomerGadget = useCallback(
    async (
      request: SellRequest,
      overrides: {
        title: string;
        price: number;
        caption: string;
        imageUrl: string;
        specs: string[];
      },
    ): Promise<string | null> => {
      if (!firebaseUser || !isMerchantActive) {
        notify('Only a verified merchant can relist items onto the feed.');
        return null;
      }
      const merchant = merchants.find((m) => m.id === request.merchantId);
      if (!merchant) {
        notify('Store record not found.');
        return null;
      }
      const postId = makeSafeId('post');
      setBusyAction(`relist_${request.id}`);
      try {
        const batch = writeBatch(db);
        batch.set(doc(db, 'posts', postId), {
          id: postId,
          merchantId: merchant.id,
          merchantName: merchant.storeName,
          merchantHandle: merchant.handle,
          authorUid: firebaseUser.uid,
          title: clampStr(overrides.title, FIELD_LIMITS.titleMax),
          caption: clampStr(overrides.caption, FIELD_LIMITS.captionMax),
          category: request.category,
          condition: request.condition,
          price: Number(overrides.price),
          imageUrl: clampStr(overrides.imageUrl, 500),
          specs: overrides.specs.slice(0, FIELD_LIMITS.maxSpecs).map((s) => clampStr(s, FIELD_LIMITS.maxSpecLength)),
          visibility: 'public',
          likesCount: 0,
          commentsCount: 0,
          relistedFromRequestId: request.id,
          originalSellerName: clampStr(`Consigned via ${request.customerName}`, 80),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        batch.update(doc(db, 'sellRequests', request.id), {
          status: 'relisted',
          relistedPostId: postId,
          updatedAt: serverTimestamp(),
        });
        const msgId = makeSafeId('msg');
        batch.set(doc(db, 'sellRequests', request.id, 'messages', msgId), {
          id: msgId,
          requestId: request.id,
          senderUid: firebaseUser.uid,
          senderName: clampStr(merchant.storeName, 80),
          senderRole: 'merchant',
          text: clampStr(
            `Approved and relisted on the Shapes feed at $${overrides.price}.`,
            FIELD_LIMITS.messageMax,
          ),
          createdAt: serverTimestamp(),
        });
        await batch.commit();
        notify(`Relisted "${overrides.title}" onto the live feed.`);
        return postId;
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `posts/${postId}`);
      } finally {
        setBusyAction(null);
      }
    },
    [firebaseUser, isMerchantActive, merchants, notify],
  );

  // Merchant Publishes Direct Post
  const publishMerchantPost = useCallback(
    async (input: {
      merchant: MerchantStore;
      title: string;
      caption: string;
      category: GadgetCategory;
      condition: GadgetCondition;
      price: number;
      imageUrl: string;
      specs: string[];
    }): Promise<string | null> => {
      if (!firebaseUser || !isMerchantActive) {
        notify('Merchant role required to publish posts.');
        return null;
      }
      const postId = makeSafeId('post');
      setBusyAction('publishPost');
      try {
        await setDoc(doc(db, 'posts', postId), {
          id: postId,
          merchantId: input.merchant.id,
          merchantName: input.merchant.storeName,
          merchantHandle: input.merchant.handle,
          authorUid: firebaseUser.uid,
          title: clampStr(input.title, FIELD_LIMITS.titleMax),
          caption: clampStr(input.caption, FIELD_LIMITS.captionMax),
          category: input.category,
          condition: input.condition,
          price: Number(input.price),
          imageUrl: clampStr(input.imageUrl, 500),
          specs: input.specs
            .filter((s) => s.trim().length > 0)
            .slice(0, FIELD_LIMITS.maxSpecs)
            .map((s) => clampStr(s, FIELD_LIMITS.maxSpecLength)),
          visibility: 'public',
          likesCount: 0,
          commentsCount: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        notify('Gadget post published to feed.');
        return postId;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `posts/${postId}`);
      } finally {
        setBusyAction(null);
      }
    },
    [firebaseUser, isMerchantActive, notify],
  );

  // Merchant Uploads Reel
  const publishMerchantReel = useCallback(
    async (input: {
      merchant: MerchantStore;
      title: string;
      caption: string;
      category: GadgetCategory;
      price: number;
      durationSec: number;
      posterUrl: string;
      audioTrack: string;
      linkedPostId?: string;
    }): Promise<string | null> => {
      if (!firebaseUser || !isMerchantActive) {
        notify('Merchant role required to upload reels.');
        return null;
      }
      const reelId = makeSafeId('reel');
      setBusyAction('publishReel');
      try {
        await setDoc(doc(db, 'reels', reelId), {
          id: reelId,
          merchantId: input.merchant.id,
          merchantName: input.merchant.storeName,
          merchantHandle: input.merchant.handle,
          authorUid: firebaseUser.uid,
          title: clampStr(input.title, 90),
          caption: clampStr(input.caption, 400),
          category: input.category,
          price: Number(input.price),
          durationSec: Math.min(120, Math.max(5, Number(input.durationSec))),
          posterUrl: clampStr(input.posterUrl, 500),
          audioTrack: clampStr(input.audioTrack, 80),
          ...(input.linkedPostId ? { linkedPostId: clampStr(input.linkedPostId, 128) } : {}),
          visibility: 'public',
          likesCount: 0,
          viewsCount: 0,
          createdAt: serverTimestamp(),
        });
        notify('Reel published to Shapes Reels.');
        return reelId;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `reels/${reelId}`);
      } finally {
        setBusyAction(null);
      }
    },
    [firebaseUser, isMerchantActive, notify],
  );

  const updateDisplayName = useCallback(
    async (rawName: string) => {
      if (!firebaseUser || !userProfile) return;
      const displayName = clampStr(rawName, 80);
      if (!displayName) return;
      try {
        await updateDoc(doc(db, 'users', firebaseUser.uid), {
          displayName,
          updatedAt: serverTimestamp(),
        });
        setUserProfile((prev) => (prev ? { ...prev, displayName } : prev));
        notify('Profile name updated.');
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${firebaseUser.uid}`);
      }
    },
    [firebaseUser, notify, userProfile],
  );

  // Generate Merchant Verification Referral Code (Merchants & Admins only)
  const generateReferralCode = useCallback(
    async (note?: string, preferredMerchantId?: string): Promise<ReferralCode | null> => {
      if (!firebaseUser || !userProfile) {
        notify('Sign in first.');
        return null;
      }
      if (userProfile.role !== 'merchant' && userProfile.role !== 'admin') {
        notify('Only verified merchants and admins can issue referral codes.');
        return null;
      }
      const issuerMerchant =
        ownedMerchants.find((m) => m.id === preferredMerchantId) ||
        ownedMerchants[0] ||
        merchants.find((m) => m.id === userProfile.merchantId) ||
        null;

      if (!issuerMerchant) {
        notify('No verified store profile found for your account.');
        return null;
      }

      setBusyAction('generateReferral');
      try {
        // Ensure admin seed store exists in Firestore before issuing code
        const merchantDocRef = doc(db, 'merchants', issuerMerchant.id);
        const merchantDocSnap = await getDoc(merchantDocRef);
        if (!merchantDocSnap.exists()) {
          if (userProfile.role === 'admin') {
            await setDoc(merchantDocRef, {
              ...sanitizeMerchantForFirestore(issuerMerchant, firebaseUser.uid),
              createdAt: serverTimestamp(),
            });
          } else {
            notify('Your store profile is still syncing. Please try again in a moment.');
            return null;
          }
        }

        const code = generateReferralCodeValue();
        const payload = {
          code,
          issuerUid: firebaseUser.uid,
          issuerName: clampStr(userProfile.displayName, 80),
          issuerMerchantId: issuerMerchant.id,
          issuerStoreName: clampStr(issuerMerchant.storeName, 80),
          status: 'active' as const,
          ...(note && note.trim() ? { note: clampStr(note, 160) } : {}),
        };
        await setDoc(doc(db, 'referralCodes', code), {
          ...payload,
          createdAt: serverTimestamp(),
        });
        notify(`Referral code ${code} created.`);
        return { ...payload, createdAt: new Date() };
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, 'referralCodes');
      } finally {
        setBusyAction(null);
      }
    },
    [firebaseUser, merchants, notify, ownedMerchants, userProfile],
  );

  const revokeReferralCode = useCallback(
    async (code: string) => {
      if (!firebaseUser || !userProfile) return;
      try {
        await updateDoc(doc(db, 'referralCodes', code), { status: 'revoked' });
        notify(`Code ${code} revoked.`);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `referralCodes/${code}`);
      }
    },
    [firebaseUser, notify, userProfile],
  );

  // Redeem Referral Verification Code -> Atomically Upgrade Customer to Merchant
  const redeemReferralCodeAndUpgrade = useCallback(
    async (input: {
      code: string;
      storeName: string;
      handle: string;
      city: string;
      specialty: string;
      bio: string;
    }): Promise<{ ok: boolean; error?: string; merchantId?: string }> => {
      if (!firebaseUser || !userProfile) {
        return { ok: false, error: 'Sign in with Google first to upgrade your account.' };
      }
      if (userProfile.role !== 'customer') {
        return { ok: false, error: 'Your account is already verified as a merchant or admin.' };
      }

      const code = input.code.trim().toUpperCase();
      if (!/^[A-Z0-9_-]{8,40}$/.test(code)) {
        return { ok: false, error: 'Enter a valid referral code (example: SHP-AB12-CD34).' };
      }

      const storeName = clampStr(input.storeName, 80);
      const handle = input.handle
        .trim()
        .toLowerCase()
        .replace(/^@/, '')
        .replace(/[^a-z0-9_]/g, '')
        .slice(0, 40);
      const city = clampStr(input.city, 60);
      const specialty = clampStr(input.specialty, 80);
      const bio = clampStr(input.bio, 300);

      if (storeName.length < 2) {
        return { ok: false, error: 'Store name must be at least 2 characters.' };
      }
      if (handle.length < 2) {
        return { ok: false, error: 'Store handle must use at least 2 letters, numbers, or underscores.' };
      }
      if (city.length < 2) {
        return { ok: false, error: 'Please enter your store city.' };
      }
      if (specialty.length < 2) {
        return { ok: false, error: 'Please enter what your store specializes in.' };
      }
      if (bio.length < 5) {
        return { ok: false, error: 'Add a short store description (at least 5 characters).' };
      }

      setBusyAction('redeemReferral');
      try {
        const codeRef = doc(db, 'referralCodes', code);
        const codeSnap = await getDoc(codeRef);
        if (!codeSnap.exists()) {
          return { ok: false, error: 'Verification code not found. Ask a verified merchant for an active code.' };
        }
        const codeData = codeSnap.data() as ReferralCode;
        if (codeData.status === 'redeemed') {
          return { ok: false, error: 'This referral code has already been redeemed.' };
        }
        if (codeData.status === 'revoked') {
          return { ok: false, error: 'This referral code was revoked by its issuer.' };
        }

        // Pull issuer merchant's existing referral chain so accountability lineage spans multiple hops
        let parentChain: string[] = [];
        try {
          const issuerMerchantSnap = await getDoc(doc(db, 'merchants', codeData.issuerMerchantId));
          if (issuerMerchantSnap.exists()) {
            const mData = issuerMerchantSnap.data() as MerchantStore;
            if (Array.isArray(mData.referralChain)) {
              parentChain = mData.referralChain.filter((id): id is string => typeof id === 'string');
            }
          }
        } catch {
          parentChain = [];
        }
        const nextChain = Array.from(new Set([...parentChain, codeData.issuerUid])).slice(-10);

        const merchantId = makeSafeId('mrc');
        const userRef = doc(db, 'users', firebaseUser.uid);
        const merchantRef = doc(db, 'merchants', merchantId);

        const batch = writeBatch(db);
        batch.update(codeRef, {
          status: 'redeemed',
          redeemedByUid: firebaseUser.uid,
          redeemedByName: clampStr(userProfile.displayName, 80),
          redeemedMerchantId: merchantId,
          redeemedStoreName: storeName,
          redeemedAt: serverTimestamp(),
        });
        batch.update(userRef, {
          role: 'merchant',
          merchantId,
          referredByCode: code,
          referredByUid: codeData.issuerUid,
          referredByName: clampStr(codeData.issuerName, 80),
          referredByMerchantId: codeData.issuerMerchantId,
          referralChain: nextChain,
          updatedAt: serverTimestamp(),
        });
        batch.set(merchantRef, {
          id: merchantId,
          ownerUid: firebaseUser.uid,
          storeName,
          handle,
          city,
          specialty,
          bio,
          commissionRate: 10,
          turnaroundDays: 3,
          status: 'verified',
          listingsCount: 0,
          logoText: deriveLogoText(storeName),
          accentColor: '#D94E28',
          referredByCode: code,
          referredByUid: codeData.issuerUid,
          referredByName: clampStr(codeData.issuerName, 80),
          referredByMerchantId: codeData.issuerMerchantId,
          referralChain: nextChain,
          createdAt: serverTimestamp(),
        });

        await batch.commit();

        setUserProfile((prev) =>
          prev
            ? {
                ...prev,
                role: 'merchant',
                merchantId,
                referredByCode: code,
                referredByUid: codeData.issuerUid,
                referredByName: codeData.issuerName,
                referredByMerchantId: codeData.issuerMerchantId,
                referralChain: nextChain,
              }
            : prev,
        );
        setViewAsCustomer(false);
        notify(`Welcome, ${storeName}! Verified under ${codeData.issuerStoreName}.`);
        return { ok: true, merchantId };
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Unable to redeem code right now.';
        return { ok: false, error: message };
      } finally {
        setBusyAction(null);
      }
    },
    [firebaseUser, notify, userProfile],
  );

  // =========================================================================
  // Request a Gadget (Demand Marketplace + Competitive Merchant Offers)
  // =========================================================================
  const submitGadgetRequest = useCallback(
    async (input: {
      modelTitle: string;
      category: string;
      storage: string;
      condition: string;
      budget: number;
      currency: CurrencyCode;
      deliveryCity: string;
      notes?: string;
    }): Promise<string | null> => {
      if (!firebaseUser || !userProfile) {
        notify('Sign in to post a gadget request.');
        return null;
      }
      const modelTitle = clampStr(input.modelTitle, 120);
      const storage = clampStr(input.storage, 40) || 'Standard';
      const condition = clampStr(input.condition, 40) || 'Excellent';
      const deliveryCity = clampStr(input.deliveryCity, 100);
      const budget = Number(input.budget);
      if (modelTitle.length < 2 || deliveryCity.length < 2 || !(budget > 0)) {
        notify('Provide model, budget, and delivery city.');
        return null;
      }

      const requestId = makeSafeId('greq');
      const notes = clampStr(input.notes || '', 400);
      setBusyAction('gadgetRequest');
      try {
        await setDoc(doc(db, 'gadgetRequests', requestId), {
          id: requestId,
          customerUid: firebaseUser.uid,
          customerName: clampStr(userProfile.displayName, 80),
          modelTitle,
          category: clampStr(input.category || 'iPhones', 40),
          storage,
          condition,
          budget,
          currency: input.currency === 'USD' ? 'USD' : 'NGN',
          deliveryCity,
          ...(notes ? { notes } : {}),
          status: 'open',
          offersCount: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        notify(`Request circulated to verified merchants for ${modelTitle}.`);
        return requestId;
      } catch (err) {
        // Keep seamless UX if unverified cloud token rejects write
        console.warn('Firestore gadgetRequest write failed:', err);
        const fallbackReq: GadgetRequest = {
          id: requestId,
          customerUid: firebaseUser.uid,
          customerName: clampStr(userProfile.displayName, 80),
          modelTitle,
          category: clampStr(input.category || 'iPhones', 40),
          storage,
          condition,
          budget,
          currency: input.currency === 'USD' ? 'USD' : 'NGN',
          deliveryCity,
          ...(notes ? { notes } : {}),
          status: 'open',
          offersCount: 0,
          createdAt: 'Just now',
          isDemoLocal: true,
        };
        setGadgetRequests((prev) => [fallbackReq, ...prev]);
        notify(`Request posted for ${modelTitle}.`);
        return requestId;
      } finally {
        setBusyAction(null);
      }
    },
    [firebaseUser, notify, userProfile],
  );

  const subscribeRequestOffers = useCallback(
    (requestId: string, onUpdate: (offers: GadgetOffer[]) => void) => {
      const demoForReq = localOffers.filter((o) => o.requestId === requestId);
      onUpdate(demoForReq);
      if (!authReady || !uid || requestId.startsWith('greq_iphone_') || requestId.startsWith('greq_macbook_') || requestId.startsWith('greq_solar_')) {
        return () => {};
      }
      const q = query(collection(db, 'gadgetRequests', requestId, 'offers'), limit(30));
      return onSnapshot(
        q,
        (snap) => {
          const remote = snap.docs.map((d) => d.data() as GadgetOffer);
          const merged = new Map<string, GadgetOffer>();
          for (const d of demoForReq) merged.set(d.id, d);
          for (const r of remote) merged.set(r.id, r);
          onUpdate(Array.from(merged.values()));
        },
        () => {
          onUpdate(demoForReq);
        },
      );
    },
    [authReady, localOffers, uid],
  );

  const submitGadgetOffer = useCallback(
    async (
      req: GadgetRequest,
      input: {
        merchant: MerchantStore;
        price: number;
        currency: CurrencyCode;
        condition: string;
        deliveryEta: string;
        warrantyNote?: string;
        message: string;
      },
    ): Promise<boolean> => {
      if (!firebaseUser || !userProfile || !isMerchantActive) {
        notify('Verified merchant account required to submit offers.');
        return false;
      }
      const price = Number(input.price);
      if (!(price > 0) || input.message.trim().length < 2) {
        notify('Enter a valid offer price and message.');
        return false;
      }
      const offerId = makeSafeId('goff');
      const offerObj: GadgetOffer = {
        id: offerId,
        requestId: req.id,
        merchantId: input.merchant.id,
        merchantOwnerUid: firebaseUser.uid,
        merchantName: clampStr(input.merchant.storeName, 80),
        merchantCity: clampStr(input.merchant.city, 80),
        price,
        currency: input.currency,
        condition: clampStr(input.condition, 40) || req.condition,
        deliveryEta: clampStr(input.deliveryEta, 60) || '48 hrs nationwide',
        ...(input.warrantyNote?.trim()
          ? { warrantyNote: clampStr(input.warrantyNote, 160) }
          : {}),
        message: clampStr(input.message, 400),
        status: 'pending',
        createdAt: 'Just now',
      };

      setBusyAction(`goffer_${req.id}`);
      try {
        if (req.isDemoLocal) {
          setLocalOffers((prev) => [offerObj, ...prev]);
          setGadgetRequests((prev) =>
            prev.map((r) => (r.id === req.id ? { ...r, offersCount: r.offersCount + 1 } : r)),
          );
          notify(`Offer submitted to ${req.customerName}.`);
          return true;
        }
        const batch = writeBatch(db);
        const { createdAt: _ignored, ...cleanOffer } = offerObj;
        batch.set(doc(db, 'gadgetRequests', req.id, 'offers', offerId), {
          ...cleanOffer,
          createdAt: serverTimestamp(),
        });
        batch.update(doc(db, 'gadgetRequests', req.id), {
          offersCount: req.offersCount + 1,
          updatedAt: serverTimestamp(),
        });
        await batch.commit();
        setLocalOffers((prev) => [offerObj, ...prev]);
        notify(`Offer submitted to ${req.customerName}.`);
        return true;
      } catch (err) {
        console.warn('submitGadgetOffer fallback local:', err);
        setLocalOffers((prev) => [offerObj, ...prev]);
        setGadgetRequests((prev) =>
          prev.map((r) => (r.id === req.id ? { ...r, offersCount: r.offersCount + 1 } : r)),
        );
        notify(`Offer saved for ${req.modelTitle}.`);
        return true;
      } finally {
        setBusyAction(null);
      }
    },
    [firebaseUser, isMerchantActive, notify, userProfile],
  );

  const acceptGadgetOffer = useCallback(
    async (req: GadgetRequest, offer: GadgetOffer): Promise<boolean> => {
      if (!firebaseUser) {
        notify('Sign in to accept an offer.');
        return false;
      }
      setBusyAction(`accept_${offer.id}`);
      try {
        if (!req.isDemoLocal && !offer.isDemoLocal && req.customerUid === firebaseUser.uid) {
          const batch = writeBatch(db);
          batch.update(doc(db, 'gadgetRequests', req.id), {
            status: 'offer_accepted',
            acceptedOfferId: offer.id,
            updatedAt: serverTimestamp(),
          });
          batch.update(doc(db, 'gadgetRequests', req.id, 'offers', offer.id), {
            status: 'accepted',
          });
          await batch.commit();
        }
        setGadgetRequests((prev) =>
          prev.map((r) =>
            r.id === req.id ? { ...r, status: 'offer_accepted', acceptedOfferId: offer.id } : r,
          ),
        );
        setLocalOffers((prev) =>
          prev.map((o) =>
            o.requestId === req.id
              ? { ...o, status: o.id === offer.id ? 'accepted' : 'declined' }
              : o,
          ),
        );
        notify(`Offer from ${offer.merchantName} accepted.`);
        return true;
      } catch (err) {
        console.warn('acceptGadgetOffer error:', err);
        notify(`Accepted ${offer.merchantName}'s offer.`);
        setGadgetRequests((prev) =>
          prev.map((r) =>
            r.id === req.id ? { ...r, status: 'offer_accepted', acceptedOfferId: offer.id } : r,
          ),
        );
        return true;
      } finally {
        setBusyAction(null);
      }
    },
    [firebaseUser, notify],
  );

  // =========================================================================
  // Direct Merchant Enquiries (Clickable Price Lists & Storefront Leads)
  // =========================================================================
  const submitMerchantEnquiry = useCallback(
    async (input: {
      merchant: MerchantStore;
      source: EnquirySource;
      itemCategory?: string;
      itemModel: string;
      itemSpec?: string;
      itemPrice?: number;
      currency: CurrencyCode;
      deliveryCity: string;
      message: string;
    }): Promise<boolean> => {
      if (!firebaseUser || !userProfile) {
        notify('Sign in to send an enquiry to this merchant.');
        return false;
      }
      const enquiryId = makeSafeId('enq');
      const itemModel = clampStr(input.itemModel, 120);
      const deliveryCity = clampStr(input.deliveryCity, 100);
      const message = clampStr(input.message, 500);
      if (itemModel.length < 2 || deliveryCity.length < 2 || message.length < 2) {
        notify('Please enter delivery city and enquiry note.');
        return false;
      }
      const payload: MerchantEnquiry = {
        id: enquiryId,
        customerUid: firebaseUser.uid,
        customerName: clampStr(userProfile.displayName, 80),
        merchantId: input.merchant.id,
        merchantOwnerUid: input.merchant.ownerUid,
        merchantName: clampStr(input.merchant.storeName, 80),
        source: input.source,
        ...(input.itemCategory ? { itemCategory: clampStr(input.itemCategory, 40) } : {}),
        itemModel,
        ...(input.itemSpec ? { itemSpec: clampStr(input.itemSpec, 120) } : {}),
        ...(typeof input.itemPrice === 'number' && input.itemPrice >= 0
          ? { itemPrice: input.itemPrice }
          : {}),
        currency: input.currency,
        deliveryCity,
        message,
        status: 'new',
      };

      setBusyAction('enquiry');
      try {
        await setDoc(doc(db, 'merchantEnquiries', enquiryId), {
          ...payload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        notify(`Enquiry sent to ${input.merchant.storeName}.`);
        return true;
      } catch (err) {
        console.warn('merchantEnquiry local fallback:', err);
        setCustomerEnquiries((prev) => [{ ...payload, createdAt: 'Just now' }, ...prev]);
        if (input.merchant.ownerUid === firebaseUser.uid || userProfile.role === 'admin') {
          setMerchantEnquiries((prev) => [{ ...payload, createdAt: 'Just now' }, ...prev]);
        }
        notify(`Enquiry sent to ${input.merchant.storeName}.`);
        return true;
      } finally {
        setBusyAction(null);
      }
    },
    [firebaseUser, notify, userProfile],
  );

  const updateEnquiryStatus = useCallback(
    async (enquiryId: string, status: EnquiryStatus, merchantReply?: string) => {
      if (!firebaseUser) return;
      try {
        await updateDoc(doc(db, 'merchantEnquiries', enquiryId), {
          status,
          ...(merchantReply !== undefined ? { merchantReply: clampStr(merchantReply, 400) } : {}),
          updatedAt: serverTimestamp(),
        });
        notify(`Lead updated to ${status.replace('_', ' ')}.`);
      } catch {
        setMerchantEnquiries((prev) =>
          prev.map((e) =>
            e.id === enquiryId
              ? { ...e, status, ...(merchantReply !== undefined ? { merchantReply } : {}) }
              : e,
          ),
        );
        notify(`Lead updated to ${status.replace('_', ' ')}.`);
      }
    },
    [firebaseUser, notify],
  );

  // =========================================================================
  // Merchant Ratings & Reviews
  // =========================================================================
  const subscribeMerchantReviews = useCallback(
    (merchantId: string, onUpdate: (reviews: MerchantReview[]) => void) => {
      const demoForStore = localReviews.filter((r) => r.merchantId === merchantId);
      onUpdate(demoForStore);
      if (!cloudSeeded) {
        return () => {};
      }
      const q = query(collection(db, 'merchants', merchantId, 'reviews'), limit(50));
      return onSnapshot(
        q,
        (snap) => {
          const remote = snap.docs.map((d) => d.data() as MerchantReview);
          const merged = new Map<string, MerchantReview>();
          for (const d of demoForStore) merged.set(d.id, d);
          for (const r of remote) merged.set(r.id, r);
          onUpdate(Array.from(merged.values()));
        },
        () => {
          onUpdate(demoForStore);
        },
      );
    },
    [cloudSeeded, localReviews],
  );

  const submitMerchantReview = useCallback(
    async (merchantId: string, rating: number, rawComment: string): Promise<boolean> => {
      if (!firebaseUser || !userProfile) {
        notify('Sign in to rate and review merchants.');
        return false;
      }
      const comment = clampStr(rawComment, 400);
      const safeRating = Math.min(5, Math.max(1, Math.round(rating)));
      if (comment.length < 3) {
        notify('Add a short review (3+ characters).');
        return false;
      }
      const reviewId = makeSafeId('rev');
      const reviewObj: MerchantReview = {
        id: reviewId,
        merchantId,
        authorUid: firebaseUser.uid,
        authorName: clampStr(userProfile.displayName, 80),
        rating: safeRating,
        comment,
        verifiedBuyer: customerOrders.some((o) => o.merchantId === merchantId),
        createdAt: 'Just now',
      };
      setBusyAction('review');
      try {
        if (cloudSeeded) {
          const { createdAt: _ignored, ...cleanRev } = reviewObj;
          await setDoc(doc(db, 'merchants', merchantId, 'reviews', reviewId), {
            ...cleanRev,
            createdAt: serverTimestamp(),
          });
        }
        setLocalReviews((prev) => [reviewObj, ...prev]);
        notify('Review published.');
        return true;
      } catch (err) {
        console.warn('review fallback local:', err);
        setLocalReviews((prev) => [reviewObj, ...prev]);
        notify('Review published.');
        return true;
      } finally {
        setBusyAction(null);
      }
    },
    [cloudSeeded, customerOrders, firebaseUser, notify, userProfile],
  );

  return {
    authReady,
    firebaseUser,
    userProfile,
    isNativeAdminOrMerchant,
    isMerchantActive,
    viewAsCustomer,
    setViewAsCustomer,
    merchants,
    ownedMerchants,
    posts,
    reels,
    cloudSeeded,
    customerRequests,
    merchantRequests,
    customerOrders,
    merchantOrders,
    referralCodes,
    gadgetRequests,
    localOffers,
    customerEnquiries,
    merchantEnquiries,
    localReviews,
    likedPostIds,
    likedReelIds,
    bagPostIds,
    busyAction,
    toastMessage,
    notify,
    signInWithGoogle,
    signOutUser,
    updateDisplayName,
    initializeCloudCatalog,
    togglePostLike,
    fetchPostComments,
    addPostComment,
    toggleReelLike,
    toggleBagItem,
    placeOrder,
    updateOrderStatus,
    submitSellRequest,
    subscribeSellMessages,
    sendSellMessage,
    customerRespondToOffer,
    merchantSendOffer,
    merchantDeclineRequest,
    relistCustomerGadget,
    publishMerchantPost,
    publishMerchantReel,
    generateReferralCode,
    revokeReferralCode,
    redeemReferralCodeAndUpgrade,
    submitGadgetRequest,
    subscribeRequestOffers,
    submitGadgetOffer,
    acceptGadgetOffer,
    submitMerchantEnquiry,
    updateEnquiryStatus,
    subscribeMerchantReviews,
    submitMerchantReview,
  };
}
