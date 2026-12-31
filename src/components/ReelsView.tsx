import { useEffect, useRef, useState } from 'react';
import {
  BadgeCheck,
  ChevronDown,
  ChevronUp,
  Eye,
  Film,
  Heart,
  LayoutGrid,
  Pause,
  Play,
  Search,
  ShoppingBag,
  Sparkles,
  Store,
  User,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { ActiveView, GadgetReel } from '../types/marketplace';
import { SafeImage } from './SafeImage';

interface ReelsViewProps {
  reels: GadgetReel[];
  initialIndex?: number;
  likedReelIds: Record<string, boolean>;
  hasUnreadAi?: boolean;
  onToggleLike: (reel: GadgetReel) => void;
  onNavigate: (view: ActiveView) => void;
  onInspectProduct: (reel: GadgetReel) => void;
  onSearchFromReels: () => void;
}

export function ReelsView({
  reels,
  initialIndex = 0,
  likedReelIds,
  hasUnreadAi = false,
  onToggleLike,
  onNavigate,
  onInspectProduct,
  onSearchFromReels,
}: ReelsViewProps) {
  const [activeIndex, setActiveIndex] = useState(initialIndex);
  const [playing, setPlaying] = useState(true);
  const [muted, setMuted] = useState(true);
  const [progress, setProgress] = useState(0);
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    setActiveIndex(initialIndex);
  }, [initialIndex]);

  const safeIndex = Math.min(activeIndex, Math.max(0, reels.length - 1));
  const current = reels[safeIndex];
  const isVideoReel = Boolean(current?.videoUrl && current?.mediaType === 'video');

  useEffect(() => {
    setProgress(0);
  }, [safeIndex]);

  // Sync HTML5 video element play/pause & mute
  useEffect(() => {
    const vid = videoRef.current;
    if (!vid || !isVideoReel) return;
    vid.muted = muted;
    if (playing) {
      void vid.play().catch(() => {
        // Ignore autoplay promise rejection
      });
    } else {
      vid.pause();
    }
  }, [playing, muted, safeIndex, isVideoReel]);

  // Timer fallback for image reels
  useEffect(() => {
    if (!playing || !current || isVideoReel) return;
    const stepMs = 150;
    const increment = (stepMs / (current.durationSec * 1000)) * 100;
    const id = window.setInterval(() => {
      setProgress((prev) => {
        if (prev + increment >= 100) return 0;
        return prev + increment;
      });
    }, stepMs);
    return () => window.clearInterval(id);
  }, [playing, current, isVideoReel]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((i) => Math.min(reels.length - 1, i + 1));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((i) => Math.max(0, i - 1));
      } else if (e.key === 'Escape') {
        onNavigate('feed');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [reels.length, onNavigate]);

  const bottomNavItems: { id: ActiveView; label: string; icon: typeof User }[] = [
    { id: 'profile', label: 'Profile', icon: User },
    { id: 'feed', label: 'Feed', icon: LayoutGrid },
    { id: 'reels', label: 'Reels', icon: Film },
    { id: 'stores', label: 'Stores', icon: Store },
  ];

  if (!current) {
    return (
      <div className="fixed inset-0 z-40 bg-[#141413] text-white flex flex-col items-center justify-center p-6 text-center space-y-4">
        <h2 className="font-display text-2xl font-semibold">No reels available</h2>
        <p className="text-sm text-white/75 max-w-md">
          Shapes Devices technicians can publish 9:16 product reels from Store Studio or the Admin CMS.
        </p>

        <div className="fixed bottom-5 inset-x-0 z-50 flex justify-center px-4">
          <div className="flex items-center gap-3 sm:gap-5">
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
      </div>
    );
  }

  const liked = Boolean(likedReelIds[current.id]);

  return (
    <section
      aria-label="Full-screen merchant hardware reels"
      className="fixed inset-0 z-40 bg-[#141413] text-white overflow-hidden select-none"
    >
      {/* Full-Screen Media Layer: Supports Uploaded Video or High-Res Image */}
      <div
        className={`absolute inset-0 ${
          !isVideoReel && playing ? 'animate-reel-motion' : ''
        }`}
      >
        {isVideoReel ? (
          <video
            key={current.id}
            ref={videoRef}
            src={current.videoUrl}
            poster={current.posterUrl}
            autoPlay
            loop
            muted={muted}
            playsInline
            onTimeUpdate={(e) => {
              const v = e.currentTarget;
              if (v.duration > 0) {
                setProgress((v.currentTime / v.duration) * 100);
              }
            }}
            className="w-full h-full object-cover"
          />
        ) : (
          <SafeImage
            src={current.posterUrl}
            alt={current.title}
            fallbackTitle={current.title}
            className="w-full h-full object-cover"
          />
        )}
      </div>

      {/* Top Segmented Progress & Playback Controls */}
      <div className="relative z-20 bg-gradient-to-b from-black/70 via-black/25 to-transparent px-4 sm:px-6 pt-3 pb-8 space-y-3">
        <div className="max-w-3xl mx-auto flex items-center gap-1.5">
          {reels.map((r, idx) => (
            <button
              key={r.id}
              type="button"
              aria-label={`Jump to reel ${idx + 1}: ${r.title}`}
              onClick={() => setActiveIndex(idx)}
              className="flex-1 h-1 bg-white/30 rounded-full overflow-hidden"
            >
              <div
                className="h-full bg-white transition-all duration-150"
                style={{
                  width:
                    idx < safeIndex ? '100%' : idx === safeIndex ? `${progress}%` : '0%',
                }}
              />
            </button>
          ))}
        </div>

        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => setPlaying((p) => !p)}
            aria-label={playing ? 'Pause reel' : 'Play reel'}
            className="p-2 text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)] hover:scale-110 transition-transform"
          >
            {playing ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" />}
          </button>
          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            aria-label={muted ? 'Unmute reel audio' : 'Mute reel audio'}
            className="p-2 text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)] hover:scale-110 transition-transform"
          >
            {muted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Right Vertical Action & Reel Switching Controls */}
      <div className="absolute right-3 sm:right-6 bottom-32 sm:bottom-36 flex flex-col items-center gap-4 z-20">
        <button
          type="button"
          onClick={() => onToggleLike(current)}
          aria-label={`Like ${current.title}`}
          className="flex flex-col items-center gap-1 text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]"
        >
          <Heart
            className={`w-6 h-6 transition-transform hover:scale-110 ${
              liked ? 'fill-[#D94E28] text-[#D94E28]' : 'text-white'
            }`}
          />
          <span className="font-mono text-xs tabular-nums">{current.likesCount}</span>
        </button>

        <div className="flex flex-col items-center gap-1 text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]">
          <Eye className="w-6 h-6" />
          <span className="font-mono text-xs tabular-nums">{current.viewsCount}</span>
        </div>

        <div className="flex flex-col items-center gap-1 pt-1 drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]">
          <button
            type="button"
            disabled={safeIndex === 0}
            onClick={() => setActiveIndex((i) => Math.max(0, i - 1))}
            aria-label="Previous reel"
            className="p-2 text-white disabled:opacity-35 hover:scale-110 transition-transform"
          >
            <ChevronUp className="w-5 h-5" />
          </button>
          <span className="font-mono text-[11px] text-white/90 tabular-nums">
            {safeIndex + 1}/{reels.length}
          </span>
          <button
            type="button"
            disabled={safeIndex >= reels.length - 1}
            onClick={() => setActiveIndex((i) => Math.min(reels.length - 1, i + 1))}
            aria-label="Next reel"
            className="p-2 text-white disabled:opacity-35 hover:scale-110 transition-transform"
          >
            <ChevronDown className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Bottom Scrim Metadata (Positioned cleanly above suspended bottom icons) */}
      <div className="absolute inset-x-0 bottom-0 px-4 sm:px-8 pb-20 sm:pb-24 pt-24 bg-gradient-to-t from-black/90 via-black/50 to-transparent z-10 pointer-events-none">
        <div className="max-w-xl space-y-1.5 pr-14 pointer-events-auto">
          <div className="flex items-center gap-1.5 text-xs text-white/90 font-medium flex-wrap">
            <span>{current.merchantName}</span>
            <BadgeCheck className="w-3.5 h-3.5 text-[#D94E28]" />
            <span>· @{current.merchantHandle}</span>
            <span>· {current.subcategory || current.category}</span>
            <span>· Available Product</span>
          </div>
          <h1 className="font-display text-lg sm:text-2xl font-semibold leading-snug">
            {current.title}
          </h1>
          <p className="text-xs sm:text-sm text-white/85 line-clamp-2 leading-relaxed">
            {current.caption}
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <span className="font-mono text-xs sm:text-sm font-medium tabular-nums">
              ${current.price.toLocaleString()} · {current.audioTrack}
            </span>
            <button
              type="button"
              onClick={() => onInspectProduct(current)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium bg-[#D94E28] text-white rounded-lg hover:bg-[#BF411F] transition-colors whitespace-nowrap"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>Buy / Inspect Product</span>
            </button>
          </div>
        </div>
      </div>

      {/* Centered Bottom Navigation Oval (left) + Search & AI Icon Oval (right) */}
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
    </section>
  );
}
