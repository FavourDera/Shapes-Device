import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BadgeCheck,
  Clock,
  Copy,
  FileText,
  Film,
  Grid,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  Play,
  Plus,
  Send,
  Share2,
  ShieldCheck,
  Sparkles,
  Star,
  Tag,
  Trash2,
  Upload,
  Video,
  X,
} from 'lucide-react';
import { SHAPES_HUBS, SHAPES_PUBLIC_INFO, USD_TO_NGN_RATE } from '../data/shapesData';
import type {
  ActiveView,
  CmsPageContent,
  CommunityPriceItem,
  CurrencyCode,
  EnquirySource,
  GadgetCategory,
  GadgetCondition,
  GadgetPost,
  GadgetReel,
  MerchantCommunityPost,
  MerchantLocation,
  MerchantReview,
  MerchantStore,
  MerchantVideo,
  SellMessage,
  SellPrefill,
  SellRequest,
  SharePayload,
} from '../types/marketplace';
import { MerchantAvatar } from './MerchantAvatar';
import { SafeImage } from './SafeImage';
import { SellViaStoreView } from './SellViaStoreView';
import { PriceListImportModal } from './PriceListImportModal';
import type { StoreSubpage } from './ProductViewerView';
import {
  COMMUNITY_UPDATED_EVENT,
  copyTextToClipboard,
  getMerchantPriceListUrl,
  getMerchantProfileUrl,
  loadMerchantCommunityPosts,
  saveMerchantCommunityPosts,
} from '../utils/storeLinks';

export type StoreChannelTab = 'videos' | 'reels' | 'posts' | 'price_lists' | 'reviews' | 'communities';
type ChannelTab = StoreChannelTab;

const PRICE_CATEGORIES = [
  'All',
  'iPhones',
  'MacBooks',
  'Androids',
  'Windows',
  'Cameras',
  'Electronics',
  'Audio',
  'Wearables',
  'Accessories',
];

function inferCategory(item: CommunityPriceItem): string {
  if (item.category) return item.category;
  const hay = `${item.model} ${item.spec}`.toLowerCase();
  if (hay.includes('iphone')) return 'iPhones';
  if (hay.includes('macbook') || hay.includes('mac mini')) return 'MacBooks';
  if (hay.includes('pixel') || hay.includes('galaxy') || hay.includes('android')) return 'Androids';
  if (hay.includes('thinkpad') || hay.includes('surface') || hay.includes('windows')) return 'Windows';
  if (hay.includes('camera') || hay.includes('rangefinder') || hay.includes('sony a') || hay.includes('lens'))
    return 'Cameras';
  if (hay.includes('solar') || hay.includes('inverter') || hay.includes('ac') || hay.includes('ups'))
    return 'Electronics';
  if (hay.includes('headphone') || hay.includes('speaker') || hay.includes('synth') || hay.includes('field'))
    return 'Audio';
  if (hay.includes('watch') || hay.includes('ring')) return 'Wearables';
  return 'Accessories';
}

interface StoresViewProps {
  merchants: MerchantStore[];
  allMerchants: MerchantStore[];
  posts: GadgetPost[];
  reels: GadgetReel[];
  selectedMerchantId: string;
  initialSubpage?: StoreSubpage;
  initialChannelTab?: StoreChannelTab;
  aboutOverrides?: CmsPageContent['about'];
  sellPrefill?: SellPrefill | null;
  customerRequests: SellRequest[];
  isSignedIn: boolean;
  defaultCity?: string;
  busyAction: string | null;
  isNativeAdminOrMerchant: boolean;
  viewAsCustomer: boolean;
  setViewAsCustomer: (val: boolean) => void;
  onSelectMerchant: (merchantId: string) => void;
  onSubpageChange?: (subpage: StoreSubpage) => void;
  onChannelTabChange?: (tab: StoreChannelTab) => void;
  onShareItem?: (payload: SharePayload) => void;
  onOpenProductViewer: (postId: string) => void;
  onGoToReels: (startIndex: number) => void;
  onSignIn: () => void;
  onRequireSignIn: (reason: string) => void;
  onSubmitSellRequest: (input: {
    merchant: MerchantStore;
    gadgetTitle: string;
    category: GadgetCategory;
    condition: GadgetCondition;
    askingPrice: number;
    description: string;
    referenceImageUrl?: string;
  }) => Promise<string | null>;
  onSubmitEnquiry: (input: {
    merchant: MerchantStore;
    source: EnquirySource;
    itemCategory?: string;
    itemModel: string;
    itemSpec?: string;
    itemPrice?: number;
    currency: CurrencyCode;
    deliveryCity: string;
    message: string;
  }) => Promise<boolean>;
  onSubscribeReviews: (merchantId: string, cb: (reviews: MerchantReview[]) => void) => () => void;
  onSubmitReview: (merchantId: string, rating: number, comment: string) => Promise<boolean>;
  onSubscribeMessages: (requestId: string, cb: (msgs: SellMessage[]) => void) => () => void;
  onSendMessage: (requestId: string, text: string, role: 'customer' | 'merchant') => Promise<void>;
  onRespondOffer: (requestId: string, status: 'accepted' | 'declined') => Promise<void>;
  onNavigate: (view: ActiveView) => void;
  onNotify: (msg: string) => void;
}

function loadSavedCommunityPosts(merchantId: string): MerchantCommunityPost[] {
  return loadMerchantCommunityPosts(merchantId);
}

function saveCommunityPosts(merchantId: string, items: MerchantCommunityPost[]) {
  saveMerchantCommunityPosts(merchantId, items);
}

