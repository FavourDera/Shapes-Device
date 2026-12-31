import { ShoppingBag, X } from 'lucide-react';
import type { ActiveView, FeedScope } from '../types/marketplace';
import { ShapesLogo } from './ShapesLogo';

interface HeaderProps {
  activeView: ActiveView;
  feedScope: FeedScope;
  onSelectFeedScope: (scope: FeedScope) => void;
  onNavigate: (view: ActiveView) => void;
  activeMerchantFilterName: string | null;
  onClearMerchantFilter: () => void;
  isSignedIn: boolean;
  bagCount: number;
  onOpenBag: () => void;
  onSignIn: () => void;
}

export function Header({
  activeView,
  feedScope,
  onSelectFeedScope,
  onNavigate,
  activeMerchantFilterName,
  onClearMerchantFilter,
  isSignedIn,
  bagCount,
  onOpenBag,
  onSignIn,
}: HeaderProps) {
  const topSections: {
    id: string;
    label: string;
    isActive: boolean;
    onClick: () => void;
  }[] = [
    {
      id: 'all',
      label: 'All',
      isActive: activeView === 'feed' && feedScope === 'all',
      onClick: () => {
        onSelectFeedScope('all');
        onNavigate('feed');
      },
    },
    {
      id: 'news',
      label: 'News',
      isActive: activeView === 'news',
      onClick: () => onNavigate('news'),
    },
    {
      id: 'market',
      label: 'Market',
      isActive: activeView === 'feed' && feedScope === 'market',
      onClick: () => {
        onSelectFeedScope('market');
        onNavigate('feed');
      },
    },
    {
      id: 'request_gadget',
      label: 'Request',
      isActive: activeView === 'request_gadget',
      onClick: () => onNavigate('request_gadget'),
    },
    {
      id: 'delivery',
      label: 'Delivery',
      isActive: activeView === 'delivery',
      onClick: () => onNavigate('delivery'),
    },
    {
      id: 'price_tracker',
      label: 'Price Tracker',
      isActive: activeView === 'price_tracker',
      onClick: () => onNavigate('price_tracker'),
    },
    {
      id: 'calculator',
      label: 'Calculator',
      isActive: activeView === 'calculator',
      onClick: () => onNavigate('calculator'),
    },
    {
      id: 'tracking',
      label: 'Tracking',
      isActive: activeView === 'tracking',
      onClick: () => onNavigate('tracking'),
    },
  ];

  return (
    <header className="sticky top-0 z-30 bg-[#F7F7F5]/95 dark:bg-[#111110]/95 backdrop-blur-sm border-b border-[#E4E4E0] dark:border-[#2A2A27]">
      <div className="max-w-[1280px] mx-auto px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-3 sm:gap-5">
        {/* Zone 1: 7-Dot Cube Logo + Shapes Wordmark */}
        <button
          type="button"
          onClick={() => {
            onSelectFeedScope('all');
            onNavigate('feed');
          }}
          className="inline-flex items-center gap-2 font-display text-lg sm:text-xl font-bold tracking-tight text-[#141413] dark:text-[#F4F4F0] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#D94E28]"
        >
          <ShapesLogo className="w-5 h-5 text-[#141413] dark:text-[#F4F4F0] shrink-0" />
          <span>Shapes</span>
        </button>

        {/* Zone 2: All, News, Market, Delivery, Price Tracker, Calculator, Tracking */}
        <nav
          aria-label="Primary marketplace sections"
          className="flex items-center gap-1 sm:gap-1.5 overflow-x-auto no-scrollbar min-w-0"
        >
          {topSections.map((sec) => (
            <button
              key={sec.id}
              type="button"
              onClick={sec.onClick}
              aria-current={sec.isActive ? 'page' : undefined}
              className={`px-2.5 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors ${
                sec.isActive
                  ? 'bg-[#141413] dark:bg-[#F4F4F0] text-white dark:text-[#141413]'
                  : 'text-[#686763] dark:text-[#A1A19B] hover:text-[#141413] dark:hover:text-[#F4F4F0] hover:bg-[#EBEBE6] dark:hover:bg-[#232320]'
              }`}
            >
              {sec.label}
            </button>
          ))}

          {activeMerchantFilterName && (
            <button
              type="button"
              onClick={onClearMerchantFilter}
              className="inline-flex items-center gap-1 ml-1 px-2.5 py-1.5 text-xs font-medium bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] text-[#141413] dark:text-[#F4F4F0] rounded-lg whitespace-nowrap shrink-0"
            >
              <span>{activeMerchantFilterName}</span>
              <X className="w-3 h-3" />
            </button>
          )}
        </nav>

        {/* Zone 3: Sign in or Bag */}
        <div className="shrink-0">
          {isSignedIn ? (
            <button
              type="button"
              onClick={onOpenBag}
              className="inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 text-xs font-medium bg-[#141413] dark:bg-[#F4F4F0] text-white dark:text-[#141413] rounded-lg hover:bg-[#2A2A28] dark:hover:bg-white transition-colors whitespace-nowrap shrink-0"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span className="tabular-nums">Bag ({bagCount})</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              className="px-3 sm:px-4 py-2 text-xs font-medium bg-[#141413] dark:bg-[#F4F4F0] text-white dark:text-[#141413] rounded-lg hover:bg-[#2A2A28] dark:hover:bg-white transition-colors whitespace-nowrap shrink-0"
            >
              Sign in
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
