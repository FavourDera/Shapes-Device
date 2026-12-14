import { useMemo, useState } from 'react';
import { Globe, Search, TrendingDown, TrendingUp } from 'lucide-react';
import { WORLDWIDE_PRICE_TRACKER } from '../data/shapesData';
import type { ActiveView } from '../types/marketplace';

interface PriceTrackerViewProps {
  searchQuery?: string;
  onNavigate: (view: ActiveView) => void;
}

export function PriceTrackerView({ searchQuery = '', onNavigate }: PriceTrackerViewProps) {
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState(WORLDWIDE_PRICE_TRACKER[0].id);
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

  const chartPoints = useMemo(() => {
    const count = range === '3M' ? 3 : range === '6M' ? 6 : 12;
    return activeItem.monthlyHistory.slice(-count);
  }, [activeItem, range]);

  const svgWidth = 680;
  const svgHeight = 260;
  const padLeft = 52;
  const padRight = 24;
  const padTop = 24;
  const padBottom = 34;

  const { minVal, maxVal, globalLinePath, shapesLinePath, plottedPoints } = useMemo(() => {
    const allPrices = chartPoints.flatMap((p) => [p.globalAvg, p.shapesPrice]);
    const rawMin = Math.min(...allPrices);
    const rawMax = Math.max(...allPrices);
    const margin = Math.max(15, (rawMax - rawMin) * 0.2);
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
      const yGlobal = padTop + ((max - pt.globalAvg) / span) * innerH;
      const yShapes = padTop + ((max - pt.shapesPrice) / span) * innerH;
      return { ...pt, x, yGlobal, yShapes };
    });

    const gPath = pts
      .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.yGlobal.toFixed(1)}`)
      .join(' ');
    const sPath = pts
      .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.yShapes.toFixed(1)}`)
      .join(' ');

    return {
      minVal: min,
      maxVal: max,
      globalLinePath: gPath,
      shapesLinePath: sPath,
      plottedPoints: pts,
    };
  }, [chartPoints]);

  const focusedPoint =
    hoverIdx !== null && plottedPoints[hoverIdx]
      ? plottedPoints[hoverIdx]
      : plottedPoints[plottedPoints.length - 1];

  return (
    <div className="space-y-8">
      <div className="border-b border-[#E4E4E0] dark:border-[#2A2A27] pb-5 flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1.5">
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#141413] dark:text-[#F4F4F0]">
            Worldwide Gadget Price Tracker
          </h1>
          <p className="text-sm text-[#686763] dark:text-[#A1A19B] max-w-2xl">
            Historical global street pricing across North America, Europe, UK, and Japan compared
            against Shapes Devices Verified Store rates.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg">
          {(['3M', '6M', '1Y'] as const).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRange(r)}
              className={`px-3 py-1.5 text-xs font-mono font-medium rounded-md transition-colors ${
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

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Searchable Global Gadget Directory */}
        <div className="lg:col-span-4 bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl overflow-hidden">
          <div className="p-3 border-b border-[#E4E4E0] dark:border-[#2A2A27]">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#686763] dark:text-[#A1A19B] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter gadgets worldwide..."
                className="w-full pl-8 pr-3 py-2 text-xs bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg text-[#141413] dark:text-[#F4F4F0] focus:outline-none focus:border-[#141413] dark:focus:border-[#F4F4F0]"
              />
            </div>
          </div>

          <div className="divide-y divide-[#F0F0EC] dark:divide-[#262623]">
            {filteredItems.map((item) => {
              const selected = item.id === activeItem.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(item.id);
                    setHoverIdx(null);
                  }}
                  className={`w-full p-4 text-left transition-colors ${
                    selected
                      ? 'bg-[#F7F7F5] dark:bg-[#232320]'
                      : 'hover:bg-[#FAF9F6] dark:hover:bg-[#20201E]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs text-[#686763] dark:text-[#A1A19B]">
                        {item.brand} · {item.category}
                      </p>
                      <p className="text-sm font-semibold text-[#141413] dark:text-[#F4F4F0] truncate mt-0.5">
                        {item.name}
                      </p>
                    </div>
                    <span className="font-mono text-xs font-semibold text-[#141413] dark:text-[#F4F4F0] tabular-nums shrink-0">
                      ${item.shapesVerifiedPrice.toLocaleString()}
                    </span>
                  </div>
                  <div className="mt-1.5 flex items-center justify-between text-[11px]">
                    <span className="text-[#686763] dark:text-[#A1A19B]">
                      Global Avg ${item.globalAvgPrice.toLocaleString()}
                    </span>
                    <span
                      className={`inline-flex items-center gap-0.5 font-mono ${
                        item.change30dPct >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-[#D94E28]'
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

        {/* Right: Interactive Chart + Regional Breakdown */}
        <div className="lg:col-span-8 space-y-6">
          <div className="bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-xs text-[#686763] dark:text-[#A1A19B]">
                  {activeItem.brand} · {activeItem.category} · MSRP ${activeItem.msrp.toLocaleString()}
                </p>
                <h2 className="font-display text-xl font-bold text-[#141413] dark:text-[#F4F4F0] mt-0.5">
                  {activeItem.name}
                </h2>
              </div>

              <div className="flex items-center gap-4 text-xs">
                <span className="inline-flex items-center gap-1.5 text-[#141413] dark:text-[#F4F4F0]">
                  <span className="w-3 h-0.5 bg-[#686763] dark:bg-[#A1A19B] inline-block" />
                  Global Street Avg
                </span>
                <span className="inline-flex items-center gap-1.5 text-[#D94E28] font-medium">
                  <span className="w-3 h-0.5 bg-[#D94E28] inline-block" />
                  Shapes Devices Price
                </span>
              </div>
            </div>

            {/* Key Stats Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg p-3.5 text-xs">
              <div>
                <p className="text-[#686763] dark:text-[#A1A19B]">Shapes Devices Verified</p>
                <p className="font-mono text-base font-semibold text-[#D94E28] tabular-nums">
                  ${focusedPoint.shapesPrice.toLocaleString()}
                </p>
              </div>
              <div>
                <p className="text-[#686763] dark:text-[#A1A19B]">Global Avg ({focusedPoint.month})</p>
                <p className="font-mono text-base font-semibold text-[#141413] dark:text-[#F4F4F0] tabular-nums">
                  ${focusedPoint.globalAvg.toLocaleString()}
                </p>
              </div>
              <div>
                <p className="text-[#686763] dark:text-[#A1A19B]">52W High</p>
                <p className="font-mono text-base font-semibold text-[#141413] dark:text-[#F4F4F0] tabular-nums">
                  ${activeItem.high52w.toLocaleString()}
                </p>
              </div>
              <div>
                <p className="text-[#686763] dark:text-[#A1A19B]">52W Low</p>
                <p className="font-mono text-base font-semibold text-[#141413] dark:text-[#F4F4F0] tabular-nums">
                  ${activeItem.low52w.toLocaleString()}
                </p>
              </div>
            </div>

            {/* Responsive Interactive SVG Chart */}
            <div className="w-full overflow-hidden">
              <svg
                viewBox={`0 0 ${svgWidth} ${svgHeight}`}
                className="w-full h-56 sm:h-64 select-none"
                role="img"
                aria-label={`Price history chart for ${activeItem.name}`}
              >
                {/* Horizontal gridlines */}
                {[0, 0.25, 0.5, 0.75, 1].map((t) => {
                  const y = padTop + t * (svgHeight - padTop - padBottom);
                  const val = Math.round(maxVal - t * (maxVal - minVal));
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
                        ${val}
                      </text>
                    </g>
                  );
                })}

                {/* Global Average Path */}
                <path
                  d={globalLinePath}
                  fill="none"
                  className="stroke-[#686763] dark:stroke-[#A1A19B]"
                  strokeWidth="2"
                  strokeDasharray="5 4"
                />

                {/* Shapes Verified Path */}
                <path
                  d={shapesLinePath}
                  fill="none"
                  stroke="#D94E28"
                  strokeWidth="2.75"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />

                {/* Interactive Month Points */}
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
                      cy={pt.yGlobal}
                      r={hoverIdx === idx ? 4.5 : 2.5}
                      className="fill-[#686763] dark:fill-[#A1A19B]"
                    />
                    <circle
                      cx={pt.x}
                      cy={pt.yShapes}
                      r={hoverIdx === idx ? 5.5 : 3.5}
                      fill="#D94E28"
                    />

                    {/* Invisible hit column */}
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

            {/* Regional Market Table */}
            <div className="space-y-3 pt-2 border-t border-[#F0F0EC] dark:border-[#262623]">
              <h3 className="text-xs font-semibold text-[#141413] dark:text-[#F4F4F0] flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5 text-[#D94E28]" />
                <span>Worldwide Street Market Comparison</span>
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
                      ${reg.streetAvg.toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => onNavigate('feed')}
                className="px-4 py-2 text-xs font-medium bg-[#141413] dark:bg-[#F4F4F0] text-white dark:text-[#141413] rounded-lg hover:opacity-90"
              >
                Buy Verified at Shapes Devices
              </button>
              <button
                type="button"
                onClick={() => onNavigate('calculator')}
                className="px-4 py-2 text-xs font-medium bg-[#F7F7F5] dark:bg-[#232320] text-[#141413] dark:text-[#F4F4F0] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg hover:bg-[#EBEBE6] dark:hover:bg-[#2C2C28]"
              >
                Calculate Your Unit&apos;s Value
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
