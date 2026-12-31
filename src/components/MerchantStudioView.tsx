import { useEffect, useState } from 'react';
import {
  BadgeCheck,
  BarChart3,
  CheckCircle2,
  CloudUpload,
  Film,
  Inbox,
  MessageSquare,
  Network,
  Package,
  PlusSquare,
  RefreshCw,
  Send,
  Settings,
  Share2,
  Star,
  Upload,
  XCircle,
} from 'lucide-react';
import {
  CATEGORIES,
  CONDITIONS,
  FIELD_LIMITS,
  type CurrencyCode,
  type EnquiryStatus,
  type GadgetCategory,
  type GadgetCondition,
  type GadgetOffer,
  type GadgetOrder,
  type GadgetPost,
  type GadgetRequest,
  type MerchantEnquiry,
  type MerchantReview,
  type MerchantStore,
  type OrderStatus,
  type ReferralCode,
  type SellMessage,
  type SellRequest,
  type SharePayload,
  type UserProfile,
} from '../types/marketplace';
import { STUDIO_MEDIA_PRESETS } from '../data/catalogSeeds';
import { ReferralNetworkPanel } from './ReferralNetworkPanel';
import { PriceListImportModal } from './PriceListImportModal';
import {
  copyTextToClipboard,
  getMerchantPriceListUrl,
  getMerchantProfileUrl,
} from '../utils/storeLinks';

interface MerchantStudioViewProps {
  ownedMerchants: MerchantStore[];
  allMerchants: MerchantStore[];
  posts: GadgetPost[];
  merchantRequests: SellRequest[];
  merchantOrders: GadgetOrder[];
  gadgetRequests: GadgetRequest[];
  localOffers: GadgetOffer[];
  merchantEnquiries: MerchantEnquiry[];
  localReviews: MerchantReview[];
  cloudSeeded: boolean;
  busyAction: string | null;
  onInitializeCatalog: () => Promise<void>;
  onSubscribeMessages: (requestId: string, cb: (msgs: SellMessage[]) => void) => () => void;
  onSendMessage: (requestId: string, text: string, role: 'customer' | 'merchant') => Promise<void>;
  onSendOffer: (requestId: string, offerPrice: number, note?: string) => Promise<void>;
  onDeclineRequest: (requestId: string) => Promise<void>;
  onSubmitGadgetOffer: (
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
  ) => Promise<boolean>;
  onUpdateEnquiryStatus: (
    enquiryId: string,
    status: EnquiryStatus,
    merchantReply?: string,
  ) => Promise<void>;
  onRelistGadget: (
    req: SellRequest,
    overrides: {
      title: string;
      price: number;
      caption: string;
      imageUrl: string;
      specs: string[];
    },
  ) => Promise<string | null>;
  onPublishPost: (input: {
    merchant: MerchantStore;
    title: string;
    caption: string;
    category: GadgetCategory;
    condition: GadgetCondition;
    price: number;
    imageUrl: string;
    specs: string[];
  }) => Promise<string | null>;
  onPublishReel: (input: {
    merchant: MerchantStore;
    title: string;
    caption: string;
    category: GadgetCategory;
    price: number;
    durationSec: number;
    posterUrl: string;
    audioTrack: string;
    linkedPostId?: string;
  }) => Promise<string | null>;
  onUpdateOrderStatus: (orderId: string, status: OrderStatus) => Promise<void>;
  userProfile: UserProfile | null;
  referralCodes: ReferralCode[];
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
  onOpenMerchantStore: (merchantId: string) => void;
  onOpenSettings?: () => void;
  onOpenProfile?: () => void;
  onShareItem?: (payload: SharePayload) => void;
  onNotify: (msg: string) => void;
}

type StudioTab = 'dashboard' | 'leads' | 'inbox' | 'publish' | 'orders' | 'referrals';

