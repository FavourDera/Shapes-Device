import { useMemo, useState } from 'react';
import { ArrowRight, X } from 'lucide-react';
import { SHAPES_NEWS, type ShapesNewsArticle } from '../data/shapesData';
import { SafeImage } from './SafeImage';
import type { ActiveView, CmsArticle } from '../types/marketplace';

interface NewsViewProps {
  searchQuery?: string;
  cmsArticles?: CmsArticle[];
  onNavigate: (view: ActiveView) => void;
}

type CombinedTag = ShapesNewsArticle['tag'] | 'Announcement';

interface CombinedArticle {
  id: string;
  tag: CombinedTag;
  date: string;
  readTime: string;
  title: string;
  summary: string;
  body: string;
  imageUrl: string;
  videoUrl?: string;
}

export function NewsView({ searchQuery = '', cmsArticles = [], onNavigate }: NewsViewProps) {
  const [selectedArticle, setSelectedArticle] = useState<CombinedArticle | null>(null);
  const [tagFilter, setTagFilter] = useState<'All' | CombinedTag>('All');

  const tags: ('All' | CombinedTag)[] = [
    'All',
    'Announcement',
    'Logistics',
    'Lab Note',
    'Market Index',
    'Firmware',
  ];

  const mergedArticles = useMemo<CombinedArticle[]>(() => {
    const fromCms: CombinedArticle[] = cmsArticles
      .filter((a) => a.visibility === 'public')
      .map((a) => ({
        id: a.id,
        tag: a.tag,
        date: a.date,
        readTime: a.readTime,
        title: a.title,
        summary: a.summary,
        body: a.body,
        imageUrl: a.imageUrl,
        videoUrl: a.videoUrl,
      }));
    return [...fromCms, ...SHAPES_NEWS];
  }, [cmsArticles]);

  const q = searchQuery.trim().toLowerCase();
  const articles = mergedArticles.filter((a) => {
    if (tagFilter !== 'All' && a.tag !== tagFilter) return false;
    if (q && !`${a.title} ${a.summary} ${a.tag}`.toLowerCase().includes(q)) return false;
    return true;
  });

  return (
    <div className="space-y-6">
      {/* News Category Navigation Bar (No text directly above) */}
      <nav
        aria-label="News categories"
        className="flex items-center gap-1.5 overflow-x-auto no-scrollbar border-b border-[#E4E4E0] dark:border-[#2A2A27] pb-4"
      >
        {tags.map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTagFilter(t)}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors ${
              tagFilter === t
                ? 'bg-[#141413] dark:bg-[#F4F4F0] text-white dark:text-[#141413]'
                : 'bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] text-[#686763] dark:text-[#A1A19B] hover:text-[#141413] dark:hover:text-[#F4F4F0]'
            }`}
          >
            {t}
          </button>
        ))}
      </nav>

      {/* Wide-Screen (16:9) Only News Feed for both Images and Videos */}
      <div className="space-y-6 max-w-4xl mx-auto">
        {articles.map((article) => (
          <article
            key={article.id}
            className="bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl overflow-hidden flex flex-col"
          >
            {/* 1. Wide-Screen (16:9) Media Container */}
            <div className="w-full aspect-video bg-[#141413] overflow-hidden">
              {article.videoUrl ? (
                <video
                  src={article.videoUrl}
                  poster={article.imageUrl}
                  controls
                  playsInline
                  preload="metadata"
                  className="w-full h-full object-cover"
                />
              ) : (
                <button
                  type="button"
                  onClick={() => setSelectedArticle(article)}
                  className="block w-full h-full text-left"
                >
                  <SafeImage
                    src={article.imageUrl}
                    alt={article.title}
                    fallbackTitle={article.title}
                    className="w-full h-full object-cover"
                  />
                </button>
              )}
            </div>

            {/* 2. Text Content Second */}
            <div className="p-5 sm:p-6 space-y-2.5">
              <p className="text-xs text-[#686763] dark:text-[#A1A19B]">
                {article.tag} · {article.date} · {article.readTime}
              </p>
              <h2 className="font-display text-lg sm:text-2xl font-semibold text-[#141413] dark:text-[#F4F4F0] leading-snug">
                {article.title}
              </h2>
              <p className="text-sm text-[#686763] dark:text-[#A1A19B] leading-relaxed">
                {article.summary}
              </p>
            </div>

            {/* 3. Actions Last */}
            <div className="px-5 sm:px-6 pb-5 pt-3 flex flex-wrap items-center justify-between gap-3 border-t border-[#F0F0EC] dark:border-[#262623]">
              <button
                type="button"
                onClick={() => setSelectedArticle(article)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#D94E28] hover:underline"
              >
                <span>Read Full Dispatch</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() =>
                  onNavigate(
                    article.tag === 'Logistics'
                      ? 'delivery'
                      : article.tag === 'Market Index'
                        ? 'price_tracker'
                        : 'feed',
                  )
                }
                className="px-3 py-1.5 text-xs font-medium bg-[#F7F7F5] dark:bg-[#232320] text-[#141413] dark:text-[#F4F4F0] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg hover:bg-[#EBEBE6] dark:hover:bg-[#2C2C28]"
              >
                {article.tag === 'Logistics'
                  ? 'Open Delivery Map'
                  : article.tag === 'Market Index'
                    ? 'Open Price Tracker'
                    : 'Browse Stock'}
              </button>
            </div>
          </article>
        ))}
      </div>

      {/* Wide-Screen Article Reader Modal */}
      {selectedArticle && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={selectedArticle.title}
          onClick={() => setSelectedArticle(null)}
        >
          <div
            className="bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl max-w-3xl w-full overflow-hidden max-h-[92vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-full aspect-video bg-[#141413] relative shrink-0">
              {selectedArticle.videoUrl ? (
                <video
                  src={selectedArticle.videoUrl}
                  poster={selectedArticle.imageUrl}
                  controls
                  autoPlay
                  playsInline
                  className="w-full h-full object-cover"
                />
              ) : (
                <SafeImage
                  src={selectedArticle.imageUrl}
                  alt={selectedArticle.title}
                  className="w-full h-full object-cover"
                />
              )}
              <button
                type="button"
                onClick={() => setSelectedArticle(null)}
                aria-label="Close article"
                className="absolute top-3 right-3 p-2 rounded-full bg-black/60 text-white hover:bg-black/80"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4">
              <p className="text-xs text-[#D94E28] font-medium">
                {selectedArticle.tag} · {selectedArticle.date} · {selectedArticle.readTime}
              </p>
              <h3 className="font-display text-2xl font-bold text-[#141413] dark:text-[#F4F4F0] leading-tight">
                {selectedArticle.title}
              </h3>
              <p className="text-sm text-[#141413] dark:text-[#F4F4F0] leading-relaxed">
                {selectedArticle.summary}
              </p>
              <p className="text-sm text-[#686763] dark:text-[#A1A19B] leading-relaxed whitespace-pre-line">
                {selectedArticle.body}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
