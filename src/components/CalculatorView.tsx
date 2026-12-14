import { useMemo, useState } from 'react';
import { ArrowRight, Calculator, CheckCircle2, RotateCcw, ShieldAlert } from 'lucide-react';
import { CALCULATOR_PRESETS } from '../data/shapesData';
import {
  CATEGORIES,
  type GadgetCategory,
  type GadgetCondition,
  type SellPrefill,
} from '../types/marketplace';

interface CalculatorViewProps {
  onSubmitToSell: (prefill: SellPrefill) => void;
}

type ScratchSeverity = 'none' | 'light' | 'deep';
type CrackSeverity = 'none' | 'hairline' | 'shattered';

export function CalculatorView({ onSubmitToSell }: CalculatorViewProps) {
  const [selectedPresetId, setSelectedPresetId] = useState(CALCULATOR_PRESETS[0].id);
  const [deviceName, setDeviceName] = useState(CALCULATOR_PRESETS[0].name);
  const [category, setCategory] = useState<GadgetCategory>(CALCULATOR_PRESETS[0].category);
  const [baseMsrp, setBaseMsrp] = useState<number>(CALCULATOR_PRESETS[0].baseMsrp);
  const [ageYears, setAgeYears] = useState<number>(1);
  const [batteryHealth, setBatteryHealth] = useState<number>(96);

  const [screenScratches, setScreenScratches] = useState<ScratchSeverity>('none');
  const [bodyScratches, setBodyScratches] = useState<ScratchSeverity>('none');
  const [glassCracks, setGlassCracks] = useState<CrackSeverity>('none');
  const [deadPixelsOrBurn, setDeadPixelsOrBurn] = useState(false);
  const [portOrButtonDefect, setPortOrButtonDefect] = useState(false);
  const [speakerOrMicFault, setSpeakerOrMicFault] = useState(false);
  const [liquidExposure, setLiquidExposure] = useState(false);
  const [missingBoxAndCables, setMissingBoxAndCables] = useState(false);

  const handleSelectPreset = (presetId: string) => {
    setSelectedPresetId(presetId);
    if (presetId === 'custom') return;
    const found = CALCULATOR_PRESETS.find((p) => p.id === presetId);
    if (found) {
      setDeviceName(found.name);
      setCategory(found.category);
      setBaseMsrp(found.baseMsrp);
      setAgeYears(found.releaseAgeYears);
    }
  };

  const resetConditions = () => {
    setAgeYears(1);
    setBatteryHealth(96);
    setScreenScratches('none');
    setBodyScratches('none');
    setGlassCracks('none');
    setDeadPixelsOrBurn(false);
    setPortOrButtonDefect(false);
    setSpeakerOrMicFault(false);
    setLiquidExposure(false);
    setMissingBoxAndCables(false);
  };

  const valuation = useMemo(() => {
    const safeMsrp = Math.max(20, Math.min(250000, Number(baseMsrp) || 0));

    // Age depreciation (optics/keyboards hold value slightly better than handhelds/wearables)
    const yearlyRate =
      category === 'Cameras' ? 0.08 : category === 'Keyboards' ? 0.09 : 0.14;
    const ageRetention = Math.max(0.28, 1 - ageYears * yearlyRate);
    const baselineValue = Math.round(safeMsrp * ageRetention);

    const deductions: { label: string; amount: number }[] = [];

    if (batteryHealth < 90) {
      const batteryFactor =
        batteryHealth >= 80 ? 0.06 : batteryHealth >= 70 ? 0.14 : 0.24;
      deductions.push({
        label: `Battery health at ${batteryHealth}%`,
        amount: Math.round(baselineValue * batteryFactor),
      });
    }

    if (screenScratches === 'light') {
      deductions.push({
        label: 'Light hairline screen scratches',
        amount: Math.round(baselineValue * 0.06),
      });
    } else if (screenScratches === 'deep') {
      deductions.push({
        label: 'Deep screen scratches',
        amount: Math.round(baselineValue * 0.15),
      });
    }

    if (bodyScratches === 'light') {
      deductions.push({
        label: 'Light chassis scuffs',
        amount: Math.round(baselineValue * 0.04),
      });
    } else if (bodyScratches === 'deep') {
      deductions.push({
        label: 'Deep frame dents or scratches',
        amount: Math.round(baselineValue * 0.11),
      });
    }

    if (glassCracks === 'hairline') {
      deductions.push({
        label: 'Hairline glass crack',
        amount: Math.round(baselineValue * 0.26),
      });
    } else if (glassCracks === 'shattered') {
      deductions.push({
        label: 'Shattered glass / lens element crack',
        amount: Math.round(baselineValue * 0.45),
      });
    }

    if (deadPixelsOrBurn) {
      deductions.push({
        label: 'Dead pixels, OLED burn-in, or viewfinder haze',
        amount: Math.round(baselineValue * 0.22),
      });
    }

    if (portOrButtonDefect) {
      deductions.push({
        label: 'Port, dial, or tactile switch defect',
        amount: Math.round(baselineValue * 0.16),
      });
    }

    if (speakerOrMicFault) {
      deductions.push({
        label: 'Speaker rattle or microphone/driver imbalance',
        amount: Math.round(baselineValue * 0.14),
      });
    }

    if (liquidExposure) {
      deductions.push({
        label: 'Liquid indicator triggered / corrosion risk',
        amount: Math.round(baselineValue * 0.35),
      });
    }

    if (missingBoxAndCables) {
      deductions.push({
        label: 'Missing original box & OEM accessories',
        amount: Math.round(baselineValue * 0.05),
      });
    }

    const totalDeductions = deductions.reduce((sum, d) => sum + d.amount, 0);
    const floorPrice = Math.max(15, Math.round(safeMsrp * 0.08));
    const fairMarketValue = Math.max(floorPrice, baselineValue - totalDeductions);
    const instantTradeInQuote = Math.max(12, Math.round(fairMarketValue * 0.9));

    let recommendedCondition: GadgetCondition = 'Mint Open-Box';
    if (
      glassCracks !== 'none' ||
      liquidExposure ||
      deadPixelsOrBurn ||
      portOrButtonDefect ||
      speakerOrMicFault
    ) {
      recommendedCondition = 'Refurbished';
    } else if (
      screenScratches !== 'none' ||
      bodyScratches !== 'none' ||
      batteryHealth < 88 ||
      ageYears >= 1
    ) {
      recommendedCondition = 'Certified Pre-Owned';
    } else if (ageYears === 0 && !missingBoxAndCables && batteryHealth >= 98) {
      recommendedCondition = 'Mint Open-Box';
    }

    return {
      safeMsrp,
      baselineValue,
      deductions,
      totalDeductions,
      fairMarketValue,
      instantTradeInQuote,
      recommendedCondition,
    };
  }, [
    baseMsrp,
    category,
    ageYears,
    batteryHealth,
    screenScratches,
    bodyScratches,
    glassCracks,
    deadPixelsOrBurn,
    portOrButtonDefect,
    speakerOrMicFault,
    liquidExposure,
    missingBoxAndCables,
  ]);

  const handleSendToShapes = () => {
    const defectSummary =
      valuation.deductions.length > 0
        ? valuation.deductions.map((d) => `${d.label} (-$${d.amount})`).join('; ')
        : 'No defects reported';

    const description = `Shapes Valuation Estimate: Fair Market $${valuation.fairMarketValue.toLocaleString()} (MSRP $${valuation.safeMsrp.toLocaleString()}). Age: ${ageYears} yr(s), Battery: ${batteryHealth}%. Conditions noted: ${defectSummary}.`;

    onSubmitToSell({
      gadgetTitle: deviceName.trim() || 'Custom Hardware Device',
      category,
      condition: valuation.recommendedCondition,
      askingPrice: valuation.fairMarketValue,
      description,
    });
  };

  return (
    <div className="space-y-8">
      <div className="border-b border-[#E4E4E0] dark:border-[#2A2A27] pb-5 flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1.5">
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#141413] dark:text-[#F4F4F0]">
            Device Price &amp; Condition Calculator
          </h1>
          <p className="text-sm text-[#686763] dark:text-[#A1A19B] max-w-2xl">
            Estimate real-time resale value and Shapes Devices consignment payouts by factoring age,
            battery health, scratches, cracks, and hardware defects.
          </p>
        </div>

        <button
          type="button"
          onClick={resetConditions}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg text-[#686763] dark:text-[#A1A19B] hover:text-[#141413] dark:hover:text-[#F4F4F0] transition-colors"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Reset Conditions</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Device & Defect Inputs */}
        <div className="lg:col-span-7 bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl p-5 sm:p-6 space-y-6">
          <div className="space-y-4">
            <h2 className="font-display text-base font-semibold text-[#141413] dark:text-[#F4F4F0] flex items-center gap-2">
              <Calculator className="w-4 h-4 text-[#D94E28]" />
              <span>1. Device Baseline</span>
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block text-xs font-medium text-[#141413] dark:text-[#F4F4F0]">
                Preset Model
                <select
                  value={selectedPresetId}
                  onChange={(e) => handleSelectPreset(e.target.value)}
                  className="mt-1.5 w-full px-3 py-2 text-sm bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg focus:outline-none focus:border-[#141413] dark:focus:border-[#F4F4F0]"
                >
                  {CALCULATOR_PRESETS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} (${p.baseMsrp})
                    </option>
                  ))}
                  <option value="custom">Custom Device...</option>
                </select>
              </label>

              <label className="block text-xs font-medium text-[#141413] dark:text-[#F4F4F0]">
                Category
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as GadgetCategory)}
                  className="mt-1.5 w-full px-3 py-2 text-sm bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg focus:outline-none focus:border-[#141413] dark:focus:border-[#F4F4F0]"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="sm:col-span-2 block text-xs font-medium text-[#141413] dark:text-[#F4F4F0]">
                Device Name
                <input
                  type="text"
                  value={deviceName}
                  onChange={(e) => {
                    setDeviceName(e.target.value);
                    setSelectedPresetId('custom');
                  }}
                  maxLength={100}
                  className="mt-1.5 w-full px-3 py-2 text-sm bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg focus:outline-none focus:border-[#141413] dark:focus:border-[#F4F4F0]"
                />
              </label>

              <label className="block text-xs font-medium text-[#141413] dark:text-[#F4F4F0]">
                Original MSRP ($)
                <input
                  type="number"
                  min={20}
                  max={250000}
                  value={baseMsrp}
                  onChange={(e) => setBaseMsrp(Number(e.target.value))}
                  className="mt-1.5 w-full px-3 py-2 text-sm font-mono tabular-nums bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg focus:outline-none focus:border-[#141413] dark:focus:border-[#F4F4F0]"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
              <label className="block text-xs font-medium text-[#141413] dark:text-[#F4F4F0]">
                <div className="flex justify-between">
                  <span>Device Age</span>
                  <span className="font-mono text-[#D94E28] tabular-nums">
                    {ageYears} {ageYears === 1 ? 'year' : 'years'}
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={6}
                  step={1}
                  value={ageYears}
                  onChange={(e) => setAgeYears(Number(e.target.value))}
                  className="mt-2 w-full accent-[#D94E28]"
                />
              </label>

              <label className="block text-xs font-medium text-[#141413] dark:text-[#F4F4F0]">
                <div className="flex justify-between">
                  <span>Battery Health</span>
                  <span className="font-mono text-[#D94E28] tabular-nums">{batteryHealth}%</span>
                </div>
                <input
                  type="range"
                  min={50}
                  max={100}
                  step={1}
                  value={batteryHealth}
                  onChange={(e) => setBatteryHealth(Number(e.target.value))}
                  className="mt-2 w-full accent-[#D94E28]"
                />
              </label>
            </div>
          </div>

          <div className="pt-5 border-t border-[#F0F0EC] dark:border-[#262623] space-y-4">
            <h2 className="font-display text-base font-semibold text-[#141413] dark:text-[#F4F4F0] flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-[#D94E28]" />
              <span>2. Cosmetic Wear, Cracks &amp; Defects</span>
            </h2>

            {/* Screen Scratches */}
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-[#141413] dark:text-[#F4F4F0]">
                Display / Glass Scratches
              </p>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'none', label: 'Flawless' },
                    { id: 'light', label: 'Light Scratches' },
                    { id: 'deep', label: 'Deep Scratches' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setScreenScratches(opt.id)}
                    className={`px-3 py-2 text-xs font-medium rounded-lg border transition-colors ${
                      screenScratches === opt.id
                        ? 'bg-[#141413] dark:bg-[#F4F4F0] text-white dark:text-[#141413] border-[#141413] dark:border-[#F4F4F0]'
                        : 'bg-[#F7F7F5] dark:bg-[#232320] text-[#686763] dark:text-[#A1A19B] border-[#E4E4E0] dark:border-[#2A2A27]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Body Scratches */}
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-[#141413] dark:text-[#F4F4F0]">
                Chassis / Frame Wear
              </p>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'none', label: 'Clean Frame' },
                    { id: 'light', label: 'Light Scuffs' },
                    { id: 'deep', label: 'Dents / Gouges' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setBodyScratches(opt.id)}
                    className={`px-3 py-2 text-xs font-medium rounded-lg border transition-colors ${
                      bodyScratches === opt.id
                        ? 'bg-[#141413] dark:bg-[#F4F4F0] text-white dark:text-[#141413] border-[#141413] dark:border-[#F4F4F0]'
                        : 'bg-[#F7F7F5] dark:bg-[#232320] text-[#686763] dark:text-[#A1A19B] border-[#E4E4E0] dark:border-[#2A2A27]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Glass Cracks */}
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-[#141413] dark:text-[#F4F4F0]">
                Cracks (Screen, Back Glass, or Lens Element)
              </p>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'none', label: 'No Cracks' },
                    { id: 'hairline', label: 'Hairline Crack' },
                    { id: 'shattered', label: 'Shattered' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setGlassCracks(opt.id)}
                    className={`px-3 py-2 text-xs font-medium rounded-lg border transition-colors ${
                      glassCracks === opt.id
                        ? 'bg-[#D94E28] text-white border-[#D94E28]'
                        : 'bg-[#F7F7F5] dark:bg-[#232320] text-[#686763] dark:text-[#A1A19B] border-[#E4E4E0] dark:border-[#2A2A27]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Functional Defects Checklist */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2">
              <label className="flex items-center justify-between p-3 rounded-lg bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] text-xs cursor-pointer">
                <span className="text-[#141413] dark:text-[#F4F4F0]">
                  Dead pixels / OLED burn-in
                </span>
                <input
                  type="checkbox"
                  checked={deadPixelsOrBurn}
                  onChange={(e) => setDeadPixelsOrBurn(e.target.checked)}
                  className="accent-[#D94E28] w-4 h-4"
                />
              </label>

              <label className="flex items-center justify-between p-3 rounded-lg bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] text-xs cursor-pointer">
                <span className="text-[#141413] dark:text-[#F4F4F0]">
                  USB-C port / button / dial defect
                </span>
                <input
                  type="checkbox"
                  checked={portOrButtonDefect}
                  onChange={(e) => setPortOrButtonDefect(e.target.checked)}
                  className="accent-[#D94E28] w-4 h-4"
                />
              </label>

              <label className="flex items-center justify-between p-3 rounded-lg bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] text-xs cursor-pointer">
                <span className="text-[#141413] dark:text-[#F4F4F0]">
                  Speaker / driver / mic fault
                </span>
                <input
                  type="checkbox"
                  checked={speakerOrMicFault}
                  onChange={(e) => setSpeakerOrMicFault(e.target.checked)}
                  className="accent-[#D94E28] w-4 h-4"
                />
              </label>

              <label className="flex items-center justify-between p-3 rounded-lg bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] text-xs cursor-pointer">
                <span className="text-[#141413] dark:text-[#F4F4F0]">
                  Liquid exposure / corrosion
                </span>
                <input
                  type="checkbox"
                  checked={liquidExposure}
                  onChange={(e) => setLiquidExposure(e.target.checked)}
                  className="accent-[#D94E28] w-4 h-4"
                />
              </label>

              <label className="sm:col-span-2 flex items-center justify-between p-3 rounded-lg bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] text-xs cursor-pointer">
                <span className="text-[#141413] dark:text-[#F4F4F0]">
                  Missing original box, calibration card &amp; OEM cables
                </span>
                <input
                  type="checkbox"
                  checked={missingBoxAndCables}
                  onChange={(e) => setMissingBoxAndCables(e.target.checked)}
                  className="accent-[#D94E28] w-4 h-4"
                />
              </label>
            </div>
          </div>
        </div>

        {/* Right: Valuation Output & Breakdown */}
        <div className="lg:col-span-5 bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl p-5 sm:p-6 space-y-5 lg:sticky lg:top-24">
          <div className="space-y-1">
            <p className="text-xs font-medium text-[#686763] dark:text-[#A1A19B]">
              Estimated Fair Market Value
            </p>
            <div className="flex items-baseline justify-between gap-3">
              <p className="font-mono text-3xl sm:text-4xl font-bold text-[#141413] dark:text-[#F4F4F0] tabular-nums">
                ${valuation.fairMarketValue.toLocaleString()}
              </p>
              <span className="text-xs font-medium text-[#D94E28]">
                {valuation.recommendedCondition}
              </span>
            </div>
          </div>

          <div className="bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg p-4 space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#686763] dark:text-[#A1A19B]">
                Shapes Devices Instant Payout (after 10% calibration fee)
              </span>
              <span className="font-mono font-bold text-base text-[#D94E28] tabular-nums">
                ${valuation.instantTradeInQuote.toLocaleString()}
              </span>
            </div>
          </div>

          <div className="space-y-2.5 text-xs border-t border-[#F0F0EC] dark:border-[#262623] pt-4">
            <div className="flex justify-between text-[#686763] dark:text-[#A1A19B]">
              <span>Original Retail MSRP</span>
              <span className="font-mono tabular-nums">${valuation.safeMsrp.toLocaleString()}</span>
            </div>
            <div className="flex justify-between text-[#141413] dark:text-[#F4F4F0] font-medium">
              <span>Age-Adjusted Baseline ({ageYears}y)</span>
              <span className="font-mono tabular-nums">
                ${valuation.baselineValue.toLocaleString()}
              </span>
            </div>

            {valuation.deductions.length === 0 ? (
              <div className="flex items-center gap-1.5 text-[#0F766E] dark:text-emerald-400 pt-1">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Zero defect deductions applied</span>
              </div>
            ) : (
              <ul className="space-y-1.5 pt-2 border-t border-dashed border-[#E4E4E0] dark:border-[#2A2A27]">
                {valuation.deductions.map((d) => (
                  <li key={d.label} className="flex justify-between text-[#D94E28]">
                    <span>{d.label}</span>
                    <span className="font-mono tabular-nums">-${d.amount.toLocaleString()}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <button
            type="button"
            onClick={handleSendToShapes}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-medium bg-[#D94E28] text-white rounded-lg hover:bg-[#BF411F] transition-colors"
          >
            <span>Submit Calculated Device to Shapes Devices</span>
            <ArrowRight className="w-4 h-4" />
          </button>

          <p className="text-[11px] text-[#686763] dark:text-[#A1A19B] leading-relaxed">
            Final relist price and payout are confirmed by a Shapes Devices technician upon physical or
            video bench inspection.
          </p>
        </div>
      </div>
    </div>
  );
}
