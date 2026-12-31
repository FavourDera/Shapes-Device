import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BadgeCheck,
  Bell,
  Check,
  ChevronDown,
  ChevronRight,
  Film,
  Inbox,
  Link2,
  LogOut,
  MapPin,
  MessageSquare,
  MoreVertical,
  Package,
  Radio,
  Search,
  Settings,
  Share2,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Store,
  Tag,
  ThumbsUp,
  Trash2,
  User as UserIcon,
  X,
} from 'lucide-react';
import type {
  ActiveView,
  GadgetOrder,
  GadgetPost,
  GadgetReel,
  GadgetRequest,
  MerchantEnquiry,
  MerchantStore,
  OrderStatus,
  ReferralCode,
  SellRequest,
  UserProfile,
} from '../types/marketplace';
import type { UserPreferences } from '../hooks/useUserPreferences';
import type { SettingsPanelId } from './SettingsView';
import { SafeImage } from './SafeImage';
import { ReferralNetworkPanel } from './ReferralNetworkPanel';
import {
  copyTextToClipboard,
  getMerchantPriceListUrl,
  getMerchantProfileUrl,
} from '../utils/storeLinks';

type LibraryFilter = 'recent' | 'bag' | 'orders' | 'requests' | 'enquiries' | 'referrals' | 'listings';
type ProfileDrawer = 'none' | 'notifications' | 'liked' | 'orders' | 'enquiries' | 'referrals' | 'listings';

interface ProfileViewProps {
  userProfile: UserProfile | null;
  prefs: UserPreferences;
  posts: GadgetPost[];
  reels: GadgetReel[];
  bagPosts: GadgetPost[];
  likedPostIds: Record<string, boolean>;
  likedReelIds: Record<string, boolean>;
  likedCount: number;
  bagCount: number;
  customerRequests: SellRequest[];
  customerOrders: GadgetOrder[];
  gadgetRequests: GadgetRequest[];
  customerEnquiries: MerchantEnquiry[];
  merchantEnquiries: MerchantEnquiry[];
  merchantOrders: GadgetOrder[];
  merchants: MerchantStore[];
  ownedMerchants: MerchantStore[];
  referralCodes: ReferralCode[];
  hasUnreadAi: boolean;
  isNativeAdminOrMerchant: boolean;
  isMerchantActive: boolean;
  viewAsCustomer: boolean;
  setViewAsCustomer: (val: boolean) => void;
  busyAction: string | null;
  onUpdatePref: <K extends keyof UserPreferences>(key: K, val: UserPreferences[K]) => void;
  onRemoveRecentPost: (postId: string) => void;
  onSignIn: () => void;
  onSignOut: () => Promise<void>;
  onUpdateOrderStatus: (orderId: string, status: OrderStatus) => Promise<void>;
  onGenerateReferralCode: (note?: string, preferredMerchantId?: string) => Promise<ReferralCode | null>;
  onRevokeReferralCode: (code: string) => Promise<void>;
  onRedeemReferralCode: (input: {
    code: string;
    storeName: string;
    handle: string;
    city: string;
    specialty: string;
    bio: string;
  }) => Promise<{ ok: boolean; error?: string; merchantId?: string }>;
  onOpenProductViewer: (postId: string) => void;
  onGoToReels: (startIdx?: number) => void;
  onOpenMerchantStore: (merchantId: string, subpage?: 'channel' | 'info' | 'rules') => void;
  onOpenSettings: (panel?: SettingsPanelId) => void;
  onOpenSearch: () => void;
  onNavigate: (view: ActiveView) => void;
  onOpenBag: () => void;
  onNotify: (msg: string) => void;
}

function buildHandle(profile: UserProfile | null, primaryStore?: MerchantStore): string {
  if (primaryStore?.handle) return `@${primaryStore.handle.replace(/^@/, '')}`;
  if (!profile) return '@guest';
  const base = (profile.email.split('@')[0] || profile.displayName)
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '');
  return `@${base || 'shapesuser'}`;
}

