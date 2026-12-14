import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BadgeCheck,
  Bookmark,
  Film,
  Heart,
  MessageSquare,
  Play,
  Send,
  Share2,
  X,
} from 'lucide-react';
import {
  DEVICE_SUBCATEGORIES,
  type CmsPageContent,
  type DeviceSubcategoryFilter,
  type FeedScope,
  type GadgetPost,
  type GadgetReel,
  type MarketTab,
  type PostComment,
} from '../types/marketplace';
import { SafeImage } from './SafeImage';
import { ASSET_IMAGES } from '../data/catalogSeeds';

interface FeedViewProps {
  posts: GadgetPost[];
  reels: GadgetReel[];
  feedScope: FeedScope;
  marketTab: MarketTab;
  onSelectMarketTab: (tab: MarketTab) => void;
  deviceSubcategory: DeviceSubcategoryFilter;
  onSelectDeviceSubcategory: (sub: DeviceSubcategoryFilter) => void;
  heroPage?: CmsPageContent['hero'];
  inspectPostId?: string | null;
  onClearInspectPost?: () => void;
  likedPostIds: Record<string, boolean>;
  bagPostIds: string[];
  isSignedIn: boolean;
  density: 'comfortable' | 'compact';
  defaultCity: string;
  onToggleLike: (post: GadgetPost) => void;
  onToggleBag: (postId: string) => void;
  onReserveNow: (post: GadgetPost, city: string) => Promise<boolean>;
  onFetchComments: (postId: string) => Promise<PostComment[]>;
  onAddComment: (post: GadgetPost, text: string) => Promise<PostComment | null>;
  onGoToSell: () => void;
  onGoToReels: (startIndex?: number) => void;
  onNotify: (msg: string) => void;
}

type MarketStreamItem =
  | { kind: 'feed'; key: string; post: GadgetPost }
  | { kind: 'reel'; key: string; reel: GadgetReel; reelIndex: number };

