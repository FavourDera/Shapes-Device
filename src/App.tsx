/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Film,
  LayoutGrid,
  Search,
  Sparkles,
  Store,
  User,
  X,
} from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Header } from './components/Header';
import { FeedView } from './components/FeedView';
import { ProductViewerView, type StoreSubpage } from './components/ProductViewerView';
import { NewsView } from './components/NewsView';
import { DeliveryView } from './components/DeliveryView';
import { PriceTrackerView } from './components/PriceTrackerView';
import { RequestGadgetView } from './components/RequestGadgetView';
import { CalculatorView } from './components/CalculatorView';
import { TrackingView } from './components/TrackingView';
import { AiAssistantView } from './components/AiAssistantView';
import { ReelsView } from './components/ReelsView';
import { StoresView, type StoreChannelTab } from './components/StoresView';
import { MerchantStudioView } from './components/MerchantStudioView';
import { ProfileView } from './components/ProfileView';
import { SettingsView, type SettingsPanelId } from './components/SettingsView';
import { BagDrawer } from './components/BagDrawer';
import { SignInModal } from './components/SignInModal';
import { ShareSheetModal } from './components/ShareSheetModal';
import { AdminLoginView, type AdminIdentity } from './components/AdminLoginView';
import { AdminDashboardView } from './components/AdminDashboardView';
import { useMarketplace } from './hooks/useMarketplace';
import { useUserPreferences } from './hooks/useUserPreferences';
import { useShapesAi } from './hooks/useShapesAi';
import type {
  ActiveView,
  CmsArticle,
  CmsPageContent,
  DeviceSubcategoryFilter,
  FeedScope,
  GadgetPost,
  GadgetReel,
  MarketTab,
  SellPrefill,
  SharePayload,
} from './types/marketplace';

interface PublicCmsPayload {
  articles: CmsArticle[];
  products: GadgetPost[];
  reels: GadgetReel[];
  pages?: CmsPageContent;
}

interface ViewSnapshot {
  activeView: ActiveView;
  feedScope: FeedScope;
  marketTab: MarketTab;
  deviceSubcategory: DeviceSubcategoryFilter;
  selectedProductId: string | null;
  selectedStoreMerchantId: string;
  storeSubpage: StoreSubpage;
  reelStartIndex: number;
}

function normalizeRoute(pathname: string): '/' | '/admin' | '/admin/login' {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean === '/admin/login') return '/admin/login';
  if (clean === '/admin') return '/admin';
  return '/';
}

function matchesDeviceSubcategory(
  item: { title: string; caption: string; category: string; subcategory?: string; specs?: string[] },
  sub: DeviceSubcategoryFilter,
): boolean {
  if (sub === 'All Devices') return true;
  if (item.subcategory && item.subcategory.toLowerCase() === sub.toLowerCase()) return true;
  if (item.category.toLowerCase() === sub.toLowerCase()) return true;

  const hay = `${item.title} ${item.caption} ${(item.specs || []).join(' ')}`.toLowerCase();
  if (sub === 'iPhones') return hay.includes('iphone');
  if (sub === 'Androids') return hay.includes('android') || hay.includes('pixel') || hay.includes('galaxy');
  if (sub === 'MacBooks') return hay.includes('macbook');
  if (sub === 'Windows') return hay.includes('windows') || hay.includes('thinkpad');
  if (sub === 'Electronics') {
    return (
      hay.includes('solar') ||
      hay.includes('inverter') ||
      hay.includes('air conditioner') ||
      hay.includes('btu')
    );
  }
  return false;
}