export function StoresView({
  merchants,
  allMerchants,
  posts,
  reels,
  selectedMerchantId,
  initialSubpage = 'channel',
  initialChannelTab,
  aboutOverrides,
  sellPrefill,
  customerRequests,
  isSignedIn,
  defaultCity = 'Lagos',
  busyAction,
  isNativeAdminOrMerchant,
  viewAsCustomer,
  setViewAsCustomer,
  onSelectMerchant,
  onSubpageChange,
  onChannelTabChange,
  onShareItem,
  onOpenProductViewer,
  onGoToReels,
  onSignIn,
  onRequireSignIn,
  onSubmitSellRequest,
  onSubmitEnquiry,
  onSubscribeReviews,
  onSubmitReview,
  onSubscribeMessages,
  onSendMessage,
  onRespondOffer,
  onNavigate,
  onNotify,
}: StoresViewProps) {
  const merchantList = merchants.length > 0 ? merchants : allMerchants;
  const activeMerchant = useMemo<MerchantStore>(() => {
    return (
      allMerchants.find((m) => m.id === selectedMerchantId) ||
      merchantList[0] || {
        id: 'shapes_inc',
        ownerUid: 'seed_admin',
        storeName: 'Shapes Devices',
        handle: 'shapes_devices',
        city: 'Zurich · NY · Tokyo · London · Lagos',
        specialty: 'Official Store & Hardware Labs',
        bio: 'Shapes Devices directly inspects, calibrates, warrants, and publishes devices and accessories.',
        commissionRate: 10,
        turnaroundDays: 1,
        status: 'verified',
        listingsCount: posts.length,
      }
    );
  }, [allMerchants, merchantList, selectedMerchantId, posts.length]);

  const [subpage, setSubpage] = useState<StoreSubpage>(initialSubpage);
  const [channelTab, setChannelTab] = useState<ChannelTab>(initialChannelTab || 'videos');
  const [importModalOpen, setImportModalOpen] = useState(false);

  // Community post composer state
  const [savedCommunity, setSavedCommunity] = useState<MerchantCommunityPost[]>([]);
  const [composerOpen, setComposerOpen] = useState(false);
  const [postType, setPostType] = useState<'text' | 'price_list'>('text');
  const [postTitle, setPostTitle] = useState('');
  const [postBody, setPostBody] = useState('');
  const [priceRows, setPriceRows] = useState<CommunityPriceItem[]>([
    {
      id: `row_${Date.now()}`,
      category: 'iPhones',
      model: '',
      condition: 'Mint Open-Box',
      spec: '',
      price: 0,
      availability: 'In Stock',
    },
  ]);

  // Dedicated Price Lists filter & Direct Request modal
  const [priceCategoryFilter, setPriceCategoryFilter] = useState('All');
  const [enquiryTarget, setEnquiryTarget] = useState<{
    category: string;
    model: string;
    spec: string;
    priceUsd: number;
    source: EnquirySource;
  } | null>(null);
  const [enqCurrency, setEnqCurrency] = useState<CurrencyCode>('NGN');
  const [enqCity, setEnqCity] = useState(defaultCity);
  const [enqMessage, setEnqMessage] = useState('');

  // Merchant Reviews
  const [reviews, setReviews] = useState<MerchantReview[]>([]);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');

  useEffect(() => {
    setSubpage(initialSubpage);
  }, [initialSubpage, activeMerchant.id]);

  useEffect(() => {
    if (initialChannelTab) {
      setChannelTab(initialChannelTab);
    }
  }, [initialChannelTab, activeMerchant.id]);

  useEffect(() => {
    setSavedCommunity(loadSavedCommunityPosts(activeMerchant.id));
    setComposerOpen(false);
    setPriceCategoryFilter('All');
  }, [activeMerchant.id]);

  useEffect(() => {
    const onUpdated = (e: Event) => {
      const detail = (e as CustomEvent<{ merchantId?: string }>).detail;
      if (!detail?.merchantId || detail.merchantId === activeMerchant.id) {
        setSavedCommunity(loadSavedCommunityPosts(activeMerchant.id));
      }
    };
    window.addEventListener(COMMUNITY_UPDATED_EVENT, onUpdated);
    return () => window.removeEventListener(COMMUNITY_UPDATED_EVENT, onUpdated);
  }, [activeMerchant.id]);

  const handleShareProfileLink = () => {
    const url = getMerchantProfileUrl(activeMerchant.id);
    if (onShareItem) {
      onShareItem({
        title: `${activeMerchant.storeName} on Shapes`,
        text: `Browse verified devices & reviews from ${activeMerchant.storeName}.`,
        url,
        merchantName: activeMerchant.storeName,
      });
    } else {
      void copyTextToClipboard(url).then((ok) =>
        onNotify(ok ? 'Store profile link copied.' : url),
      );
    }
  };

  const handleSharePriceListLink = () => {
    const url = getMerchantPriceListUrl(activeMerchant.id);
    if (onShareItem) {
      onShareItem({
        title: `${activeMerchant.storeName} Price List`,
        text: `Check the latest verified prices from ${activeMerchant.storeName} and pick any device to request.`,
        url,
        merchantName: activeMerchant.storeName,
      });
    } else {
      void copyTextToClipboard(url).then((ok) =>
        onNotify(ok ? 'Price list link copied.' : url),
      );
    }
  };

  useEffect(() => {
    return onSubscribeReviews(activeMerchant.id, setReviews);
  }, [activeMerchant.id, onSubscribeReviews]);

  const changeSubpage = (next: StoreSubpage) => {
    setSubpage(next);
    onSubpageChange?.(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const isShapes = activeMerchant.id === 'shapes_inc';

  // Derive merchant-specific public info, rules, locations, videos, reels, posts, and community
  const publicInfo = useMemo(() => {
    if (isShapes) {
      return {
        legalName: activeMerchant.legalName || SHAPES_PUBLIC_INFO.legalName,
        founded: activeMerchant.founded || SHAPES_PUBLIC_INFO.founded,
        headquarters: activeMerchant.headquarters || SHAPES_PUBLIC_INFO.headquarters,
        supportEmail: aboutOverrides?.supportEmail || activeMerchant.supportEmail || SHAPES_PUBLIC_INFO.supportEmail,
        warranty: aboutOverrides?.warranty || activeMerchant.warranty || SHAPES_PUBLIC_INFO.warranty,
        returnPolicy: aboutOverrides?.returnPolicy || activeMerchant.returnPolicy || SHAPES_PUBLIC_INFO.returnPolicy,
        consignmentTerms:
          aboutOverrides?.consignmentTerms || activeMerchant.consignmentTerms || SHAPES_PUBLIC_INFO.consignmentTerms,
        bio: aboutOverrides?.bio || activeMerchant.bio,
      };
    }
    return {
      legalName: activeMerchant.legalName || `${activeMerchant.storeName} Ltd.`,
      founded: activeMerchant.founded || '2022',
      headquarters: activeMerchant.headquarters || activeMerchant.city,
      supportEmail: activeMerchant.supportEmail || `support@${activeMerchant.handle}.example`,
      warranty: activeMerchant.warranty || '12-Month Verified Hardware Warranty on all catalog units.',
      returnPolicy:
        activeMerchant.returnPolicy ||
        '14-day return window from tracked delivery date with matching serial and intact seal.',
      consignmentTerms:
        activeMerchant.consignmentTerms ||
        `Flat ${activeMerchant.commissionRate}% merchant inspection, calibration, and relisting fee.`,
      bio: activeMerchant.bio,
    };
  }, [activeMerchant, isShapes, aboutOverrides]);

  const rulesList = useMemo(() => {
    if (activeMerchant.rulesAndRegulations && activeMerchant.rulesAndRegulations.length > 0) {
      return activeMerchant.rulesAndRegulations;
    }
    return SHAPES_PUBLIC_INFO.rulesAndRegulations;
  }, [activeMerchant.rulesAndRegulations]);

  const locationsList = useMemo<MerchantLocation[]>(() => {
    if (activeMerchant.locations && activeMerchant.locations.length > 0) {
      return activeMerchant.locations;
    }
    if (isShapes) {
      return SHAPES_HUBS.map((h) => ({
        id: h.id,
        name: h.name,
        city: h.city,
        address: h.address,
        hours: h.hours,
        phone: h.phone,
        services: h.services,
      }));
    }
    return [
      {
        id: `${activeMerchant.id}_hq`,
        name: `${activeMerchant.storeName} Flagship Desk`,
        city: activeMerchant.city,
        address: `${activeMerchant.city} Main Service Hub`,
        hours: 'Mon–Sat · 09:30–19:00',
        phone: 'Listed after order reservation',
        services: ['Pickup & Inspection', 'Trade-In Intake', 'Warranty Support'],
      },
    ];
  }, [activeMerchant, isShapes]);

  const merchantPosts = useMemo(
    () => posts.filter((p) => p.merchantId === activeMerchant.id),
    [posts, activeMerchant.id],
  );

  const merchantReels = useMemo(
    () =>
      reels
        .map((reel, globalIndex) => ({ reel, globalIndex }))
        .filter((entry) => entry.reel.merchantId === activeMerchant.id),
    [reels, activeMerchant.id],
  );

  const merchantVideos = useMemo<MerchantVideo[]>(() => {
    if (activeMerchant.videos && activeMerchant.videos.length > 0) {
      return activeMerchant.videos;
    }
    return merchantPosts.slice(0, 3).map((p) => ({
      id: `vid_fallback_${p.id}`,
      merchantId: activeMerchant.id,
      title: p.title,
      summary: p.caption,
      duration: '03:20',
      thumbnailUrl: p.imageUrl,
      linkedPostId: p.id,
      viewsCount: Math.max(240, p.likesCount * 28),
      publishedAt: 'Recent',
    }));
  }, [activeMerchant, merchantPosts]);

  const communityPosts = useMemo<MerchantCommunityPost[]>(() => {
    return [...savedCommunity, ...(activeMerchant.communityPosts || [])];
  }, [savedCommunity, activeMerchant.communityPosts]);

  const allPriceItems = useMemo(() => {
    const rows: (CommunityPriceItem & { resolvedCategory: string; sheetTitle: string })[] = [];
    for (const cp of communityPosts) {
      if (cp.type === 'price_list' && cp.priceItems) {
        for (const item of cp.priceItems) {
          rows.push({
            ...item,
            resolvedCategory: inferCategory(item),
            sheetTitle: cp.title,
          });
        }
      }
    }
    return rows;
  }, [communityPosts]);

  const visiblePriceCategories = useMemo(() => {
    const present = new Set(allPriceItems.map((r) => r.resolvedCategory));
    return PRICE_CATEGORIES.filter((c) => c === 'All' || present.has(c));
  }, [allPriceItems]);

  const filteredPriceItems = useMemo(() => {
    if (priceCategoryFilter === 'All') return allPriceItems;
    return allPriceItems.filter((r) => r.resolvedCategory === priceCategoryFilter);
  }, [allPriceItems, priceCategoryFilter]);

  const ratingSummary = useMemo(() => {
    if (reviews.length === 0) {
      return {
        avg: activeMerchant.ratingAvg ?? 0,
        count: activeMerchant.reviewsCount ?? 0,
      };
    }
    const sum = reviews.reduce((acc, r) => acc + r.rating, 0);
    return {
      avg: Number((sum / reviews.length).toFixed(1)),
      count: reviews.length,
    };
  }, [reviews, activeMerchant.ratingAvg, activeMerchant.reviewsCount]);

  const openPriceEnquiry = (item: CommunityPriceItem) => {
    const resolvedCategory = inferCategory(item);
    setEnquiryTarget({
      category: resolvedCategory,
      model: item.model,
      spec: item.spec,
      priceUsd: item.price,
      source: 'price_list',
    });
    setEnqCity(defaultCity);
    setEnqMessage(`Interested in ${item.model} (${item.spec}). Confirm stock and dispatch ETA.`);
  };

  const handleSendEnquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!enquiryTarget) return;
    if (!isSignedIn) {
      onRequireSignIn(`Sign in to request ${enquiryTarget.model} from ${activeMerchant.storeName}.`);
      return;
    }
    const priceValue =
      enqCurrency === 'NGN'
        ? Math.round(enquiryTarget.priceUsd * USD_TO_NGN_RATE)
        : enquiryTarget.priceUsd;
    const ok = await onSubmitEnquiry({
      merchant: activeMerchant,
      source: enquiryTarget.source,
      itemCategory: enquiryTarget.category,
      itemModel: enquiryTarget.model,
      itemSpec: enquiryTarget.spec,
      itemPrice: priceValue,
      currency: enqCurrency,
      deliveryCity: enqCity.trim() || defaultCity,
      message: enqMessage.trim() || `Requesting availability for ${enquiryTarget.model}.`,
    });
    if (ok) {
      setEnquiryTarget(null);
      setEnqMessage('');
    }
  };

  const handleSubmitReviewForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSignedIn) {
      onRequireSignIn(`Sign in to review ${activeMerchant.storeName}.`);
      return;
    }
    const ok = await onSubmitReview(activeMerchant.id, reviewRating, reviewComment);
    if (ok) {
      setReviewComment('');
      setReviewRating(5);
    }
  };

  const handleOpenVideo = (vid: MerchantVideo) => {
    if (vid.linkedPostId && posts.some((p) => p.id === vid.linkedPostId)) {
      onOpenProductViewer(vid.linkedPostId);
      return;
    }
    if (merchantPosts[0]) {
      onOpenProductViewer(merchantPosts[0].id);
    } else if (posts[0]) {
      onOpenProductViewer(posts[0].id);
    }
  };

  const handleAddPriceRow = () => {
    setPriceRows((prev) => [
      ...prev,
      {
        id: `row_${Date.now()}_${prev.length}`,
        category: 'iPhones',
        model: '',
        condition: 'Mint Open-Box',
        spec: '',
        price: 0,
        availability: 'In Stock',
      },
    ]);
  };

  const handleUpdatePriceRow = (
    id: string,
    field: keyof CommunityPriceItem,
    value: string | number,
  ) => {
    setPriceRows((prev) =>
      prev.map((row) => (row.id === id ? { ...row, [field]: value } : row)),
    );
  };

  const handleRemovePriceRow = (id: string) => {
    setPriceRows((prev) => (prev.length > 1 ? prev.filter((row) => row.id !== id) : prev));
  };

  const handlePublishCommunityPost = (e: React.FormEvent) => {
    e.preventDefault();
    if (!postTitle.trim()) return;

    const validPriceItems =
      postType === 'price_list'
        ? priceRows.filter((r) => r.model.trim() && Number(r.price) > 0)
        : undefined;

    if (postType === 'price_list' && (!validPriceItems || validPriceItems.length === 0)) {
      onNotify('Add at least one gadget model and price before publishing.');
      return;
    }

    const newPost: MerchantCommunityPost = {
      id: `comm_${Date.now()}`,
      merchantId: activeMerchant.id,
      type: postType,
      title: postTitle.trim(),
      body: postBody.trim(),
      postedAt: 'Just now',
      priceItems: validPriceItems,
    };

    const next = [newPost, ...savedCommunity];
    setSavedCommunity(next);
    saveCommunityPosts(activeMerchant.id, next);
    setPostTitle('');
    setPostBody('');
    setPriceRows([
      {
        id: `row_${Date.now()}`,
        category: 'iPhones',
        model: '',
        condition: 'Mint Open-Box',
        spec: '',
        price: 0,
        availability: 'In Stock',
      },
    ]);
    setComposerOpen(false);
    onNotify(
      postType === 'price_list'
        ? 'Price list published to community board.'
        : 'Announcement posted to community board.',
    );
  };

  // ===========================================================================
  // Render Channel Directory Switcher (All Registered Merchants Share Same Format)
  // ===========================================================================
  const merchantSwitcher = (
    <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
      {merchantList.map((m) => {
        const active = m.id === activeMerchant.id;
        return (
          <button
            key={m.id}
            type="button"
            onClick={() => {
              onSelectMerchant(m.id);
              changeSubpage('channel');
            }}
            className={`inline-flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
              active
                ? 'bg-[#141413] dark:bg-[#F4F4F0] text-white dark:text-[#141413] border-[#141413] dark:border-[#F4F4F0]'
                : 'bg-white dark:bg-[#191918] text-[#141413] dark:text-[#F4F4F0] border-[#E4E4E0] dark:border-[#2A2A27] hover:border-[#D94E28]'
            }`}
          >
            <MerchantAvatar merchant={m} size="sm" />
            <span>{m.storeName}</span>
            <BadgeCheck
              className={`w-3.5 h-3.5 shrink-0 ${
                active ? 'text-[#D94E28]' : 'text-[#D94E28]'
              }`}
            />
          </button>
        );
      })}
    </div>
  );

  // ===========================================================================
  // SUB-PAGE: Public Information, Support & Merged Sell/Trade-In Subsection
  // ===========================================================================
  if (subpage === 'info') {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => changeSubpage('channel')}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#686763] dark:text-[#A1A19B] hover:text-[#141413] dark:hover:text-[#F4F4F0]"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to {activeMerchant.storeName}</span>
          </button>
          <div className="flex items-center gap-2 text-xs text-[#686763] dark:text-[#A1A19B]">
            <MerchantAvatar merchant={activeMerchant} size="sm" />
            <span className="font-semibold text-[#141413] dark:text-[#F4F4F0]">
              {activeMerchant.storeName}
            </span>
            <BadgeCheck className="w-3.5 h-3.5 text-[#D94E28]" />
          </div>
        </div>

        <section className="bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl p-5 sm:p-7 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="w-5 h-5 text-[#D94E28]" />
              <div>
                <h1 className="font-display text-xl sm:text-2xl font-bold text-[#141413] dark:text-[#F4F4F0]">
                  Public Information &amp; Support
                </h1>
                <p className="text-xs text-[#686763] dark:text-[#A1A19B]">
                  {activeMerchant.storeName} · Official Details, Warranty &amp; Direct Support
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('ai')}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#F7F7F5] dark:bg-[#232320] text-[#141413] dark:text-[#F4F4F0] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg hover:border-[#D94E28] whitespace-nowrap shrink-0"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#D94E28]" />
              <span>Ask Shapes AI Support</span>
            </button>
          </div>

          <p className="text-sm text-[#686763] dark:text-[#A1A19B] leading-relaxed max-w-3xl">
            {publicInfo.bio}
          </p>

          <dl className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-[#F0F0EC] dark:border-[#262623] text-xs sm:text-sm">
            <div className="space-y-1">
              <dt className="text-[#686763] dark:text-[#A1A19B]">Legal Entity</dt>
              <dd className="font-medium text-[#141413] dark:text-[#F4F4F0]">
                {publicInfo.legalName}
              </dd>
            </div>
            <div className="space-y-1">
              <dt className="text-[#686763] dark:text-[#A1A19B]">Founded / Headquarters</dt>
              <dd className="font-medium text-[#141413] dark:text-[#F4F4F0]">
                {publicInfo.founded} · {publicInfo.headquarters}
              </dd>
            </div>
            <div className="space-y-1">
              <dt className="text-[#686763] dark:text-[#A1A19B] inline-flex items-center gap-1">
                <Mail className="w-3.5 h-3.5" />
                <span>Support Email</span>
              </dt>
              <dd className="font-mono text-[#141413] dark:text-[#F4F4F0]">
                {publicInfo.supportEmail}
              </dd>
            </div>
            <div className="space-y-1">
              <dt className="text-[#686763] dark:text-[#A1A19B]">Hardware Warranty</dt>
              <dd className="text-[#141413] dark:text-[#F4F4F0] leading-relaxed">
                {publicInfo.warranty}
              </dd>
            </div>
            <div className="space-y-1">
              <dt className="text-[#686763] dark:text-[#A1A19B]">14-Day Return Policy</dt>
              <dd className="text-[#141413] dark:text-[#F4F4F0] leading-relaxed">
                {publicInfo.returnPolicy}
              </dd>
            </div>
            <div className="space-y-1">
              <dt className="text-[#686763] dark:text-[#A1A19B]">Consignment &amp; Service Terms</dt>
              <dd className="text-[#141413] dark:text-[#F4F4F0] leading-relaxed">
                {publicInfo.consignmentTerms}
              </dd>
            </div>
          </dl>
        </section>

        {/* Merged Sell / Trade-In Subsection */}
        <section id="merchant-sell-subsection" className="space-y-3">
          <SellViaStoreView
            merchants={allMerchants}
            selectedMerchantId={activeMerchant.id}
            lockedMerchantId={activeMerchant.id}
            sellPrefill={sellPrefill}
            customerRequests={customerRequests}
            isSignedIn={isSignedIn}
            busyAction={busyAction}
            sectionTitle={`Sell or trade in · ${activeMerchant.storeName}`}
            sectionSubtitle=""
            onSignIn={onSignIn}
            onSubmitRequest={onSubmitSellRequest}
            onSubscribeMessages={onSubscribeMessages}
            onSendMessage={onSendMessage}
            onRespondOffer={onRespondOffer}
            onGoToFeed={() => onNavigate('feed')}
            onGoToCalculator={() => onNavigate('calculator')}
          />
        </section>
      </div>
    );
  }

  // ===========================================================================
  // SUB-PAGE: Store Rules & Regulations
  // ===========================================================================
  if (subpage === 'rules') {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => changeSubpage('channel')}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#686763] dark:text-[#A1A19B] hover:text-[#141413] dark:hover:text-[#F4F4F0]"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to {activeMerchant.storeName}</span>
          </button>
          <div className="flex items-center gap-2 text-xs">
            <MerchantAvatar merchant={activeMerchant} size="sm" />
            <span className="font-semibold text-[#141413] dark:text-[#F4F4F0]">
              {activeMerchant.storeName}
            </span>
            <BadgeCheck className="w-3.5 h-3.5 text-[#D94E28]" />
          </div>
        </div>

        <section className="bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl p-5 sm:p-7 space-y-5">
          <div className="flex items-center gap-2.5">
            <FileText className="w-5 h-5 text-[#D94E28]" />
            <div>
              <h1 className="font-display text-xl sm:text-2xl font-bold text-[#141413] dark:text-[#F4F4F0]">
                {activeMerchant.storeName} Rules &amp; Regulations
              </h1>
            </div>
          </div>

          <ul className="space-y-3">
            {rulesList.map((rule, idx) => (
              <li
                key={idx}
                className="p-4 rounded-lg bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] text-sm text-[#141413] dark:text-[#F4F4F0] leading-relaxed"
              >
                {rule}
              </li>
            ))}
          </ul>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => changeSubpage('info')}
              className="px-4 py-2 text-xs font-medium bg-[#D94E28] text-white rounded-lg hover:bg-[#BF411F]"
            >
              Public Info, Support &amp; Sell
            </button>
            <button
              type="button"
              onClick={() => changeSubpage('locations')}
              className="px-4 py-2 text-xs font-medium bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] text-[#141413] dark:text-[#F4F4F0] rounded-lg"
            >
              View Store Locations
            </button>
          </div>
        </section>
      </div>
    );
  }

  // ===========================================================================
  // SUB-PAGE: Store Locations
  // ===========================================================================
  if (subpage === 'locations') {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => changeSubpage('channel')}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#686763] dark:text-[#A1A19B] hover:text-[#141413] dark:hover:text-[#F4F4F0]"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to {activeMerchant.storeName}</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('delivery')}
            className="text-xs font-medium text-[#D94E28] hover:underline"
          >
            Open Live Delivery Map →
          </button>
        </div>

        <section className="space-y-4">
          <div>
            <h1 className="font-display text-xl sm:text-2xl font-bold text-[#141413] dark:text-[#F4F4F0]">
              {activeMerchant.storeName} Locations &amp; Workshops
            </h1>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {locationsList.map((loc) => (
              <article
                key={loc.id}
                className="bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl p-5 space-y-3"
              >
                <div>
                  <h2 className="font-display text-base font-semibold text-[#141413] dark:text-[#F4F4F0]">
                    {loc.name}
                  </h2>
                  <p className="text-xs text-[#686763] dark:text-[#A1A19B] flex items-center gap-1.5 mt-1">
                    <MapPin className="w-3.5 h-3.5 text-[#D94E28] shrink-0" />
                    <span>{loc.address}</span>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-4 text-xs text-[#686763] dark:text-[#A1A19B]">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" />
                    {loc.hours}
                  </span>
                  <span className="inline-flex items-center gap-1 font-mono">
                    <Phone className="w-3.5 h-3.5" />
                    {loc.phone}
                  </span>
                </div>

                <p className="text-xs font-medium text-[#141413] dark:text-[#F4F4F0] pt-2 border-t border-[#F0F0EC] dark:border-[#262623]">
                  Services: {loc.services.join(' · ')}
                </p>
              </article>
            ))}
          </div>
        </section>
      </div>
    );
  }

  // ===========================================================================
  // MAIN MERCHANT CHANNEL PAGE (Reusable Template for Every Registered Store)
  // ===========================================================================
  const channelTabs: { id: ChannelTab; label: string; count: number; icon: typeof Video }[] = [
    { id: 'price_lists', label: 'Price Lists', count: allPriceItems.length, icon: Tag },
    { id: 'videos', label: 'Videos', count: merchantVideos.length, icon: Video },
    { id: 'reels', label: 'Reels', count: merchantReels.length, icon: Film },
    { id: 'posts', label: 'Posts', count: merchantPosts.length, icon: Grid },
    { id: 'reviews', label: 'Reviews', count: ratingSummary.count, icon: Star },
    { id: 'communities', label: 'Communities', count: communityPosts.length, icon: MessageSquare },
  ];

  return (
    <div className="space-y-6">
      {/* Registered Merchants Directory Switcher */}
      <div className="space-y-2">
        <p className="text-[11px] font-mono uppercase tracking-wider text-[#686763] dark:text-[#A1A19B]">
          Verified Merchant Channels ({merchantList.length})
        </p>
        {merchantSwitcher}
      </div>

      {/* Merchant Identity Header: Business Logo + Name + Cloud-Tick Verified Badge */}
      <section className="bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl p-5 sm:p-7 space-y-5">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-5">
          <div className="flex items-start gap-4 min-w-0">
            <MerchantAvatar merchant={activeMerchant} size="lg" />
            <div className="space-y-1.5 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#141413] dark:text-[#F4F4F0]">
                  {activeMerchant.storeName}
                </h1>
                <BadgeCheck
                  className="w-5 h-5 sm:w-6 sm:h-6 text-[#D94E28] shrink-0"
                  aria-label="Verified Merchant"
                />
              </div>
              <p className="text-xs text-[#686763] dark:text-[#A1A19B] font-mono tabular-nums flex flex-wrap items-center gap-x-2 gap-y-1">
                <span>@{activeMerchant.handle}</span>
                <span>·</span>
                <span className="inline-flex items-center gap-1 text-[#141413] dark:text-[#F4F4F0] font-semibold">
                  <Star className="w-3.5 h-3.5 text-[#D94E28] fill-[#D94E28]" />
                  {ratingSummary.count > 0 ? ratingSummary.avg.toFixed(1) : 'New'} ({ratingSummary.count})
                </span>
                <span>·</span>
                <span>
                  {activeMerchant.city}
                  {activeMerchant.shipsNationwide !== false ? ' · Nationwide Dispatch' : ''}
                </span>
                <span>·</span>
                <span>
                  {merchantPosts.length} listings · {locationsList.length} hubs
                </span>
              </p>
              <p className="text-xs font-medium text-[#D94E28]">{activeMerchant.specialty}</p>
            </div>
          </div>

          {isNativeAdminOrMerchant && (
            <div className="flex items-center gap-1 p-1 bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg shrink-0 self-start">
              <button
                type="button"
                onClick={() => setViewAsCustomer(true)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  viewAsCustomer
                    ? 'bg-white dark:bg-[#191918] text-[#141413] dark:text-[#F4F4F0] shadow-xs'
                    : 'text-[#686763] dark:text-[#A1A19B]'
                }`}
              >
                Public View
              </button>
              <button
                type="button"
                onClick={() => {
                  setViewAsCustomer(false);
                  onNavigate('studio');
                }}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  !viewAsCustomer
                    ? 'bg-[#D94E28] text-white'
                    : 'text-[#686763] dark:text-[#A1A19B] hover:text-[#141413] dark:hover:text-[#F4F4F0]'
                }`}
              >
                Store Studio
              </button>
            </div>
          )}
        </div>

        {/* 3 Required Dedicated Sub-Page Buttons */}
        <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-[#F0F0EC] dark:border-[#262623]">
          <button
            type="button"
            onClick={() => changeSubpage('info')}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold bg-[#D94E28] text-white rounded-lg hover:bg-[#BF411F] transition-colors whitespace-nowrap shrink-0"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>Public Information &amp; Support</span>
          </button>

          <button
            type="button"
            onClick={() => changeSubpage('rules')}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium bg-[#F7F7F5] dark:bg-[#232320] text-[#141413] dark:text-[#F4F4F0] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg hover:border-[#141413] dark:hover:border-[#F4F4F0] transition-colors whitespace-nowrap shrink-0"
          >
            <FileText className="w-4 h-4 text-[#D94E28]" />
            <span>Store Rules &amp; Regulations</span>
          </button>

          <button
            type="button"
            onClick={() => changeSubpage('locations')}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium bg-[#F7F7F5] dark:bg-[#232320] text-[#141413] dark:text-[#F4F4F0] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg hover:border-[#141413] dark:hover:border-[#F4F4F0] transition-colors whitespace-nowrap shrink-0"
          >
            <MapPin className="w-4 h-4 text-[#D94E28]" />
            <span>Store Locations ({locationsList.length})</span>
          </button>

          <button
            type="button"
            onClick={handleShareProfileLink}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium bg-[#F7F7F5] dark:bg-[#232320] text-[#141413] dark:text-[#F4F4F0] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg hover:border-[#D94E28] transition-colors whitespace-nowrap shrink-0"
          >
            <Share2 className="w-4 h-4 text-[#D94E28]" />
            <span>Share Profile</span>
          </button>

          <button
            type="button"
            onClick={handleSharePriceListLink}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium bg-[#F7F7F5] dark:bg-[#232320] text-[#141413] dark:text-[#F4F4F0] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg hover:border-[#D94E28] transition-colors whitespace-nowrap shrink-0"
          >
            <Copy className="w-4 h-4 text-[#D94E28]" />
            <span>Share Price List</span>
          </button>
        </div>
      </section>

      {/* Channel Sub-Tabs: Videos · Reels · Posts · Communities */}
      <div className="border-b border-[#E4E4E0] dark:border-[#2A2A27] flex items-center gap-1 overflow-x-auto no-scrollbar">
        {channelTabs.map((tab) => {
          const Icon = tab.icon;
          const active = channelTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setChannelTab(tab.id)}
              aria-pressed={active}
              className={`inline-flex items-center gap-2 px-4 py-3 text-xs sm:text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'border-[#D94E28] text-[#141413] dark:text-[#F4F4F0]'
                  : 'border-transparent text-[#686763] dark:text-[#A1A19B] hover:text-[#141413] dark:hover:text-[#F4F4F0]'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
              <span className="font-mono text-[11px] text-[#686763] dark:text-[#A1A19B] tabular-nums">
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: VIDEOS (Edge-to-edge 1 col on mobile -> 3 cols on desktop) */}
      {channelTab === 'videos' && (
        <section aria-label={`${activeMerchant.storeName} videos`} className="space-y-4">
          {merchantVideos.length === 0 ? (
            <div className="bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl p-10 text-center text-sm text-[#686763] dark:text-[#A1A19B]">
              No videos uploaded by {activeMerchant.storeName} yet.
            </div>
          ) : (
            <div className="-mx-4 sm:mx-0 grid grid-cols-1 lg:grid-cols-3 gap-5">
              {merchantVideos.map((vid) => (
                <button
                  key={vid.id}
                  type="button"
                  onClick={() => handleOpenVideo(vid)}
                  className="group text-left bg-white dark:bg-[#191918] border-y sm:border border-[#E4E4E0] dark:border-[#2A2A27] sm:rounded-xl overflow-hidden flex flex-col hover:-translate-y-0.5 transition-transform"
                >
                  <div className="relative w-full aspect-video bg-[#141413] overflow-hidden">
                    <SafeImage
                      src={vid.thumbnailUrl}
                      alt={vid.title}
                      fallbackTitle={vid.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-transparent to-transparent flex items-center justify-center">
                      <span className="w-11 h-11 rounded-full bg-black/55 backdrop-blur-xs text-white flex items-center justify-center group-hover:bg-[#D94E28] transition-colors">
                        <Play className="w-5 h-5 fill-current ml-0.5" />
                      </span>
                    </div>
                    <span className="absolute bottom-2 right-2 font-mono text-[11px] font-medium px-1.5 py-0.5 rounded bg-black/80 text-white tabular-nums">
                      {vid.duration}
                    </span>
                  </div>
                  <div className="p-4 space-y-1.5 flex-1">
                    <h3 className="font-display text-sm sm:text-base font-semibold text-[#141413] dark:text-[#F4F4F0] line-clamp-2 leading-snug group-hover:text-[#D94E28]">
                      {vid.title}
                    </h3>
                    <p className="text-xs text-[#686763] dark:text-[#A1A19B] line-clamp-2">
                      {vid.summary}
                    </p>
                    <p className="font-mono text-[11px] text-[#686763] dark:text-[#A1A19B] tabular-nums pt-1">
                      {vid.viewsCount.toLocaleString()} views · {vid.publishedAt}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      {/* TAB 2: REELS (3 cols on mobile -> 6 cols desktop -> 9 cols ultra-wide) */}
      {channelTab === 'reels' && (
        <section aria-label={`${activeMerchant.storeName} reels`} className="space-y-4">
          {merchantReels.length === 0 ? (
            <div className="bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl p-10 text-center text-sm text-[#686763] dark:text-[#A1A19B]">
              No reels published by {activeMerchant.storeName} yet.
            </div>
          ) : (
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 2xl:grid-cols-9 gap-2 sm:gap-3">
              {merchantReels.map(({ reel, globalIndex }) => (
                <button
                  key={reel.id}
                  type="button"
                  onClick={() => onGoToReels(globalIndex)}
                  className="group relative w-full aspect-[9/16] rounded-lg sm:rounded-xl overflow-hidden bg-[#141413] border border-[#E4E4E0] dark:border-[#2A2A27] text-left"
                >
                  <SafeImage
                    src={reel.posterUrl}
                    alt={reel.title}
                    fallbackTitle={reel.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-transparent p-2 flex flex-col justify-between text-white">
                    <div className="flex justify-end">
                      <span className="w-6 h-6 rounded-full bg-black/50 flex items-center justify-center">
                        <Play className="w-3 h-3 fill-current" />
                      </span>
                    </div>
                    <div className="space-y-0.5">
                      <p className="text-[11px] font-semibold line-clamp-2 leading-tight">
                        {reel.title}
                      </p>
                      <p className="font-mono text-[10px] text-white/85 tabular-nums">
                        ${reel.price.toLocaleString()}
                      </p>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      {/* TAB 3: POSTS (Square Product Feed Grid -> Click Opens YouTube-Style Viewer) */}
      {channelTab === 'posts' && (
        <section aria-label={`${activeMerchant.storeName} posts`} className="space-y-4">
          {merchantPosts.length === 0 ? (
            <div className="bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl p-10 text-center text-sm text-[#686763] dark:text-[#A1A19B]">
              No product posts published by {activeMerchant.storeName} yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {merchantPosts.map((post) => (
                <button
                  key={post.id}
                  type="button"
                  onClick={() => onOpenProductViewer(post.id)}
                  className="group text-left bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl overflow-hidden flex flex-col hover:-translate-y-0.5 transition-transform"
                >
                  <div className="w-full aspect-square bg-[#EBEBE6] dark:bg-[#232320] overflow-hidden">
                    <SafeImage
                      src={post.imageUrl}
                      alt={post.title}
                      fallbackTitle={post.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  </div>
                  <div className="p-4 space-y-1.5 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <h3 className="font-display text-sm sm:text-base font-semibold text-[#141413] dark:text-[#F4F4F0] line-clamp-2 group-hover:text-[#D94E28]">
                        {post.title}
                      </h3>
                      <span className="font-mono text-sm font-semibold text-[#141413] dark:text-[#F4F4F0] tabular-nums shrink-0">
                        ${post.price.toLocaleString()}
                      </span>
                    </div>
                    <p className="text-xs text-[#686763] dark:text-[#A1A19B]">
                      {post.subcategory || post.category} · {post.condition}
                    </p>
                    <p className="text-xs text-[#686763] dark:text-[#A1A19B] line-clamp-2 pt-0.5">
                      {post.caption}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      {/* TAB: DEDICATED CATEGORIZED PRICE LISTS (Every row clickable -> Direct Request Modal) */}
      {channelTab === 'price_lists' && (
        <section aria-label={`${activeMerchant.storeName} price lists`} className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
              {visiblePriceCategories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setPriceCategoryFilter(cat)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors ${
                    priceCategoryFilter === cat
                      ? 'bg-[#141413] dark:bg-[#F4F4F0] text-white dark:text-[#141413]'
                      : 'bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] text-[#686763] dark:text-[#A1A19B] hover:border-[#D94E28]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleSharePriceListLink}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] text-[#141413] dark:text-[#F4F4F0] rounded-lg hover:border-[#D94E28] whitespace-nowrap shrink-0"
              >
                <Share2 className="w-3.5 h-3.5 text-[#D94E28]" />
                <span>Share Link</span>
              </button>
              <button
                type="button"
                onClick={() => setImportModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#D94E28] text-white rounded-lg hover:bg-[#BF411F] whitespace-nowrap shrink-0"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Upload Word / PDF</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setChannelTab('communities');
                  onChannelTabChange?.('communities');
                  setPostType('price_list');
                  setComposerOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#141413] dark:bg-[#F4F4F0] text-white dark:text-[#141413] rounded-lg whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Manual Entry</span>
              </button>
            </div>
          </div>

          {filteredPriceItems.length === 0 ? (
            <div className="bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl p-10 text-center text-sm text-[#686763] dark:text-[#A1A19B]">
              No price list items in {priceCategoryFilter}.
            </div>
          ) : (
            <div className="bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b border-[#E4E4E0] dark:border-[#2A2A27] text-[11px] font-mono uppercase tracking-wider text-[#686763] dark:text-[#A1A19B] bg-[#FAF9F6] dark:bg-[#141413]">
                      <th className="py-3 px-4 font-medium">Category</th>
                      <th className="py-3 px-4 font-medium">Model</th>
                      <th className="py-3 px-4 font-medium">Specs</th>
                      <th className="py-3 px-4 font-medium">Condition</th>
                      <th className="py-3 px-4 font-medium">Status</th>
                      <th className="py-3 px-4 text-right font-medium">Price (₦ / $)</th>
                      <th className="py-3 px-4 text-right font-medium">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredPriceItems.map((item) => (
                      <tr
                        key={item.id}
                        onClick={() => openPriceEnquiry(item)}
                        className="border-b last:border-b-0 border-[#F0F0EC] dark:border-[#262623] cursor-pointer hover:bg-[#FAF9F6] dark:hover:bg-[#232320] transition-colors"
                      >
                        <td className="py-3 px-4 font-mono text-[11px] text-[#D94E28] whitespace-nowrap">
                          {item.resolvedCategory}
                        </td>
                        <td className="py-3 px-4 font-semibold text-[#141413] dark:text-[#F4F4F0] whitespace-nowrap">
                          {item.model}
                        </td>
                        <td className="py-3 px-4 text-[#686763] dark:text-[#A1A19B] whitespace-nowrap">
                          {item.spec}
                        </td>
                        <td className="py-3 px-4 text-[#686763] dark:text-[#A1A19B] whitespace-nowrap">
                          {item.condition}
                        </td>
                        <td className="py-3 px-4 text-[#686763] dark:text-[#A1A19B] whitespace-nowrap">
                          {item.availability}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                          <span className="font-semibold text-[#141413] dark:text-[#F4F4F0]">
                            ₦{Math.round(item.price * USD_TO_NGN_RATE).toLocaleString()}
                          </span>
                          <span className="text-[11px] text-[#686763] dark:text-[#A1A19B] ml-1.5">
                            ${item.price.toLocaleString()}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              openPriceEnquiry(item);
                            }}
                            className="px-3 py-1.5 text-xs font-medium bg-[#D94E28] text-white rounded-lg hover:bg-[#BF411F]"
                          >
                            Request
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      )}

      {/* TAB: MERCHANT RATINGS & REVIEWS */}
      {channelTab === 'reviews' && (
        <section aria-label={`${activeMerchant.storeName} reviews`} className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
            <div className="md:col-span-4 bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl p-5 space-y-4">
              <div className="flex items-baseline gap-2">
                <span className="font-display text-4xl font-bold tabular-nums text-[#141413] dark:text-[#F4F4F0]">
                  {ratingSummary.count > 0 ? ratingSummary.avg.toFixed(1) : '—'}
                </span>
                <span className="text-xs font-mono text-[#686763] dark:text-[#A1A19B]">
                  / 5.0 · {ratingSummary.count} reviews
                </span>
              </div>
              <div className="space-y-1.5">
                {[5, 4, 3, 2, 1].map((star) => {
                  const count = reviews.filter((r) => r.rating === star).length;
                  const pct = reviews.length > 0 ? Math.round((count / reviews.length) * 100) : 0;
                  return (
                    <div key={star} className="flex items-center gap-2 text-xs font-mono tabular-nums">
                      <span className="w-6 text-[#686763] dark:text-[#A1A19B]">{star}★</span>
                      <div className="flex-1 h-2 bg-[#F0F0EC] dark:bg-[#232320] rounded-full overflow-hidden">
                        <div className="h-full bg-[#D94E28]" style={{ width: `${pct}%` }} />
                      </div>
                      <span className="w-7 text-right text-[#686763] dark:text-[#A1A19B]">
                        {count}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <form
              onSubmit={handleSubmitReviewForm}
              className="md:col-span-8 bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl p-5 space-y-4"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-base font-semibold text-[#141413] dark:text-[#F4F4F0]">
                  Rate {activeMerchant.storeName}
                </h2>
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setReviewRating(n)}
                      aria-label={`Rate ${n} stars`}
                      className="p-0.5"
                    >
                      <Star
                        className={`w-5 h-5 ${
                          n <= reviewRating
                            ? 'text-[#D94E28] fill-[#D94E28]'
                            : 'text-[#C8C7C2] dark:text-[#3A3A35]'
                        }`}
                      />
                    </button>
                  ))}
                </div>
              </div>
              <textarea
                rows={3}
                maxLength={400}
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                placeholder="Share dispatch speed, device condition, or warranty experience..."
                className="w-full px-3 py-2 text-sm bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg focus:outline-none focus:border-[#141413] dark:focus:border-[#F4F4F0]"
              />
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={busyAction === 'review'}
                  className="px-4 py-2 text-xs font-semibold bg-[#D94E28] text-white rounded-lg hover:bg-[#BF411F] disabled:opacity-50"
                >
                  {busyAction === 'review' ? 'Posting...' : 'Post Review'}
                </button>
              </div>
            </form>
          </div>

          {reviews.length === 0 ? (
            <div className="bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl p-10 text-center text-sm text-[#686763] dark:text-[#A1A19B]">
              No reviews yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {reviews.map((rev) => (
                <article
                  key={rev.id}
                  className="bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl p-4 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-xs font-semibold text-[#141413] dark:text-[#F4F4F0] truncate">
                        {rev.authorName}
                      </span>
                      {rev.verifiedBuyer && (
                        <span className="inline-flex items-center gap-0.5 text-[10px] font-mono text-[#D94E28]">
                          <BadgeCheck className="w-3 h-3" />
                          Verified Buyer
                        </span>
                      )}
                    </div>
                    <span className="inline-flex items-center gap-0.5 text-xs font-mono tabular-nums text-[#141413] dark:text-[#F4F4F0]">
                      <Star className="w-3.5 h-3.5 text-[#D94E28] fill-[#D94E28]" />
                      {rev.rating}.0
                    </span>
                  </div>
                  <p className="text-sm text-[#686763] dark:text-[#A1A19B] leading-relaxed">
                    {rev.comment}
                  </p>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {/* TAB 4: COMMUNITIES (Text Posts + Structured Price Lists + Composer) */}
      {channelTab === 'communities' && (
        <section aria-label={`${activeMerchant.storeName} community board`} className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-lg font-semibold text-[#141413] dark:text-[#F4F4F0]">
              {activeMerchant.storeName} Community &amp; Price Lists
            </h2>
            <button
              type="button"
              onClick={() => setComposerOpen((o) => !o)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-[#141413] dark:bg-[#F4F4F0] text-white dark:text-[#141413] rounded-lg whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{composerOpen ? 'Close Composer' : 'Post Announcement or Price List'}</span>
            </button>
          </div>

          {composerOpen && (
            <form
              onSubmit={handlePublishCommunityPost}
              className="bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl p-5 space-y-4"
            >
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPostType('text')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg ${
                    postType === 'text'
                      ? 'bg-[#141413] dark:bg-[#F4F4F0] text-white dark:text-[#141413]'
                      : 'bg-[#F7F7F5] dark:bg-[#232320] text-[#686763] dark:text-[#A1A19B]'
                  }`}
                >
                  Text Announcement
                </button>
                <button
                  type="button"
                  onClick={() => setPostType('price_list')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg ${
                    postType === 'price_list'
                      ? 'bg-[#D94E28] text-white'
                      : 'bg-[#F7F7F5] dark:bg-[#232320] text-[#686763] dark:text-[#A1A19B]'
                  }`}
                >
                  <Tag className="w-3.5 h-3.5" />
                  <span>Price List Sheet</span>
                </button>
              </div>

              <input
                type="text"
                required
                value={postTitle}
                onChange={(e) => setPostTitle(e.target.value)}
                placeholder={
                  postType === 'price_list'
                    ? 'e.g., Weekend Verified iPhone & Laptop Price List'
                    : 'Announcement headline'
                }
                className="w-full px-3 py-2 text-sm bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg text-[#141413] dark:text-[#F4F4F0] focus:outline-none focus:border-[#141413] dark:focus:border-[#F4F4F0]"
              />

              <textarea
                rows={3}
                value={postBody}
                onChange={(e) => setPostBody(e.target.value)}
                placeholder="Write notes, delivery hours, or trade-in conditions..."
                className="w-full px-3 py-2 text-sm bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg text-[#141413] dark:text-[#F4F4F0] focus:outline-none focus:border-[#141413] dark:focus:border-[#F4F4F0]"
              />

              {postType === 'price_list' && (
                <div className="space-y-2.5 pt-2 border-t border-[#F0F0EC] dark:border-[#262623]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#141413] dark:text-[#F4F4F0]">
                      Price List Rows
                    </span>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => setImportModalOpen(true)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#D94E28] hover:underline"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        <span>Import Word / PDF / Paste</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleAddPriceRow}
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#141413] dark:text-[#F4F4F0] hover:underline"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add Item Row</span>
                      </button>
                    </div>
                  </div>

                  {priceRows.map((row) => (
                    <div
                      key={row.id}
                      className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center"
                    >
                      <select
                        value={row.category || 'iPhones'}
                        onChange={(e) => handleUpdatePriceRow(row.id, 'category', e.target.value)}
                        className="sm:col-span-2 px-2 py-1.5 text-xs bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
                      >
                        {PRICE_CATEGORIES.filter((c) => c !== 'All').map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        placeholder="Device model"
                        value={row.model}
                        onChange={(e) => handleUpdatePriceRow(row.id, 'model', e.target.value)}
                        className="sm:col-span-3 px-2.5 py-1.5 text-xs bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
                      />
                      <input
                        type="text"
                        placeholder="Specs (e.g., 256GB · 99%)"
                        value={row.spec}
                        onChange={(e) => handleUpdatePriceRow(row.id, 'spec', e.target.value)}
                        className="sm:col-span-2 px-2.5 py-1.5 text-xs bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
                      />
                      <input
                        type="text"
                        placeholder="Condition"
                        value={row.condition}
                        onChange={(e) => handleUpdatePriceRow(row.id, 'condition', e.target.value)}
                        className="sm:col-span-2 px-2.5 py-1.5 text-xs bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
                      />
                      <input
                        type="number"
                        min={1}
                        placeholder="USD"
                        value={row.price || ''}
                        onChange={(e) =>
                          handleUpdatePriceRow(row.id, 'price', Number(e.target.value))
                        }
                        className="sm:col-span-2 px-2.5 py-1.5 text-xs font-mono bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
                      />
                      <button
                        type="button"
                        onClick={() => handleRemovePriceRow(row.id)}
                        aria-label="Remove row"
                        className="sm:col-span-1 p-1.5 text-[#686763] hover:text-[#D94E28] justify-self-center"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex justify-end">
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold bg-[#D94E28] text-white rounded-lg hover:bg-[#BF411F]"
                >
                  Publish to {activeMerchant.storeName} Community
                </button>
              </div>
            </form>
          )}

          {communityPosts.length === 0 ? (
            <div className="bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl p-10 text-center text-sm text-[#686763] dark:text-[#A1A19B]">
              No community posts yet.
            </div>
          ) : (
            <div className="space-y-4">
              {communityPosts.map((cp) => (
                <article
                  key={cp.id}
                  className="bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl p-5 space-y-3"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <MerchantAvatar merchant={activeMerchant} size="sm" />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1">
                          <span className="text-xs font-semibold text-[#141413] dark:text-[#F4F4F0] truncate">
                            {activeMerchant.storeName}
                          </span>
                          <BadgeCheck className="w-3.5 h-3.5 text-[#D94E28] shrink-0" />
                        </div>
                        <p className="text-[11px] text-[#686763] dark:text-[#A1A19B]">
                          {cp.type === 'price_list' ? 'Price List' : 'Announcement'} · {cp.postedAt}
                        </p>
                      </div>
                    </div>
                  </div>

                  <h3 className="font-display text-base sm:text-lg font-semibold text-[#141413] dark:text-[#F4F4F0]">
                    {cp.title}
                  </h3>
                  {cp.body && (
                    <p className="text-sm text-[#686763] dark:text-[#A1A19B] leading-relaxed">
                      {cp.body}
                    </p>
                  )}

                  {cp.type === 'price_list' && cp.priceItems && cp.priceItems.length > 0 && (
                    <div className="overflow-x-auto pt-2">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="border-b border-[#E4E4E0] dark:border-[#2A2A27] text-[#686763] dark:text-[#A1A19B]">
                            <th className="py-2 pr-3 font-medium">Model</th>
                            <th className="py-2 pr-3 font-medium">Specs</th>
                            <th className="py-2 pr-3 font-medium">Condition</th>
                            <th className="py-2 pr-3 font-medium">Status</th>
                            <th className="py-2 text-right font-medium">Price</th>
                          </tr>
                        </thead>
                        <tbody>
                          {cp.priceItems.map((item) => (
                            <tr
                              key={item.id}
                              onClick={() => openPriceEnquiry(item)}
                              className="border-b last:border-b-0 border-[#F0F0EC] dark:border-[#262623] cursor-pointer hover:bg-[#FAF9F6] dark:hover:bg-[#232320] transition-colors"
                            >
                              <td className="py-2.5 pr-3 font-medium text-[#141413] dark:text-[#F4F4F0] whitespace-nowrap">
                                {item.model}
                              </td>
                              <td className="py-2.5 pr-3 text-[#686763] dark:text-[#A1A19B] whitespace-nowrap">
                                {item.spec}
                              </td>
                              <td className="py-2.5 pr-3 text-[#686763] dark:text-[#A1A19B] whitespace-nowrap">
                                {item.condition}
                              </td>
                              <td className="py-2.5 pr-3 text-[#686763] dark:text-[#A1A19B] whitespace-nowrap">
                                {item.availability}
                              </td>
                              <td className="py-2.5 text-right font-mono font-semibold text-[#D94E28] tabular-nums whitespace-nowrap">
                                ${item.price.toLocaleString()} →
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Direct Price-List Request / Enquiry Modal */}
      {enquiryTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Request ${enquiryTarget.model}`}
          onClick={() => setEnquiryTarget(null)}
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <form
            onSubmit={handleSendEnquiry}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl p-5 space-y-4 shadow-xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-mono text-[11px] uppercase tracking-wider text-[#D94E28]">
                  {enquiryTarget.category} · {activeMerchant.storeName}
                </p>
                <h2 className="font-display text-lg font-bold text-[#141413] dark:text-[#F4F4F0]">
                  {enquiryTarget.model}
                </h2>
                <p className="text-xs text-[#686763] dark:text-[#A1A19B]">{enquiryTarget.spec}</p>
              </div>
              <button
                type="button"
                onClick={() => setEnquiryTarget(null)}
                aria-label="Close request modal"
                className="p-1.5 text-[#686763] hover:text-[#141413] dark:hover:text-[#F4F4F0]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center justify-between gap-3 p-3 rounded-lg bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27]">
              <span className="font-mono text-sm font-bold tabular-nums text-[#141413] dark:text-[#F4F4F0]">
                {enqCurrency === 'NGN'
                  ? `₦${Math.round(enquiryTarget.priceUsd * USD_TO_NGN_RATE).toLocaleString()}`
                  : `$${enquiryTarget.priceUsd.toLocaleString()}`}
              </span>
              <div className="flex items-center gap-1 p-0.5 rounded-md bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27]">
                {(['NGN', 'USD'] as CurrencyCode[]).map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setEnqCurrency(c)}
                    className={`px-2 py-0.5 text-[11px] font-mono rounded ${
                      enqCurrency === c
                        ? 'bg-[#141413] dark:bg-[#F4F4F0] text-white dark:text-[#141413]'
                        : 'text-[#686763] dark:text-[#A1A19B]'
                    }`}
                  >
                    {c === 'NGN' ? '₦' : '$'}
                  </button>
                ))}
              </div>
            </div>

            <label className="block text-xs font-medium text-[#141413] dark:text-[#F4F4F0]">
              Delivery City
              <input
                type="text"
                required
                value={enqCity}
                onChange={(e) => setEnqCity(e.target.value)}
                placeholder="e.g., Nsukka, Abuja, Lagos"
                className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
              />
            </label>

            <label className="block text-xs font-medium text-[#141413] dark:text-[#F4F4F0]">
              Note to Merchant
              <textarea
                rows={3}
                required
                maxLength={500}
                value={enqMessage}
                onChange={(e) => setEnqMessage(e.target.value)}
                className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
              />
            </label>

            <button
              type="submit"
              disabled={busyAction === 'enquiry'}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 text-xs font-semibold bg-[#D94E28] text-white rounded-lg hover:bg-[#BF411F] disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" />
              <span>
                {busyAction === 'enquiry'
                  ? 'Sending...'
                  : `Send Request to ${activeMerchant.storeName}`}
              </span>
            </button>
          </form>
        </div>
      )}
      <PriceListImportModal
        open={importModalOpen}
        merchant={activeMerchant}
        onClose={() => setImportModalOpen(false)}
        onPublished={(count) => {
          setSavedCommunity(loadSavedCommunityPosts(activeMerchant.id));
          setChannelTab('price_lists');
          onChannelTabChange?.('price_lists');
          onNotify(`Updated ${activeMerchant.storeName} price list with ${count} devices.`);
        }}
        onNotify={onNotify}
      />
    </div>
  );
}
