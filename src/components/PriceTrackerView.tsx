import { useEffect, useMemo, useState } from 'react';
import {
  BadgeCheck,
  Globe,
  Search,
  Store,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { USD_TO_NGN_RATE, WORLDWIDE_PRICE_TRACKER } from '../data/shapesData';
import type { ActiveView, CurrencyCode } from '../types/marketplace';

interface PriceTrackerViewProps {
  searchQuery?: string;
  onNavigate: (view: ActiveView) => void;
  onOpenMerchantStore?: (merchantId: string) => void;
}

export function PriceTrackerView({
  searchQuery = '',
  onNavigate,
  onOpenMerchantStore,
}: PriceTrackerViewProps) {
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState(WORLDWIDE_PRICE_TRACKER[0].id);
  const [storageIdx, setStorageIdx] = useState(1);
  const [currency, setCurrency] = useState<CurrencyCode>('NGN');
  const [range, setRange] = useState<'3M' | '6M' | '1Y'>('1Y');
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const filteredItems = useMemo(() => {
    const combined = `${query} ${searchQuery}`.trim().toLowerCase();
    if (!combined) return WORLDWIDE_PRICE_TRACKER;
    const terms = combined.split(/\s+/).filter(Boolean);
    return WORLDWIDE_PRICE_TRACKER.filter((item) => {
      const hay = `${item.name} ${item.brand} ${item.category}`.toLowerCase();
      return terms.every((t) => hay.includes(t));
    });
  }, [query, searchQuery]);

  const activeItem =
    WORLDWIDE_PRICE_TRACKER.find((item) => item.id === selectedId) ||
    filteredItems[0] ||
    WORLDWIDE_PRICE_TRACKER[0];

  useEffect(() => {
    const defaultIdx = activeItem.storageConfigs.length > 1 ? 1 : 0;
    setStorageIdx(defaultIdx);
    setHoverIdx(null);
  }, [activeItem.id, activeItem.storageConfigs.length]);

  const storageConfig =
    activeItem.storageConfigs[storageIdx] || activeItem.storageConfigs[0];
  const fx = currency === 'NGN' ? USD_TO_NGN_RATE : 1;
  const mult = storageConfig.multiplier;

  const fmt = (usdAmount: number) => {
    const val = Math.round(usdAmount * mult * fx);
    return currency === 'NGN' ? `₦${val.toLocaleString()}` : `$${val.toLocaleString()}`;
  };

  const chartPoints = useMemo(() => {
    const count = range === '3M' ? 3 : range === '6M' ? 6 : 12;
    return activeItem.monthlyHistory.slice(-count).map((pt) => ({
      month: pt.month,
      newAvg: Math.round(pt.newAvg * mult * fx),
      usedAvg: Math.round(pt.usedAvg * mult * fx),
      shapesPrice: Math.round(pt.shapesPrice * mult * fx),
    }));
  }, [activeItem, range, mult, fx]);

  const svgWidth = 680;
  const svgHeight = 250;
  const padLeft = 64;
  const padRight = 22;
  const padTop = 22;
  const padBottom = 34;

  const { minVal, maxVal, newPath, usedPath, shapesPath, plottedPoints } = useMemo(() => {
    const allPrices = chartPoints.flatMap((p) => [p.newAvg, p.usedAvg, p.shapesPrice]);
    const rawMin = Math.min(...allPrices);
    const rawMax = Math.max(...allPrices);
    const margin = Math.max(fx === 1 ? 15 : 20000, (rawMax - rawMin) * 0.18);
    const min = Math.floor(rawMin - margin);
    const max = Math.ceil(rawMax + margin);
    const span = Math.max(1, max - min);

    const innerW = svgWidth - padLeft - padRight;
    const innerH = svgHeight - padTop - padBottom;

    const pts = chartPoints.map((pt, i) => {
      const x =
        chartPoints.length === 1
          ? padLeft + innerW / 2
          : padLeft + (i / (chartPoints.length - 1)) * innerW;
      return {
        ...pt,
        x,
        yNew: padTop + ((max - pt.newAvg) / span) * innerH,
        yUsed: padTop + ((max - pt.usedAvg) / span) * innerH,
        yShapes: padTop + ((max - pt.shapesPrice) / span) * innerH,
      };
    });

    const mkPath = (key: 'yNew' | 'yUsed' | 'yShapes') =>
      pts.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p[key].toFixed(1)}`).join(' ');

    return {
      minVal: min,
      maxVal: max,
      newPath: mkPath('yNew'),
      usedPath: mkPath('yUsed'),
      shapesPath: mkPath('yShapes'),
      plottedPoints: pts,
    };
  }, [chartPoints, fx]);

  const focusedPoint =
    hoverIdx !== null && plottedPoints[hoverIdx]
      ? plottedPoints[hoverIdx]
      : plottedPoints[plottedPoints.length - 1];

  const sortedQuotes = useMemo(
    () => [...activeItem.merchantQuotes].sort((a, b) => a.priceUsd - b.priceUsd),
    [activeItem.merchantQuotes],
  );

  const fmtRaw = (v: number) =>
    currency === 'NGN' ? `₦${Math.round(v).toLocaleString()}` : `$${Math.round(v).toLocaleString()}`;

  const fmtAxis = (v: number) => {
    if (currency === 'NGN') {
      if (v >= 1000000) return `₦${(v / 1000000).toFixed(1)}M`;
      return `₦${Math.round(v / 1000)}k`;
    }
    return `$${Math.round(v)}`;
  };

  return (
    <div className="space-y-6">
      {/* Crisp Header Bar (No Explainer Paragraphs) */}
      <div className="border-b border-[#E4E4E0] dark:border-[#2A2A27] pb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#141413] dark:text-[#F4F4F0]">
          Pricing Intelligence
        </h1>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-0.5 p-1 bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg">
            {(['NGN', 'USD'] as const).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCurrency(c)}
                className={`px-2.5 py-1 text-xs font-mono font-semibold rounded-md transition-colors ${
                  currency === c
                    ? 'bg-[#D94E28] text-white'
                    : 'text-[#686763] dark:text-[#A1A19B]'
                }`}
              >
                {c === 'NGN' ? '₦ NGN' : '$ USD'}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-0.5 p-1 bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg">
            {(['3M', '6M', '1Y'] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRange(r)}
                className={`px-2.5 py-1 text-xs font-mono font-medium rounded-md transition-colors ${
                  range === r
                    ? 'bg-[#141413] dark:bg-[#F4F4F0] text-white dark:text-[#141413]'
                    : 'text-[#686763] dark:text-[#A1A19B]'
                }`}
              >
                {r}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Gadget Directory */}
        <div className="lg:col-span-4 bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl overflow-hidden">
          <div className="p-3 border-b border-[#E4E4E0] dark:border-[#2A2A27]">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#686763] dark:text-[#A1A19B] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search devices..."
                className="w-full pl-8 pr-3 py-2 text-xs bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg text-[#141413] dark:text-[#F4F4F0] focus:outline-none focus:border-[#141413] dark:focus:border-[#F4F4F0]"
              />
            </div>
          </div>

          <div className="divide-y divide-[#F0F0EC] dark:divide-[#262623]">
            {filteredItems.map((item) => {
              const selected = item.id === activeItem.id;
              const priceDisplay =
                currency === 'NGN'
                  ? `₦${Math.round(item.shapesVerifiedPrice * USD_TO_NGN_RATE).toLocaleString()}`
                  : `$${item.shapesVerifiedPrice.toLocaleString()}`;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedId(item.id)}
                  className={`w-full p-4 text-left transition-colors ${
                    selected
                      ? 'bg-[#F7F7F5] dark:bg-[#232320]'
                      : 'hover:bg-[#FAF9F6] dark:hover:bg-[#20201E]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[11px] text-[#686763] dark:text-[#A1A19B]">
                        {item.brand} · {item.category}
                      </p>
                      <p className="text-sm font-semibold text-[#141413] dark:text-[#F4F4F0] truncate mt-0.5">
                        {item.name}
                      </p>
                    </div>
                    <span className="font-mono text-xs font-semibold text-[#141413] dark:text-[#F4F4F0] tabular-nums shrink-0">
                      {priceDisplay}
                    </span>
                  </div>
                  <div className="mt-1.5 flex items-center justify-between text-[11px]">
                    <span className="text-[#686763] dark:text-[#A1A19B]">
                      {item.merchantQuotes.length} merchants
                    </span>
                    <span
                      className={`inline-flex items-center gap-0.5 font-mono ${
                        item.change30dPct >= 0
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-[#D94E28]'
                      }`}
                    >
                      {item.change30dPct >= 0 ? (
                        <TrendingUp className="w-3 h-3" />
                      ) : (
                        <TrendingDown className="w-3 h-3" />
                      )}
                      {item.change30dPct >= 0 ? `+${item.change30dPct}%` : `${item.change30dPct}%`}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Complete Intelligence Panel */}
        <div className="lg:col-span-8 space-y-5">
          <div className="bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl p-5 sm:p-6 space-y-5">
            {/* Title & Storage Config Selector */}
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-xs text-[#686763] dark:text-[#A1A19B]">
                  {activeItem.brand} · {activeItem.category}
                </p>
                <h2 className="font-display text-xl font-bold text-[#141413] dark:text-[#F4F4F0] mt-0.5">
                  {activeItem.name}
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {activeItem.storageConfigs.map((cfg, idx) => (
                  <button
                    key={cfg.label}
                    type="button"
                    onClick={() => setStorageIdx(idx)}
                    className={`px-3 py-1.5 text-xs font-mono font-medium rounded-lg border transition-colors ${
                      storageIdx === idx
                        ? 'bg-[#141413] dark:bg-[#F4F4F0] text-white dark:text-[#141413] border-[#141413] dark:border-[#F4F4F0]'
                        : 'bg-[#F7F7F5] dark:bg-[#232320] text-[#686763] dark:text-[#A1A19B] border-[#E4E4E0] dark:border-[#2A2A27]'
                    }`}
                  >
                    {cfg.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Key Market Stats: New vs Used vs Verified vs Range */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg p-3.5 text-xs">
              <div>
                <p className="text-[#686763] dark:text-[#A1A19B]">New Market</p>
                <p className="font-mono text-sm sm:text-base font-semibold text-[#141413] dark:text-[#F4F4F0] tabular-nums">
                  {fmtRaw(focusedPoint.newAvg)}
                </p>
              </div>
              <div>
                <p className="text-[#686763] dark:text-[#A1A19B]">Used Market</p>
                <p className="font-mono text-sm sm:text-base font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                  {fmtRaw(focusedPoint.usedAvg)}
                </p>
              </div>
              <div>
                <p className="text-[#686763] dark:text-[#A1A19B]">Shapes Index</p>
                <p className="font-mono text-sm sm:text-base font-semibold text-[#D94E28] tabular-nums">
                  {fmtRaw(focusedPoint.shapesPrice)}
                </p>
              </div>
              <div>
                <p className="text-[#686763] dark:text-[#A1A19B]">52W Range</p>
                <p className="font-mono text-xs sm:text-sm font-semibold text-[#141413] dark:text-[#F4F4F0] tabular-nums">
                  {fmt(activeItem.low52w)} – {fmt(activeItem.high52w)}
                </p>
              </div>
            </div>

            {/* Legend */}
            <div className="flex flex-wrap items-center gap-4 text-xs">
              <span className="inline-flex items-center gap-1.5 text-[#141413] dark:text-[#F4F4F0]">
                <span className="w-3 h-0.5 bg-[#141413] dark:bg-[#F4F4F0] inline-block" />
                New
              </span>
              <span className="inline-flex items-center gap-1.5 text-[#D94E28] font-medium">
                <span className="w-3 h-0.5 bg-[#D94E28] inline-block" />
                Shapes Verified
              </span>
              <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400">
                <span className="w-3 h-0.5 bg-emerald-600 inline-block" />
                Used
              </span>
              <span className="ml-auto font-mono text-[11px] text-[#686763] dark:text-[#A1A19B]">
                {focusedPoint.month} · {storageConfig.label}
              </span>
            </div>

            {/* Interactive SVG Historical Price Movements Chart */}
            <div className="w-full overflow-hidden">
              <svg
                viewBox={`0 0 ${svgWidth} ${svgHeight}`}
                className="w-full h-56 sm:h-60 select-none"
                role="img"
                aria-label={`Price history chart for ${activeItem.name}`}
              >
                {[0, 0.25, 0.5, 0.75, 1].map((t) => {
                  const y = padTop + t * (svgHeight - padTop - padBottom);
                  const val = maxVal - t * (maxVal - minVal);
                  return (
                    <g key={t}>
                      <line
                        x1={padLeft}
                        y1={y}
                        x2={svgWidth - padRight}
                        y2={y}
                        className="stroke-[#E4E4E0] dark:stroke-[#2A2A27]"
                        strokeDasharray="3 3"
                      />
                      <text
                        x={padLeft - 8}
                        y={y + 4}
                        textAnchor="end"
                        className="fill-[#686763] dark:fill-[#A1A19B] text-[10px] font-mono"
                      >
                        {fmtAxis(val)}
                      </text>
                    </g>
                  );
                })}

                <path
                  d={newPath}
                  fill="none"
                  className="stroke-[#141413] dark:stroke-[#F4F4F0]"
                  strokeWidth="1.75"
                  strokeDasharray="4 4"
                />
                <path
                  d={usedPath}
                  fill="none"
                  stroke="#059669"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
                <path
                  d={shapesPath}
                  fill="none"
                  stroke="#D94E28"
                  strokeWidth="2.75"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />

                {plottedPoints.map((pt, idx) => (
                  <g key={pt.month}>
                    <text
                      x={pt.x}
                      y={svgHeight - 10}
                      textAnchor="middle"
                      className="fill-[#686763] dark:fill-[#A1A19B] text-[10px] font-mono"
                    >
                      {pt.month}
                    </text>
                    <circle
                      cx={pt.x}
                      cy={pt.yNew}
                      r={hoverIdx === idx ? 4 : 2}
                      className="fill-[#141413] dark:fill-[#F4F4F0]"
                    />
                    <circle cx={pt.x} cy={pt.yUsed} r={hoverIdx === idx ? 4.5 : 2.5} fill="#059669" />
                    <circle cx={pt.x} cy={pt.yShapes} r={hoverIdx === idx ? 5.5 : 3.5} fill="#D94E28" />
                    <rect
                      x={pt.x - 20}
                      y={padTop}
                      width={40}
                      height={svgHeight - padTop - padBottom}
                      fill="transparent"
                      className="cursor-pointer"
                      onMouseEnter={() => setHoverIdx(idx)}
                      onClick={() => setHoverIdx(idx)}
                    />
                  </g>
                ))}
              </svg>
            </div>

            {/* Merchant-to-Merchant Price Differences */}
            <div className="space-y-3 pt-3 border-t border-[#F0F0EC] dark:border-[#262623]">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold text-[#141413] dark:text-[#F4F4F0] flex items-center gap-1.5">
                  <Store className="w-3.5 h-3.5 text-[#D94E28]" />
                  <span>Merchant Price Spread</span>
                </h3>
                {sortedQuotes.length > 1 && (
                  <span className="font-mono text-[11px] text-[#686763] dark:text-[#A1A19B] tabular-nums">
                    Diff {fmt(sortedQuotes[sortedQuotes.length - 1].priceUsd - sortedQuotes[0].priceUsd)}
                  </span>
                )}
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#E4E4E0] dark:border-[#2A2A27] text-[#686763] dark:text-[#A1A19B]">
                      <th className="py-2 pr-3 font-medium">Merchant</th>
                      <th className="py-2 pr-3 font-medium">City</th>
                      <th className="py-2 pr-3 font-medium">Condition</th>
                      <th className="py-2 pr-3 font-medium">Stock</th>
                      <th className="py-2 text-right font-medium">Price ({storageConfig.label})</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sortedQuotes.map((q) => (
                      <tr
                        key={`${q.merchantId}_${q.condition}`}
                        className="border-b last:border-b-0 border-[#F0F0EC] dark:border-[#262623] hover:bg-[#FAF9F6] dark:hover:bg-[#232320] cursor-pointer"
                        onClick={() => onOpenMerchantStore?.(q.merchantId)}
                      >
                        <td className="py-2.5 pr-3 font-medium text-[#141413] dark:text-[#F4F4F0] whitespace-nowrap">
                          <span className="inline-flex items-center gap-1">
                            {q.merchantName}
                            <BadgeCheck className="w-3.5 h-3.5 text-[#D94E28]" />
                          </span>
                        </td>
                        <td className="py-2.5 pr-3 text-[#686763] dark:text-[#A1A19B] whitespace-nowrap">
                          {q.city}
                        </td>
                        <td className="py-2.5 pr-3 text-[#686763] dark:text-[#A1A19B] whitespace-nowrap">
                          {q.condition}
                        </td>
                        <td className="py-2.5 pr-3 text-[#686763] dark:text-[#A1A19B] whitespace-nowrap">
                          {q.stock}
                        </td>
                        <td className="py-2.5 text-right font-mono font-semibold text-[#141413] dark:text-[#F4F4F0] tabular-nums whitespace-nowrap">
                          {fmt(q.priceUsd)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Estimated Resale Values */}
            <div className="space-y-3 pt-3 border-t border-[#F0F0EC] dark:border-[#262623]">
              <h3 className="text-xs font-semibold text-[#141413] dark:text-[#F4F4F0]">
                Estimated Resale Value ({storageConfig.label})
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {activeItem.resaleEstimates.map((r) => (
                  <div
                    key={r.grade}
                    className="p-3 rounded-lg bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] space-y-0.5"
                  >
                    <p className="text-[11px] font-medium text-[#141413] dark:text-[#F4F4F0]">
                      {r.grade}
                    </p>
                    <p className="font-mono text-sm font-bold text-[#D94E28] tabular-nums">
                      {fmt(activeItem.newPriceUsd * r.pct)}
                    </p>
                    <p className="text-[10px] text-[#686763] dark:text-[#A1A19B]">{r.note}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Regional Street Markets */}
            <div className="space-y-3 pt-3 border-t border-[#F0F0EC] dark:border-[#262623]">
              <h3 className="text-xs font-semibold text-[#141413] dark:text-[#F4F4F0] flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5 text-[#D94E28]" />
                <span>Regional Street Index</span>
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {activeItem.regions.map((reg) => (
                  <div
                    key={reg.region}
                    className="p-3 rounded-lg bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] flex items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <p className="font-medium text-[#141413] dark:text-[#F4F4F0]">{reg.region}</p>
                      <p className="text-[11px] text-[#686763] dark:text-[#A1A19B]">
                        {reg.stockNote}
                      </p>
                    </div>
                    <span className="font-mono font-semibold text-[#141413] dark:text-[#F4F4F0] tabular-nums">
                      {fmt(reg.streetAvg)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => onNavigate('request_gadget')}
                className="px-4 py-2 text-xs font-semibold bg-[#D94E28] text-white rounded-lg hover:bg-[#BF411F]"
              >
                Request This Gadget
              </button>
              <button
                type="button"
                onClick={() => onNavigate('calculator')}
                className="px-4 py-2 text-xs font-medium bg-[#F7F7F5] dark:bg-[#232320] text-[#141413] dark:text-[#F4F4F0] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
              >
                Device Calculator
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