export function FeedView({
  posts,
  reels,
  feedScope,
  marketTab,
  onSelectMarketTab,
  deviceSubcategory,
  onSelectDeviceSubcategory,
  heroPage,
  inspectPostId,
  onClearInspectPost,
  likedPostIds,
  bagPostIds,
  isSignedIn,
  density,
  defaultCity,
  onToggleLike,
  onToggleBag,
  onReserveNow,
  onFetchComments,
  onAddComment,
  onGoToSell,
  onGoToReels,
  onNotify,
}: FeedViewProps) {
  const [selectedPost, setSelectedPost] = useState<GadgetPost | null>(null);
  const [comments, setComments] = useState<PostComment[]>([]);
  const [loadingComments, setLoadingComments] = useState(false);
  const [commentDraft, setCommentDraft] = useState('');
  const [shippingCity, setShippingCity] = useState(defaultCity);
  const [reserving, setReserving] = useState(false);
  const [visibleCycles, setVisibleCycles] = useState(2);
  const sentinelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (defaultCity && !shippingCity) {
      setShippingCity(defaultCity);
    }
  }, [defaultCity, shippingCity]);

  // Reset infinite scroll cycle count when Market filter changes
  useEffect(() => {
    setVisibleCycles(2);
  }, [feedScope, marketTab, deviceSubcategory]);

  // Endlessly append Feed + Reel pairs as user scrolls down in Market
  useEffect(() => {
    if (feedScope !== 'market') return;
    const node = sentinelRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisibleCycles((c) => c + 1);
        }
      },
      { rootMargin: '420px 0px' },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [feedScope, posts.length, reels.length]);

  const openPostDetail = async (post: GadgetPost) => {
    setSelectedPost(post);
    setCommentDraft('');
    if (!post.isDemoLocal && !post.isCmsManaged) {
      setLoadingComments(true);
      try {
        const loaded = await onFetchComments(post.id);
        setComments(loaded);
      } finally {
        setLoadingComments(false);
      }
    } else {
      setComments([
        {
          id: 'demo_c1',
          postId: post.id,
          authorUid: 'demo_user',
          authorName: 'Soren Lindqvist',
          authorRole: 'customer',
          text: 'Is the original calibration sheet included in the box?',
        },
      ]);
    }
  };

  useEffect(() => {
    if (!inspectPostId) return;
    const match = posts.find((p) => p.id === inspectPostId);
    if (match) {
      void openPostDetail(match);
    }
    onClearInspectPost?.();
  }, [inspectPostId, posts, onClearInspectPost]);

  useEffect(() => {
    if (!selectedPost) return;
    const latest = posts.find((p) => p.id === selectedPost.id);
    if (latest) setSelectedPost(latest);
  }, [posts, selectedPost]);

  const handleSendComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPost || !commentDraft.trim()) return;
    if (selectedPost.isDemoLocal || selectedPost.isCmsManaged) {
      setComments((prev) => [
        ...prev,
        {
          id: `local_${Date.now()}`,
          postId: selectedPost.id,
          authorUid: 'visitor',
          authorName: 'You',
          authorRole: 'customer',
          text: commentDraft.trim(),
        },
      ]);
      setCommentDraft('');
      return;
    }
    const created = await onAddComment(selectedPost, commentDraft);
    if (created) {
      setComments((prev) => [...prev, created]);
      setCommentDraft('');
    }
  };

  const handleReserve = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPost) return;
    setReserving(true);
    const ok = await onReserveNow(selectedPost, shippingCity);
    setReserving(false);
    if (ok) {
      setShippingCity(defaultCity);
      setSelectedPost(null);
    }
  };

  const handleShare = (post: GadgetPost) => {
    if (navigator.clipboard) {
      void navigator.clipboard.writeText(`${window.location.origin}/?post=${post.id}`);
    }
    onNotify(`Link copied for ${post.title}.`);
  };

  const isCompact = density === 'compact';

  const heroTitle =
    heroPage?.title || 'Discover Shapes Devices inspected gadgets. Sell yours through our studio.';
  const heroSubtitle =
    heroPage?.subtitle ||
    'Every post and reel on Shapes is calibrated and published directly by Shapes Devices. Browse devices and accessories, track couriers on live maps, or submit your gear for appraisal and relisting.';
  const heroBadge =
    heroPage?.badge || 'Verified Stores Only · Shapes Devices Single-Merchant Guarantee';
  const heroImageUrl = heroPage?.imageUrl || ASSET_IMAGES.camera;

  // Alternating Square Feed -> Slim Reel stream for Market section
  const alternatingMarketStream = useMemo<MarketStreamItem[]>(() => {
    if (feedScope !== 'market') return [];
    const pairCount = Math.max(posts.length, reels.length);
    if (pairCount === 0) return [];

    const items: MarketStreamItem[] = [];
    for (let cycle = 0; cycle < visibleCycles; cycle += 1) {
      for (let i = 0; i < pairCount; i += 1) {
        if (posts.length > 0) {
          const post = posts[i % posts.length];
          items.push({
            kind: 'feed',
            key: `mkt_feed_${cycle}_${i}_${post.id}`,
            post,
          });
        }
        if (reels.length > 0) {
          const rIdx = i % reels.length;
          const reel = reels[rIdx];
          items.push({
            kind: 'reel',
            key: `mkt_reel_${cycle}_${i}_${reel.id}`,
            reel,
            reelIndex: rIdx,
          });
        }
      }
    }
    return items;
  }, [feedScope, posts, reels, visibleCycles]);

  const renderSquareFeedCard = (post: GadgetPost, keyProp?: string) => {
    const liked = Boolean(likedPostIds[post.id]);
    const inBag = bagPostIds.includes(post.id);

    return (
      <article
        key={keyProp || post.id}
        className="bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl overflow-hidden flex flex-col justify-between transition-transform duration-150 hover:-translate-y-0.5"
      >
        <div>
          {/* 1. Square Wireframe Image at the Top */}
          <button
            type="button"
            onClick={() => void openPostDetail(post)}
            className="block w-full aspect-square bg-[#EBEBE6] dark:bg-[#232320] overflow-hidden text-left focus-visible:outline-2 focus-visible:outline-[#D94E28]"
          >
            <SafeImage
              src={post.imageUrl}
              alt={post.title}
              fallbackTitle={post.title}
              className="w-full h-full object-cover"
            />
          </button>

          {/* 2. Text Content Next */}
          <div className={`${isCompact ? 'p-3.5 space-y-2' : 'p-4 sm:p-5 space-y-2.5'}`}>
            <div className="flex items-center justify-between gap-2 text-xs text-[#686763] dark:text-[#A1A19B]">
              <span className="inline-flex items-center gap-1 font-medium text-[#141413] dark:text-[#F4F4F0] truncate">
                <span className="truncate">{post.merchantName}</span>
                <BadgeCheck className="w-3.5 h-3.5 text-[#D94E28] shrink-0" />
              </span>
              <span className="truncate shrink-0">
                {post.subcategory || post.category} · {post.condition}
              </span>
            </div>

            <div className="flex items-baseline justify-between gap-3">
              <button
                type="button"
                onClick={() => void openPostDetail(post)}
                className="text-left min-w-0"
              >
                <h3 className="font-display text-base font-semibold text-[#141413] dark:text-[#F4F4F0] leading-snug hover:text-[#D94E28] transition-colors">
                  {post.title}
                </h3>
              </button>
              <span className="font-mono text-sm font-semibold text-[#141413] dark:text-[#F4F4F0] tabular-nums shrink-0">
                ${post.price.toLocaleString()}
              </span>
            </div>

            <p className="text-sm text-[#686763] dark:text-[#A1A19B] line-clamp-2 leading-relaxed">
              {post.caption}
            </p>

            {post.specs.length > 0 && (
              <p className="font-mono text-xs text-[#686763] dark:text-[#A1A19B] truncate">
                {post.specs.join(' · ')}
              </p>
            )}

            {post.originalSellerName && (
              <p className="text-xs font-medium text-[#D94E28]">
                {post.originalSellerName} · Relisted by store
              </p>
            )}
          </div>
        </div>

        {/* 3. Buttons Last */}
        <div
          className={`${
            isCompact ? 'px-3.5 py-2.5' : 'px-4 sm:px-5 py-3'
          } border-t border-[#F0F0EC] dark:border-[#262623] flex items-center justify-between gap-2`}
        >
          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => onToggleLike(post)}
              aria-label={`Like ${post.title}`}
              className={`inline-flex items-center gap-1.5 text-xs font-medium transition-colors py-1.5 px-1.5 rounded ${
                liked
                  ? 'text-[#D94E28]'
                  : 'text-[#686763] dark:text-[#A1A19B] hover:text-[#141413] dark:hover:text-[#F4F4F0]'
              }`}
            >
              <Heart className={`w-4 h-4 ${liked ? 'fill-current' : ''}`} />
              <span className="tabular-nums">{post.likesCount}</span>
            </button>

            <button
              type="button"
              onClick={() => void openPostDetail(post)}
              aria-label={`Comment on ${post.title}`}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#686763] dark:text-[#A1A19B] hover:text-[#141413] dark:hover:text-[#F4F4F0] transition-colors py-1.5 px-1.5 rounded"
            >
              <MessageSquare className="w-4 h-4" />
              <span className="tabular-nums">{post.commentsCount}</span>
            </button>

            <button
              type="button"
              onClick={() => handleShare(post)}
              aria-label={`Share ${post.title}`}
              className="inline-flex items-center text-xs text-[#686763] dark:text-[#A1A19B] hover:text-[#141413] dark:hover:text-[#F4F4F0] transition-colors py-1.5 px-1.5 rounded"
            >
              <Share2 className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onToggleBag(post.id)}
              aria-label={`Save ${post.title} to bag`}
              className={`p-2 rounded-lg border transition-colors ${
                inBag
                  ? 'bg-[#141413] dark:bg-[#F4F4F0] text-white dark:text-[#141413] border-[#141413] dark:border-[#F4F4F0]'
                  : 'bg-white dark:bg-[#191918] text-[#141413] dark:text-[#F4F4F0] border-[#E4E4E0] dark:border-[#2A2A27] hover:bg-[#F7F7F5] dark:hover:bg-[#232320]'
              }`}
            >
              <Bookmark className={`w-3.5 h-3.5 ${inBag ? 'fill-current' : ''}`} />
            </button>
            <button
              type="button"
              onClick={() => void openPostDetail(post)}
              className="px-3 py-2 text-xs font-medium bg-[#141413] dark:bg-[#F4F4F0] text-white dark:text-[#141413] rounded-lg hover:bg-[#2A2A28] dark:hover:bg-white transition-colors whitespace-nowrap"
            >
              {post.visibility === 'sold' ? 'Sold Out' : 'Buy / Inspect'}
            </button>
          </div>
        </div>
      </article>
    );
  };

  return (
    <div className="space-y-9 sm:space-y-11">
      {/* ===================================================================== */}
      {/* ALL SECTION: Wide Hero (16:9) + Slim Reels + Square Feed Cards        */}
      {/* ===================================================================== */}
      {feedScope === 'all' && (
        <>
          {/* Wide Wireframe Post (16:9): Image First -> Text Content Second -> Buttons Last */}
          <section className="bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl overflow-hidden flex flex-col">
            <div className="relative w-full aspect-video max-h-[420px] bg-[#EBEBE6] dark:bg-[#232320] overflow-hidden">
              <SafeImage
                src={heroImageUrl}
                alt={heroTitle}
                fallbackTitle="Shapes Devices Bench-Tested Hardware"
                className="w-full h-full object-cover"
              />
              <div className="hidden sm:block absolute inset-x-0 bottom-0 px-6 py-4 bg-gradient-to-t from-black/75 via-black/30 to-transparent text-white">
                <p className="text-xs text-white/85">
                  Shapes Devices Flagship Lab · Zurich · Bench-tested optics, electronics &amp; audio
                </p>
              </div>
            </div>

            <div className="p-5 sm:p-8 space-y-3 sm:space-y-4">
              <p className="text-xs font-medium text-[#686763] dark:text-[#A1A19B] tracking-wide">
                {heroBadge}
              </p>
              <h1 className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-[#141413] dark:text-[#F4F4F0] leading-[1.1] max-w-3xl">
                {heroTitle}
              </h1>
              <p className="text-sm sm:text-[15px] text-[#686763] dark:text-[#A1A19B] leading-relaxed max-w-2xl">
                {heroSubtitle}
              </p>
            </div>

            <div className="px-5 sm:px-8 pb-5 sm:pb-8 pt-1 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onGoToSell}
                className="px-5 py-2.5 text-sm font-medium bg-[#D94E28] text-white rounded-lg hover:bg-[#BF411F] transition-colors whitespace-nowrap"
              >
                Contact a Store to Sell
              </button>
              <button
                type="button"
                onClick={() => onGoToReels(0)}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium bg-[#F7F7F5] dark:bg-[#232320] text-[#141413] dark:text-[#F4F4F0] border border-[#E4E4E0] dark:border-[#32322E] rounded-lg hover:bg-[#EBEBE6] dark:hover:bg-[#2C2C28] transition-colors whitespace-nowrap"
              >
                <Film className="w-4 h-4 text-[#D94E28]" />
                <span>Watch Product Reels</span>
              </button>
            </div>
          </section>

          {/* Slim Wireframe Reels Strip */}
          {reels.length > 0 && (
            <section aria-label="Shapes Devices product reels" className="space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-lg sm:text-xl font-semibold text-[#141413] dark:text-[#F4F4F0]">
                    Available Product Reels
                  </h2>
                  <p className="text-xs text-[#686763] dark:text-[#A1A19B]">
                    Watch Shapes Devices hardware checks and tap any reel to open full-screen video.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onGoToReels(0)}
                  className="text-xs font-medium text-[#D94E28] hover:underline whitespace-nowrap shrink-0"
                >
                  Open All Reels ({reels.length}) →
                </button>
              </div>

              <div className="flex gap-3.5 overflow-x-auto no-scrollbar pb-1">
                {reels.map((reel, idx) => (
                  <button
                    key={reel.id}
                    type="button"
                    onClick={() => onGoToReels(idx)}
                    className="group relative w-40 sm:w-48 shrink-0 aspect-[9/15] rounded-xl overflow-hidden bg-[#141413] border border-[#E4E4E0] dark:border-[#2A2A27] text-left"
                  >
                    {reel.videoUrl && reel.mediaType === 'video' ? (
                      <video
                        src={reel.videoUrl}
                        poster={reel.posterUrl}
                        muted
                        playsInline
                        preload="metadata"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    ) : (
                      <SafeImage
                        src={reel.posterUrl}
                        alt={reel.title}
                        fallbackTitle={reel.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-transparent flex flex-col justify-between p-3">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded bg-black/55 text-white backdrop-blur-xs">
                          {reel.subcategory || reel.category}
                        </span>
                        <span className="w-7 h-7 rounded-full bg-white/20 backdrop-blur-xs text-white flex items-center justify-center">
                          <Play className="w-3.5 h-3.5 fill-current" />
                        </span>
                      </div>
                      <div className="space-y-0.5 text-white">
                        <p className="text-xs font-semibold line-clamp-2 leading-snug">{reel.title}</p>
                        <p className="font-mono text-xs text-white/90 tabular-nums">
                          ${reel.price.toLocaleString()} · In Stock
                        </p>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* Square Wireframe Feeds Grid */}
          <section className="space-y-6">
            <div className="flex flex-wrap items-baseline justify-between gap-4 border-b border-[#E4E4E0] dark:border-[#2A2A27] pb-4">
              <div>
                <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#141413] dark:text-[#F4F4F0]">
                  Shapes Devices Hardware Feed
                </h2>
                <p className="text-sm text-[#686763] dark:text-[#A1A19B]">
                  Read lab breakdowns, inspect serial calibration notes, and reserve verified stock.
                </p>
              </div>
              <span className="font-mono text-xs text-[#686763] dark:text-[#A1A19B] tabular-nums">
                {posts.length} {posts.length === 1 ? 'listing' : 'listings'}
              </span>
            </div>

            {posts.length === 0 ? (
              <div className="bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl p-12 text-center space-y-2">
                <p className="font-display text-lg font-semibold text-[#141413] dark:text-[#F4F4F0]">
                  No gadgets match this search
                </p>
                <p className="text-sm text-[#686763] dark:text-[#A1A19B]">
                  Clear your search query to browse all verified listings.
                </p>
              </div>
            ) : (
              <div
                className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 ${
                  isCompact ? 'gap-4' : 'gap-6'
                }`}
              >
                {posts.map((post) => renderSquareFeedCard(post))}
              </div>
            )}
          </section>
        </>
      )}

      {/* ===================================================================== */}
      {/* MARKET SECTION: Devices & Accessories Sub-Bar + Alternating Feed/Reel */}
      {/* ===================================================================== */}
      {feedScope === 'market' && (
        <section className="space-y-6">
          {/* Top Bar inside Market for Devices & Accessories */}
          <div className="bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl p-3.5 sm:p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                {(
                  [
                    { id: 'all', label: 'All Market' },
                    { id: 'devices', label: 'Devices' },
                    { id: 'accessories', label: 'Accessories' },
                  ] as const
                ).map((tab) => {
                  const active = marketTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => onSelectMarketTab(tab.id)}
                      aria-pressed={active}
                      className={`px-3.5 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors ${
                        active
                          ? 'bg-[#141413] dark:bg-[#F4F4F0] text-white dark:text-[#141413]'
                          : 'bg-[#F7F7F5] dark:bg-[#232320] text-[#686763] dark:text-[#A1A19B] hover:text-[#141413] dark:hover:text-[#F4F4F0] border border-[#E4E4E0] dark:border-[#2A2A27]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              <span className="font-mono text-xs text-[#686763] dark:text-[#A1A19B] tabular-nums">
                {posts.length} Feeds · {reels.length} Reels · Endless Stream
              </span>
            </div>

            {marketTab === 'devices' && (
              <div className="pt-2 border-t border-[#F0F0EC] dark:border-[#262623] space-y-2">
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                  {DEVICE_SUBCATEGORIES.map((sub) => {
                    const active = deviceSubcategory === sub;
                    return (
                      <button
                        key={sub}
                        type="button"
                        onClick={() => onSelectDeviceSubcategory(sub)}
                        aria-pressed={active}
                        className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors ${
                          active
                            ? 'bg-[#D94E28] text-white'
                            : 'bg-[#F7F7F5] dark:bg-[#232320] text-[#686763] dark:text-[#A1A19B] hover:text-[#141413] dark:hover:text-[#F4F4F0] border border-[#E4E4E0] dark:border-[#2A2A27]'
                        }`}
                      >
                        {sub}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Alternating Square Feeds & Slim Reels Stream (No Wide Hero Banners) */}
          {alternatingMarketStream.length === 0 ? (
            <div className="bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl p-12 text-center space-y-2">
              <p className="font-display text-lg font-semibold text-[#141413] dark:text-[#F4F4F0]">
                No Market listings match this filter
              </p>
              <p className="text-sm text-[#686763] dark:text-[#A1A19B]">
                Try switching between Devices and Accessories or clearing your search query.
              </p>
            </div>
          ) : (
            <div
              className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 ${
                isCompact ? 'gap-4' : 'gap-6'
              } items-start`}
            >
              {alternatingMarketStream.map((entry) => {
                if (entry.kind === 'feed') {
                  return renderSquareFeedCard(entry.post, entry.key);
                }

                const { reel, reelIndex } = entry;
                return (
                  <div key={entry.key} className="flex justify-center w-full">
                    <button
                      type="button"
                      onClick={() => onGoToReels(reelIndex)}
                      className="group relative w-full max-w-[270px] aspect-[9/16] rounded-xl overflow-hidden bg-[#141413] border border-[#E4E4E0] dark:border-[#2A2A27] text-left"
                    >
                      {reel.videoUrl && reel.mediaType === 'video' ? (
                        <video
                          src={reel.videoUrl}
                          poster={reel.posterUrl}
                          muted
                          playsInline
                          preload="metadata"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      ) : (
                        <SafeImage
                          src={reel.posterUrl}
                          alt={reel.title}
                          fallbackTitle={reel.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      )}

                      <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-transparent flex flex-col justify-between p-4">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded bg-black/60 text-white backdrop-blur-xs">
                            Reel · {reel.subcategory || reel.category}
                          </span>
                          <span className="w-8 h-8 rounded-full bg-white/20 backdrop-blur-xs text-white flex items-center justify-center">
                            <Play className="w-4 h-4 fill-current" />
                          </span>
                        </div>

                        <div className="space-y-2 text-white">
                          <div className="flex items-center gap-1 text-[11px] text-white/85">
                            <span>{reel.merchantName}</span>
                            <BadgeCheck className="w-3.5 h-3.5 text-[#D94E28]" />
                          </div>
                          <h3 className="font-display text-base font-semibold line-clamp-2 leading-snug">
                            {reel.title}
                          </h3>
                          <p className="text-xs text-white/80 line-clamp-2">{reel.caption}</p>
                          <div className="flex items-center justify-between pt-1">
                            <span className="font-mono text-xs font-semibold tabular-nums">
                              ${reel.price.toLocaleString()}
                            </span>
                            <span className="px-2.5 py-1 text-[11px] font-medium bg-[#D94E28] text-white rounded-md">
                              Watch Reel
                            </span>
                          </div>
                        </div>
                      </div>
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {/* Endless Scroll Sentinel */}
          <div ref={sentinelRef} className="h-8 w-full" aria-hidden="true" />
        </section>
      )}

      {/* Product Detail, Contiguous Purchase Module & Social Comments Modal */}
      {selectedPost && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label={selectedPost.title}
        >
          <div className="bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl max-w-4xl w-full overflow-hidden grid grid-cols-1 md:grid-cols-12 max-h-[92vh]">
            <div className="md:col-span-6 bg-[#EBEBE6] dark:bg-[#232320] flex items-center justify-center min-h-[220px] sm:min-h-[260px]">
              <SafeImage
                src={selectedPost.imageUrl}
                alt={selectedPost.title}
                fallbackTitle={selectedPost.title}
                className="w-full h-full object-cover"
              />
            </div>

            <div className="md:col-span-6 flex flex-col max-h-[65vh] md:max-h-[92vh]">
              <div className="px-4 sm:px-5 py-3.5 border-b border-[#E4E4E0] dark:border-[#2A2A27] flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-[#686763] dark:text-[#A1A19B] truncate">
                    {selectedPost.merchantName} · @{selectedPost.merchantHandle}
                  </p>
                  <h3 className="font-display text-base sm:text-lg font-semibold text-[#141413] dark:text-[#F4F4F0] truncate">
                    {selectedPost.title}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedPost(null)}
                  aria-label="Close product detail"
                  className="p-2 rounded-lg text-[#686763] dark:text-[#A1A19B] hover:text-[#141413] dark:hover:text-[#F4F4F0] hover:bg-[#F7F7F5] dark:hover:bg-[#232320]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-4 sm:p-5 overflow-y-auto space-y-5 flex-1">
                <div className="flex items-baseline justify-between gap-4">
                  <span className="font-mono text-2xl font-semibold text-[#141413] dark:text-[#F4F4F0] tabular-nums">
                    ${selectedPost.price.toLocaleString()}
                  </span>
                  <span className="text-xs text-[#686763] dark:text-[#A1A19B]">
                    {selectedPost.subcategory || selectedPost.category} · {selectedPost.condition}
                  </span>
                </div>

                <p className="text-sm text-[#686763] dark:text-[#A1A19B] leading-relaxed">
                  {selectedPost.caption}
                </p>

                {selectedPost.specs.length > 0 && (
                  <div className="border-t border-b border-[#F0F0EC] dark:border-[#262623] py-3">
                    <p className="text-xs font-medium text-[#686763] dark:text-[#A1A19B] mb-1">
                      Verified Specifications
                    </p>
                    <p className="font-mono text-xs text-[#141413] dark:text-[#F4F4F0]">
                      {selectedPost.specs.join(' · ')}
                    </p>
                  </div>
                )}

                {selectedPost.originalSellerName && (
                  <p className="text-xs font-medium text-[#D94E28]">
                    {selectedPost.originalSellerName} — inspected and relisted by{' '}
                    {selectedPost.merchantName}.
                  </p>
                )}

                <form
                  onSubmit={handleReserve}
                  className="bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg p-3.5 space-y-3"
                >
                  <label className="block text-xs font-medium text-[#141413] dark:text-[#F4F4F0]">
                    Reserve from {selectedPost.merchantName}
                    <input
                      type="text"
                      required
                      minLength={2}
                      maxLength={100}
                      value={shippingCity}
                      onChange={(e) => setShippingCity(e.target.value)}
                      placeholder="Delivery city (e.g., Berlin, Austin)"
                      className="mt-1.5 w-full px-3 py-2 text-sm bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg text-[#141413] dark:text-[#F4F4F0] focus:outline-none focus:border-[#141413] dark:focus:border-[#F4F4F0]"
                    />
                  </label>
                  <div className="flex items-center gap-2">
                    <button
                      type="submit"
                      disabled={reserving || selectedPost.visibility === 'sold'}
                      className="flex-1 px-4 py-2 text-xs font-medium bg-[#D94E28] text-white rounded-lg hover:bg-[#BF411F] disabled:opacity-50 transition-colors"
                    >
                      {selectedPost.visibility === 'sold'
                        ? 'Sold Out'
                        : reserving
                          ? 'Reserving...'
                          : 'Reserve & Buy'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleBag(selectedPost.id)}
                      className="px-4 py-2 text-xs font-medium bg-white dark:bg-[#191918] text-[#141413] dark:text-[#F4F4F0] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg hover:bg-[#EBEBE6] dark:hover:bg-[#2C2C28] transition-colors"
                    >
                      {bagPostIds.includes(selectedPost.id) ? 'In Bag' : 'Save'}
                    </button>
                  </div>
                </form>

                <div className="space-y-3">
                  <h4 className="text-xs font-semibold text-[#141413] dark:text-[#F4F4F0]">
                    Comments ({selectedPost.commentsCount})
                  </h4>
                  {loadingComments ? (
                    <p className="text-xs text-[#686763] dark:text-[#A1A19B]">
                      Loading comments...
                    </p>
                  ) : comments.length === 0 ? (
                    <p className="text-xs text-[#686763] dark:text-[#A1A19B]">
                      No comments yet. Ask the merchant about battery health, accessories, or
                      shipping.
                    </p>
                  ) : (
                    <ul className="space-y-2.5">
                      {comments.map((c) => (
                        <li
                          key={c.id}
                          className="text-sm border-b border-[#F0F0EC] dark:border-[#262623] pb-2"
                        >
                          <span className="font-semibold text-[#141413] dark:text-[#F4F4F0] mr-2">
                            {c.authorName}
                          </span>
                          <span className="text-xs text-[#686763] dark:text-[#A1A19B] mr-2">
                            {c.authorRole === 'customer' ? 'Customer' : 'Store'}
                          </span>
                          <p className="text-[#141413] dark:text-[#F4F4F0] text-xs mt-0.5 leading-relaxed">
                            {c.text}
                          </p>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>

              <form
                onSubmit={handleSendComment}
                className="p-3 border-t border-[#E4E4E0] dark:border-[#2A2A27] flex items-center gap-2 bg-white dark:bg-[#191918]"
              >
                <input
                  type="text"
                  maxLength={400}
                  value={commentDraft}
                  onChange={(e) => setCommentDraft(e.target.value)}
                  placeholder={isSignedIn ? 'Ask the store a question...' : 'Leave a quick note...'}
                  className="flex-1 px-3 py-2 text-xs bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg text-[#141413] dark:text-[#F4F4F0] focus:outline-none focus:border-[#141413] dark:focus:border-[#F4F4F0]"
                />
                <button
                  type="submit"
                  aria-label="Post comment"
                  className="p-2 bg-[#141413] dark:bg-[#F4F4F0] text-white dark:text-[#141413] rounded-lg hover:bg-[#2A2A28] dark:hover:bg-white transition-colors"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