function ShapesShell() {
  const mp = useMarketplace();
  const {
    prefs,
    updatePref,
    toggleTheme,
    addRecentPost,
    removeRecentPost,
    clearRecentHistory,
    resetLocalCache,
  } = useUserPreferences();

  // Route state for '/', '/admin', '/admin/login'
  const [route, setRoute] = useState<'/' | '/admin' | '/admin/login'>(() =>
    normalizeRoute(window.location.pathname),
  );
  // Admin bearer token strictly in React memory (never localStorage/sessionStorage)
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [adminIdentity, setAdminIdentity] = useState<AdminIdentity | null>(null);

  // Public CMS state synced from backend
  const [cmsData, setCmsData] = useState<PublicCmsPayload>({
    articles: [],
    products: [],
    reels: [],
  });

  const [activeView, setActiveView] = useState<ActiveView>('feed');
  const [feedScope, setFeedScope] = useState<FeedScope>('all');
  const [marketTab, setMarketTab] = useState<MarketTab>('all');
  const [deviceSubcategory, setDeviceSubcategory] =
    useState<DeviceSubcategoryFilter>('All Devices');
  const [reelStartIndex, setReelStartIndex] = useState(0);
  const [selectedProductId, setSelectedProductId] = useState<string | null>(null);
  const [previousViewBeforeProduct, setPreviousViewBeforeProduct] =
    useState<ActiveView>('feed');
  const [selectedStoreMerchantId, setSelectedStoreMerchantId] = useState('shapes_inc');
  const [storeSubpage, setStoreSubpage] = useState<StoreSubpage>('channel');
  const [storeChannelTab, setStoreChannelTab] = useState<StoreChannelTab | undefined>(undefined);

  const [merchantFilterId, setMerchantFilterId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchExpanded, setSearchExpanded] = useState(false);
  const [sellPrefill, setSellPrefill] = useState<SellPrefill | null>(null);
  const [bagOpen, setBagOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsPanel, setSettingsPanel] = useState<SettingsPanelId>('root');
  const [signInModalReason, setSignInModalReason] = useState<string | null>(null);
  const [sharePayload, setSharePayload] = useState<SharePayload | null>(null);
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);
  const [swipeBackPx, setSwipeBackPx] = useState(0);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const searchBoxRef = useRef<HTMLDivElement>(null);
  const navStackRef = useRef<ViewSnapshot[]>([]);
  const isRestoringHistoryRef = useRef(false);
  const edgeSwipeStartRef = useRef<{ x: number; y: number } | null>(null);

  const openSettings = useCallback((panel: SettingsPanelId = 'root') => {
    setSettingsPanel(panel);
    setSettingsOpen(true);
  }, []);

  const requireSignIn = useCallback((reason: string) => {
    setSignInModalReason(reason);
  }, []);

  const shapesAi = useShapesAi(route === '/' && activeView === 'ai');

  const navigateRoute = useCallback((next: '/' | '/admin' | '/admin/login') => {
    if (window.location.pathname !== next) {
      window.history.pushState({}, '', next);
    }
    setRoute(next);
  }, []);

  const captureSnapshot = useCallback((): ViewSnapshot => ({
    activeView,
    feedScope,
    marketTab,
    deviceSubcategory,
    selectedProductId,
    selectedStoreMerchantId,
    storeSubpage,
    reelStartIndex,
  }), [
    activeView,
    feedScope,
    marketTab,
    deviceSubcategory,
    selectedProductId,
    selectedStoreMerchantId,
    storeSubpage,
    reelStartIndex,
  ]);

  const applySnapshot = useCallback((snap: ViewSnapshot) => {
    isRestoringHistoryRef.current = true;
    setActiveView(snap.activeView);
    setFeedScope(snap.feedScope);
    setMarketTab(snap.marketTab);
    setDeviceSubcategory(snap.deviceSubcategory);
    setSelectedProductId(snap.selectedProductId);
    setSelectedStoreMerchantId(snap.selectedStoreMerchantId);
    setStoreSubpage(snap.storeSubpage);
    setReelStartIndex(snap.reelStartIndex);
    window.setTimeout(() => {
      isRestoringHistoryRef.current = false;
    }, 0);
  }, []);

  const pushCurrentSnapshot = useCallback(() => {
    if (isRestoringHistoryRef.current) return;
    const snap = captureSnapshot();
    navStackRef.current = [...navStackRef.current.slice(-29), snap];
    try {
      window.history.pushState(
        { shapesViewSnap: true, depth: navStackRef.current.length },
        '',
        window.location.pathname,
      );
    } catch {
      // Ignore history API restrictions
    }
  }, [captureSnapshot]);

  const goBackOneStep = useCallback(() => {
    if (settingsOpen) {
      setSettingsOpen(false);
      return;
    }
    if (sharePayload) {
      setSharePayload(null);
      return;
    }
    if (signInModalReason) {
      setSignInModalReason(null);
      return;
    }
    if (bagOpen) {
      setBagOpen(false);
      return;
    }
    if (searchExpanded) {
      setSearchQuery('');
      setSearchExpanded(false);
      return;
    }
    const prev = navStackRef.current.pop();
    if (prev) {
      applySnapshot(prev);
      return;
    }
    if (activeView !== 'feed') {
      setActiveView('feed');
    }
  }, [
    settingsOpen,
    sharePayload,
    signInModalReason,
    bagOpen,
    searchExpanded,
    activeView,
    applySnapshot,
  ]);

  useEffect(() => {
    const onPopState = () => {
      const nextRoute = normalizeRoute(window.location.pathname);
      setRoute(nextRoute);
      if (nextRoute === '/' && navStackRef.current.length > 0) {
        const prev = navStackRef.current.pop();
        if (prev) applySnapshot(prev);
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [applySnapshot]);

  // Global left-edge swipe-back gesture for touch devices
  useEffect(() => {
    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) {
        edgeSwipeStartRef.current = null;
        return;
      }
      const touch = e.touches[0];
      // Trigger strictly from the left 32px edge so carousels, tabs & maps aren't interrupted
      if (touch.clientX <= 32) {
        edgeSwipeStartRef.current = { x: touch.clientX, y: touch.clientY };
      } else {
        edgeSwipeStartRef.current = null;
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      const start = edgeSwipeStartRef.current;
      if (!start || e.touches.length !== 1) return;
      const touch = e.touches[0];
      const dx = touch.clientX - start.x;
      const dy = Math.abs(touch.clientY - start.y);
      if (dy > 40 && dy > dx) {
        edgeSwipeStartRef.current = null;
        setSwipeBackPx(0);
        return;
      }
      if (dx > 8 && dx > dy * 1.2) {
        setSwipeBackPx(Math.min(110, dx));
      }
    };

    const onTouchEnd = (e: TouchEvent) => {
      const start = edgeSwipeStartRef.current;
      edgeSwipeStartRef.current = null;
      if (!start) {
        setSwipeBackPx(0);
        return;
      }
      const endX = e.changedTouches[0]?.clientX ?? start.x;
      const dx = endX - start.x;
      setSwipeBackPx(0);
      if (dx >= 68) {
        goBackOneStep();
      }
    };

    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('touchend', onTouchEnd, { passive: true });
    return () => {
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
    };
  }, [goBackOneStep]);

  // Close floating search bar when clicking/tapping outside it
  useEffect(() => {
    if (!searchExpanded) return;
    const onOutside = (e: MouseEvent | TouchEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setSearchExpanded(false);
      }
    };
    window.addEventListener('mousedown', onOutside);
    window.addEventListener('touchstart', onOutside);
    return () => {
      window.removeEventListener('mousedown', onOutside);
      window.removeEventListener('touchstart', onOutside);
    };
  }, [searchExpanded]);

  // Deep-link handling for external WhatsApp / Telegram Profile & Price List links
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const storeParam = params.get('store');
    const tabParam = params.get('tab');
    const postParam = params.get('post');
    if (storeParam) {
      setSelectedStoreMerchantId(storeParam);
      setStoreSubpage('channel');
      if (
        tabParam === 'price_lists' ||
        tabParam === 'videos' ||
        tabParam === 'reels' ||
        tabParam === 'posts' ||
        tabParam === 'reviews' ||
        tabParam === 'communities'
      ) {
        setStoreChannelTab(tabParam);
      }
      setActiveView('stores');
    } else if (postParam) {
      setSelectedProductId(postParam);
      setActiveView('product_viewer');
    }
  }, []);

  const loadPublicCms = useCallback(async () => {
    try {
      const res = await fetch('/api/cms/public');
      if (!res.ok) return;
      const data = (await res.json()) as PublicCmsPayload;
      setCmsData({
        articles: Array.isArray(data.articles) ? data.articles : [],
        products: Array.isArray(data.products) ? data.products : [],
        reels: Array.isArray(data.reels) ? data.reels : [],
        pages: data.pages,
      });
    } catch {
      // Non-fatal fallback to built-in catalog seeds
    }
  }, []);

  useEffect(() => {
    void loadPublicCms();
  }, [loadPublicCms]);

  useEffect(() => {
    const onQuotaExceeded = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  const combinedPosts = useMemo(() => {
    return [...cmsData.products, ...mp.posts];
  }, [cmsData.products, mp.posts]);

  const combinedReels = useMemo(() => {
    return [...cmsData.reels, ...mp.reels];
  }, [cmsData.reels, mp.reels]);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredPosts = useMemo(() => {
    return combinedPosts.filter((p) => {
      if (feedScope === 'market') {
        if (marketTab === 'devices') {
          if (p.category === 'Accessories' || p.subcategory === 'Accessories') return false;
          if (!matchesDeviceSubcategory(p, deviceSubcategory)) return false;
        } else if (marketTab === 'accessories') {
          if (p.category !== 'Accessories' && p.subcategory !== 'Accessories') return false;
        }
      }
      if (merchantFilterId && p.merchantId !== merchantFilterId) return false;
      if (normalizedQuery) {
        const hay =
          `${p.title} ${p.caption} ${p.merchantName} ${p.category} ${p.subcategory || ''} ${p.condition}`.toLowerCase();
        if (!hay.includes(normalizedQuery)) return false;
      }
      return true;
    });
  }, [combinedPosts, feedScope, marketTab, deviceSubcategory, merchantFilterId, normalizedQuery]);

  const filteredReels = useMemo(() => {
    const base = combinedReels.filter((r) => {
      if (feedScope === 'market') {
        if (marketTab === 'devices') {
          if (r.category === 'Accessories' || r.subcategory === 'Accessories') return false;
        } else if (marketTab === 'accessories') {
          if (r.category !== 'Accessories' && r.subcategory !== 'Accessories') return false;
        }
      }
      if (merchantFilterId && r.merchantId !== merchantFilterId) return false;
      if (normalizedQuery) {
        const hay =
          `${r.title} ${r.caption} ${r.merchantName} ${r.category} ${r.subcategory || ''}`.toLowerCase();
        if (!hay.includes(normalizedQuery)) return false;
      }
      return true;
    });

    if (feedScope === 'market' && marketTab === 'devices' && deviceSubcategory !== 'All Devices') {
      const exactSub = base.filter((r) => matchesDeviceSubcategory(r, deviceSubcategory));
      if (exactSub.length > 0) return exactSub;
    }
    return base;
  }, [combinedReels, feedScope, marketTab, deviceSubcategory, merchantFilterId, normalizedQuery]);

  const filteredMerchants = useMemo(() => {
    if (!normalizedQuery) return mp.merchants;
    return mp.merchants.filter((m) =>
      `${m.storeName} ${m.handle} ${m.city} ${m.specialty} ${m.bio}`
        .toLowerCase()
        .includes(normalizedQuery),
    );
  }, [mp.merchants, normalizedQuery]);

  const filteredCustomerRequests = useMemo(() => {
    if (!normalizedQuery) return mp.customerRequests;
    return mp.customerRequests.filter((r) =>
      `${r.gadgetTitle} ${r.merchantName} ${r.category} ${r.status}`
        .toLowerCase()
        .includes(normalizedQuery),
    );
  }, [mp.customerRequests, normalizedQuery]);

  const filteredMerchantRequests = useMemo(() => {
    if (!normalizedQuery) return mp.merchantRequests;
    return mp.merchantRequests.filter((r) =>
      `${r.gadgetTitle} ${r.customerName} ${r.category} ${r.status}`
        .toLowerCase()
        .includes(normalizedQuery),
    );
  }, [mp.merchantRequests, normalizedQuery]);

  const filteredMerchantOrders = useMemo(() => {
    if (!normalizedQuery) return mp.merchantOrders;
    return mp.merchantOrders.filter((o) =>
      `${o.itemTitle} ${o.buyerName} ${o.shippingCity} ${o.status}`
        .toLowerCase()
        .includes(normalizedQuery),
    );
  }, [mp.merchantOrders, normalizedQuery]);

  const bagPosts = useMemo(
    () => combinedPosts.filter((p) => mp.bagPostIds.includes(p.id)),
    [combinedPosts, mp.bagPostIds],
  );

  const likedCount = useMemo(() => {
    const postLikes = Object.values(mp.likedPostIds).filter(Boolean).length;
    const reelLikes = Object.values(mp.likedReelIds).filter(Boolean).length;
    return postLikes + reelLikes;
  }, [mp.likedPostIds, mp.likedReelIds]);

  const activeMerchantFilter = mp.merchants.find((m) => m.id === merchantFilterId) || null;
  const isReelsMode = route === '/' && activeView === 'reels';
  const isAiMode = route === '/' && activeView === 'ai';

  const activeProductPost = useMemo(
    () =>
      selectedProductId
        ? combinedPosts.find((p) => p.id === selectedProductId) || null
        : null,
    [combinedPosts, selectedProductId],
  );

  const openProductViewer = useCallback(
    (postId: string) => {
      addRecentPost(postId);
      if (activeView !== 'product_viewer' || selectedProductId !== postId) {
        pushCurrentSnapshot();
      }
      if (activeView !== 'product_viewer') {
        setPreviousViewBeforeProduct(activeView === 'reels' ? 'feed' : activeView);
      }
      setSelectedProductId(postId);
      setActiveView('product_viewer');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [activeView, selectedProductId, addRecentPost, pushCurrentSnapshot],
  );

  const openMerchantStore = useCallback(
    (merchantId: string, nextSubpage: StoreSubpage = 'channel') => {
      if (
        activeView !== 'stores' ||
        selectedStoreMerchantId !== merchantId ||
        storeSubpage !== nextSubpage
      ) {
        pushCurrentSnapshot();
      }
      setSelectedStoreMerchantId(merchantId);
      setStoreSubpage(nextSubpage);
      setActiveView('stores');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [activeView, selectedStoreMerchantId, storeSubpage, pushCurrentSnapshot],
  );

  const handleNavigate = (view: ActiveView) => {
    if (view === 'studio' && !mp.isMerchantActive) {
      openMerchantStore(selectedStoreMerchantId, 'channel');
      return;
    }
    if (view === 'sell') {
      // Sell flow is merged into the merchant's Public Information & Support sub-page
      openMerchantStore(selectedStoreMerchantId || mp.merchants[0]?.id || 'shapes_inc', 'info');
      return;
    }
    if (view !== activeView) {
      pushCurrentSnapshot();
    }
    if (view === 'stores') {
      setStoreSubpage('channel');
    }
    if (view === 'ai') {
      shapesAi.markAiRead();
    }
    setActiveView(view);
  };

  const handleSelectFeedScope = (scope: FeedScope) => {
    if (scope !== feedScope) {
      pushCurrentSnapshot();
    }
    setFeedScope(scope);
    if (scope !== 'market') {
      setMarketTab('all');
      setDeviceSubcategory('All Devices');
    }
  };

  const handleSelectMarketTab = (tab: MarketTab) => {
    setMarketTab(tab);
    if (tab !== 'devices') {
      setDeviceSubcategory('All Devices');
    }
  };

  const handleInspectReelProduct = (reel: GadgetReel) => {
    const matchedPost =
      combinedPosts.find((p) => p.id === reel.linkedPostId) ||
      combinedPosts.find(
        (p) =>
          (reel.subcategory && p.subcategory === reel.subcategory) ||
          p.category === reel.category,
      ) ||
      combinedPosts[0];
    if (matchedPost) {
      openProductViewer(matchedPost.id);
    } else {
      setFeedScope('all');
      setActiveView('feed');
    }
  };

  const openSearch = () => {
    setSearchExpanded(true);
    window.setTimeout(() => searchInputRef.current?.focus(), 20);
  };

  const closeSearch = () => {
    setSearchQuery('');
    setSearchExpanded(false);
  };

  // ===========================================================================
  // Private Routes: /admin/login & /admin
  // ===========================================================================
  if (route === '/admin/login' || (route === '/admin' && !adminToken)) {
    return (
      <AdminLoginView
        onSuccess={(token, admin) => {
          setAdminToken(token);
          setAdminIdentity(admin);
          navigateRoute('/admin');
        }}
        onBackPublic={() => navigateRoute('/')}
      />
    );
  }

  if (route === '/admin' && adminToken) {
    return (
      <AdminDashboardView
        adminToken={adminToken}
        admin={adminIdentity}
        onUnauthorized={() => {
          setAdminToken(null);
          setAdminIdentity(null);
          navigateRoute('/admin/login');
        }}
        onLogout={() => {
          setAdminToken(null);
          setAdminIdentity(null);
          navigateRoute('/admin/login');
        }}
        onViewPublicSite={() => navigateRoute('/')}
        onCmsMutated={() => void loadPublicCms()}
      />
    );
  }

  const bottomNavItems: {
    id: ActiveView;
    label: string;
    icon: typeof User;
  }[] = [
    { id: 'profile', label: 'Profile', icon: User },
    { id: 'feed', label: 'Feed', icon: LayoutGrid },
    { id: 'reels', label: 'Reels', icon: Film },
    { id: 'stores', label: 'Stores', icon: Store },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F7F5] dark:bg-[#111110] text-[#141413] dark:text-[#F4F4F0] transition-colors">
      {/* Google Maps Quota Warning Banner */}
      {mapsQuotaExceeded && (
        <div
          role="alert"
          className="sticky top-0 z-50 bg-amber-100 dark:bg-amber-950/90 border-b border-amber-300 dark:border-amber-800 text-amber-950 dark:text-amber-100 px-4 py-2 text-xs flex items-center justify-center gap-2"
        >
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>
            Map quota limit reached for this session — interactive map rendering is temporarily
            limited while shipment checkpoints remain live.
          </span>
        </div>
      )}

      {/* Single-line Top Bar: 7-Dot Cube Logo + Shapes + All/News/Market/Delivery/Price Tracker/Calculator/Tracking + Sign in / Bag */}
      {!isReelsMode && !isAiMode && (
        <Header
          activeView={activeView}
          feedScope={feedScope}
          onSelectFeedScope={handleSelectFeedScope}
          onNavigate={handleNavigate}
          activeMerchantFilterName={activeMerchantFilter?.storeName || null}
          onClearMerchantFilter={() => setMerchantFilterId(null)}
          isSignedIn={Boolean(mp.firebaseUser)}
          bagCount={mp.bagPostIds.length}
          onOpenBag={() => setBagOpen(true)}
          onSignIn={() => void mp.signInWithGoogle()}
        />
      )}

      {/* Main Content */}
      {isReelsMode ? (
        <ReelsView
          reels={filteredReels}
          posts={combinedPosts}
          merchants={mp.merchants}
          initialIndex={reelStartIndex}
          likedReelIds={mp.likedReelIds}
          hasUnreadAi={shapesAi.hasUnreadAi}
          isSignedIn={Boolean(mp.firebaseUser)}
          defaultCity={prefs.defaultCity}
          onToggleLike={(r) => void mp.toggleReelLike(r)}
          onNavigate={handleNavigate}
          onInspectProduct={handleInspectReelProduct}
          onOpenMerchantStore={(merchantId) => openMerchantStore(merchantId, 'channel')}
          onShareItem={setSharePayload}
          onRequireSignIn={requireSignIn}
          onReservePost={mp.placeOrder}
          onSearchFromReels={() => {
            setActiveView('feed');
            openSearch();
          }}
        />
      ) : isAiMode ? (
        <AiAssistantView
          posts={combinedPosts}
          turns={shapesAi.turns}
          loading={shapesAi.loading}
          isSignedIn={Boolean(mp.firebaseUser)}
          busyAction={mp.busyAction}
          onSendPrompt={shapesAi.sendPrompt}
          onSubmitGadgetRequest={mp.submitGadgetRequest}
          onMarkSuggestionSubmitted={shapesAi.markSuggestionSubmitted}
          onRequireSignIn={requireSignIn}
          onNavigate={handleNavigate}
          onClearChat={shapesAi.clearChat}
          onBack={goBackOneStep}
          onNotify={mp.notify}
        />
      ) : (
        <main className="flex-1 max-w-[1280px] w-full mx-auto px-4 sm:px-6 py-6 sm:py-10 pb-24">
          {activeView === 'profile' && (
            <ProfileView
              userProfile={mp.userProfile}
              prefs={prefs}
              posts={combinedPosts}
              reels={combinedReels}
              bagPosts={bagPosts}
              likedPostIds={mp.likedPostIds}
              likedReelIds={mp.likedReelIds}
              likedCount={likedCount}
              bagCount={mp.bagPostIds.length}
              customerRequests={mp.customerRequests}
              customerOrders={mp.customerOrders}
              gadgetRequests={mp.gadgetRequests}
              customerEnquiries={mp.customerEnquiries}
              merchantEnquiries={mp.merchantEnquiries}
              merchantOrders={mp.merchantOrders}
              merchants={mp.merchants}
              ownedMerchants={mp.ownedMerchants}
              referralCodes={mp.referralCodes}
              hasUnreadAi={shapesAi.hasUnreadAi}
              isNativeAdminOrMerchant={mp.isNativeAdminOrMerchant}
              isMerchantActive={mp.isMerchantActive}
              viewAsCustomer={mp.viewAsCustomer}
              setViewAsCustomer={mp.setViewAsCustomer}
              busyAction={mp.busyAction}
              onUpdatePref={updatePref}
              onRemoveRecentPost={removeRecentPost}
              onSignIn={() => void mp.signInWithGoogle()}
              onSignOut={mp.signOutUser}
              onUpdateOrderStatus={mp.updateOrderStatus}
              onGenerateReferralCode={mp.generateReferralCode}
              onRevokeReferralCode={mp.revokeReferralCode}
              onRedeemReferralCode={mp.redeemReferralCodeAndUpgrade}
              onOpenProductViewer={openProductViewer}
              onGoToReels={(startIdx = 0) => {
                setReelStartIndex(startIdx);
                setActiveView('reels');
              }}
              onOpenMerchantStore={(merchantId, subpage = 'channel') =>
                openMerchantStore(merchantId, subpage)
              }
              onOpenSettings={openSettings}
              onOpenSearch={openSearch}
              onNavigate={handleNavigate}
              onOpenBag={() => setBagOpen(true)}
              onNotify={mp.notify}
            />
          )}

          {activeView === 'feed' && (
            <FeedView
              posts={filteredPosts}
              reels={filteredReels}
              feedScope={feedScope}
              marketTab={marketTab}
              onSelectMarketTab={handleSelectMarketTab}
              deviceSubcategory={deviceSubcategory}
              onSelectDeviceSubcategory={setDeviceSubcategory}
              heroPage={cmsData.pages?.hero}
              likedPostIds={mp.likedPostIds}
              bagPostIds={mp.bagPostIds}
              isSignedIn={Boolean(mp.firebaseUser)}
              density={prefs.density}
              onToggleLike={(p) => void mp.togglePostLike(p)}
              onToggleBag={mp.toggleBagItem}
              onOpenProductViewer={(post) => openProductViewer(post.id)}
              onOpenMerchantStore={(merchantId) => openMerchantStore(merchantId, 'channel')}
              onGoToSell={() =>
                openMerchantStore(
                  selectedStoreMerchantId || mp.merchants[0]?.id || 'shapes_inc',
                  'info',
                )
              }
              onGoToReels={(startIdx = 0) => {
                setReelStartIndex(startIdx);
                setActiveView('reels');
              }}
              onRequireSignIn={requireSignIn}
              onShareItem={setSharePayload}
              onNotify={mp.notify}
            />
          )}

          {activeView === 'product_viewer' && activeProductPost && (
            <ProductViewerView
              post={activeProductPost}
              allPosts={combinedPosts}
              allReels={combinedReels}
              merchants={mp.merchants}
              likedPostIds={mp.likedPostIds}
              bagPostIds={mp.bagPostIds}
              isSignedIn={Boolean(mp.firebaseUser)}
              defaultCity={prefs.defaultCity}
              customerRequests={filteredCustomerRequests}
              busyAction={mp.busyAction}
              onBack={() => setActiveView(previousViewBeforeProduct)}
              onSelectPost={(id) => openProductViewer(id)}
              onOpenMerchantStore={(merchantId, sub = 'channel') =>
                openMerchantStore(merchantId, sub)
              }
              onToggleLike={(p) => void mp.togglePostLike(p)}
              onToggleBag={mp.toggleBagItem}
              onReserveNow={mp.placeOrder}
              onFetchComments={mp.fetchPostComments}
              onAddComment={mp.addPostComment}
              onGoToReels={(idx) => {
                setReelStartIndex(idx);
                setActiveView('reels');
              }}
              onGoToCalculator={() => setActiveView('calculator')}
              onSignIn={() => void mp.signInWithGoogle()}
              onSubmitSellRequest={mp.submitSellRequest}
              onSubscribeMessages={mp.subscribeSellMessages}
              onSendMessage={mp.sendSellMessage}
              onRespondOffer={mp.customerRespondToOffer}
              onRequireSignIn={requireSignIn}
              onShareItem={setSharePayload}
              onNotify={mp.notify}
            />
          )}

          {activeView === 'news' && (
            <NewsView
              searchQuery={searchQuery}
              cmsArticles={cmsData.articles}
              onNavigate={handleNavigate}
            />
          )}

          {activeView === 'delivery' && (
            <DeliveryView
              orders={mp.customerOrders}
              theme={prefs.theme}
              deliveryOverrides={cmsData.pages?.delivery}
            />
          )}

          {activeView === 'price_tracker' && (
            <PriceTrackerView
              searchQuery={searchQuery}
              onNavigate={handleNavigate}
              onOpenMerchantStore={(merchantId) => openMerchantStore(merchantId, 'channel')}
            />
          )}

          {activeView === 'request_gadget' && (
            <RequestGadgetView
              requests={mp.gadgetRequests}
              localOffers={mp.localOffers}
              merchants={mp.merchants}
              ownedMerchants={mp.ownedMerchants}
              isSignedIn={Boolean(mp.firebaseUser)}
              isMerchantActive={mp.isMerchantActive}
              currentUid={mp.firebaseUser?.uid || null}
              defaultCity={prefs.defaultCity}
              busyAction={mp.busyAction}
              onSubmitRequest={mp.submitGadgetRequest}
              onSubscribeOffers={mp.subscribeRequestOffers}
              onSubmitOffer={mp.submitGadgetOffer}
              onAcceptOffer={mp.acceptGadgetOffer}
              onOpenMerchantStore={(merchantId) => openMerchantStore(merchantId, 'channel')}
              onRequireSignIn={requireSignIn}
              onNavigate={handleNavigate}
            />
          )}

          {activeView === 'calculator' && (
            <CalculatorView
              onSubmitToSell={(prefill) => {
                setSellPrefill(prefill);
                openMerchantStore(mp.merchants[0]?.id || 'shapes_inc', 'info');
              }}
            />
          )}

          {activeView === 'tracking' && (
            <TrackingView defaultCity={prefs.defaultCity} onNotify={mp.notify} />
          )}

          {(activeView === 'stores' || activeView === 'sell') && (
            <StoresView
              merchants={filteredMerchants}
              allMerchants={mp.merchants}
              posts={combinedPosts}
              reels={combinedReels}
              selectedMerchantId={selectedStoreMerchantId}
              initialSubpage={activeView === 'sell' ? 'info' : storeSubpage}
              initialChannelTab={storeChannelTab}
              aboutOverrides={cmsData.pages?.about}
              sellPrefill={sellPrefill}
              customerRequests={filteredCustomerRequests}
              isSignedIn={Boolean(mp.firebaseUser)}
              defaultCity={prefs.defaultCity}
              busyAction={mp.busyAction}
              isNativeAdminOrMerchant={mp.isNativeAdminOrMerchant}
              viewAsCustomer={mp.viewAsCustomer}
              setViewAsCustomer={mp.setViewAsCustomer}
              onSelectMerchant={(merchantId) => setSelectedStoreMerchantId(merchantId)}
              onSubpageChange={setStoreSubpage}
              onChannelTabChange={setStoreChannelTab}
              onShareItem={setSharePayload}
              onOpenProductViewer={(postId) => openProductViewer(postId)}
              onGoToReels={(idx) => {
                setReelStartIndex(idx);
                setActiveView('reels');
              }}
              onSignIn={() => void mp.signInWithGoogle()}
              onRequireSignIn={requireSignIn}
              onSubmitSellRequest={mp.submitSellRequest}
              onSubmitEnquiry={mp.submitMerchantEnquiry}
              onSubscribeReviews={mp.subscribeMerchantReviews}
              onSubmitReview={mp.submitMerchantReview}
              onSubscribeMessages={mp.subscribeSellMessages}
              onSendMessage={mp.sendSellMessage}
              onRespondOffer={mp.customerRespondToOffer}
              onNavigate={handleNavigate}
              onNotify={mp.notify}
            />
          )}

          {activeView === 'studio' && mp.isMerchantActive && (
            <MerchantStudioView
              ownedMerchants={mp.ownedMerchants}
              allMerchants={mp.merchants}
              posts={combinedPosts}
              merchantRequests={filteredMerchantRequests}
              merchantOrders={filteredMerchantOrders}
              gadgetRequests={mp.gadgetRequests}
              localOffers={mp.localOffers}
              merchantEnquiries={mp.merchantEnquiries}
              localReviews={mp.localReviews}
              cloudSeeded={mp.cloudSeeded}
              busyAction={mp.busyAction}
              onInitializeCatalog={mp.initializeCloudCatalog}
              onSubscribeMessages={mp.subscribeSellMessages}
              onSendMessage={mp.sendSellMessage}
              onSendOffer={mp.merchantSendOffer}
              onDeclineRequest={mp.merchantDeclineRequest}
              onSubmitGadgetOffer={mp.submitGadgetOffer}
              onUpdateEnquiryStatus={mp.updateEnquiryStatus}
              onRelistGadget={mp.relistCustomerGadget}
              onPublishPost={mp.publishMerchantPost}
              onPublishReel={mp.publishMerchantReel}
              onUpdateOrderStatus={mp.updateOrderStatus}
              userProfile={mp.userProfile}
              referralCodes={mp.referralCodes}
              onGenerateReferralCode={mp.generateReferralCode}
              onRevokeReferralCode={mp.revokeReferralCode}
              onRedeemReferralCode={mp.redeemReferralCodeAndUpgrade}
              onOpenMerchantStore={(merchantId) => openMerchantStore(merchantId, 'channel')}
              onOpenSettings={() => openSettings('root')}
              onOpenProfile={() => handleNavigate('profile')}
              onShareItem={setSharePayload}
              onNotify={mp.notify}
            />
          )}
        </main>
      )}

      {/* Minimalist Footer (Hidden in Reels & AI Chat) */}
      {!isReelsMode && !isAiMode && (
        <footer className="border-t border-[#E4E4E0] dark:border-[#2A2A27] bg-white dark:bg-[#191918] pb-20">
          <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-6 flex flex-wrap items-center justify-between gap-4 text-xs text-[#686763] dark:text-[#A1A19B]">
            <p>Shapes · Verified gadget dealers &amp; pricing network.</p>
            <div className="flex flex-wrap items-center gap-4 sm:gap-5">
              <button
                type="button"
                onClick={() => handleNavigate('news')}
                className="hover:text-[#141413] dark:hover:text-[#F4F4F0]"
              >
                News
              </button>
              <button
                type="button"
                onClick={() => {
                  handleSelectFeedScope('market');
                  handleNavigate('feed');
                }}
                className="hover:text-[#141413] dark:hover:text-[#F4F4F0]"
              >
                Market
              </button>
              <button
                type="button"
                onClick={() => handleNavigate('request_gadget')}
                className="hover:text-[#141413] dark:hover:text-[#F4F4F0]"
              >
                Request
              </button>
              <button
                type="button"
                onClick={() => handleNavigate('delivery')}
                className="hover:text-[#141413] dark:hover:text-[#F4F4F0]"
              >
                Delivery
              </button>
              <button
                type="button"
                onClick={() => handleNavigate('price_tracker')}
                className="hover:text-[#141413] dark:hover:text-[#F4F4F0]"
              >
                Price Tracker
              </button>
              <button
                type="button"
                onClick={() => handleNavigate('calculator')}
                className="hover:text-[#141413] dark:hover:text-[#F4F4F0]"
              >
                Calculator
              </button>
              <button
                type="button"
                onClick={() => handleNavigate('tracking')}
                className="hover:text-[#141413] dark:hover:text-[#F4F4F0]"
              >
                Tracking
              </button>
              <button
                type="button"
                onClick={() => handleNavigate('stores')}
                className="hover:text-[#141413] dark:hover:text-[#F4F4F0]"
              >
                About Shapes Devices
              </button>
              <button
                type="button"
                onClick={() => handleNavigate('ai')}
                className="hover:text-[#141413] dark:hover:text-[#F4F4F0]"
              >
                Shapes AI
              </button>
              <button
                type="button"
                onClick={() => navigateRoute(adminToken ? '/admin' : '/admin/login')}
                className="hover:text-[#D94E28] font-mono"
              >
                Admin Portal
              </button>
            </div>
          </div>
        </footer>
      )}

      {/* Centered Bottom Navigation Oval (left) + Search & AI Icon Oval (right) */}
      {!isReelsMode && !isAiMode && (
        <div className="fixed bottom-4 sm:bottom-5 inset-x-0 z-30 pointer-events-none flex justify-center px-4">
          {!searchExpanded ? (
            <div className="pointer-events-auto flex items-center gap-3 sm:gap-5">
              <nav
                aria-label="Bottom icon navigation"
                className="flex items-center gap-0.5 sm:gap-1 px-1 py-0.5 rounded-full bg-white/90 dark:bg-[#191918]/90 backdrop-blur-md border border-[#E4E4E0] dark:border-[#2A2A27] shadow-md"
              >
                {bottomNavItems.map((item) => {
                  const Icon = item.icon;
                  const active = activeView === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleNavigate(item.id)}
                      aria-label={item.label}
                      title={item.label}
                      aria-current={active ? 'page' : undefined}
                      className={`w-9 h-9 rounded-full inline-flex items-center justify-center transition-colors ${
                        active
                          ? 'bg-[#D94E28]/12 text-[#D94E28]'
                          : 'text-[#141413]/85 dark:text-[#F4F4F0]/85 hover:bg-[#EBEBE6]/70 dark:hover:bg-[#2C2C28]/80 hover:text-[#141413] dark:hover:text-white'
                      }`}
                    >
                      <Icon className="w-5 h-5" />
                    </button>
                  );
                })}
              </nav>

              {/* Compact Right Oval: Search Icon + AI Icon strictly to the right of Search */}
              <div className="ml-2 sm:ml-4 flex items-center gap-0.5 px-1 py-0.5 rounded-full bg-white/90 dark:bg-[#191918]/90 backdrop-blur-md border border-[#E4E4E0] dark:border-[#2A2A27] shadow-md">
                <button
                  type="button"
                  onClick={openSearch}
                  aria-label="Search gadgets and info"
                  title="Search"
                  className={`w-9 h-9 rounded-full inline-flex items-center justify-center transition-colors ${
                    normalizedQuery
                      ? 'text-[#D94E28]'
                      : 'text-[#141413]/85 dark:text-[#F4F4F0]/85 hover:bg-[#EBEBE6] dark:hover:bg-[#2C2C28] hover:text-[#141413] dark:hover:text-white'
                  }`}
                >
                  <Search className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleNavigate('ai')}
                  aria-label={
                    shapesAi.hasUnreadAi ? 'Ask Shapes AI (unread notification)' : 'Ask Shapes AI'
                  }
                  title="Shapes AI"
                  aria-current={activeView === 'ai' ? 'page' : undefined}
                  className={`relative w-9 h-9 rounded-full inline-flex items-center justify-center transition-colors ${
                    activeView === 'ai'
                      ? 'bg-[#D94E28]/12 text-[#D94E28]'
                      : 'text-[#141413]/85 dark:text-[#F4F4F0]/85 hover:bg-[#EBEBE6] dark:hover:bg-[#2C2C28] hover:text-[#141413] dark:hover:text-white'
                  }`}
                >
                  <Sparkles className="w-5 h-5" />
                  {shapesAi.hasUnreadAi && (
                    <span
                      aria-hidden="true"
                      className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#D94E28] ring-2 ring-white dark:ring-[#191918]"
                    />
                  )}
                </button>
              </div>
            </div>
          ) : (
            <div
              ref={searchBoxRef}
              role="search"
              aria-label="Global marketplace search"
              className="pointer-events-auto flex items-center gap-2 w-full max-w-lg bg-white/95 dark:bg-[#191918]/95 backdrop-blur-md border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl px-2 py-1.5 shadow-lg"
            >
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#686763] dark:text-[#A1A19B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  ref={searchInputRef}
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search devices, iPhones, solar inverters, news, or prices..."
                  aria-label="Search devices, accessories, news, or prices"
                  className="w-full pl-9 pr-2 py-1.5 text-xs sm:text-sm bg-transparent text-[#141413] dark:text-[#F4F4F0] placeholder:text-[#686763] dark:placeholder:text-[#A1A19B] focus:outline-none"
                />
              </div>
              {normalizedQuery && activeView !== 'feed' && (
                <button
                  type="button"
                  onClick={() => handleNavigate('feed')}
                  className="px-3 py-1.5 text-xs font-medium bg-[#141413] dark:bg-[#F4F4F0] text-white dark:text-[#141413] rounded-lg whitespace-nowrap shrink-0"
                >
                  Feed ({filteredPosts.length})
                </button>
              )}
              <button
                type="button"
                onClick={closeSearch}
                aria-label="Close search"
                className="w-9 h-9 inline-flex items-center justify-center rounded-lg text-[#686763] dark:text-[#A1A19B] hover:text-[#141413] dark:hover:text-[#F4F4F0] shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      )}

      <BagDrawer
        open={bagOpen}
        onClose={() => setBagOpen(false)}
        userProfile={mp.userProfile}
        bagPosts={bagPosts}
        orders={mp.customerOrders}
        defaultCity={prefs.defaultCity}
        onRemoveFromBag={mp.toggleBagItem}
        onCheckoutItem={mp.placeOrder}
        onSignOut={mp.signOutUser}
        onRequireSignIn={requireSignIn}
      />

      <SignInModal
        open={Boolean(signInModalReason)}
        reason={signInModalReason}
        onClose={() => setSignInModalReason(null)}
        onSignIn={mp.signInWithGoogle}
      />

      <ShareSheetModal
        payload={sharePayload}
        onClose={() => setSharePayload(null)}
        onNotify={mp.notify}
      />

      <SettingsView
        open={settingsOpen}
        initialPanel={settingsPanel}
        onClose={() => setSettingsOpen(false)}
        userProfile={mp.userProfile}
        prefs={prefs}
        onUpdatePref={updatePref}
        onToggleTheme={toggleTheme}
        onClearHistory={clearRecentHistory}
        onResetLocalCache={resetLocalCache}
        bagCount={mp.bagPostIds.length}
        likedCount={likedCount}
        customerOrders={mp.customerOrders}
        gadgetRequests={mp.gadgetRequests}
        customerEnquiries={mp.customerEnquiries}
        merchants={mp.merchants}
        ownedMerchants={mp.ownedMerchants}
        referralCodes={mp.referralCodes}
        isNativeAdminOrMerchant={mp.isNativeAdminOrMerchant}
        viewAsCustomer={mp.viewAsCustomer}
        setViewAsCustomer={mp.setViewAsCustomer}
        busyAction={mp.busyAction}
        onSignIn={() => void mp.signInWithGoogle()}
        onSignOut={mp.signOutUser}
        onUpdateDisplayName={mp.updateDisplayName}
        onUpdateOrderStatus={mp.updateOrderStatus}
        onGenerateReferralCode={mp.generateReferralCode}
        onRevokeReferralCode={mp.revokeReferralCode}
        onRedeemReferralCode={mp.redeemReferralCodeAndUpgrade}
        onOpenMerchantStore={(merchantId, subpage = 'channel') =>
          openMerchantStore(merchantId, subpage)
        }
        onNavigate={handleNavigate}
        onNotify={mp.notify}
      />

      {/* Left-Edge Swipe-Back Visual Indicator */}
      {swipeBackPx > 8 && (
        <div
          aria-hidden="true"
          style={{ transform: `translate3d(${Math.min(56, swipeBackPx * 0.55) - 44}px, -50%, 0)` }}
          className={`fixed left-0 top-1/2 z-[60] w-11 h-11 rounded-full flex items-center justify-center shadow-lg pointer-events-none transition-colors ${
            swipeBackPx >= 68
              ? 'bg-[#D94E28] text-white'
              : 'bg-white/95 dark:bg-[#191918]/95 text-[#141413] dark:text-[#F4F4F0] border border-[#E4E4E0] dark:border-[#2A2A27]'
          }`}
        >
          <ArrowLeft className="w-5 h-5" />
        </div>
      )}

      {/* Toast Feedback */}
      {mp.toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-16 right-4 sm:right-5 z-50 bg-[#141413] dark:bg-[#F4F4F0] text-white dark:text-[#141413] text-xs font-medium px-4 py-3 rounded-lg shadow-lg max-w-sm"
        >
          {mp.toastMessage}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ShapesShell />
    </ErrorBoundary>
  );
}