export function ProfileView({
  userProfile,
  prefs,
  posts,
  reels,
  bagPosts,
  likedPostIds,
  likedReelIds,
  likedCount,
  bagCount,
  customerRequests,
  customerOrders,
  gadgetRequests,
  customerEnquiries,
  merchantEnquiries,
  merchantOrders,
  merchants,
  ownedMerchants,
  referralCodes,
  hasUnreadAi,
  isNativeAdminOrMerchant,
  isMerchantActive,
  viewAsCustomer,
  setViewAsCustomer,
  busyAction,
  onUpdatePref,
  onRemoveRecentPost,
  onSignIn,
  onSignOut,
  onUpdateOrderStatus,
  onGenerateReferralCode,
  onRevokeReferralCode,
  onRedeemReferralCode,
  onOpenProductViewer,
  onGoToReels,
  onOpenMerchantStore,
  onOpenSettings,
  onOpenSearch,
  onNavigate,
  onOpenBag,
  onNotify,
}: ProfileViewProps) {
  const [accountsMenuOpen, setAccountsMenuOpen] = useState(false);
  const [libraryFilter, setLibraryFilter] = useState<LibraryFilter>('recent');
  const [activeDrawer, setActiveDrawer] = useState<ProfileDrawer>('none');
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!accountsMenuOpen) return;
    const onClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setAccountsMenuOpen(false);
      }
    };
    window.addEventListener('mousedown', onClickOutside);
    return () => window.removeEventListener('mousedown', onClickOutside);
  }, [accountsMenuOpen]);

  useEffect(() => {
    if (activeDrawer === 'none') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveDrawer('none');
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeDrawer]);

  const primaryStore = ownedMerchants[0] || (isMerchantActive ? merchants[0] : undefined);
  const showMerchantIdentity = Boolean(isMerchantActive && primaryStore);
  const handleText = buildHandle(userProfile, showMerchantIdentity ? primaryStore : undefined);

  const likedPosts = useMemo(
    () => posts.filter((p) => likedPostIds[p.id]),
    [posts, likedPostIds],
  );
  const likedReels = useMemo(
    () => reels.filter((r) => likedReelIds[r.id]),
    [reels, likedReelIds],
  );

  const ownedStoreIds = useMemo(() => new Set(ownedMerchants.map((m) => m.id)), [ownedMerchants]);
  const myListings = useMemo(
    () => posts.filter((p) => ownedStoreIds.has(p.merchantId)),
    [posts, ownedStoreIds],
  );

  const historyPosts = useMemo(() => {
    const byId = new Map(posts.map((p) => [p.id, p]));
    const recent = prefs.recentPostIds
      .map((id) => byId.get(id))
      .filter((p): p is GadgetPost => Boolean(p));
    if (recent.length > 0) return recent;
    return posts.slice(0, 6);
  }, [posts, prefs.recentPostIds]);

  const hasTrueHistory = prefs.recentPostIds.length > 0;

  const openLeadsCount = useMemo(
    () =>
      merchantEnquiries.filter((e) => e.status === 'new' || e.status === 'contacted').length +
      gadgetRequests.filter((r) => r.status === 'open').length,
    [merchantEnquiries, gadgetRequests],
  );

  const notificationItems = useMemo(() => {
    const list: { id: string; title: string; subtitle: string; onClick: () => void }[] = [];
    if (hasUnreadAi) {
      list.push({
        id: 'ai',
        title: 'Shapes AI reply ready',
        subtitle: 'Open assistant chat',
        onClick: () => onNavigate('ai'),
      });
    }
    customerOrders.slice(0, 3).forEach((ord) => {
      list.push({
        id: `ord-${ord.id}`,
        title: ord.itemTitle,
        subtitle: `${ord.status} · ${ord.merchantName}`,
        onClick: () => onNavigate('delivery'),
      });
    });
    if (showMerchantIdentity) {
      merchantEnquiries
        .filter((e) => e.status === 'new')
        .slice(0, 3)
        .forEach((enq) => {
          list.push({
            id: `enq-${enq.id}`,
            title: `New enquiry: ${enq.itemModel}`,
            subtitle: `${enq.customerName} · ${enq.deliveryCity || 'Nigeria'}`,
            onClick: () => onNavigate('studio'),
          });
        });
      merchantOrders.slice(0, 2).forEach((ord) => {
        list.push({
          id: `mord-${ord.id}`,
          title: `Store order: ${ord.itemTitle}`,
          subtitle: `${ord.status} · $${ord.price.toLocaleString()}`,
          onClick: () => onNavigate('studio'),
        });
      });
    } else {
      gadgetRequests
        .filter((r) => r.status === 'open')
        .slice(0, 2)
        .forEach((req) => {
          list.push({
            id: `req-${req.id}`,
            title: req.modelTitle,
            subtitle: `Request open · ${req.deliveryCity}`,
            onClick: () => onNavigate('request_gadget'),
          });
        });
    }
    return list;
  }, [
    hasUnreadAi,
    customerOrders,
    showMerchantIdentity,
    merchantEnquiries,
    merchantOrders,
    gadgetRequests,
    onNavigate,
  ]);

  const badgeCount = notificationItems.length;

  const libraryRows = useMemo(() => {
    const firstLikedImg = likedPosts[0]?.imageUrl || likedReels[0]?.posterUrl;
    const firstBagImg = bagPosts[0]?.imageUrl;
    const firstOrderImg = customerOrders[0]?.itemImageUrl;
    const firstListingImg = myListings[0]?.imageUrl;

    const rows: {
      id: string;
      group: LibraryFilter;
      title: string;
      subtitle: string;
      thumbUrl?: string;
      icon: typeof ThumbsUp;
      onClick: () => void;
    }[] = [
      {
        id: 'liked',
        group: 'recent',
        title: 'Liked items',
        subtitle: `${prefs.privacyPublicActivity ? 'Public' : 'Private'} · ${likedCount} ${likedCount === 1 ? 'item' : 'items'}`,
        thumbUrl: firstLikedImg,
        icon: ThumbsUp,
        onClick: () => setActiveDrawer('liked'),
      },
      {
        id: 'bag',
        group: 'bag',
        title: 'Saved Bag',
        subtitle: `${bagCount} ${bagCount === 1 ? 'device' : 'devices'} ready to checkout`,
        thumbUrl: firstBagImg,
        icon: ShoppingBag,
        onClick: onOpenBag,
      },
      {
        id: 'orders',
        group: 'orders',
        title: 'Purchases & orders',
        subtitle: `${customerOrders.length} ${customerOrders.length === 1 ? 'order' : 'orders'}`,
        thumbUrl: firstOrderImg,
        icon: Package,
        onClick: () => setActiveDrawer('orders'),
      },
      {
        id: 'requests',
        group: 'requests',
        title: 'Gadget requests',
        subtitle: `${gadgetRequests.length} active or past`,
        icon: Radio,
        onClick: () => onNavigate('request_gadget'),
      },
      {
        id: 'enquiries',
        group: 'enquiries',
        title: 'Direct enquiries',
        subtitle: `${showMerchantIdentity ? merchantEnquiries.length : customerEnquiries.length} threads`,
        icon: MessageSquare,
        onClick: () => setActiveDrawer('enquiries'),
      },
      {
        id: 'sell_inquiries',
        group: 'requests',
        title: 'Sell & trade-in inquiries',
        subtitle: `${customerRequests.length} submitted`,
        icon: Tag,
        onClick: () => onNavigate('sell'),
      },
      {
        id: 'referrals',
        group: 'referrals',
        title: showMerchantIdentity ? 'Referral codes & lineage' : 'Become a verified merchant',
        subtitle: showMerchantIdentity
          ? `${referralCodes.length} issued verification codes`
          : 'Referral code required',
        icon: ShieldCheck,
        onClick: () => setActiveDrawer('referrals'),
      },
    ];

    if (showMerchantIdentity && primaryStore) {
      rows.unshift(
        {
          id: 'my_listings',
          group: 'listings',
          title: 'Store listings',
          subtitle: `${myListings.length} active on ${primaryStore.storeName}`,
          thumbUrl: firstListingImg,
          icon: Store,
          onClick: () => setActiveDrawer('listings'),
        },
        {
          id: 'copy_profile_link',
          group: 'listings',
          title: 'Copy profile link',
          subtitle: 'Share on WhatsApp or Telegram',
          icon: Share2,
          onClick: () => {
            const url = getMerchantProfileUrl(primaryStore.id);
            void copyTextToClipboard(url).then((ok) =>
              onNotify(ok ? 'Store profile link copied.' : url),
            );
          },
        },
        {
          id: 'copy_price_list_link',
          group: 'listings',
          title: 'Copy price list link',
          subtitle: 'Opens directly on your Price Lists',
          icon: Link2,
          onClick: () => {
            const url = getMerchantPriceListUrl(primaryStore.id);
            void copyTextToClipboard(url).then((ok) =>
              onNotify(ok ? 'Price list link copied.' : url),
            );
          },
        },
        {
          id: 'leads',
          group: 'enquiries',
          title: 'Merchant leads inbox',
          subtitle: `${openLeadsCount} open buyer leads`,
          icon: Inbox,
          onClick: () => onNavigate('studio'),
        },
      );
    }

    if (libraryFilter === 'recent') return rows;
    return rows.filter((r) => r.group === libraryFilter);
  }, [
    likedPosts,
    likedReels,
    bagPosts,
    customerOrders,
    myListings,
    prefs.privacyPublicActivity,
    likedCount,
    bagCount,
    gadgetRequests.length,
    showMerchantIdentity,
    merchantEnquiries.length,
    customerEnquiries.length,
    customerRequests.length,
    referralCodes.length,
    primaryStore,
    openLeadsCount,
    libraryFilter,
    onOpenBag,
    onNavigate,
  ]);

  const filterChips: { id: LibraryFilter; label: string }[] = [
    { id: 'recent', label: 'Recent' },
    { id: 'bag', label: 'Saved Bag' },
    { id: 'orders', label: 'Orders' },
    { id: 'requests', label: 'Requests' },
    { id: 'enquiries', label: 'Enquiries' },
    ...(showMerchantIdentity ? [{ id: 'listings' as const, label: 'Listings' }] : []),
    { id: 'referrals', label: 'Referrals' },
  ];

  const reelThumbs = reels.slice(0, 3);

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Top Bar matching reference: Accounts ⌄ on left | Bell, Search, Settings gear on right */}
      <div className="flex items-center justify-between gap-3">
        <div className="relative" ref={menuRef}>
          <button
            type="button"
            onClick={() => setAccountsMenuOpen((o) => !o)}
            aria-expanded={accountsMenuOpen}
            className="min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#EBEBE6] dark:bg-[#232320] hover:bg-[#E0E0DA] dark:hover:bg-[#2C2C28] text-sm font-semibold text-[#141413] dark:text-[#F4F4F0] transition-colors"
          >
            <span>Accounts</span>
            <ChevronDown className="w-4 h-4" />
          </button>

          {accountsMenuOpen && (
            <div className="absolute left-0 mt-2 w-72 rounded-2xl bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] shadow-xl py-2 z-40">
              {userProfile ? (
                <>
                  <div className="px-4 py-2.5 border-b border-[#F0F0EC] dark:border-[#262623]">
                    <p className="text-sm font-semibold truncate">{userProfile.displayName}</p>
                    <p className="text-xs text-[#686763] dark:text-[#A1A19B] truncate">
                      {userProfile.email}
                    </p>
                  </div>

                  {isNativeAdminOrMerchant && (
                    <div className="py-1 border-b border-[#F0F0EC] dark:border-[#262623]">
                      <button
                        type="button"
                        onClick={() => {
                          setViewAsCustomer(true);
                          setAccountsMenuOpen(false);
                          onNotify('Viewing as Customer.');
                        }}
                        className="w-full px-4 py-2.5 text-left text-sm flex items-center justify-between hover:bg-[#F7F7F5] dark:hover:bg-[#232320]"
                      >
                        <span>Customer account</span>
                        {viewAsCustomer && <Check className="w-4 h-4 text-[#D94E28]" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setViewAsCustomer(false);
                          setAccountsMenuOpen(false);
                          onNotify('Merchant mode active.');
                        }}
                        className="w-full px-4 py-2.5 text-left text-sm flex items-center justify-between hover:bg-[#F7F7F5] dark:hover:bg-[#232320]"
                      >
                        <span>Merchant studio</span>
                        {!viewAsCustomer && <Check className="w-4 h-4 text-[#D94E28]" />}
                      </button>
                    </div>
                  )}

                  {ownedMerchants.length > 0 && (
                    <div className="py-1 border-b border-[#F0F0EC] dark:border-[#262623]">
                      {ownedMerchants.map((store) => (
                        <button
                          key={store.id}
                          type="button"
                          onClick={() => {
                            setAccountsMenuOpen(false);
                            onOpenMerchantStore(store.id, 'channel');
                          }}
                          className="w-full px-4 py-2.5 text-left text-sm flex items-center gap-2.5 hover:bg-[#F7F7F5] dark:hover:bg-[#232320]"
                        >
                          <Store className="w-4 h-4 text-[#D94E28] shrink-0" />
                          <span className="truncate flex-1">{store.storeName}</span>
                          <BadgeCheck className="w-3.5 h-3.5 text-[#D94E28] shrink-0" />
                        </button>
                      ))}
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setAccountsMenuOpen(false);
                      onOpenSettings('accounts');
                    }}
                    className="w-full px-4 py-2.5 text-left text-sm hover:bg-[#F7F7F5] dark:hover:bg-[#232320]"
                  >
                    Manage account
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAccountsMenuOpen(false);
                      void onSignOut();
                    }}
                    className="w-full px-4 py-2.5 text-left text-sm text-[#D94E28] flex items-center gap-2 hover:bg-[#F7F7F5] dark:hover:bg-[#232320]"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Sign out</span>
                  </button>
                </>
              ) : (
                <div className="p-4 space-y-3">
                  <p className="text-xs text-[#686763] dark:text-[#A1A19B]">
                    Sign in to save orders, likes, enquiries, and merchant tools.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setAccountsMenuOpen(false);
                      onSignIn();
                    }}
                    className="w-full py-2.5 rounded-full bg-[#141413] dark:bg-[#F4F4F0] text-white dark:text-[#141413] text-xs font-semibold"
                  >
                    Sign in with Google
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center gap-0.5 sm:gap-1">
          <button
            type="button"
            onClick={() => setActiveDrawer('notifications')}
            aria-label="Notifications"
            title="Notifications"
            className="relative w-11 h-11 rounded-full inline-flex items-center justify-center text-[#141413] dark:text-[#F4F4F0] hover:bg-[#EBEBE6] dark:hover:bg-[#232320] transition-colors"
          >
            <Bell className="w-[22px] h-[22px] stroke-[1.8]" />
            {badgeCount > 0 && (
              <span className="absolute top-1.5 right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#D94E28] text-white text-[10px] font-bold flex items-center justify-center ring-2 ring-[#F7F7F5] dark:ring-[#111110] tabular-nums">
                {badgeCount > 9 ? '9+' : badgeCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenSearch}
            aria-label="Search marketplace"
            title="Search"
            className="w-11 h-11 rounded-full inline-flex items-center justify-center text-[#141413] dark:text-[#F4F4F0] hover:bg-[#EBEBE6] dark:hover:bg-[#232320] transition-colors"
          >
            <Search className="w-[22px] h-[22px] stroke-[1.8]" />
          </button>

          <button
            type="button"
            onClick={() => onOpenSettings('root')}
            aria-label="Settings"
            title="Settings"
            className="w-11 h-11 rounded-full inline-flex items-center justify-center text-[#141413] dark:text-[#F4F4F0] hover:bg-[#EBEBE6] dark:hover:bg-[#232320] transition-colors"
          >
            <Settings className="w-[22px] h-[22px] stroke-[1.8]" />
          </button>
        </div>
      </div>

      {/* Identity Header matching reference: Avatar + Bold Name + @handle */}
      <section className="flex items-center gap-4 sm:gap-5 pt-1">
        {userProfile?.photoURL && !showMerchantIdentity ? (
          <SafeImage
            src={userProfile.photoURL}
            alt={userProfile.displayName}
            className="w-[68px] h-[68px] sm:w-20 sm:h-20 rounded-full object-cover border border-[#E4E4E0] dark:border-[#2A2A27] shrink-0"
          />
        ) : showMerchantIdentity && primaryStore ? (
          <div
            className="w-[68px] h-[68px] sm:w-20 sm:h-20 rounded-full text-white font-display text-xl sm:text-2xl font-bold flex items-center justify-center shrink-0 border border-[#E4E4E0]/40 dark:border-[#2A2A27]"
            style={{ backgroundColor: primaryStore.accentColor || '#141413' }}
          >
            {primaryStore.logoText || primaryStore.storeName.slice(0, 2).toUpperCase()}
          </div>
        ) : userProfile ? (
          <div className="w-[68px] h-[68px] sm:w-20 sm:h-20 rounded-full bg-[#141413] dark:bg-[#F4F4F0] text-white dark:text-[#141413] font-display text-xl sm:text-2xl font-bold flex items-center justify-center shrink-0">
            {userProfile.displayName.slice(0, 2).toUpperCase()}
          </div>
        ) : (
          <div className="w-[68px] h-[68px] sm:w-20 sm:h-20 rounded-full bg-[#EBEBE6] dark:bg-[#232320] text-[#141413] dark:text-[#F4F4F0] flex items-center justify-center shrink-0 border border-[#E4E4E0] dark:border-[#2A2A27]">
            <UserIcon className="w-8 h-8" />
          </div>
        )}

        <div className="min-w-0 space-y-1">
          <div className="flex items-center gap-2 min-w-0">
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight truncate">
              {showMerchantIdentity && primaryStore
                ? primaryStore.storeName
                : userProfile
                ? userProfile.displayName
                : 'Guest Account'}
            </h1>
            {showMerchantIdentity && (
              <BadgeCheck
                className="w-5 h-5 text-[#D94E28] shrink-0"
                aria-label="Verified Merchant"
              />
            )}
          </div>
          <p className="text-sm text-[#686763] dark:text-[#A1A19B] truncate">
            <span>{handleText}</span>
            {userProfile && (
              <>
                <span> · </span>
                <span className={showMerchantIdentity ? 'text-[#D94E28] font-medium' : ''}>
                  {showMerchantIdentity
                    ? 'Verified Merchant'
                    : userProfile.role === 'admin'
                    ? 'Admin'
                    : 'Customer'}
                </span>
              </>
            )}
            {!userProfile && <span> · Not signed in</span>}
          </p>
        </div>
      </section>

      {/* Two Primary Side-by-Side Pill Action Buttons */}
      <section className="grid grid-cols-2 gap-3 max-w-xl">
        {!userProfile ? (
          <>
            <button
              type="button"
              onClick={onSignIn}
              className="min-h-[44px] px-4 py-2.5 rounded-full bg-[#141413] dark:bg-[#F4F4F0] text-white dark:text-[#141413] text-sm font-semibold hover:opacity-90 transition-opacity truncate"
            >
              Sign in
            </button>
            <button
              type="button"
              onClick={() => onNavigate('stores')}
              className="min-h-[44px] px-4 py-2.5 rounded-full bg-[#EBEBE6] dark:bg-[#232320] text-[#141413] dark:text-[#F4F4F0] text-sm font-semibold hover:bg-[#E0E0DA] dark:hover:bg-[#2C2C28] transition-colors truncate"
            >
              Browse stores
            </button>
          </>
        ) : showMerchantIdentity && primaryStore ? (
          <>
            <button
              type="button"
              onClick={() => onOpenMerchantStore(primaryStore.id, 'channel')}
              className="min-h-[44px] px-4 py-2.5 rounded-full bg-[#141413] dark:bg-[#F4F4F0] text-white dark:text-[#141413] text-sm font-semibold hover:opacity-90 transition-opacity truncate"
            >
              View storefront
            </button>
            <button
              type="button"
              onClick={() => onNavigate('studio')}
              className="min-h-[44px] px-4 py-2.5 rounded-full bg-[#EBEBE6] dark:bg-[#232320] text-[#141413] dark:text-[#F4F4F0] text-sm font-semibold hover:bg-[#E0E0DA] dark:hover:bg-[#2C2C28] transition-colors truncate"
            >
              Merchant Studio
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={() => setActiveDrawer('orders')}
              className="min-h-[44px] px-4 py-2.5 rounded-full bg-[#141413] dark:bg-[#F4F4F0] text-white dark:text-[#141413] text-sm font-semibold hover:opacity-90 transition-opacity truncate"
            >
              View orders
            </button>
            <button
              type="button"
              onClick={() => setActiveDrawer('referrals')}
              className="min-h-[44px] px-4 py-2.5 rounded-full bg-[#EBEBE6] dark:bg-[#232320] text-[#141413] dark:text-[#F4F4F0] text-sm font-semibold hover:bg-[#E0E0DA] dark:hover:bg-[#2C2C28] transition-colors truncate"
            >
              Become a merchant
            </button>
          </>
        )}
      </section>

      {/* Dismissible Feature Highlight Card */}
      {!prefs.dismissedBanner && (
        <section className="rounded-2xl bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] p-3.5 sm:p-4 flex items-center gap-3.5">
          <button
            type="button"
            onClick={() => onNavigate(showMerchantIdentity ? 'studio' : 'request_gadget')}
            className="flex items-center gap-3.5 flex-1 min-w-0 text-left"
          >
            <div className="w-12 h-12 rounded-xl bg-[#D94E28]/12 text-[#D94E28] flex items-center justify-center shrink-0">
              {showMerchantIdentity ? (
                <Inbox className="w-6 h-6" />
              ) : (
                <Sparkles className="w-6 h-6" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-[#141413] dark:text-[#F4F4F0] truncate">
                {showMerchantIdentity
                  ? `${openLeadsCount} active buyer leads waiting`
                  : 'Request a Gadget'}
              </p>
              <p className="text-xs text-[#686763] dark:text-[#A1A19B] line-clamp-2 mt-0.5">
                {showMerchantIdentity
                  ? 'Quote open requests and reply to customer enquiries from Studio.'
                  : 'Post your budget and specs to receive competing dealer offers.'}
              </p>
            </div>
          </button>
          <button
            type="button"
            aria-label="Dismiss banner"
            onClick={() => onUpdatePref('dismissedBanner', true)}
            className="w-9 h-9 rounded-full inline-flex items-center justify-center text-[#686763] dark:text-[#A1A19B] hover:bg-[#EBEBE6] dark:hover:bg-[#232320] shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </section>
      )}

      {/* Divider */}
      <div className="border-t border-[#E4E4E0] dark:border-[#2A2A27]" />

      {/* History > Horizontal Carousel */}
      <section className="space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => onOpenSettings('history')}
            className="inline-flex items-center gap-1 group"
          >
            <h2 className="font-display text-xl font-bold tracking-tight">History</h2>
            <ChevronRight className="w-5 h-5 text-[#686763] dark:text-[#A1A19B] group-hover:translate-x-0.5 transition-transform" />
          </button>
          {!hasTrueHistory && (
            <span className="text-xs text-[#686763] dark:text-[#A1A19B]">Recently featured</span>
          )}
        </div>

        <div className="flex gap-3.5 overflow-x-auto pb-2 snap-x">
          {/* Reels Collage Card (mirrors Shorts 3-slice card in reference) */}
          {reelThumbs.length > 0 && (
            <div className="w-48 sm:w-52 shrink-0 snap-start space-y-2">
              <button
                type="button"
                onClick={() => onGoToReels(0)}
                className="relative w-full aspect-[16/10] rounded-xl overflow-hidden grid grid-cols-3 gap-0.5 bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27]"
              >
                {reelThumbs.map((reel) => (
                  <div key={reel.id} className="w-full h-full overflow-hidden">
                    <SafeImage
                      src={reel.posterUrl}
                      alt={reel.title}
                      className="w-full h-full object-cover"
                    />
                  </div>
                ))}
                <span className="absolute bottom-2 right-2 w-7 h-7 rounded-full bg-black/65 text-white flex items-center justify-center backdrop-blur-xs">
                  <Film className="w-3.5 h-3.5" />
                </span>
              </button>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-semibold truncate">Reels</p>
                  <p className="text-xs text-[#686763] dark:text-[#A1A19B] tabular-nums">
                    {reels.length} available
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onGoToReels(0)}
                  aria-label="Open reels"
                  className="p-1 text-[#686763] dark:text-[#A1A19B] hover:text-[#141413] dark:hover:text-[#F4F4F0]"
                >
                  <MoreVertical className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {historyPosts.map((post) => (
            <div key={post.id} className="w-48 sm:w-52 shrink-0 snap-start space-y-2">
              <button
                type="button"
                onClick={() => onOpenProductViewer(post.id)}
                className="relative w-full aspect-[16/10] rounded-xl overflow-hidden bg-[#EBEBE6] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] block"
              >
                <SafeImage
                  src={post.imageUrl}
                  alt={post.title}
                  className="w-full h-full object-cover hover:scale-[1.03] transition-transform"
                />
              </button>
              <div className="flex items-start justify-between gap-2">
                <button
                  type="button"
                  onClick={() => onOpenProductViewer(post.id)}
                  className="min-w-0 text-left flex-1"
                >
                  <p className="text-sm font-semibold truncate">{post.title}</p>
                  <p className="text-xs text-[#686763] dark:text-[#A1A19B] truncate tabular-nums">
                    {post.merchantName} · ${post.price.toLocaleString()}
                  </p>
                </button>
                {hasTrueHistory ? (
                  <button
                    type="button"
                    onClick={() => onRemoveRecentPost(post.id)}
                    aria-label="Remove from history"
                    title="Remove from history"
                    className="p-1 text-[#686763] dark:text-[#A1A19B] hover:text-[#D94E28]"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onOpenProductViewer(post.id)}
                    aria-label="Open listing"
                    className="p-1 text-[#686763] dark:text-[#A1A19B]"
                  >
                    <MoreVertical className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Library Section matching reference */}
      <section className="space-y-4">
        <h2 className="font-display text-xl font-bold tracking-tight">Library</h2>

        {/* Filter Chips */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {filterChips.map((chip) => {
            const active = libraryFilter === chip.id;
            return (
              <button
                key={chip.id}
                type="button"
                onClick={() => setLibraryFilter(chip.id)}
                className={`min-h-[38px] px-4 py-1.5 rounded-lg text-sm font-medium whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'bg-[#141413] dark:bg-[#F4F4F0] text-white dark:text-[#141413]'
                    : 'bg-[#EBEBE6] dark:bg-[#232320] text-[#141413] dark:text-[#F4F4F0] hover:bg-[#E0E0DA] dark:hover:bg-[#2C2C28]'
                }`}
              >
                {chip.label}
              </button>
            );
          })}
        </div>

        {/* Stacked Thumbnail Rows (2 cols on desktop, 1 col stack on mobile like reference) */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {libraryRows.map((row) => {
            const Icon = row.icon;
            return (
              <button
                key={row.id}
                type="button"
                onClick={row.onClick}
                className="w-full p-2.5 rounded-2xl hover:bg-white dark:hover:bg-[#191918] border border-transparent hover:border-[#E4E4E0] dark:hover:border-[#2A2A27] flex items-center gap-4 text-left transition-colors group"
              >
                {/* Stacked playlist-style thumbnail */}
                <div className="relative w-32 sm:w-36 shrink-0 pt-1.5">
                  <div className="absolute top-0 left-3 right-3 h-2 rounded-t-md bg-[#D6D6D0] dark:bg-[#2E2E2B]" />
                  <div className="relative aspect-[16/10] rounded-xl overflow-hidden bg-[#EBEBE6] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] flex items-center justify-center">
                    {row.thumbUrl ? (
                      <>
                        <SafeImage
                          src={row.thumbUrl}
                          alt={row.title}
                          className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform"
                        />
                        <div className="absolute inset-0 bg-black/25" />
                      </>
                    ) : null}
                    <span
                      className={`absolute bottom-1.5 right-1.5 w-7 h-7 rounded-full flex items-center justify-center ${
                        row.thumbUrl
                          ? 'bg-black/70 text-white'
                          : 'bg-white dark:bg-[#191918] text-[#141413] dark:text-[#F4F4F0] shadow-xs'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </div>

                <div className="min-w-0 flex-1 space-y-0.5">
                  <p className="text-[15px] font-semibold text-[#141413] dark:text-[#F4F4F0] truncate">
                    {row.title}
                  </p>
                  <p className="text-xs text-[#686763] dark:text-[#A1A19B] truncate tabular-nums">
                    {row.subtitle}
                  </p>
                </div>

                <MoreVertical className="w-4 h-4 text-[#686763] dark:text-[#A1A19B] shrink-0" />
              </button>
            );
          })}
        </div>
      </section>

      {/* Slide-in / Modal Drawer for Interactive Library & Bell Collections */}
      {activeDrawer !== 'none' && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setActiveDrawer('none')}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-2xl max-h-[85vh] flex flex-col bg-[#F7F7F5] dark:bg-[#111110] rounded-t-3xl sm:rounded-2xl border border-[#E4E4E0] dark:border-[#2A2A27] shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-4 flex items-center justify-between border-b border-[#E4E4E0] dark:border-[#2A2A27] shrink-0">
              <h3 className="font-display text-lg font-bold">
                {activeDrawer === 'notifications' && 'Notifications'}
                {activeDrawer === 'liked' && 'Liked items'}
                {activeDrawer === 'orders' && 'Purchases & orders'}
                {activeDrawer === 'enquiries' && 'Direct enquiries'}
                {activeDrawer === 'referrals' &&
                  (showMerchantIdentity ? 'Referral codes & lineage' : 'Become a verified merchant')}
                {activeDrawer === 'listings' && 'Your store listings'}
              </h3>
              <button
                type="button"
                aria-label="Close panel"
                onClick={() => setActiveDrawer('none')}
                className="w-9 h-9 rounded-full inline-flex items-center justify-center hover:bg-[#EBEBE6] dark:hover:bg-[#232320]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3">
              {activeDrawer === 'notifications' && (
                notificationItems.length === 0 ? (
                  <p className="text-sm text-[#686763] dark:text-[#A1A19B] py-8 text-center">
                    No new notifications.
                  </p>
                ) : (
                  notificationItems.map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => {
                        setActiveDrawer('none');
                        n.onClick();
                      }}
                      className="w-full p-4 rounded-xl bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] flex items-center justify-between gap-3 text-left hover:border-[#141413] dark:hover:border-[#F4F4F0]"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold truncate">{n.title}</p>
                        <p className="text-xs text-[#686763] dark:text-[#A1A19B] truncate">{n.subtitle}</p>
                      </div>
                      <ChevronRight className="w-4 h-4 text-[#686763] shrink-0" />
                    </button>
                  ))
                )
              )}

              {activeDrawer === 'liked' && (
                likedPosts.length === 0 && likedReels.length === 0 ? (
                  <p className="text-sm text-[#686763] dark:text-[#A1A19B] py-8 text-center">
                    No liked items yet.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {likedPosts.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          setActiveDrawer('none');
                          onOpenProductViewer(p.id);
                        }}
                        className="w-full p-3 rounded-xl bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] flex items-center gap-3 text-left"
                      >
                        <SafeImage
                          src={p.imageUrl}
                          alt={p.title}
                          className="w-16 h-12 rounded-lg object-cover shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold truncate">{p.title}</p>
                          <p className="text-xs text-[#686763] dark:text-[#A1A19B] tabular-nums">
                            {p.merchantName} · ${p.price.toLocaleString()}
                          </p>
                        </div>
                      </button>
                    ))}
                    {likedReels.map((r) => (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => {
                          setActiveDrawer('none');
                          onGoToReels(0);
                        }}
                        className="w-full p-3 rounded-xl bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] flex items-center gap-3 text-left"
                      >
                        <SafeImage
                          src={r.posterUrl}
                          alt={r.title}
                          className="w-16 h-12 rounded-lg object-cover shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold truncate">{r.title}</p>
                          <p className="text-xs text-[#686763] dark:text-[#A1A19B]">
                            Reel · {r.merchantName}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                )
              )}

              {activeDrawer === 'orders' && (
                customerOrders.length === 0 ? (
                  <p className="text-sm text-[#686763] dark:text-[#A1A19B] py-8 text-center">
                    No orders yet.
                  </p>
                ) : (
                  customerOrders.map((ord) => (
                    <div
                      key={ord.id}
                      className="p-4 rounded-xl bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] flex flex-wrap items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <SafeImage
                          src={ord.itemImageUrl}
                          alt={ord.itemTitle}
                          className="w-12 h-12 rounded-lg object-cover shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold truncate">{ord.itemTitle}</p>
                          <p className="text-xs text-[#686763] dark:text-[#A1A19B] tabular-nums">
                            {ord.merchantName} · ${ord.price.toLocaleString()} · {ord.status}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setActiveDrawer('none');
                            onNavigate('delivery');
                          }}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-full border border-[#E4E4E0] dark:border-[#2A2A27]"
                        >
                          <MapPin className="w-3 h-3 text-[#D94E28]" />
                          <span>Track</span>
                        </button>
                        {ord.status === 'reserved' && (
                          <button
                            type="button"
                            onClick={() => void onUpdateOrderStatus(ord.id, 'cancelled')}
                            className="px-3 py-1.5 text-xs font-medium rounded-full border border-[#E4E4E0] dark:border-[#2A2A27] text-[#686763]"
                          >
                            Cancel
                          </button>
                        )}
                      </div>
                    </div>
                  ))
                )
              )}

              {activeDrawer === 'enquiries' && (
                (showMerchantIdentity ? merchantEnquiries : customerEnquiries).length === 0 ? (
                  <p className="text-sm text-[#686763] dark:text-[#A1A19B] py-8 text-center">
                    No enquiries yet.
                  </p>
                ) : (
                  (showMerchantIdentity ? merchantEnquiries : customerEnquiries).map((enq) => (
                    <div
                      key={enq.id}
                      className="p-4 rounded-xl bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-semibold truncate">{enq.itemModel}</p>
                        <span className="text-xs font-medium text-[#D94E28] capitalize shrink-0">
                          {enq.status}
                        </span>
                      </div>
                      <p className="text-xs text-[#686763] dark:text-[#A1A19B]">
                        {enq.merchantName} · {enq.message}
                      </p>
                    </div>
                  ))
                )
              )}

              {activeDrawer === 'listings' && (
                myListings.length === 0 ? (
                  <p className="text-sm text-[#686763] dark:text-[#A1A19B] py-8 text-center">
                    No active listings yet.
                  </p>
                ) : (
                  myListings.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        setActiveDrawer('none');
                        onOpenProductViewer(p.id);
                      }}
                      className="w-full p-3 rounded-xl bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] flex items-center gap-3 text-left"
                    >
                      <SafeImage
                        src={p.imageUrl}
                        alt={p.title}
                        className="w-16 h-12 rounded-lg object-cover shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold truncate">{p.title}</p>
                        <p className="text-xs text-[#686763] dark:text-[#A1A19B] tabular-nums">
                          ${p.price.toLocaleString()} · {p.condition}
                        </p>
                      </div>
                    </button>
                  ))
                )
              )}

              {activeDrawer === 'referrals' && (
                userProfile ? (
                  <ReferralNetworkPanel
                    userProfile={userProfile}
                    merchants={merchants}
                    ownedMerchants={ownedMerchants}
                    referralCodes={referralCodes}
                    busyAction={busyAction}
                    onGenerateCode={onGenerateReferralCode}
                    onRevokeCode={onRevokeReferralCode}
                    onRedeemAndUpgrade={onRedeemReferralCode}
                    onOpenMerchantStudio={() => {
                      setActiveDrawer('none');
                      onNavigate('studio');
                    }}
                    onOpenMerchantStore={(id) => {
                      setActiveDrawer('none');
                      onOpenMerchantStore(id, 'channel');
                    }}
                    onNotify={onNotify}
                  />
                ) : (
                  <div className="p-6 text-center space-y-4">
                    <p className="text-sm text-[#686763] dark:text-[#A1A19B]">
                      Sign in first to redeem a merchant referral code.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveDrawer('none');
                        onSignIn();
                      }}
                      className="px-6 py-2.5 rounded-full bg-[#141413] dark:bg-[#F4F4F0] text-white dark:text-[#141413] text-sm font-semibold"
                    >
                      Sign in with Google
                    </button>
                  </div>
                )
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
