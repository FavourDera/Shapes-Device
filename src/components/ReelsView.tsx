import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BadgeCheck,
  ChevronUp,
  ExternalLink,
  Eye,
  Film,
  Heart,
  LayoutGrid,
  Pause,
  Play,
  Search,
  Share2,
  ShoppingBag,
  Sparkles,
  Store,
  User,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type {
  ActiveView,
  GadgetPost,
  GadgetReel,
  MerchantStore,
  SharePayload,
} from '../types/marketplace';
import { SafeImage } from './SafeImage';
import { MerchantAvatar } from './MerchantAvatar';

interface ReelsViewProps {
  reels: GadgetReel[];
  posts: GadgetPost[];
  merchants: MerchantStore[];
  initialIndex?: number;
  likedReelIds: Record<string, boolean>;
  hasUnreadAi?: boolean;
  isSignedIn: boolean;
  defaultCity: string;
  onToggleLike: (reel: GadgetReel) => void;
  onNavigate: (view: ActiveView) => void;
  onInspectProduct: (reel: GadgetReel) => void;
  onOpenMerchantStore: (merchantId: string) => void;
  onShareItem: (payload: SharePayload) => void;
  onRequireSignIn: (reason: string) => void;
  onReservePost: (post: GadgetPost, city: string) => Promise<boolean>;
  onSearchFromReels: () => void;
}

