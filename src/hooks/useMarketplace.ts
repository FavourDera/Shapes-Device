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
import { INITIAL_MERCHANTS, INITIAL_POSTS, INITIAL_REELS } from '../data/catalogSeeds';
import {
  FIELD_LIMITS,
  type GadgetCategory,
  type GadgetCondition,
  type GadgetOrder,
  type GadgetPost,
  type GadgetReel,
  type MerchantStore,
  type OrderStatus,
  type PostComment,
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
    };
  }, [authReady, uid]);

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
  const signInWithGoogle = useCallback(async () => {
    try {
      await signInWithPopup(auth, googleProvider);
      notify('Signed in to Shapes.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in cancelled';
      notify(msg);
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
          ...m,
          ownerUid: firebaseUser.uid,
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

  // Like Post (atomic batch when cloud-backed, local state fallback when unseeded demo)
  const togglePostLike = useCallback(
    async (post: GadgetPost) => {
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
        return;
      }
      if (!firebaseUser) {
        notify('Sign in with Google to like merchant posts.');
        return;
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

  // Reels interactions
  const toggleReelLike = useCallback(
    async (reel: GadgetReel) => {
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
        return;
      }
      if (!firebaseUser) {
        notify('Sign in with Google to like reels.');
        return;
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
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `reels/${reel.id}/likes`);
      }
    },
    [cloudSeeded, firebaseUser, likedReelIds, notify],
  );

  // Bag actions
  const toggleBagItem = useCallback(
    (postId: string) => {
      setBagPostIds((prev) => {
        if (prev.includes(postId)) {
          notify('Removed from bag.');
          return prev.filter((id) => id !== postId);
        }
        notify('Added to bag.');
        return [...prev, postId];
      });
    },
    [notify],
  );

  // Place Order
  const placeOrder = useCallback(
    async (post: GadgetPost, rawCity: string): Promise<boolean> => {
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
  };
}
