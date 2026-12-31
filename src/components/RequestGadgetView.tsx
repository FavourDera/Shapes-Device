import { useEffect, useMemo, useState } from 'react';
import {
  BadgeCheck,
  CheckCircle2,
  Clock,
  MapPin,
  Plus,
  Send,
  ShieldCheck,
  Sparkles,
  Store,
  X,
} from 'lucide-react';
import type {
  ActiveView,
  CurrencyCode,
  GadgetOffer,
  GadgetRequest,
  MerchantStore,
} from '../types/marketplace';

interface RequestGadgetViewProps {
  requests: GadgetRequest[];
  localOffers: GadgetOffer[];
  merchants: MerchantStore[];
  ownedMerchants: MerchantStore[];
  isSignedIn: boolean;
  isMerchantActive: boolean;
  currentUid: string | null;
  defaultCity: string;
  busyAction: string | null;
  onSubmitRequest: (input: {
    modelTitle: string;
    category: string;
    storage: string;
    condition: string;
    budget: number;
    currency: CurrencyCode;
    deliveryCity: string;
    notes?: string;
  }) => Promise<string | null>;
  onSubscribeOffers: (requestId: string, cb: (offers: GadgetOffer[]) => void) => () => void;
  onSubmitOffer: (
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
  onAcceptOffer: (req: GadgetRequest, offer: GadgetOffer) => Promise<boolean>;
  onOpenMerchantStore: (merchantId: string) => void;
  onRequireSignIn: (reason: string) => void;
  onNavigate: (view: ActiveView) => void;
}

const REQUEST_CATEGORIES = [
  'iPhones',
  'Androids',
  'MacBooks',
  'Windows',
  'Cameras',
  'Electronics',
  'Audio',
  'Wearables',
  'Accessories',
];

const REQUEST_CONDITIONS = ['Brand New', 'Excellent', 'Good', 'Fair'];

function formatMoney(amount: number, currency: CurrencyCode): string {
  return currency === 'NGN'
    ? `₦${Math.round(amount).toLocaleString()}`
    : `$${Math.round(amount).toLocaleString()}`;
}

export function RequestGadgetView({
  requests,
  localOffers,
  merchants,
  ownedMerchants,
  isSignedIn,
  isMerchantActive,
  currentUid,
  defaultCity,
  busyAction,
  onSubmitRequest,
  onSubscribeOffers,
  onSubmitOffer,
  onAcceptOffer,
  onOpenMerchantStore,
  onRequireSignIn,
  onNavigate,
}: RequestGadgetViewProps) {
  const [filter, setFilter] = useState<'all' | 'open' | 'accepted' | 'mine'>('all');
  const [formOpen, setFormOpen] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(requests[0]?.id || null);
  const [liveOffersMap, setLiveOffersMap] = useState<Record<string, GadgetOffer[]>>({});

  // Request Form State
  const [modelTitle, setModelTitle] = useState('');
  const [category, setCategory] = useState('iPhones');
  const [storage, setStorage] = useState('256GB');
  const [condition, setCondition] = useState('Excellent');
  const [currency, setCurrency] = useState<CurrencyCode>('NGN');
  const [budget, setBudget] = useState('850000');
  const [deliveryCity, setDeliveryCity] = useState(defaultCity || 'Nsukka');
  const [notes, setNotes] = useState('');

  // Merchant Offer Composer State
  const [offerFormReqId, setOfferFormReqId] = useState<string | null>(null);
  const [offerPrice, setOfferPrice] = useState('');
  const [offerCondition, setOfferCondition] = useState('Excellent');
  const [offerEta, setOfferEta] = useState('48 hrs nationwide');
  const [offerWarranty, setOfferWarranty] = useState('12-Month Warranty');
  const [offerMsg, setOfferMsg] = useState('');

  const activeMerchantStore = ownedMerchants[0] || merchants[0] || null;

  useEffect(() => {
    if (!expandedId) return;
    return onSubscribeOffers(expandedId, (offers) => {
      setLiveOffersMap((prev) => ({ ...prev, [expandedId]: offers }));
    });
  }, [expandedId, onSubscribeOffers]);

  const filteredRequests = useMemo(() => {
    return requests.filter((r) => {
      if (filter === 'open') return r.status === 'open';
      if (filter === 'accepted') return r.status === 'offer_accepted';
      if (filter === 'mine') return Boolean(currentUid && r.customerUid === currentUid);
      return true;
    });
  }, [requests, filter, currentUid]);

  const handleSubmitRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSignedIn) {
      onRequireSignIn('Sign in to post a gadget request to verified merchants.');
      return;
    }
    const reqId = await onSubmitRequest({
      modelTitle,
      category,
      storage,
      condition,
      budget: Number(budget),
      currency,
      deliveryCity,
      notes,
    });
    if (reqId) {
      setModelTitle('');
      setNotes('');
      setFormOpen(false);
      setExpandedId(reqId);
    }
  };

  const handleOpenOfferForm = (req: GadgetRequest) => {
    if (!isSignedIn) {
      onRequireSignIn('Sign in with your verified merchant account to send offers.');
      return;
    }
    setOfferFormReqId(offerFormReqId === req.id ? null : req.id);
    setOfferPrice(String(Math.round(req.budget * 0.98)));
    setOfferCondition(req.condition);
    setOfferEta(`48 hrs to ${req.deliveryCity}`);
    setOfferMsg('');
  };

  const handleSendOffer = async (e: React.FormEvent, req: GadgetRequest) => {
    e.preventDefault();
    if (!activeMerchantStore) return;
    const ok = await onSubmitOffer(req, {
      merchant: activeMerchantStore,
      price: Number(offerPrice),
      currency: req.currency,
      condition: offerCondition,
      deliveryEta: offerEta,
      warrantyNote: offerWarranty,
      message: offerMsg,
    });
    if (ok) {
      setOfferFormReqId(null);
      setExpandedId(req.id);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="border-b border-[#E4E4E0] dark:border-[#2A2A27] pb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#141413] dark:text-[#F4F4F0]">
            Request a Gadget
          </h1>
          <span className="font-mono text-xs text-[#686763] dark:text-[#A1A19B] tabular-nums">
            {requests.filter((r) => r.status === 'open').length} open
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate('ai')}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg hover:border-[#D94E28] text-[#141413] dark:text-[#F4F4F0] whitespace-nowrap"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#D94E28]" />
            <span>Ask AI</span>
          </button>
          <button
            type="button"
            onClick={() => {
              if (!isSignedIn) {
                onRequireSignIn('Sign in to post a gadget request.');
                return;
              }
              setFormOpen((v) => !v);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#D94E28] text-white rounded-lg hover:bg-[#BF411F] whitespace-nowrap"
          >
            {formOpen ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
            <span>{formOpen ? 'Close' : 'New Request'}</span>
          </button>
        </div>
      </div>

      {/* Submit Request Form */}
      {formOpen && (
        <form
          onSubmit={handleSubmitRequest}
          className="bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl p-5 sm:p-6 space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <label className="block text-xs font-medium text-[#141413] dark:text-[#F4F4F0] sm:col-span-2">
              Model
              <input
                type="text"
                required
                value={modelTitle}
                onChange={(e) => setModelTitle(e.target.value)}
                placeholder="iPhone 15 Pro"
                className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg focus:outline-none focus:border-[#141413] dark:focus:border-[#F4F4F0]"
              />
            </label>

            <label className="block text-xs font-medium text-[#141413] dark:text-[#F4F4F0]">
              Category
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
              >
                {REQUEST_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-xs font-medium text-[#141413] dark:text-[#F4F4F0]">
              Storage / Spec
              <input
                type="text"
                required
                value={storage}
                onChange={(e) => setStorage(e.target.value)}
                placeholder="256GB"
                className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <label className="block text-xs font-medium text-[#141413] dark:text-[#F4F4F0]">
              Condition
              <select
                value={condition}
                onChange={(e) => setCondition(e.target.value)}
                className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
              >
                {REQUEST_CONDITIONS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-xs font-medium text-[#141413] dark:text-[#F4F4F0]">
              Budget
              <div className="mt-1 flex items-center gap-1.5">
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                  aria-label="Currency"
                  className="px-2 py-2 text-sm font-mono bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
                >
                  <option value="NGN">₦</option>
                  <option value="USD">$</option>
                </select>
                <input
                  type="number"
                  required
                  min={1}
                  value={budget}
                  onChange={(e) => setBudget(e.target.value)}
                  className="flex-1 min-w-0 px-3 py-2 text-sm font-mono tabular-nums bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
                />
              </div>
            </label>

            <label className="block text-xs font-medium text-[#141413] dark:text-[#F4F4F0]">
              Delivery City
              <input
                type="text"
                required
                value={deliveryCity}
                onChange={(e) => setDeliveryCity(e.target.value)}
                placeholder="Nsukka"
                className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
              />
            </label>

            <label className="block text-xs font-medium text-[#141413] dark:text-[#F4F4F0]">
              Notes (optional)
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Color, battery %, SIM..."
                className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
              />
            </label>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={busyAction === 'gadgetRequest'}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold bg-[#141413] dark:bg-[#F4F4F0] text-white dark:text-[#141413] rounded-lg hover:opacity-90 disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{busyAction === 'gadgetRequest' ? 'Posting...' : 'Post Request to Merchants'}</span>
            </button>
          </div>
        </form>
      )}

      {/* Filter Bar */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
        {(
          [
            { id: 'all', label: `All (${requests.length})` },
            { id: 'open', label: `Open (${requests.filter((r) => r.status === 'open').length})` },
            {
              id: 'accepted',
              label: `Matched (${requests.filter((r) => r.status === 'offer_accepted').length})`,
            },
            ...(isSignedIn ? [{ id: 'mine', label: 'My Requests' }] : []),
          ] as { id: typeof filter; label: string }[]
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors ${
              filter === tab.id
                ? 'bg-[#141413] dark:bg-[#F4F4F0] text-white dark:text-[#141413]'
                : 'bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] text-[#686763] dark:text-[#A1A19B] hover:text-[#141413] dark:hover:text-[#F4F4F0]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Request Cards */}
      <div className="space-y-4">
        {filteredRequests.length === 0 ? (
          <div className="bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl p-10 text-center text-sm text-[#686763] dark:text-[#A1A19B]">
            No gadget requests found.
          </div>
        ) : (
          filteredRequests.map((req) => {
            const offers =
              liveOffersMap[req.id] || localOffers.filter((o) => o.requestId === req.id);
            const isExpanded = expandedId === req.id;
            const lowestOffer =
              offers.length > 0
                ? offers.reduce((min, o) => (o.price < min.price ? o : min), offers[0])
                : null;

            return (
              <article
                key={req.id}
                className="bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl overflow-hidden"
              >
                <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-display text-lg font-bold text-[#141413] dark:text-[#F4F4F0]">
                        {req.modelTitle}
                      </h2>
                      <span className="font-mono text-xs text-[#D94E28] font-semibold">
                        {req.storage}
                      </span>
                      <span className="text-xs text-[#686763] dark:text-[#A1A19B]">
                        · {req.condition}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#686763] dark:text-[#A1A19B]">
                      <span>{req.category}</span>
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-[#D94E28]" />
                        {req.deliveryCity}
                      </span>
                      <span>By {req.customerName}</span>
                      <span className="font-mono text-[#141413] dark:text-[#F4F4F0] font-semibold tabular-nums">
                        Budget {formatMoney(req.budget, req.currency)}
                      </span>
                      {req.status === 'offer_accepted' && (
                        <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-medium">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Offer Accepted
                        </span>
                      )}
                    </div>
                    {req.notes && (
                      <p className="text-xs text-[#686763] dark:text-[#A1A19B] pt-0.5">
                        {req.notes}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {isMerchantActive && req.status === 'open' && (
                      <button
                        type="button"
                        onClick={() => handleOpenOfferForm(req)}
                        className="px-3 py-1.5 text-xs font-semibold bg-[#D94E28] text-white rounded-lg hover:bg-[#BF411F]"
                      >
                        Send Offer
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setExpandedId(isExpanded ? null : req.id)}
                      className="px-3.5 py-1.5 text-xs font-medium bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg text-[#141413] dark:text-[#F4F4F0]"
                    >
                      {isExpanded
                        ? 'Hide Offers'
                        : `Compare Offers (${offers.length || req.offersCount})`}
                    </button>
                  </div>
                </div>

                {/* Merchant Inline Offer Form */}
                {offerFormReqId === req.id && activeMerchantStore && (
                  <form
                    onSubmit={(e) => void handleSendOffer(e, req)}
                    className="px-5 py-4 bg-[#FAF9F6] dark:bg-[#141413] border-t border-[#E4E4E0] dark:border-[#2A2A27] space-y-3"
                  >
                    <div className="flex items-center gap-2 text-xs font-semibold text-[#141413] dark:text-[#F4F4F0]">
                      <Store className="w-3.5 h-3.5 text-[#D94E28]" />
                      <span>Offer from {activeMerchantStore.storeName}</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                      <input
                        type="number"
                        required
                        min={1}
                        value={offerPrice}
                        onChange={(e) => setOfferPrice(e.target.value)}
                        placeholder={`Price (${req.currency})`}
                        className="px-3 py-2 text-xs font-mono tabular-nums bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
                      />
                      <input
                        type="text"
                        required
                        value={offerCondition}
                        onChange={(e) => setOfferCondition(e.target.value)}
                        placeholder="Condition / Battery %"
                        className="px-3 py-2 text-xs bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
                      />
                      <input
                        type="text"
                        required
                        value={offerEta}
                        onChange={(e) => setOfferEta(e.target.value)}
                        placeholder="Delivery ETA"
                        className="px-3 py-2 text-xs bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
                      />
                      <input
                        type="text"
                        value={offerWarranty}
                        onChange={(e) => setOfferWarranty(e.target.value)}
                        placeholder="Warranty"
                        className="px-3 py-2 text-xs bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        required
                        value={offerMsg}
                        onChange={(e) => setOfferMsg(e.target.value)}
                        placeholder="Color, serial/IMEI note, pickup/shipping details..."
                        className="flex-1 px-3 py-2 text-xs bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
                      />
                      <button
                        type="submit"
                        disabled={busyAction === `goffer_${req.id}`}
                        className="px-4 py-2 text-xs font-semibold bg-[#D94E28] text-white rounded-lg hover:bg-[#BF411F]"
                      >
                        Submit
                      </button>
                    </div>
                  </form>
                )}

                {/* Side-by-Side Offer Comparison */}
                {isExpanded && (
                  <div className="px-5 py-4 border-t border-[#F0F0EC] dark:border-[#262623] bg-[#F7F7F5]/60 dark:bg-[#141413]/60 space-y-3">
                    {offers.length === 0 ? (
                      <p className="text-xs text-[#686763] dark:text-[#A1A19B] py-2">
                        Awaiting merchant offers.
                      </p>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                        {offers.map((offer) => {
                          const isBestPrice = lowestOffer?.id === offer.id && offers.length > 1;
                          const isAccepted = offer.status === 'accepted' || req.acceptedOfferId === offer.id;
                          return (
                            <div
                              key={offer.id}
                              className={`p-4 rounded-xl bg-white dark:bg-[#191918] border flex flex-col justify-between gap-3 ${
                                isAccepted
                                  ? 'border-emerald-500/70'
                                  : isBestPrice
                                    ? 'border-[#D94E28]/60'
                                    : 'border-[#E4E4E0] dark:border-[#2A2A27]'
                              }`}
                            >
                              <div className="space-y-2">
                                <div className="flex items-start justify-between gap-2">
                                  <button
                                    type="button"
                                    onClick={() => onOpenMerchantStore(offer.merchantId)}
                                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#141413] dark:text-[#F4F4F0] hover:text-[#D94E28] text-left"
                                  >
                                    <span>{offer.merchantName}</span>
                                    <BadgeCheck className="w-3.5 h-3.5 text-[#D94E28] shrink-0" />
                                  </button>
                                  <span className="font-mono text-sm font-bold text-[#141413] dark:text-[#F4F4F0] tabular-nums shrink-0">
                                    {formatMoney(offer.price, offer.currency)}
                                  </span>
                                </div>

                                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#686763] dark:text-[#A1A19B]">
                                  <span className="inline-flex items-center gap-1">
                                    <MapPin className="w-3 h-3" />
                                    {offer.merchantCity}
                                  </span>
                                  <span className="inline-flex items-center gap-1">
                                    <Clock className="w-3 h-3" />
                                    {offer.deliveryEta}
                                  </span>
                                  {offer.warrantyNote && (
                                    <span className="inline-flex items-center gap-1">
                                      <ShieldCheck className="w-3 h-3 text-[#D94E28]" />
                                      {offer.warrantyNote}
                                    </span>
                                  )}
                                </div>

                                <p className="text-[11px] font-medium text-[#141413] dark:text-[#F4F4F0]">
                                  {offer.condition}
                                  {isBestPrice && (
                                    <span className="ml-2 text-[#D94E28]">· Lowest Price</span>
                                  )}
                                </p>
                                <p className="text-xs text-[#686763] dark:text-[#A1A19B] leading-relaxed">
                                  {offer.message}
                                </p>
                              </div>

                              <div className="pt-2 border-t border-[#F0F0EC] dark:border-[#262623] flex items-center justify-between gap-2">
                                <button
                                  type="button"
                                  onClick={() => onOpenMerchantStore(offer.merchantId)}
                                  className="text-xs font-medium text-[#686763] dark:text-[#A1A19B] hover:text-[#141413] dark:hover:text-[#F4F4F0]"
                                >
                                  View Store
                                </button>
                                {isAccepted ? (
                                  <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                                    Accepted
                                  </span>
                                ) : req.status === 'open' ? (
                                  <button
                                    type="button"
                                    disabled={busyAction === `accept_${offer.id}`}
                                    onClick={() => void onAcceptOffer(req, offer)}
                                    className="px-3 py-1.5 text-xs font-semibold bg-[#141413] dark:bg-[#F4F4F0] text-white dark:text-[#141413] rounded-lg hover:opacity-90"
                                  >
                                    Choose Offer
                                  </button>
                                ) : null}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </article>
            );
          })
        )}
      </div>
    </div>
  );
}