function formatSeconds(totalSec: number): string {
  const safe = Math.max(0, Math.floor(totalSec || 0));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function ReelsView({
  reels,
  posts,
  merchants,
  initialIndex = 0,
  likedReelIds,
  hasUnreadAi = false,
  isSignedIn,
  defaultCity,
  onToggleLike,
  onNavigate,
  onInspectProduct,
  onOpenMerchantStore,
  onShareItem,
  onRequireSignIn,
  onReservePost,
  onSearchFromReels,
}: ReelsViewProps) {
  const [activeIndex, setActiveIndex] = useState(
    Math.min(Math.max(0, initialIndex), Math.max(0, reels.length - 1)),
  );
  const [playing, setPlaying] = useState(true);
  const [muted, setMuted] = useState(true);
  const [currentTimeSec, setCurrentTimeSec] = useState(0);
  const [activeDurationSec, setActiveDurationSec] = useState(15);

  // Quick Buy Details Pop-Up State
  const [popupReel, setPopupReel] = useState<GadgetReel | null>(null);
  const [checkoutCity, setCheckoutCity] = useState(defaultCity);
  const [showCityForm, setShowCityForm] = useState(false);
  const [submittingOrder, setSubmittingOrder] = useState(false);

  // Description Slide-Up Sheet State (triggered by clicking reel title)
  const [descReel, setDescReel] = useState<GadgetReel | null>(null);
  const [descDragY, setDescDragY] = useState(0);
  const descDragStartY = useRef<number | null>(null);

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const slideRefs = useRef<(HTMLElement | null)[]>([]);
  const videoRefs = useRef<Record<string, HTMLVideoElement | null>>({});

  const safeIndex = Math.min(activeIndex, Math.max(0, reels.length - 1));
  const current = reels[safeIndex];
  const isCurrentVideo = Boolean(current?.videoUrl && current?.mediaType === 'video');

  // Scroll to initialIndex once on mount / prop change
  useEffect(() => {
    const clamped = Math.min(Math.max(0, initialIndex), Math.max(0, reels.length - 1));
    setActiveIndex(clamped);
    const target = slideRefs.current[clamped];
    if (target) {
      target.scrollIntoView({ behavior: 'auto' });
    }
  }, [initialIndex, reels.length]);

  // Native IntersectionObserver detects which reel is snapped in view as user scrolls
  useEffect(() => {
    const root = scrollContainerRef.current;
    if (!root || reels.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && entry.intersectionRatio >= 0.55) {
            const idxAttr = entry.target.getAttribute('data-reel-index');
            const parsed = Number(idxAttr);
            if (!Number.isNaN(parsed)) {
              setActiveIndex(parsed);
            }
          }
        }
      },
      { root, threshold: [0.55, 0.75] },
    );

    slideRefs.current.forEach((node) => {
      if (node) observer.observe(node);
    });

    return () => observer.disconnect();
  }, [reels.length]);

  // Reset single seek bar whenever active reel changes
  useEffect(() => {
    if (!current) return;
    setCurrentTimeSec(0);
    setActiveDurationSec(current.durationSec || 15);
    setPlaying(true);
  }, [safeIndex, current?.id]);

  // Play only the currently active video reel and pause all others
  useEffect(() => {
    reels.forEach((reel, idx) => {
      const vid = videoRefs.current[reel.id];
      if (!vid) return;
      vid.muted = muted;
      if (idx === safeIndex && playing && !popupReel) {
        if (vid.readyState >= 1 && Number.isFinite(vid.duration) && vid.duration > 0) {
          setActiveDurationSec(vid.duration);
        }
        void vid.play().catch(() => {
          // Ignore browser autoplay rejection
        });
      } else {
        vid.pause();
      }
    });
  }, [safeIndex, playing, muted, popupReel, reels]);

  // Smooth elapsed-time ticker for image-based reels
  useEffect(() => {
    if (!playing || !current || isCurrentVideo || popupReel) return;
    const dur = Math.max(5, current.durationSec || 15);
    setActiveDurationSec(dur);
    const stepMs = 100;
    const id = window.setInterval(() => {
      setCurrentTimeSec((prev) => {
        const next = prev + stepMs / 1000;
        return next >= dur ? 0 : next;
      });
    }, stepMs);
    return () => window.clearInterval(id);
  }, [playing, current, isCurrentVideo, popupReel]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (descReel) {
          setDescReel(null);
          setDescDragY(0);
        } else if (popupReel) {
          setPopupReel(null);
          setShowCityForm(false);
        } else {
          onNavigate('feed');
        }
      } else if (e.key === ' ' && !popupReel && !descReel) {
        e.preventDefault();
        setPlaying((p) => !p);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onNavigate, popupReel, descReel]);

  const progressPct = activeDurationSec > 0 ? Math.min(100, (currentTimeSec / activeDurationSec) * 100) : 0;

  const handleSeek = (value: number) => {
    const nextTime = Math.min(activeDurationSec, Math.max(0, value));
    setCurrentTimeSec(nextTime);
    if (current && isCurrentVideo) {
      const vid = videoRefs.current[current.id];
      if (vid && Number.isFinite(vid.duration)) {
        vid.currentTime = nextTime;
      }
    }
  };

  const getLinkedPost = (reel: GadgetReel): GadgetPost | undefined => {
    if (reel.linkedPostId) {
      const direct = posts.find((p) => p.id === reel.linkedPostId);
      if (direct) return direct;
    }
    return posts.find(
      (p) => p.merchantId === reel.merchantId && p.title.toLowerCase().includes(reel.title.split(' ')[0].toLowerCase()),
    );
  };

  const popupPost = useMemo(() => (popupReel ? getLinkedPost(popupReel) : undefined), [popupReel, posts]);
  const popupMerchant = useMemo(
    () => (popupReel ? merchants.find((m) => m.id === popupReel.merchantId) : undefined),
    [popupReel, merchants],
  );
  const descPost = useMemo(() => (descReel ? getLinkedPost(descReel) : undefined), [descReel, posts]);
  const descMerchant = useMemo(
    () => (descReel ? merchants.find((m) => m.id === descReel.merchantId) : undefined),
    [descReel, merchants],
  );

  const handleOpenBuyPopup = (reel: GadgetReel) => {
    setPopupReel(reel);
    setCheckoutCity(defaultCity);
    setShowCityForm(false);
  };

  const handleConfirmQuickOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!popupReel) return;
    if (!isSignedIn) {
      onRequireSignIn('Sign in to buy and check out devices from verified merchants.');
      return;
    }
    const targetPost: GadgetPost = popupPost || {
      id: popupReel.linkedPostId || popupReel.id,
      merchantId: popupReel.merchantId,
      merchantName: popupReel.merchantName,
      merchantHandle: popupReel.merchantHandle,
      authorUid: popupReel.authorUid,
      title: popupReel.title,
      caption: popupReel.caption,
      category: popupReel.category,
      subcategory: popupReel.subcategory,
      condition: 'Mint Open-Box',
      price: popupReel.price,
      imageUrl: popupReel.posterUrl,
      specs: [],
      visibility: 'public',
      likesCount: popupReel.likesCount,
      commentsCount: 0,
      isDemoLocal: popupReel.isDemoLocal,
      isCmsManaged: popupReel.isCmsManaged,
    };
    setSubmittingOrder(true);
    const ok = await onReservePost(targetPost, checkoutCity);
    setSubmittingOrder(false);
    if (ok) {
      setPopupReel(null);
      setShowCityForm(false);
    }
  };

  const bottomNavItems: { id: ActiveView; label: string; icon: typeof User }[] = [
    { id: 'profile', label: 'Profile', icon: User },
    { id: 'feed', label: 'Feed', icon: LayoutGrid },
    { id: 'reels', label: 'Reels', icon: Film },
    { id: 'stores', label: 'Stores', icon: Store },
  ];

  const renderBottomNav = () => (
    <div className="fixed bottom-4 sm:bottom-5 inset-x-0 z-30 pointer-events-none flex justify-center px-4">
      <div className="pointer-events-auto flex items-center gap-3 sm:gap-5">
        <nav
          aria-label="Reels bottom navigation"
          className="flex items-center gap-0.5 sm:gap-1 px-1 py-0.5 rounded-full bg-[#191918]/85 backdrop-blur-md border border-white/15 shadow-lg"
        >
          {bottomNavItems.map((item) => {
            const Icon = item.icon;
            const active = item.id === 'reels';
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                aria-label={item.label}
                title={item.label}
                aria-current={active ? 'page' : undefined}
                className={`w-9 h-9 rounded-full inline-flex items-center justify-center transition-colors ${
                  active
                    ? 'bg-[#D94E28]/20 text-[#D94E28]'
                    : 'text-white/90 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon className="w-5 h-5" />
              </button>
            );
          })}
        </nav>

        <div className="ml-2 sm:ml-4 flex items-center gap-0.5 px-1 py-0.5 rounded-full bg-[#191918]/85 backdrop-blur-md border border-white/15 shadow-lg">
          <button
            type="button"
            onClick={onSearchFromReels}
            aria-label="Search gadgets and info"
            title="Search"
            className="w-9 h-9 rounded-full inline-flex items-center justify-center text-white/90 hover:bg-white/15 hover:text-white transition-colors"
          >
            <Search className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => onNavigate('ai')}
            aria-label={hasUnreadAi ? 'Ask Shapes AI (unread notification)' : 'Ask Shapes AI'}
            title="Shapes AI"
            className="relative w-9 h-9 rounded-full inline-flex items-center justify-center text-white/90 hover:bg-white/15 hover:text-white transition-colors"
          >
            <Sparkles className="w-5 h-5" />
            {hasUnreadAi && (
              <span
                aria-hidden="true"
                className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#D94E28] ring-2 ring-[#191918]"
              />
            )}
          </button>
        </div>
      </div>
    </div>
  );

  if (!current) {
    return (
      <div className="fixed inset-0 z-40 bg-[#141413] text-white flex flex-col items-center justify-center p-6 text-center space-y-4">
        <h2 className="font-display text-2xl font-semibold">No reels available</h2>
        <p className="text-sm text-white/75 max-w-md">
          Verified merchants can publish 9:16 product reels from Merchant Studio.
        </p>
        {renderBottomNav()}
      </div>
    );
  }

  return (
    <section
      aria-label="Scrollable merchant hardware reels"
      className="fixed inset-0 z-40 bg-[#141413] text-white overflow-hidden select-none"
    >
      {/* Single Current-Reel Seek / Duration Bar at the Top */}
      <div className="fixed top-0 inset-x-0 z-30 bg-gradient-to-b from-black/75 via-black/30 to-transparent px-4 sm:px-6 pt-3 pb-7 pointer-events-none">
        <div className="max-w-2xl mx-auto space-y-2 pointer-events-auto">
          <div className="relative h-2 flex items-center group">
            <div className="w-full h-1 rounded-full bg-white/30 overflow-hidden">
              <div
                className="h-full bg-[#D94E28] transition-[width] duration-100"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <input
              type="range"
              min={0}
              max={activeDurationSec || 1}
              step={0.1}
              value={Math.min(currentTimeSec, activeDurationSec || 1)}
              onChange={(e) => handleSeek(Number(e.target.value))}
              aria-label="Seek current reel"
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
            />
          </div>

          <div className="flex items-center justify-between text-[11px] font-mono text-white/85 tabular-nums">
            <span>
              {formatSeconds(currentTimeSec)} / {formatSeconds(activeDurationSec)}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setPlaying((p) => !p)}
                aria-label={playing ? 'Pause reel' : 'Play reel'}
                className="p-1.5 text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)] hover:scale-110 transition-transform"
              >
                {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={() => setMuted((m) => !m)}
                aria-label={muted ? 'Unmute reel audio' : 'Mute reel audio'}
                className="p-1.5 text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)] hover:scale-110 transition-transform"
              >
                {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Native Vertically Scrollable Snap Feed (No Side Arrows, No Reel Count) */}
      <div
        ref={scrollContainerRef}
        className="h-[100dvh] w-full overflow-y-scroll snap-y snap-mandatory no-scrollbar overscroll-y-contain"
      >
        {reels.map((reel, idx) => {
          const isVideo = Boolean(reel.videoUrl && reel.mediaType === 'video');
          const liked = Boolean(likedReelIds[reel.id]);
          const merchantObj = merchants.find((m) => m.id === reel.merchantId) || {
            id: reel.merchantId,
            ownerUid: reel.authorUid,
            storeName: reel.merchantName,
            handle: reel.merchantHandle,
            city: 'Global Dispatch',
            specialty: 'Verified Hardware Merchant',
            bio: 'Verified merchant on Shapes Devices.',
            commissionRate: 10,
            turnaroundDays: 2,
            status: 'verified' as const,
            listingsCount: 1,
          };

          return (
            <article
              key={reel.id}
              data-reel-index={idx}
              ref={(el) => {
                slideRefs.current[idx] = el;
              }}
              className="relative h-[100dvh] w-full snap-start snap-always overflow-hidden bg-[#141413]"
            >
              {/* Media layer (tap anywhere on media to toggle play/pause) */}
              <div
                onClick={() => setPlaying((p) => !p)}
                className={`absolute inset-0 cursor-pointer ${
                  !isVideo && idx === safeIndex && playing && !popupReel
                    ? 'animate-reel-motion'
                    : ''
                }`}
              >
                {isVideo ? (
                  <video
                    ref={(el) => {
                      videoRefs.current[reel.id] = el;
                    }}
                    src={reel.videoUrl}
                    poster={reel.posterUrl}
                    loop
                    muted={muted}
                    playsInline
                    preload="metadata"
                    onLoadedMetadata={(e) => {
                      if (idx === safeIndex && Number.isFinite(e.currentTarget.duration)) {
                        setActiveDurationSec(e.currentTarget.duration);
                      }
                    }}
                    onTimeUpdate={(e) => {
                      if (idx === safeIndex) {
                        const v = e.currentTarget;
                        setCurrentTimeSec(v.currentTime);
                        if (Number.isFinite(v.duration) && v.duration > 0) {
                          setActiveDurationSec(v.duration);
                        }
                      }
                    }}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <SafeImage
                    src={reel.posterUrl}
                    alt={reel.title}
                    fallbackTitle={reel.title}
                    className="w-full h-full object-cover"
                  />
                )}
              </div>

              {/* Right Rail Actions: Like, Views, Share (No Chevrons, No Reel Counter) */}
              <div className="absolute right-3 sm:right-6 bottom-28 sm:bottom-32 flex flex-col items-center gap-5 z-20">
                <button
                  type="button"
                  onClick={() => {
                    if (!isSignedIn) {
                      onRequireSignIn('Sign in to like merchant reels.');
                      return;
                    }
                    onToggleLike(reel);
                  }}
                  aria-label={`Like ${reel.title}`}
                  className="flex flex-col items-center gap-1 text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]"
                >
                  <Heart
                    className={`w-6 h-6 transition-transform hover:scale-110 ${
                      liked ? 'fill-[#D94E28] text-[#D94E28]' : 'text-white'
                    }`}
                  />
                  <span className="font-mono text-xs tabular-nums">{reel.likesCount}</span>
                </button>

                <div className="flex flex-col items-center gap-1 text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]">
                  <Eye className="w-6 h-6" />
                  <span className="font-mono text-xs tabular-nums">{reel.viewsCount}</span>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    if (!isSignedIn) {
                      onRequireSignIn('Sign in to share this reel to other platforms.');
                      return;
                    }
                    onShareItem({
                      title: reel.title,
                      text: reel.caption,
                      url: `${window.location.origin}/?reel=${reel.id}`,
                      price: reel.price,
                      merchantName: reel.merchantName,
                      imageUrl: reel.posterUrl,
                    });
                  }}
                  aria-label={`Share ${reel.title}`}
                  className="flex flex-col items-center gap-1 text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)] hover:scale-110 transition-transform"
                >
                  <Share2 className="w-6 h-6" />
                  <span className="text-[10px] font-medium">Share</span>
                </button>
              </div>

              {/* Bottom Overlay: Title/Caption + Clickable Merchant Logo/Name right beside Buy button */}
              <div className="absolute inset-x-0 bottom-0 px-4 sm:px-8 pb-20 sm:pb-24 pt-28 bg-gradient-to-t from-black/92 via-black/55 to-transparent z-10 pointer-events-none">
                <div className="max-w-xl space-y-2.5 pr-16 pointer-events-auto">
                  {/* Merchant Logo + Name + Buy Button Row */}
                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => onOpenMerchantStore(reel.merchantId)}
                      className="inline-flex items-center gap-2 text-left group min-w-0"
                    >
                      <MerchantAvatar merchant={merchantObj} size="sm" />
                      <span className="inline-flex items-center gap-1 min-w-0">
                        <span className="text-sm font-semibold text-white group-hover:underline truncate">
                          {reel.merchantName}
                        </span>
                        <BadgeCheck className="w-4 h-4 text-[#D94E28] shrink-0" />
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleOpenBuyPopup(reel)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#D94E28] px-3.5 py-1.5 text-xs font-semibold text-white shadow-md hover:bg-[#BF411F] transition-colors whitespace-nowrap"
                    >
                      <ShoppingBag className="w-3.5 h-3.5" />
                      <span>Buy</span>
                      <span className="font-mono tabular-nums">
                        ${reel.price.toLocaleString()}
                      </span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setDescReel(reel);
                      setDescDragY(0);
                    }}
                    aria-label={`Read description for ${reel.title}`}
                    className="group w-full max-w-md flex items-center gap-1.5 text-left rounded-lg py-0.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
                  >
                    <h1 className="font-display text-lg sm:text-xl font-semibold leading-snug text-white line-clamp-1 group-hover:underline">
                      {reel.title}
                    </h1>
                    <ChevronUp className="w-4 h-4 text-white/80 shrink-0 group-hover:-translate-y-0.5 transition-transform" />
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {/* Slide-Up Product Description Sheet triggered by clicking the Reel Title */}
      {descReel && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="reel-desc-sheet-title"
          onClick={() => {
            setDescReel(null);
            setDescDragY(0);
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            onTouchStart={(e) => {
              descDragStartY.current = e.touches[0].clientY;
            }}
            onTouchMove={(e) => {
              if (descDragStartY.current === null) return;
              const dy = e.touches[0].clientY - descDragStartY.current;
              if (dy > 0) {
                setDescDragY(dy);
              }
            }}
            onTouchEnd={() => {
              if (descDragY > 90) {
                setDescReel(null);
              }
              setDescDragY(0);
              descDragStartY.current = null;
            }}
            style={
              descDragY > 0
                ? { transform: `translateY(${descDragY}px)`, transition: 'none' }
                : undefined
            }
            className="w-full max-w-xl rounded-t-3xl border-t border-x border-white/15 bg-[#191918] text-[#F4F4F0] shadow-2xl overflow-hidden max-h-[76dvh] flex flex-col transition-transform duration-200"
          >
            {/* Drag Handle */}
            <div className="pt-3 pb-1 flex justify-center shrink-0">
              <span className="w-10 h-1 rounded-full bg-white/30" />
            </div>

            <div className="flex items-start justify-between gap-3 px-5 pt-2 pb-3 border-b border-white/10 shrink-0">
              <div className="min-w-0 space-y-1">
                <p className="text-[11px] font-medium text-[#A1A19B]">Description</p>
                <h2
                  id="reel-desc-sheet-title"
                  className="font-display text-lg font-bold leading-snug text-white"
                >
                  {descPost?.title || descReel.title}
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close description"
                onClick={() => {
                  setDescReel(null);
                  setDescDragY(0);
                }}
                className="w-9 h-9 rounded-full inline-flex items-center justify-center text-white/80 hover:bg-white/10 shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="overflow-y-auto px-5 py-4 space-y-4">
              {/* Merchant & Price row */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => {
                    const mId = descReel.merchantId;
                    setDescReel(null);
                    onOpenMerchantStore(mId);
                  }}
                  className="inline-flex items-center gap-2.5 text-left group min-w-0"
                >
                  <MerchantAvatar
                    merchant={
                      descMerchant || {
                        id: descReel.merchantId,
                        storeName: descReel.merchantName,
                      }
                    }
                    size="sm"
                  />
                  <div className="min-w-0">
                    <span className="inline-flex items-center gap-1 text-sm font-semibold text-white group-hover:underline">
                      <span className="truncate">{descReel.merchantName}</span>
                      <BadgeCheck className="w-4 h-4 text-[#D94E28] shrink-0" />
                    </span>
                    <p className="text-[11px] text-[#A1A19B]">
                      {descPost?.subcategory || descReel.subcategory || descReel.category} ·{' '}
                      {descPost?.condition || 'Mint Open-Box'}
                    </p>
                  </div>
                </button>
                <p className="font-mono text-lg font-bold text-[#D94E28] tabular-nums">
                  ${(descPost?.price ?? descReel.price).toLocaleString()}
                </p>
              </div>

              {/* Full Un-truncated Product Description */}
              <p className="text-sm leading-relaxed text-[#E4E4E0] whitespace-pre-line">
                {descPost?.caption || descReel.caption}
              </p>

              {descPost?.specs && descPost.specs.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {descPost.specs.map((spec, idx) => (
                    <span
                      key={idx}
                      className="font-mono text-[11px] px-2.5 py-1 rounded-md bg-white/8 border border-white/12 text-[#E4E4E0]"
                    >
                      {spec}
                    </span>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-2 gap-2.5 pt-2 pb-2">
                <button
                  type="button"
                  onClick={() => {
                    const target = descReel;
                    setDescReel(null);
                    handleOpenBuyPopup(target);
                  }}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#D94E28] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#BF411F]"
                >
                  <ShoppingBag className="w-4 h-4" />
                  <span>Buy now</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const target = descReel;
                    setDescReel(null);
                    onInspectProduct(target);
                  }}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/25 px-4 py-2.5 text-sm font-semibold text-white hover:bg-white/10"
                >
                  <ExternalLink className="w-4 h-4" />
                  <span>Full page</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Quick Device Details Pop-Up triggered by clicking Buy beside Merchant Logo */}
      {popupReel && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/65 backdrop-blur-xs p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="reel-buy-popup-title"
          onClick={() => {
            setPopupReel(null);
            setShowCityForm(false);
          }}
        >
          <div
            className="w-full sm:max-w-lg rounded-t-2xl sm:rounded-2xl border border-[#E6E2DB] dark:border-[#2C2824] bg-white dark:bg-[#191714] text-[#141311] dark:text-[#F5F2EC] shadow-2xl overflow-hidden max-h-[88dvh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#EFECE6] dark:border-[#26221F] px-5 py-3.5">
              <button
                type="button"
                onClick={() => {
                  const mId = popupReel.merchantId;
                  setPopupReel(null);
                  onOpenMerchantStore(mId);
                }}
                className="inline-flex items-center gap-2 text-left group min-w-0"
              >
                <MerchantAvatar
                  merchant={
                    popupMerchant || {
                      id: popupReel.merchantId,
                      storeName: popupReel.merchantName,
                    }
                  }
                  size="sm"
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1">
                    <span className="text-xs font-semibold group-hover:text-[#D94E28] truncate">
                      {popupReel.merchantName}
                    </span>
                    <BadgeCheck className="w-3.5 h-3.5 text-[#D94E28] shrink-0" />
                  </div>
                  <p className="text-[11px] text-[#6E685F] dark:text-[#A39B90]">
                    Tap to visit verified store
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setPopupReel(null);
                  setShowCityForm(false);
                }}
                aria-label="Close device details"
                className="rounded-lg p-1.5 text-[#6E685F] hover:bg-[#F5F2EC] dark:hover:bg-[#26221F]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="overflow-y-auto px-5 py-4 space-y-4">
              <div className="flex gap-4">
                <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-xl overflow-hidden bg-[#EBEBE6] dark:bg-[#232320] shrink-0 border border-[#E6E2DB] dark:border-[#2C2824]">
                  <SafeImage
                    src={popupPost?.imageUrl || popupReel.posterUrl}
                    alt={popupPost?.title || popupReel.title}
                    fallbackTitle={popupReel.title}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="min-w-0 flex-1 space-y-1.5">
                  <p className="text-[11px] font-medium text-[#6E685F] dark:text-[#A39B90]">
                    {popupPost?.subcategory || popupReel.subcategory || popupReel.category} ·{' '}
                    {popupPost?.condition || 'Mint Open-Box'}
                  </p>
                  <h2
                    id="reel-buy-popup-title"
                    className="font-display text-base sm:text-lg font-bold leading-snug"
                  >
                    {popupPost?.title || popupReel.title}
                  </h2>
                  <p className="font-mono text-lg font-bold text-[#D94E28] tabular-nums">
                    ${(popupPost?.price ?? popupReel.price).toLocaleString()}
                  </p>
                </div>
              </div>

              <p className="text-xs sm:text-sm leading-relaxed text-[#4A4640] dark:text-[#C8C2B8]">
                {popupPost?.caption || popupReel.caption}
              </p>

              {popupPost?.specs && popupPost.specs.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {popupPost.specs.map((spec, idx) => (
                    <span
                      key={idx}
                      className="font-mono text-[11px] px-2.5 py-1 rounded-md bg-[#F7F7F5] dark:bg-[#232320] border border-[#E6E2DB] dark:border-[#2F2B26] text-[#2C2824] dark:text-[#E5DFD6]"
                    >
                      {spec}
                    </span>
                  ))}
                </div>
              )}

              {showCityForm ? (
                <form onSubmit={(e) => void handleConfirmQuickOrder(e)} className="space-y-3 pt-1">
                  <label className="block space-y-1 text-xs font-medium">
                    <span>Delivery city</span>
                    <input
                      type="text"
                      required
                      minLength={2}
                      maxLength={100}
                      value={checkoutCity}
                      onChange={(e) => setCheckoutCity(e.target.value)}
                      placeholder="e.g. Lagos, Zurich, London"
                      className="w-full rounded-xl border border-[#DDD7CE] dark:border-[#322D28] bg-[#FAF8F4] dark:bg-[#1E1B18] px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#D94E28]/35"
                    />
                  </label>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="submit"
                      disabled={submittingOrder}
                      className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-[#D94E28] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#BF411F] disabled:opacity-60"
                    >
                      <ShoppingBag className="w-4 h-4" />
                      <span>{submittingOrder ? 'Placing order...' : 'Confirm reservation'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowCityForm(false)}
                      className="rounded-xl border border-[#E6E2DB] dark:border-[#2C2824] px-4 py-2.5 text-xs font-medium"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      if (!isSignedIn) {
                        onRequireSignIn('Sign in to buy and check out devices.');
                        return;
                      }
                      setShowCityForm(true);
                    }}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#D94E28] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#BF411F]"
                  >
                    <ShoppingBag className="w-4 h-4" />
                    <span>Buy &amp; Reserve</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const target = popupReel;
                      setPopupReel(null);
                      onInspectProduct(target);
                    }}
                    className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#141311] dark:border-[#F5F2EC] px-4 py-2.5 text-sm font-semibold hover:bg-[#F5F2EC] dark:hover:bg-[#26221F]"
                  >
                    <ExternalLink className="w-4 h-4" />
                    <span>View full page</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Centered Bottom Navigation Oval (left) + Search & AI Icon Oval (right) */}
      {renderBottomNav()}
    </section>
  );
}
