import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BadgeCheck,
  Bookmark,
  ChevronDown,
  ChevronUp,
  Film,
  Heart,
  MapPin,
  MessageSquare,
  RefreshCw,
  Send,
  Share2,
  ShieldCheck,
  ShoppingBag,
  Store,
  Truck,
} from 'lucide-react';
import type {
  GadgetCategory,
  GadgetCondition,
  GadgetPost,
  GadgetReel,
  MerchantStore,
  PostComment,
  SellMessage,
  SellPrefill,
  SellRequest,
  SharePayload,
} from '../types/marketplace';
import { SafeImage } from './SafeImage';
import { MerchantAvatar } from './MerchantAvatar';
import { SellViaStoreView } from './SellViaStoreView';

export type StoreSubpage = 'channel' | 'info' | 'rules' | 'locations';

interface ProductViewerViewProps {
  post: GadgetPost;
  allPosts: GadgetPost[];
  allReels: GadgetReel[];
  merchants: MerchantStore[];
  likedPostIds: Record<string, boolean>;
  bagPostIds: string[];
  isSignedIn: boolean;
  defaultCity: string;
  customerRequests: SellRequest[];
  busyAction: string | null;
  onBack: () => void;
  onSelectPost: (postId: string) => void;
  onOpenMerchantStore: (merchantId: string, subpage?: StoreSubpage) => void;
  onToggleLike: (post: GadgetPost) => void;
  onToggleBag: (postId: string) => void;
  onReserveNow: (post: GadgetPost, city: string) => Promise<boolean>;
  onFetchComments: (postId: string) => Promise<PostComment[]>;
  onAddComment: (post: GadgetPost, text: string) => Promise<PostComment | null>;
  onGoToReels: (startIndex: number) => void;
  onGoToCalculator: () => void;
  onSignIn: () => void;
  onSubmitSellRequest: (input: {
    merchant: MerchantStore;
    gadgetTitle: string;
    category: GadgetCategory;
    condition: GadgetCondition;
    askingPrice: number;
    description: string;
    referenceImageUrl?: string;
  }) => Promise<string | null>;
  onSubscribeMessages: (requestId: string, cb: (msgs: SellMessage[]) => void) => () => void;
  onSendMessage: (requestId: string, text: string, role: 'customer' | 'merchant') => Promise<void>;
  onRespondOffer: (requestId: string, status: 'accepted' | 'declined') => Promise<void>;
  onRequireSignIn: (reason: string) => void;
  onShareItem: (payload: SharePayload) => void;
  onNotify: (msg: string) => void;
}