export function MerchantStudioView({
  ownedMerchants,
  allMerchants,
  posts,
  merchantRequests,
  merchantOrders,
  gadgetRequests,
  localOffers,
  merchantEnquiries,
  localReviews,
  cloudSeeded,
  busyAction,
  onInitializeCatalog,
  onSubscribeMessages,
  onSendMessage,
  onSendOffer,
  onDeclineRequest,
  onSubmitGadgetOffer,
  onUpdateEnquiryStatus,
  onRelistGadget,
  onPublishPost,
  onPublishReel,
  onUpdateOrderStatus,
  userProfile,
  referralCodes,
  onGenerateReferralCode,
  onRevokeReferralCode,
  onRedeemReferralCode,
  onOpenMerchantStore,
  onOpenSettings,
  onOpenProfile,
  onShareItem,
  onNotify,
}: MerchantStudioViewProps) {
  const activeStores = ownedMerchants.length > 0 ? ownedMerchants : allMerchants;
  const [tab, setTab] = useState<StudioTab>('dashboard');
  const [importModalOpen, setImportModalOpen] = useState(false);

  // Leads tab local state
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [offerReqId, setOfferReqId] = useState<string | null>(null);
  const [leadOfferPrice, setLeadOfferPrice] = useState('');
  const [leadOfferEta, setLeadOfferEta] = useState('48 hrs nationwide');
  const [leadOfferMsg, setLeadOfferMsg] = useState('');

  const [selectedReqId, setSelectedReqId] = useState<string | null>(null);
  const [messages, setMessages] = useState<SellMessage[]>([]);
  const [chatText, setChatText] = useState('');
  const [offerPrice, setOfferPrice] = useState('');
  const [offerNote, setOfferNote] = useState('');

  const [relistTitle, setRelistTitle] = useState('');
  const [relistPrice, setRelistPrice] = useState('');
  const [relistCaption, setRelistCaption] = useState('');
  const [relistImage, setRelistImage] = useState<string>(STUDIO_MEDIA_PRESETS[0].url);
  const [relistSpecs, setRelistSpecs] = useState('Store Inspected, 90-Day Warranty');

  const [postStoreId, setPostStoreId] = useState(activeStores[0]?.id || '');
  const [postTitle, setPostTitle] = useState('');
  const [postCategory, setPostCategory] = useState<GadgetCategory>('Audio');
  const [postCondition, setPostCondition] = useState<GadgetCondition>('Brand New');
  const [postPrice, setPostPrice] = useState('590');
  const [postCaption, setPostCaption] = useState('');
  const [postImage, setPostImage] = useState<string>(STUDIO_MEDIA_PRESETS[1].url);
  const [postSpecs, setPostSpecs] = useState('Bench Tested, Original Box');

  const [reelStoreId, setReelStoreId] = useState(activeStores[0]?.id || '');
  const [reelTitle, setReelTitle] = useState('');
  const [reelCategory, setReelCategory] = useState<GadgetCategory>('Audio');
  const [reelPrice, setReelPrice] = useState('890');
  const [reelDuration, setReelDuration] = useState('24');
  const [reelCaption, setReelCaption] = useState('');
  const [reelPoster, setReelPoster] = useState<string>(STUDIO_MEDIA_PRESETS[4].url);
  const [reelAudio, setReelAudio] = useState('Studio Room Tone · Analog');

  useEffect(() => {
    if (!postStoreId && activeStores[0]) setPostStoreId(activeStores[0].id);
    if (!reelStoreId && activeStores[0]) setReelStoreId(activeStores[0].id);
  }, [activeStores, postStoreId, reelStoreId]);

  useEffect(() => {
    if (!selectedReqId && merchantRequests.length > 0) {
      setSelectedReqId(merchantRequests[0].id);
    }
  }, [selectedReqId, merchantRequests]);

  const selectedReq = merchantRequests.find((r) => r.id === selectedReqId) || null;

  useEffect(() => {
    if (!selectedReq) {
      setMessages([]);
      return;
    }
    setOfferPrice(String(selectedReq.merchantOfferPrice ?? selectedReq.askingPrice));
    setRelistTitle(selectedReq.gadgetTitle);
    setRelistPrice(String(selectedReq.merchantOfferPrice ?? selectedReq.askingPrice));
    setRelistCaption(selectedReq.description);
    setRelistImage(selectedReq.referenceImageUrl || STUDIO_MEDIA_PRESETS[0].url);
    return onSubscribeMessages(selectedReq.id, setMessages);
  }, [selectedReq, onSubscribeMessages]);

  const handleChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedReq || !chatText.trim()) return;
    await onSendMessage(selectedReq.id, chatText, 'merchant');
    setChatText('');
  };

  const handleRelist = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedReq) return;
    await onRelistGadget(selectedReq, {
      title: relistTitle,
      price: Number(relistPrice),
      caption: relistCaption,
      imageUrl: relistImage,
      specs: relistSpecs.split(',').map((s) => s.trim()).filter(Boolean),
    });
  };

  const handlePublishPost = async (e: React.FormEvent) => {
    e.preventDefault();
    const store = activeStores.find((s) => s.id === postStoreId);
    if (!store) return;
    const id = await onPublishPost({
      merchant: store,
      title: postTitle,
      caption: postCaption,
      category: postCategory,
      condition: postCondition,
      price: Number(postPrice),
      imageUrl: postImage,
      specs: postSpecs.split(',').map((s) => s.trim()).filter(Boolean),
    });
    if (id) {
      setPostTitle('');
      setPostCaption('');
    }
  };

  const handlePublishReel = async (e: React.FormEvent) => {
    e.preventDefault();
    const store = activeStores.find((s) => s.id === reelStoreId);
    if (!store) return;
    const id = await onPublishReel({
      merchant: store,
      title: reelTitle,
      caption: reelCaption,
      category: reelCategory,
      price: Number(reelPrice),
      durationSec: Number(reelDuration),
      posterUrl: reelPoster,
      audioTrack: reelAudio,
      linkedPostId: posts[0]?.id,
    });
    if (id) {
      setReelTitle('');
      setReelCaption('');
    }
  };

  const ownedIds = new Set(activeStores.map((s) => s.id));
  const storePosts = posts.filter((p) => ownedIds.has(p.merchantId));
  const storeLikes = storePosts.reduce((sum, p) => sum + (p.likesCount || 0), 0);
  const storeOffers = localOffers.filter((o) => ownedIds.has(o.merchantId));
  const storeReviews = localReviews.filter((r) => ownedIds.has(r.merchantId));
  const avgRating =
    storeReviews.length > 0
      ? (storeReviews.reduce((sum, r) => sum + r.rating, 0) / storeReviews.length).toFixed(1)
      : (activeStores[0]?.ratingAvg ?? 0).toFixed(1);
  const grossRevenue = merchantOrders.reduce((sum, o) => sum + (o.price || 0), 0);
  const openGadgetReqs = gadgetRequests.filter((r) => r.status === 'open');
  const openLeadsCount =
    merchantEnquiries.filter((e) => e.status === 'new' || e.status === 'contacted').length +
    openGadgetReqs.length;
  const maxBar = Math.max(
    1,
    storePosts.length,
    openLeadsCount,
    storeOffers.length,
    merchantOrders.length,
  );

  const handleSendLeadOffer = async (e: React.FormEvent, req: GadgetRequest) => {
    e.preventDefault();
    const store = activeStores[0];
    if (!store) return;
    const ok = await onSubmitGadgetOffer(req, {
      merchant: store,
      price: Number(leadOfferPrice) || req.budget,
      currency: req.currency,
      condition: req.condition,
      deliveryEta: leadOfferEta.trim() || '48 hrs nationwide',
      message: leadOfferMsg.trim() || `In stock and ready to ship to ${req.deliveryCity}.`,
    });
    if (ok) {
      setOfferReqId(null);
      setLeadOfferPrice('');
      setLeadOfferMsg('');
    }
  };

  const primaryStore = activeStores[0];

  return (
    <div className="space-y-6">
      {/* Merchant Identity Header matching the Profile ("You") layout */}
      <div className="bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            {onOpenProfile && (
              <button
                type="button"
                onClick={onOpenProfile}
                className="min-h-[38px] inline-flex items-center px-3.5 py-1.5 rounded-full bg-[#EBEBE6] dark:bg-[#232320] text-xs font-semibold text-[#141413] dark:text-[#F4F4F0] hover:bg-[#E0E0DA] dark:hover:bg-[#2C2C28] transition-colors"
              >
                Account view
              </button>
            )}
            {!cloudSeeded && (
              <button
                type="button"
                disabled={busyAction === 'seed'}
                onClick={() => void onInitializeCatalog()}
                className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold bg-[#D94E28] text-white rounded-full hover:bg-[#BF411F] disabled:opacity-50 transition-colors"
              >
                <CloudUpload className="w-3.5 h-3.5" />
                <span>{busyAction === 'seed' ? 'Syncing...' : 'Sync Catalog'}</span>
              </button>
            )}
          </div>
          {onOpenSettings && (
            <button
              type="button"
              onClick={onOpenSettings}
              aria-label="Merchant settings"
              title="Settings"
              className="w-10 h-10 rounded-full inline-flex items-center justify-center text-[#141413] dark:text-[#F4F4F0] hover:bg-[#EBEBE6] dark:hover:bg-[#232320] transition-colors"
            >
              <Settings className="w-5 h-5" />
            </button>
          )}
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <div
              className="w-16 h-16 rounded-full text-white font-display text-xl font-bold flex items-center justify-center shrink-0"
              style={{ backgroundColor: primaryStore?.accentColor || '#141413' }}
            >
              {primaryStore?.logoText || primaryStore?.storeName?.slice(0, 2).toUpperCase() || 'SH'}
            </div>
            <div className="min-w-0 space-y-0.5">
              <div className="flex items-center gap-1.5 min-w-0">
                <h1 className="font-display text-2xl font-bold text-[#141413] dark:text-[#F4F4F0] truncate">
                  {primaryStore?.storeName || 'Merchant Studio'}
                </h1>
                <BadgeCheck className="w-5 h-5 text-[#D94E28] shrink-0" />
              </div>
              <p className="text-xs sm:text-sm text-[#686763] dark:text-[#A1A19B] truncate">
                @{primaryStore?.handle || 'merchant'} · Verified Merchant · {activeStores.length}{' '}
                {activeStores.length === 1 ? 'store' : 'stores'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 shrink-0">
            {primaryStore && (
              <button
                type="button"
                onClick={() => onOpenMerchantStore(primaryStore.id)}
                className="min-h-[40px] px-4 py-2 rounded-full bg-[#141413] dark:bg-[#F4F4F0] text-white dark:text-[#141413] text-xs sm:text-sm font-semibold hover:opacity-90 transition-opacity whitespace-nowrap"
              >
                View storefront
              </button>
            )}
            <button
              type="button"
              onClick={() => setImportModalOpen(true)}
              className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full bg-[#D94E28] text-white text-xs sm:text-sm font-semibold hover:bg-[#BF411F] transition-colors whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Import Price List</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('publish')}
              className="min-h-[40px] px-4 py-2 rounded-full bg-[#EBEBE6] dark:bg-[#232320] text-[#141413] dark:text-[#F4F4F0] text-xs sm:text-sm font-semibold hover:bg-[#E0E0DA] dark:hover:bg-[#2C2C28] transition-colors whitespace-nowrap"
            >
              Publish listing
            </button>
            {primaryStore && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    const url = getMerchantProfileUrl(primaryStore.id);
                    if (onShareItem) {
                      onShareItem({
                        title: `${primaryStore.storeName} on Shapes`,
                        text: `View verified gadgets & reviews from ${primaryStore.storeName}.`,
                        url,
                        merchantName: primaryStore.storeName,
                      });
                    } else {
                      void copyTextToClipboard(url).then((ok) =>
                        onNotify(ok ? 'Profile link copied.' : url),
                      );
                    }
                  }}
                  className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-full border border-[#E4E4E0] dark:border-[#2A2A27] text-xs font-semibold hover:border-[#D94E28] transition-colors whitespace-nowrap"
                >
                  <Share2 className="w-3.5 h-3.5 text-[#D94E28]" />
                  <span>Share Profile</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const url = getMerchantPriceListUrl(primaryStore.id);
                    if (onShareItem) {
                      onShareItem({
                        title: `${primaryStore.storeName} Price List`,
                        text: `Browse live prices from ${primaryStore.storeName} and pick any device to request.`,
                        url,
                        merchantName: primaryStore.storeName,
                      });
                    } else {
                      void copyTextToClipboard(url).then((ok) =>
                        onNotify(ok ? 'Price list link copied.' : url),
                      );
                    }
                  }}
                  className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-full border border-[#E4E4E0] dark:border-[#2A2A27] text-xs font-semibold hover:border-[#D94E28] transition-colors whitespace-nowrap"
                >
                  <Share2 className="w-3.5 h-3.5 text-[#D94E28]" />
                  <span>Share Price List</span>
                </button>
              </>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">

          <div className="flex items-center gap-1 p-1 bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg overflow-x-auto max-w-full">
            <button
              type="button"
              onClick={() => setTab('dashboard')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                tab === 'dashboard'
                  ? 'bg-white dark:bg-[#191918] text-[#141413] dark:text-[#F4F4F0] shadow-xs'
                  : 'text-[#686763] dark:text-[#A1A19B] hover:text-[#141413] dark:hover:text-[#F4F4F0]'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span>Dashboard</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('leads')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                tab === 'leads'
                  ? 'bg-white dark:bg-[#191918] text-[#141413] dark:text-[#F4F4F0] shadow-xs'
                  : 'text-[#686763] dark:text-[#A1A19B] hover:text-[#141413] dark:hover:text-[#F4F4F0]'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>Leads ({openLeadsCount})</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('inbox')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                tab === 'inbox'
                  ? 'bg-white dark:bg-[#191918] text-[#141413] dark:text-[#F4F4F0] shadow-xs'
                  : 'text-[#686763] dark:text-[#A1A19B] hover:text-[#141413] dark:hover:text-[#F4F4F0]'
              }`}
            >
              <Inbox className="w-3.5 h-3.5" />
              <span>Consign ({merchantRequests.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('publish')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                tab === 'publish'
                  ? 'bg-white dark:bg-[#191918] text-[#141413] dark:text-[#F4F4F0] shadow-xs'
                  : 'text-[#686763] dark:text-[#A1A19B] hover:text-[#141413] dark:hover:text-[#F4F4F0]'
              }`}
            >
              <PlusSquare className="w-3.5 h-3.5" />
              <span>Publish</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('orders')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                tab === 'orders'
                  ? 'bg-white dark:bg-[#191918] text-[#141413] dark:text-[#F4F4F0] shadow-xs'
                  : 'text-[#686763] dark:text-[#A1A19B] hover:text-[#141413] dark:hover:text-[#F4F4F0]'
              }`}
            >
              <Package className="w-3.5 h-3.5" />
              <span>Orders ({merchantOrders.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('referrals')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                tab === 'referrals'
                  ? 'bg-white dark:bg-[#191918] text-[#141413] dark:text-[#F4F4F0] shadow-xs'
                  : 'text-[#686763] dark:text-[#A1A19B] hover:text-[#141413] dark:hover:text-[#F4F4F0]'
              }`}
            >
              <Network className="w-3.5 h-3.5" />
              <span>Referrals ({referralCodes.length})</span>
            </button>
          </div>
        </div>
      </div>

      {/* TAB: MERCHANT PERFORMANCE DASHBOARD */}
      {tab === 'dashboard' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: 'Active Listings', value: String(storePosts.length), sub: `${storeLikes} likes` },
              { label: 'Open Leads', value: String(openLeadsCount), sub: `${merchantEnquiries.length} enquiries` },
              { label: 'Offers Sent', value: String(storeOffers.length), sub: `${openGadgetReqs.length} live requests` },
              { label: 'Gross Revenue', value: `$${grossRevenue.toLocaleString()}`, sub: `${merchantOrders.length} orders` },
            ].map((kpi) => (
              <div
                key={kpi.label}
                className="bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl p-5 space-y-1"
              >
                <p className="font-mono text-[11px] uppercase tracking-wider text-[#686763] dark:text-[#A1A19B]">
                  {kpi.label}
                </p>
                <p className="font-display text-2xl sm:text-3xl font-bold tabular-nums text-[#141413] dark:text-[#F4F4F0]">
                  {kpi.value}
                </p>
                <p className="text-xs text-[#686763] dark:text-[#A1A19B] tabular-nums">{kpi.sub}</p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-8 bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl p-5 space-y-4">
              <h2 className="font-display text-base font-semibold text-[#141413] dark:text-[#F4F4F0]">
                Store Funnel
              </h2>
              <div className="space-y-3">
                {[
                  { label: 'Active Listings', count: storePosts.length, color: 'bg-[#141413] dark:bg-[#F4F4F0]' },
                  { label: 'Open Leads & Requests', count: openLeadsCount, color: 'bg-[#D94E28]' },
                  { label: 'Offers Sent', count: storeOffers.length, color: 'bg-[#2C7A52]' },
                  { label: 'Orders', count: merchantOrders.length, color: 'bg-[#686763]' },
                ].map((bar) => (
                  <div key={bar.label} className="space-y-1">
                    <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                      <span className="text-[#141413] dark:text-[#F4F4F0]">{bar.label}</span>
                      <span className="text-[#686763] dark:text-[#A1A19B]">{bar.count}</span>
                    </div>
                    <div className="h-2.5 bg-[#F0F0EC] dark:bg-[#232320] rounded-full overflow-hidden">
                      <div
                        className={`h-full ${bar.color} transition-all`}
                        style={{ width: `${Math.max(4, Math.round((bar.count / maxBar) * 100))}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-4 bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl p-5 flex flex-col justify-between gap-4">
              <div className="space-y-1">
                <p className="font-mono text-[11px] uppercase tracking-wider text-[#686763] dark:text-[#A1A19B]">
                  Merchant Rating
                </p>
                <div className="flex items-center gap-2">
                  <Star className="w-6 h-6 text-[#D94E28] fill-[#D94E28]" />
                  <span className="font-display text-3xl font-bold tabular-nums text-[#141413] dark:text-[#F4F4F0]">
                    {avgRating}
                  </span>
                </div>
                <p className="text-xs text-[#686763] dark:text-[#A1A19B]">
                  {storeReviews.length || activeStores[0]?.reviewsCount || 0} verified reviews
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setTab('leads')}
                  className="flex-1 px-3 py-2 text-xs font-semibold bg-[#D94E28] text-white rounded-lg hover:bg-[#BF411F]"
                >
                  Open Leads
                </button>
                <button
                  type="button"
                  onClick={() => setTab('publish')}
                  className="flex-1 px-3 py-2 text-xs font-medium bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
                >
                  New Listing
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB: SALES LEADS & DIRECT ENQUIRIES */}
      {tab === 'leads' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
          {/* Direct Price-List Enquiries */}
          <section className="bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#E4E4E0] dark:border-[#2A2A27] flex items-center justify-between">
              <h2 className="font-display text-base font-semibold text-[#141413] dark:text-[#F4F4F0]">
                Direct Enquiries ({merchantEnquiries.length})
              </h2>
            </div>
            {merchantEnquiries.length === 0 ? (
              <div className="p-8 text-center text-sm text-[#686763] dark:text-[#A1A19B]">
                No direct enquiries yet.
              </div>
            ) : (
              <div className="divide-y divide-[#F0F0EC] dark:divide-[#262623]">
                {merchantEnquiries.map((enq) => (
                  <div key={enq.id} className="p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-display text-sm font-semibold text-[#141413] dark:text-[#F4F4F0]">
                          {enq.itemModel}
                        </p>
                        <p className="text-xs text-[#686763] dark:text-[#A1A19B]">
                          {enq.customerName} · {enq.deliveryCity}
                          {enq.itemPrice
                            ? ` · ${enq.currency === 'NGN' ? '₦' : '$'}${enq.itemPrice.toLocaleString()}`
                            : ''}
                        </p>
                      </div>
                      <select
                        value={enq.status}
                        onChange={(e) =>
                          void onUpdateEnquiryStatus(
                            enq.id,
                            e.target.value as EnquiryStatus,
                            replyDrafts[enq.id] ?? enq.merchantReply,
                          )
                        }
                        className="px-2 py-1 text-[11px] font-mono bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-md"
                      >
                        <option value="new">new</option>
                        <option value="contacted">contacted</option>
                        <option value="offer_sent">offer_sent</option>
                        <option value="won">won</option>
                        <option value="closed">closed</option>
                      </select>
                    </div>
                    <p className="text-xs text-[#141413] dark:text-[#F4F4F0] bg-[#FAF9F6] dark:bg-[#141413] p-2.5 rounded-lg">
                      {enq.message}
                    </p>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={replyDrafts[enq.id] ?? enq.merchantReply ?? ''}
                        onChange={(e) =>
                          setReplyDrafts((prev) => ({ ...prev, [enq.id]: e.target.value }))
                        }
                        placeholder="Quick reply / stock confirmation..."
                        className="flex-1 px-2.5 py-1.5 text-xs bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          void onUpdateEnquiryStatus(
                            enq.id,
                            enq.status === 'new' ? 'contacted' : enq.status,
                            replyDrafts[enq.id] ?? enq.merchantReply ?? '',
                          )
                        }
                        className="px-3 py-1.5 text-xs font-medium bg-[#141413] dark:bg-[#F4F4F0] text-white dark:text-[#141413] rounded-lg"
                      >
                        Reply
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Open Demand Marketplace Requests */}
          <section className="bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#E4E4E0] dark:border-[#2A2A27]">
              <h2 className="font-display text-base font-semibold text-[#141413] dark:text-[#F4F4F0]">
                Open Gadget Requests ({openGadgetReqs.length})
              </h2>
            </div>
            {openGadgetReqs.length === 0 ? (
              <div className="p-8 text-center text-sm text-[#686763] dark:text-[#A1A19B]">
                No open requests right now.
              </div>
            ) : (
              <div className="divide-y divide-[#F0F0EC] dark:divide-[#262623]">
                {openGadgetReqs.map((req) => (
                  <div key={req.id} className="p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-display text-sm font-semibold text-[#141413] dark:text-[#F4F4F0]">
                          {req.modelTitle}
                        </p>
                        <p className="text-xs text-[#686763] dark:text-[#A1A19B]">
                          {req.storage} · {req.condition} · {req.deliveryCity}
                        </p>
                      </div>
                      <span className="font-mono text-xs font-bold tabular-nums text-[#D94E28] shrink-0">
                        {req.currency === 'NGN' ? '₦' : '$'}
                        {Math.round(req.budget).toLocaleString()}
                      </span>
                    </div>

                    {offerReqId === req.id ? (
                      <form
                        onSubmit={(e) => void handleSendLeadOffer(e, req)}
                        className="p-3 rounded-lg bg-[#FAF9F6] dark:bg-[#141413] border border-[#E4E4E0] dark:border-[#2A2A27] space-y-2"
                      >
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="number"
                            required
                            min={1}
                            placeholder={`Price (${req.currency})`}
                            value={leadOfferPrice}
                            onChange={(e) => setLeadOfferPrice(e.target.value)}
                            className="px-2.5 py-1.5 text-xs font-mono bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
                          />
                          <input
                            type="text"
                            placeholder="ETA (e.g., 48 hrs)"
                            value={leadOfferEta}
                            onChange={(e) => setLeadOfferEta(e.target.value)}
                            className="px-2.5 py-1.5 text-xs bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
                          />
                        </div>
                        <input
                          type="text"
                          required
                          placeholder="Offer message (battery %, warranty, dispatch)..."
                          value={leadOfferMsg}
                          onChange={(e) => setLeadOfferMsg(e.target.value)}
                          className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
                        />
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setOfferReqId(null)}
                            className="px-3 py-1.5 text-xs text-[#686763]"
                          >
                            Cancel
                          </button>
                          <button
                            type="submit"
                            disabled={busyAction === `goffer_${req.id}`}
                            className="px-3 py-1.5 text-xs font-semibold bg-[#D94E28] text-white rounded-lg"
                          >
                            Send Offer
                          </button>
                        </div>
                      </form>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setOfferReqId(req.id);
                          setLeadOfferPrice(String(req.budget));
                        }}
                        className="px-3 py-1.5 text-xs font-medium bg-[#D94E28] text-white rounded-lg hover:bg-[#BF411F]"
                      >
                        Send Offer
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 1: Customer Consignment Inbox & Relisting */}
      {tab === 'inbox' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-4 bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl divide-y divide-[#F0F0EC] dark:divide-[#262623]">
            <div className="px-4 py-3">
              <h2 className="text-xs font-semibold text-[#686763] dark:text-[#A1A19B]">
                Customer Sell Requests
              </h2>
            </div>
            {merchantRequests.length === 0 ? (
              <div className="p-6 text-center space-y-2">
                <p className="text-sm font-medium text-[#141413] dark:text-[#F4F4F0]">
                  No incoming requests yet
                </p>
                <p className="text-xs text-[#686763] dark:text-[#A1A19B] leading-relaxed">
                  Switch to Customer View in your Profile and submit a gadget under Sell via Store
                  to test the relisting pipeline.
                </p>
              </div>
            ) : (
              merchantRequests.map((req) => (
                <button
                  key={req.id}
                  type="button"
                  onClick={() => setSelectedReqId(req.id)}
                  className={`w-full p-4 text-left transition-colors ${
                    selectedReqId === req.id
                      ? 'bg-[#F7F7F5] dark:bg-[#232320]'
                      : 'hover:bg-[#FAF9F6] dark:hover:bg-[#20201E]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-sm font-semibold text-[#141413] dark:text-[#F4F4F0] truncate">
                      {req.gadgetTitle}
                    </span>
                    <span className="font-mono text-xs text-[#141413] dark:text-[#F4F4F0] tabular-nums shrink-0">
                      ${req.askingPrice.toLocaleString()}
                    </span>
                  </div>
                  <p className="text-xs text-[#686763] dark:text-[#A1A19B] mt-1 truncate">
                    From {req.customerName} · {req.status}
                  </p>
                </button>
              ))
            )}
          </div>

          <div className="lg:col-span-8 space-y-6">
            {!selectedReq ? (
              <div className="bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl p-10 text-center text-sm text-[#686763] dark:text-[#A1A19B]">
                Select a customer sell request to chat, quote an offer, and relist onto the feed.
              </div>
            ) : (
              <>
                <div className="bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl overflow-hidden">
                  <div className="px-5 py-4 border-b border-[#E4E4E0] dark:border-[#2A2A27] flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="font-display text-lg font-semibold text-[#141413] dark:text-[#F4F4F0]">
                        {selectedReq.gadgetTitle}
                      </h3>
                      <p className="text-xs text-[#686763] dark:text-[#A1A19B]">
                        Seller: {selectedReq.customerName} · {selectedReq.category} ·{' '}
                        {selectedReq.condition} · Status: {selectedReq.status}
                      </p>
                    </div>
                    {selectedReq.status !== 'relisted' && selectedReq.status !== 'declined' && (
                      <button
                        type="button"
                        onClick={() => void onDeclineRequest(selectedReq.id)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-[#686763] dark:text-[#A1A19B] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg hover:text-[#141413] dark:hover:text-[#F4F4F0]"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        Decline
                      </button>
                    )}
                  </div>

                  <div className="p-5 space-y-4">
                    <p className="text-sm text-[#141413] dark:text-[#F4F4F0] bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg p-3.5 leading-relaxed">
                      {selectedReq.description}
                    </p>

                    <div className="space-y-2.5 max-h-[200px] overflow-y-auto pr-1">
                      {messages.map((m) => {
                        const mine = m.senderRole === 'merchant';
                        return (
                          <div
                            key={m.id}
                            className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}
                          >
                            <span className="text-[11px] text-[#686763] dark:text-[#A1A19B]">
                              {m.senderName} ({m.senderRole})
                            </span>
                            <div
                              className={`px-3.5 py-2 rounded-xl text-xs max-w-[85%] ${
                                mine
                                  ? 'bg-[#141413] dark:bg-[#F4F4F0] text-white dark:text-[#141413]'
                                  : 'bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] text-[#141413] dark:text-[#F4F4F0]'
                              }`}
                            >
                              {m.text}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {selectedReq.status !== 'relisted' && selectedReq.status !== 'declined' && (
                      <div className="space-y-3 pt-2 border-t border-[#F0F0EC] dark:border-[#262623]">
                        <form onSubmit={handleChat} className="flex items-center gap-2">
                          <input
                            type="text"
                            maxLength={FIELD_LIMITS.messageMax}
                            value={chatText}
                            onChange={(e) => setChatText(e.target.value)}
                            placeholder="Reply to customer..."
                            className="flex-1 px-3 py-2 text-xs bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg text-[#141413] dark:text-[#F4F4F0] focus:outline-none focus:border-[#141413] dark:focus:border-[#F4F4F0]"
                          />
                          <button
                            type="submit"
                            aria-label="Send reply"
                            className="p-2 bg-[#141413] dark:bg-[#F4F4F0] text-white dark:text-[#141413] rounded-lg"
                          >
                            <Send className="w-3.5 h-3.5" />
                          </button>
                        </form>

                        <div className="flex flex-wrap items-end gap-2 bg-[#FAF9F6] dark:bg-[#141413] p-3 rounded-lg border border-[#E4E4E0] dark:border-[#2A2A27]">
                          <label className="text-xs font-medium text-[#141413] dark:text-[#F4F4F0]">
                            Send Quote ($)
                            <input
                              type="number"
                              min={1}
                              value={offerPrice}
                              onChange={(e) => setOfferPrice(e.target.value)}
                              className="mt-1 block w-28 px-2.5 py-1.5 text-xs font-mono tabular-nums bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
                            />
                          </label>
                          <label className="flex-1 min-w-[160px] text-xs font-medium text-[#141413] dark:text-[#F4F4F0]">
                            Note
                            <input
                              type="text"
                              value={offerNote}
                              onChange={(e) => setOfferNote(e.target.value)}
                              placeholder="e.g., Includes 12% inspection fee"
                              className="mt-1 block w-full px-2.5 py-1.5 text-xs bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
                            />
                          </label>
                          <button
                            type="button"
                            onClick={() =>
                              void onSendOffer(selectedReq.id, Number(offerPrice), offerNote)
                            }
                            className="px-3.5 py-1.5 text-xs font-medium bg-[#141413] dark:bg-[#F4F4F0] text-white dark:text-[#141413] rounded-lg"
                          >
                            Send Offer
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {selectedReq.status !== 'relisted' && selectedReq.status !== 'declined' ? (
                  <form
                    onSubmit={handleRelist}
                    className="bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl p-5 sm:p-6 space-y-4"
                  >
                    <div className="flex items-center gap-2">
                      <RefreshCw className="w-4 h-4 text-[#D94E28]" />
                      <h3 className="font-display text-lg font-semibold text-[#141413] dark:text-[#F4F4F0]">
                        Approve &amp; Relist onto Shapes Feed
                      </h3>
                    </div>
                    <p className="text-xs text-[#686763] dark:text-[#A1A19B]">
                      Publishing turns this customer request into an official verified listing under{' '}
                      {selectedReq.merchantName} with consignment attribution.
                    </p>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <label className="block text-xs font-medium text-[#141413] dark:text-[#F4F4F0]">
                        Final Listing Title
                        <input
                          type="text"
                          required
                          value={relistTitle}
                          onChange={(e) => setRelistTitle(e.target.value)}
                          className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
                        />
                      </label>
                      <label className="block text-xs font-medium text-[#141413] dark:text-[#F4F4F0]">
                        Final Feed Price ($)
                        <input
                          type="number"
                          required
                          min={1}
                          value={relistPrice}
                          onChange={(e) => setRelistPrice(e.target.value)}
                          className="mt-1 w-full px-3 py-2 text-sm font-mono tabular-nums bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
                        />
                      </label>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <label className="block text-xs font-medium text-[#141413] dark:text-[#F4F4F0]">
                        Studio Image
                        <select
                          value={relistImage}
                          onChange={(e) => setRelistImage(e.target.value)}
                          className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
                        >
                          {STUDIO_MEDIA_PRESETS.map((p) => (
                            <option key={p.url} value={p.url}>
                              {p.label}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="block text-xs font-medium text-[#141413] dark:text-[#F4F4F0]">
                        Verified Specs (comma-separated)
                        <input
                          type="text"
                          value={relistSpecs}
                          onChange={(e) => setRelistSpecs(e.target.value)}
                          className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
                        />
                      </label>
                    </div>

                    <label className="block text-xs font-medium text-[#141413] dark:text-[#F4F4F0]">
                      Store Inspection Caption
                      <textarea
                        rows={3}
                        required
                        value={relistCaption}
                        onChange={(e) => setRelistCaption(e.target.value)}
                        className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
                      />
                    </label>

                    <button
                      type="submit"
                      disabled={busyAction === `relist_${selectedReq.id}`}
                      className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-medium bg-[#D94E28] text-white rounded-lg hover:bg-[#BF411F] disabled:opacity-50"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>
                        {busyAction === `relist_${selectedReq.id}`
                          ? 'Relisting...'
                          : 'Approve & Relist on Feed'}
                      </span>
                    </button>
                  </form>
                ) : (
                  <div className="bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl p-5 text-sm text-[#686763] dark:text-[#A1A19B]">
                    This request is finalized ({selectedReq.status}).
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: Publish Direct Post & Reel */}
      {tab === 'publish' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <form
            onSubmit={handlePublishPost}
            className="bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl p-5 sm:p-6 space-y-4"
          >
            <div className="flex items-center gap-2">
              <PlusSquare className="w-4 h-4 text-[#D94E28]" />
              <h2 className="font-display text-lg font-semibold text-[#141413] dark:text-[#F4F4F0]">
                Publish Gadget Post
              </h2>
            </div>

            <label className="block text-xs font-medium text-[#141413] dark:text-[#F4F4F0]">
              Store Account
              <select
                value={postStoreId}
                onChange={(e) => setPostStoreId(e.target.value)}
                className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
              >
                {activeStores.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.storeName} (@{s.handle})
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-xs font-medium text-[#141413] dark:text-[#F4F4F0]">
              Post Title
              <input
                type="text"
                required
                minLength={3}
                maxLength={100}
                value={postTitle}
                onChange={(e) => setPostTitle(e.target.value)}
                placeholder="e.g., Teenage Field Desk Recorder"
                className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="block text-xs font-medium text-[#141413] dark:text-[#F4F4F0]">
                Category
                <select
                  value={postCategory}
                  onChange={(e) => setPostCategory(e.target.value as GadgetCategory)}
                  className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block text-xs font-medium text-[#141413] dark:text-[#F4F4F0]">
                Condition
                <select
                  value={postCondition}
                  onChange={(e) => setPostCondition(e.target.value as GadgetCondition)}
                  className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
                >
                  {CONDITIONS.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block text-xs font-medium text-[#141413] dark:text-[#F4F4F0]">
                Price ($)
                <input
                  type="number"
                  required
                  min={1}
                  value={postPrice}
                  onChange={(e) => setPostPrice(e.target.value)}
                  className="mt-1 w-full px-3 py-2 text-sm font-mono tabular-nums bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
                />
              </label>
            </div>

            <label className="block text-xs font-medium text-[#141413] dark:text-[#F4F4F0]">
              Studio Image
              <select
                value={postImage}
                onChange={(e) => setPostImage(e.target.value)}
                className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
              >
                {STUDIO_MEDIA_PRESETS.map((p) => (
                  <option key={p.url} value={p.url}>
                    {p.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-xs font-medium text-[#141413] dark:text-[#F4F4F0]">
              Specs (comma-separated)
              <input
                type="text"
                value={postSpecs}
                onChange={(e) => setPostSpecs(e.target.value)}
                className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
              />
            </label>

            <label className="block text-xs font-medium text-[#141413] dark:text-[#F4F4F0]">
              Editorial Caption
              <textarea
                rows={3}
                required
                minLength={5}
                maxLength={600}
                value={postCaption}
                onChange={(e) => setPostCaption(e.target.value)}
                placeholder="Share bench test notes, included accessories, and warranty coverage."
                className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
              />
            </label>

            <button
              type="submit"
              disabled={busyAction === 'publishPost'}
              className="w-full py-2.5 text-sm font-medium bg-[#141413] dark:bg-[#F4F4F0] text-white dark:text-[#141413] rounded-lg hover:bg-[#2A2A28] dark:hover:bg-white disabled:opacity-50"
            >
              {busyAction === 'publishPost' ? 'Publishing...' : 'Publish Post to Feed'}
            </button>
          </form>

          <form
            onSubmit={handlePublishReel}
            className="bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl p-5 sm:p-6 space-y-4"
          >
            <div className="flex items-center gap-2">
              <Film className="w-4 h-4 text-[#D94E28]" />
              <h2 className="font-display text-lg font-semibold text-[#141413] dark:text-[#F4F4F0]">
                Upload Vertical Hardware Reel
              </h2>
            </div>

            <label className="block text-xs font-medium text-[#141413] dark:text-[#F4F4F0]">
              Store Account
              <select
                value={reelStoreId}
                onChange={(e) => setReelStoreId(e.target.value)}
                className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
              >
                {activeStores.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.storeName} (@{s.handle})
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-xs font-medium text-[#141413] dark:text-[#F4F4F0]">
              Reel Title
              <input
                type="text"
                required
                minLength={3}
                maxLength={90}
                value={reelTitle}
                onChange={(e) => setReelTitle(e.target.value)}
                placeholder="e.g., Soundcheck & Acoustic Demo"
                className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="block text-xs font-medium text-[#141413] dark:text-[#F4F4F0]">
                Category
                <select
                  value={reelCategory}
                  onChange={(e) => setReelCategory(e.target.value as GadgetCategory)}
                  className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block text-xs font-medium text-[#141413] dark:text-[#F4F4F0]">
                Price ($)
                <input
                  type="number"
                  required
                  min={1}
                  value={reelPrice}
                  onChange={(e) => setReelPrice(e.target.value)}
                  className="mt-1 w-full px-3 py-2 text-sm font-mono tabular-nums bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
                />
              </label>

              <label className="block text-xs font-medium text-[#141413] dark:text-[#F4F4F0]">
                Length (sec)
                <input
                  type="number"
                  required
                  min={5}
                  max={120}
                  value={reelDuration}
                  onChange={(e) => setReelDuration(e.target.value)}
                  className="mt-1 w-full px-3 py-2 text-sm font-mono tabular-nums bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
                />
              </label>
            </div>

            <label className="block text-xs font-medium text-[#141413] dark:text-[#F4F4F0]">
              Vertical Frame Preset
              <select
                value={reelPoster}
                onChange={(e) => setReelPoster(e.target.value)}
                className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
              >
                {STUDIO_MEDIA_PRESETS.map((p) => (
                  <option key={p.url} value={p.url}>
                    {p.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-xs font-medium text-[#141413] dark:text-[#F4F4F0]">
              Audio Track Label
              <input
                type="text"
                required
                minLength={2}
                maxLength={80}
                value={reelAudio}
                onChange={(e) => setReelAudio(e.target.value)}
                className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
              />
            </label>

            <label className="block text-xs font-medium text-[#141413] dark:text-[#F4F4F0]">
              Reel Caption
              <textarea
                rows={3}
                required
                minLength={5}
                maxLength={400}
                value={reelCaption}
                onChange={(e) => setReelCaption(e.target.value)}
                placeholder="Describe what customers see and hear in this hardware clip."
                className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
              />
            </label>

            <button
              type="submit"
              disabled={busyAction === 'publishReel'}
              className="w-full py-2.5 text-sm font-medium bg-[#D94E28] text-white rounded-lg hover:bg-[#BF411F] disabled:opacity-50"
            >
              {busyAction === 'publishReel' ? 'Publishing...' : 'Publish Reel'}
            </button>
          </form>
        </div>
      )}

      {/* TAB 3: Store Orders */}
      {tab === 'orders' && (
        <div className="bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl divide-y divide-[#F0F0EC] dark:divide-[#262623]">
          {merchantOrders.length === 0 ? (
            <div className="p-10 text-center text-sm text-[#686763] dark:text-[#A1A19B]">
              No customer orders received yet.
            </div>
          ) : (
            merchantOrders.map((ord) => (
              <div
                key={ord.id}
                className="p-5 flex flex-wrap items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <p className="font-display text-base font-semibold text-[#141413] dark:text-[#F4F4F0]">
                    {ord.itemTitle}
                  </p>
                  <p className="text-xs text-[#686763] dark:text-[#A1A19B]">
                    Buyer: {ord.buyerName} · Destination: {ord.shippingCity} ·{' '}
                    <span className="font-mono text-[#141413] dark:text-[#F4F4F0] tabular-nums">
                      ${ord.price.toLocaleString()}
                    </span>
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium text-[#D94E28] mr-2">
                    {ord.status}
                  </span>
                  {ord.status === 'reserved' && (
                    <button
                      type="button"
                      onClick={() => void onUpdateOrderStatus(ord.id, 'confirmed')}
                      className="px-3 py-1.5 text-xs font-medium bg-[#141413] dark:bg-[#F4F4F0] text-white dark:text-[#141413] rounded-lg"
                    >
                      Confirm
                    </button>
                  )}
                  {ord.status === 'confirmed' && (
                    <button
                      type="button"
                      onClick={() => void onUpdateOrderStatus(ord.id, 'shipped')}
                      className="px-3 py-1.5 text-xs font-medium bg-[#141413] dark:bg-[#F4F4F0] text-white dark:text-[#141413] rounded-lg"
                    >
                      Mark Shipped
                    </button>
                  )}
                  {ord.status === 'shipped' && (
                    <button
                      type="button"
                      onClick={() => void onUpdateOrderStatus(ord.id, 'completed')}
                      className="px-3 py-1.5 text-xs font-medium bg-[#141413] dark:bg-[#F4F4F0] text-white dark:text-[#141413] rounded-lg"
                    >
                      Complete
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB 4: Merchant Referral Codes & Accountability Network */}
      {tab === 'referrals' && (
        <ReferralNetworkPanel
          userProfile={userProfile}
          merchants={allMerchants}
          ownedMerchants={ownedMerchants}
          referralCodes={referralCodes}
          busyAction={busyAction}
          onGenerateCode={onGenerateReferralCode}
          onRevokeCode={onRevokeReferralCode}
          onRedeemAndUpgrade={onRedeemReferralCode}
          onOpenMerchantStore={onOpenMerchantStore}
          onNotify={onNotify}
        />
      )}

      <PriceListImportModal
        open={importModalOpen}
        merchant={primaryStore || null}
        onClose={() => setImportModalOpen(false)}
        onPublished={(count) => {
          onNotify(`Updated ${primaryStore?.storeName || 'store'} price list with ${count} devices.`);
        }}
        onNotify={onNotify}
      />
    </div>
  );
}