export function ProductViewerView({
  post,
  allPosts,
  allReels,
  merchants,
  likedPostIds,
  bagPostIds,
  isSignedIn,
  defaultCity,
  customerRequests,
  busyAction,
  onBack,
  onSelectPost,
  onOpenMerchantStore,
  onToggleLike,
  onToggleBag,
  onReserveNow,
  onFetchComments,
  onAddComment,
  onGoToReels,
  onGoToCalculator,
  onSignIn,
  onSubmitSellRequest,
  onSubscribeMessages,
  onSendMessage,
  onRespondOffer,
  onRequireSignIn,
  onShareItem,
  onNotify: _onNotify,
}: ProductViewerViewProps) {
  const [buyOpen, setBuyOpen] = useState(false);
  const [buyMode, setBuyMode] = useState<'reserve' | 'swap'>('reserve');
  const [shippingCity, setShippingCity] = useState(defaultCity);
  const [reserving, setReserving] = useState(false);
  const [descExpanded, setDescExpanded] = useState(true);
  const [comments, setComments] = useState<PostComment[]>([]);
  const [loadingComments, setLoadingComments] = useState(false);
  const [commentDraft, setCommentDraft] = useState('');

  const merchant = useMemo(
    () =>
      merchants.find((m) => m.id === post.merchantId) || {
        id: post.merchantId,
        ownerUid: post.authorUid,
        storeName: post.merchantName,
        handle: post.merchantHandle,
        city: 'Global Dispatch',
        specialty: 'Verified Hardware Merchant',
        bio: 'Verified merchant on Shapes.',
        commissionRate: 10,
        turnaroundDays: 1,
        status: 'verified' as const,
        listingsCount: 1,
      },
    [merchants, post],
  );

  const matchedReelIndex = useMemo(
    () => allReels.findIndex((r) => r.linkedPostId === post.id),
    [allReels, post.id],
  );
  const matchedReel = matchedReelIndex >= 0 ? allReels[matchedReelIndex] : null;
  const hasRealVideo = Boolean(matchedReel?.videoUrl && matchedReel?.mediaType === 'video');

  const moreFromMerchant = useMemo(
    () => allPosts.filter((p) => p.merchantId === post.merchantId && p.id !== post.id),
    [allPosts, post.merchantId, post.id],
  );

  const upNextOthers = useMemo(
    () => allPosts.filter((p) => p.merchantId !== post.merchantId && p.id !== post.id),
    [allPosts, post.merchantId, post.id],
  );

  const swapPrefill: SellPrefill = useMemo(
    () => ({
      gadgetTitle: `Trade-In toward ${post.title}`,
      category: post.category,
      condition: 'Certified Pre-Owned',
      askingPrice: Math.max(50, Math.round(post.price * 0.55)),
      description: `I would like to trade in or sell my current device through ${merchant.storeName} toward ${post.title} ($${post.price.toLocaleString()}).`,
    }),
    [post, merchant.storeName],
  );

  useEffect(() => {
    setBuyOpen(false);
    setBuyMode('reserve');
    setCommentDraft('');
    let active = true;
    if (!post.isDemoLocal && !post.isCmsManaged) {
      setLoadingComments(true);
      void onFetchComments(post.id)
        .then((loaded) => {
          if (active) setComments(loaded);
        })
        .finally(() => {
          if (active) setLoadingComments(false);
        });
    } else {
      setComments([
        {
          id: 'demo_c1',
          postId: post.id,
          authorUid: 'demo_user',
          authorName: 'Soren Lindqvist',
          authorRole: 'customer',
          text: 'Does this include the full inspection sheet and original packaging?',
        },
        {
          id: 'demo_c2',
          postId: post.id,
          authorUid: merchant.ownerUid,
          authorName: merchant.storeName,
          authorRole: 'merchant',
          text: 'Yes—ships sealed with our digital lab report, warranty coverage, and tracked courier link.',
        },
      ]);
      setLoadingComments(false);
    }
    return () => {
      active = false;
    };
  }, [post.id, post.isDemoLocal, post.isCmsManaged, merchant.ownerUid, merchant.storeName, onFetchComments]);

  const liked = Boolean(likedPostIds[post.id]);
  const inBag = bagPostIds.includes(post.id);

  const handleReserve = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSignedIn) {
      onRequireSignIn('Sign in to buy and check out devices from verified merchants.');
      return;
    }
    setReserving(true);
    const ok = await onReserveNow(post, shippingCity);
    setReserving(false);
    if (ok) {
      setBuyOpen(false);
      setShippingCity(defaultCity);
    }
  };

  const handleSendComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSignedIn) {
      onRequireSignIn('Sign in to comment and ask merchants questions.');
      return;
    }
    if (!commentDraft.trim()) return;
    if (post.isDemoLocal || post.isCmsManaged) {
      setComments((prev) => [
        ...prev,
        {
          id: `local_${Date.now()}`,
          postId: post.id,
          authorUid: 'member',
          authorName: 'You',
          authorRole: 'customer',
          text: commentDraft.trim(),
        },
      ]);
      setCommentDraft('');
      return;
    }
    const created = await onAddComment(post, commentDraft);
    if (created) {
      setComments((prev) => [...prev, created]);
      setCommentDraft('');
    }
  };

  const handleShare = () => {
    if (!isSignedIn) {
      onRequireSignIn('Sign in to share this device to other platforms.');
      return;
    }
    onShareItem({
      title: post.title,
      text: post.caption,
      url: `${window.location.origin}/?post=${post.id}`,
      price: post.price,
      merchantName: post.merchantName,
      imageUrl: post.imageUrl,
    });
  };

  return (
    <div className="space-y-5">
      {/* Top Return Bar */}
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#686763] dark:text-[#A1A19B] hover:text-[#141413] dark:hover:text-[#F4F4F0] whitespace-nowrap"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Browse</span>
        </button>

        <button
          type="button"
          onClick={() => onOpenMerchantStore(merchant.id, 'channel')}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#D94E28] hover:underline whitespace-nowrap"
        >
          <Store className="w-3.5 h-3.5" />
          <span>Visit {merchant.storeName}</span>
        </button>
      </div>

      {/* YouTube-Style Two-Column Watch Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
        {/* Main Column */}
        <div className="lg:col-span-8 space-y-4">
          {/* Widescreen Media / Video Player (Edge-to-edge on mobile) */}
          <div className="-mx-4 sm:mx-0 relative aspect-video bg-[#141413] sm:rounded-xl overflow-hidden border-y sm:border border-[#E4E4E0] dark:border-[#2A2A27]">
            {hasRealVideo && matchedReel?.videoUrl ? (
              <video
                src={matchedReel.videoUrl}
                poster={post.imageUrl}
                controls
                playsInline
                className="w-full h-full object-contain bg-black"
              />
            ) : (
              <>
                <SafeImage
                  src={post.imageUrl}
                  alt={post.title}
                  fallbackTitle={post.title}
                  className="w-full h-full object-cover"
                />
                {matchedReel && (
                  <button
                    type="button"
                    onClick={() => onGoToReels(matchedReelIndex)}
                    className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-black/75 text-white backdrop-blur-xs hover:bg-black/90 transition-colors"
                  >
                    <Film className="w-3.5 h-3.5 text-[#D94E28]" />
                    <span>Watch Product Reel</span>
                  </button>
                )}
              </>
            )}
          </div>

          {/* Product Title & Price */}
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2 sm:gap-4">
            <h1 className="font-display text-xl sm:text-2xl font-bold text-[#141413] dark:text-[#F4F4F0] leading-tight">
              {post.title}
            </h1>
            <p className="font-mono text-xl sm:text-2xl font-bold text-[#141413] dark:text-[#F4F4F0] tabular-nums shrink-0">
              ${post.price.toLocaleString()}
            </p>
          </div>

          {/* Merchant Channel Bar + Action Row */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-3 border-b border-[#E4E4E0] dark:border-[#2A2A27]">
            <button
              type="button"
              onClick={() => onOpenMerchantStore(merchant.id, 'channel')}
              className="flex items-center gap-3 text-left group min-w-0"
            >
              <MerchantAvatar merchant={merchant} size="md" />
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="font-display text-sm sm:text-base font-semibold text-[#141413] dark:text-[#F4F4F0] group-hover:text-[#D94E28] transition-colors truncate">
                    {merchant.storeName}
                  </span>
                  <BadgeCheck className="w-4 h-4 text-[#D94E28] shrink-0" />
                </div>
                <p className="text-xs text-[#686763] dark:text-[#A1A19B] truncate">
                  @{merchant.handle} · {merchant.city}
                </p>
              </div>
            </button>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  if (!isSignedIn) {
                    onRequireSignIn('Sign in to buy, reserve, or trade in this device.');
                    return;
                  }
                  setBuyOpen(true);
                  setBuyMode('reserve');
                }}
                disabled={post.visibility === 'sold'}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#D94E28] text-white rounded-lg hover:bg-[#BF411F] disabled:opacity-50 transition-colors whitespace-nowrap"
              >
                <ShoppingBag className="w-3.5 h-3.5" />
                <span>{post.visibility === 'sold' ? 'Sold Out' : 'Buy'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (!isSignedIn) {
                    onRequireSignIn('Sign in to save items to your bag.');
                    return;
                  }
                  onToggleBag(post.id);
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                  inBag
                    ? 'bg-[#141413] dark:bg-[#F4F4F0] text-white dark:text-[#141413] border-[#141413] dark:border-[#F4F4F0]'
                    : 'bg-white dark:bg-[#191918] text-[#141413] dark:text-[#F4F4F0] border-[#E4E4E0] dark:border-[#2A2A27] hover:bg-[#EBEBE6] dark:hover:bg-[#232320]'
                }`}
              >
                <Bookmark className={`w-3.5 h-3.5 ${inBag ? 'fill-current' : ''}`} />
                <span>{inBag ? 'Saved' : 'Save'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (!isSignedIn) {
                    onRequireSignIn('Sign in to like merchant posts.');
                    return;
                  }
                  onToggleLike(post);
                }}
                aria-label={`Like ${post.title}`}
                className={`inline-flex items-center gap-1 px-3 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                  liked
                    ? 'border-[#D94E28] text-[#D94E28] bg-[#D94E28]/5'
                    : 'bg-white dark:bg-[#191918] border-[#E4E4E0] dark:border-[#2A2A27] text-[#686763] dark:text-[#A1A19B] hover:text-[#141413] dark:hover:text-[#F4F4F0]'
                }`}
              >
                <Heart className={`w-3.5 h-3.5 ${liked ? 'fill-current' : ''}`} />
                <span className="tabular-nums">{post.likesCount}</span>
              </button>

              <button
                type="button"
                onClick={handleShare}
                aria-label="Share product"
                className="p-2 rounded-lg border border-[#E4E4E0] dark:border-[#2A2A27] bg-white dark:bg-[#191918] text-[#686763] dark:text-[#A1A19B] hover:text-[#141413] dark:hover:text-[#F4F4F0]"
              >
                <Share2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Buy Options & Merged Sell/Swap Subsection */}
          {buyOpen && (
            <section
              aria-label="Purchase and trade-in options"
              className="bg-white dark:bg-[#191918] border border-[#D94E28]/40 rounded-xl p-4 sm:p-5 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-base font-semibold text-[#141413] dark:text-[#F4F4F0]">
                    Complete Your Purchase with {merchant.storeName}
                  </h2>
                  <p className="text-xs text-[#686763] dark:text-[#A1A19B]">
                    Reserve directly for tracked dispatch, or sell/swap your current device through
                    this store.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setBuyOpen(false)}
                  className="text-xs font-medium text-[#686763] dark:text-[#A1A19B] hover:text-[#141413] dark:hover:text-[#F4F4F0]"
                >
                  Close Options
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2 border-b border-[#F0F0EC] dark:border-[#262623] pb-3">
                <button
                  type="button"
                  onClick={() => setBuyMode('reserve')}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg whitespace-nowrap ${
                    buyMode === 'reserve'
                      ? 'bg-[#141413] dark:bg-[#F4F4F0] text-white dark:text-[#141413]'
                      : 'bg-[#F7F7F5] dark:bg-[#232320] text-[#686763] dark:text-[#A1A19B]'
                  }`}
                >
                  <Truck className="w-3.5 h-3.5" />
                  <span>Direct Buy &amp; Delivery</span>
                </button>
                <button
                  type="button"
                  onClick={() => setBuyMode('swap')}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg whitespace-nowrap ${
                    buyMode === 'swap'
                      ? 'bg-[#D94E28] text-white'
                      : 'bg-[#F7F7F5] dark:bg-[#232320] text-[#686763] dark:text-[#A1A19B]'
                  }`}
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Sell / Swap Your Device via Store</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenMerchantStore(merchant.id, 'info')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-[#F7F7F5] dark:bg-[#232320] text-[#141413] dark:text-[#F4F4F0] hover:bg-[#EBEBE6] dark:hover:bg-[#2C2C28] whitespace-nowrap"
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-[#D94E28]" />
                  <span>Support &amp; Return Info</span>
                </button>
              </div>

              {buyMode === 'reserve' ? (
                <form onSubmit={handleReserve} className="space-y-3 max-w-lg">
                  <div className="flex items-center justify-between text-xs text-[#686763] dark:text-[#A1A19B]">
                    <span>Item Total</span>
                    <span className="font-mono text-sm font-semibold text-[#141413] dark:text-[#F4F4F0] tabular-nums">
                      ${post.price.toLocaleString()}
                    </span>
                  </div>
                  <label className="block text-xs font-medium text-[#141413] dark:text-[#F4F4F0]">
                    Delivery City
                    <input
                      type="text"
                      required
                      minLength={2}
                      maxLength={100}
                      value={shippingCity}
                      onChange={(e) => setShippingCity(e.target.value)}
                      placeholder="e.g., Lagos, Zurich, New York, London"
                      className="mt-1.5 w-full px-3 py-2 text-sm bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg text-[#141413] dark:text-[#F4F4F0] focus:outline-none focus:border-[#141413] dark:focus:border-[#F4F4F0]"
                    />
                  </label>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="submit"
                      disabled={reserving}
                      className="px-5 py-2.5 text-xs font-semibold bg-[#D94E28] text-white rounded-lg hover:bg-[#BF411F] disabled:opacity-50 whitespace-nowrap"
                    >
                      {reserving ? 'Confirming Reservation...' : 'Confirm Order & Dispatch'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleBag(post.id)}
                      className="px-4 py-2.5 text-xs font-medium border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg text-[#141413] dark:text-[#F4F4F0] whitespace-nowrap"
                    >
                      {inBag ? 'Saved in Bag' : 'Add to Bag Instead'}
                    </button>
                  </div>
                </form>
              ) : (
                <SellViaStoreView
                  merchants={merchants}
                  selectedMerchantId={merchant.id}
                  lockedMerchantId={merchant.id}
                  sellPrefill={swapPrefill}
                  customerRequests={customerRequests}
                  isSignedIn={isSignedIn}
                  busyAction={busyAction}
                  embedded
                  hideHeaderBanner
                  onSignIn={onSignIn}
                  onSubmitRequest={onSubmitSellRequest}
                  onSubscribeMessages={onSubscribeMessages}
                  onSendMessage={onSendMessage}
                  onRespondOffer={onRespondOffer}
                  onGoToFeed={onBack}
                  onGoToCalculator={onGoToCalculator}
                />
              )}
            </section>
          )}

          {/* YouTube-Style Description & Specifications Card */}
          <section className="bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#686763] dark:text-[#A1A19B]">
              <span>
                {post.subcategory || post.category} · {post.condition}
                {post.originalSellerName ? ` · ${post.originalSellerName}` : ''}
              </span>
              <button
                type="button"
                onClick={() => setDescExpanded((v) => !v)}
                className="inline-flex items-center gap-1 font-medium text-[#141413] dark:text-[#F4F4F0]"
              >
                <span>{descExpanded ? 'Show less' : 'Show more'}</span>
                {descExpanded ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>
            </div>

            <p className="text-sm text-[#141413] dark:text-[#F4F4F0] leading-relaxed">
              {post.caption}
            </p>

            {descExpanded && (
              <div className="space-y-4 pt-2 border-t border-[#F0F0EC] dark:border-[#262623]">
                {post.specs.length > 0 && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {post.specs.map((spec, idx) => (
                      <div
                        key={idx}
                        className="p-2.5 rounded-lg bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27]"
                      >
                        <p className="font-mono text-xs font-medium text-[#141413] dark:text-[#F4F4F0]">
                          {spec}
                        </p>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-3 text-xs">
                  <button
                    type="button"
                    onClick={() => onOpenMerchantStore(merchant.id, 'info')}
                    className="inline-flex items-center gap-1 font-medium text-[#D94E28] hover:underline"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Public Info &amp; Support</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenMerchantStore(merchant.id, 'rules')}
                    className="font-medium text-[#686763] dark:text-[#A1A19B] hover:text-[#141413] dark:hover:text-[#F4F4F0]"
                  >
                    Store Rules &amp; Regulations →
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenMerchantStore(merchant.id, 'locations')}
                    className="inline-flex items-center gap-1 font-medium text-[#686763] dark:text-[#A1A19B] hover:text-[#141413] dark:hover:text-[#F4F4F0]"
                  >
                    <MapPin className="w-3.5 h-3.5" />
                    <span>Store Locations</span>
                  </button>
                </div>
              </div>
            )}
          </section>

          {/* Comments Section */}
          <section className="bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl p-4 sm:p-5 space-y-4">
            <div className="flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-[#141413] dark:text-[#F4F4F0]" />
              <h2 className="font-display text-base font-semibold text-[#141413] dark:text-[#F4F4F0]">
                Questions &amp; Comments ({comments.length})
              </h2>
            </div>

            {isSignedIn ? (
              <form onSubmit={handleSendComment} className="flex items-center gap-2">
                <input
                  type="text"
                  maxLength={400}
                  value={commentDraft}
                  onChange={(e) => setCommentDraft(e.target.value)}
                  placeholder={`Ask ${merchant.storeName} about battery health, accessories, or pickup...`}
                  className="flex-1 px-3 py-2 text-xs sm:text-sm bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg text-[#141413] dark:text-[#F4F4F0] focus:outline-none focus:border-[#141413] dark:focus:border-[#F4F4F0]"
                />
                <button
                  type="submit"
                  aria-label="Post comment"
                  className="px-3.5 py-2 bg-[#141413] dark:bg-[#F4F4F0] text-white dark:text-[#141413] rounded-lg hover:bg-[#2A2A28] dark:hover:bg-white transition-colors"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#E4E4E0] dark:border-[#2A2A27] bg-[#F7F7F5] dark:bg-[#232320] px-4 py-3">
                <p className="text-xs text-[#686763] dark:text-[#A1A19B]">
                  Sign in to comment or ask {merchant.storeName} a question.
                </p>
                <button
                  type="button"
                  onClick={() => onRequireSignIn('Sign in to comment on merchant posts.')}
                  className="px-3.5 py-1.5 text-xs font-semibold bg-[#D94E28] text-white rounded-lg hover:bg-[#BF411F] whitespace-nowrap"
                >
                  Sign in to comment
                </button>
              </div>
            )}

            {loadingComments ? (
              <p className="text-xs text-[#686763] dark:text-[#A1A19B]">Loading comments...</p>
            ) : comments.length === 0 ? (
              <p className="text-xs text-[#686763] dark:text-[#A1A19B]">
                No questions yet. Start the thread above.
              </p>
            ) : (
              <ul className="space-y-3">
                {comments.map((c) => (
                  <li
                    key={c.id}
                    className="border-b last:border-b-0 border-[#F0F0EC] dark:border-[#262623] pb-3 last:pb-0 space-y-0.5"
                  >
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-semibold text-[#141413] dark:text-[#F4F4F0]">
                        {c.authorName}
                      </span>
                      <span className="text-[#686763] dark:text-[#A1A19B]">
                        {c.authorRole === 'customer' ? 'Customer' : 'Verified Store'}
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm text-[#141413] dark:text-[#F4F4F0] leading-relaxed">
                      {c.text}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        {/* Right Rail: More From This Merchant + Up Next */}
        <aside className="lg:col-span-4 space-y-6">
          {moreFromMerchant.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-sm font-semibold text-[#141413] dark:text-[#F4F4F0]">
                  More from {merchant.storeName}
                </h2>
                <button
                  type="button"
                  onClick={() => onOpenMerchantStore(merchant.id, 'channel')}
                  className="text-xs font-medium text-[#D94E28] hover:underline whitespace-nowrap"
                >
                  Open Store →
                </button>
              </div>
              <div className="space-y-3">
                {moreFromMerchant.slice(0, 5).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectPost(item.id)}
                    className="w-full flex gap-3 text-left group rounded-lg hover:bg-white dark:hover:bg-[#191918] p-1.5 -mx-1.5 transition-colors"
                  >
                    <div className="w-36 aspect-video rounded-lg overflow-hidden bg-[#EBEBE6] dark:bg-[#232320] shrink-0">
                      <SafeImage
                        src={item.imageUrl}
                        alt={item.title}
                        fallbackTitle={item.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                      />
                    </div>
                    <div className="min-w-0 space-y-1">
                      <p className="text-xs font-semibold text-[#141413] dark:text-[#F4F4F0] line-clamp-2 leading-snug group-hover:text-[#D94E28]">
                        {item.title}
                      </p>
                      <p className="text-[11px] text-[#686763] dark:text-[#A1A19B] truncate">
                        {item.subcategory || item.category} · {item.condition}
                      </p>
                      <p className="font-mono text-xs font-semibold text-[#141413] dark:text-[#F4F4F0] tabular-nums">
                        ${item.price.toLocaleString()}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {upNextOthers.length > 0 && (
            <div className="space-y-3 pt-2 border-t border-[#E4E4E0] dark:border-[#2A2A27]">
              <h2 className="font-display text-sm font-semibold text-[#141413] dark:text-[#F4F4F0]">
                From Other Verified Merchants
              </h2>
              <div className="space-y-3">
                {upNextOthers.slice(0, 6).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectPost(item.id)}
                    className="w-full flex gap-3 text-left group rounded-lg hover:bg-white dark:hover:bg-[#191918] p-1.5 -mx-1.5 transition-colors"
                  >
                    <div className="w-36 aspect-video rounded-lg overflow-hidden bg-[#EBEBE6] dark:bg-[#232320] shrink-0">
                      <SafeImage
                        src={item.imageUrl}
                        alt={item.title}
                        fallbackTitle={item.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                      />
                    </div>
                    <div className="min-w-0 space-y-1">
                      <p className="text-xs font-semibold text-[#141413] dark:text-[#F4F4F0] line-clamp-2 leading-snug group-hover:text-[#D94E28]">
                        {item.title}
                      </p>
                      <p className="inline-flex items-center gap-1 text-[11px] text-[#686763] dark:text-[#A1A19B] truncate">
                        <span>{item.merchantName}</span>
                        <BadgeCheck className="w-3 h-3 text-[#D94E28] shrink-0" />
                      </p>
                      <p className="font-mono text-xs font-semibold text-[#141413] dark:text-[#F4F4F0] tabular-nums">
                        ${item.price.toLocaleString()}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
