import { useEffect, useState } from 'react';
import { Calculator, Check, Lock, MessageSquare, Send, ShieldCheck } from 'lucide-react';
import {
  CATEGORIES,
  CONDITIONS,
  FIELD_LIMITS,
  type GadgetCategory,
  type GadgetCondition,
  type MerchantStore,
  type SellMessage,
  type SellPrefill,
  type SellRequest,
} from '../types/marketplace';
import { STUDIO_MEDIA_PRESETS } from '../data/catalogSeeds';

interface SellViaStoreViewProps {
  merchants: MerchantStore[];
  selectedMerchantId: string;
  sellPrefill?: SellPrefill | null;
  customerRequests: SellRequest[];
  isSignedIn: boolean;
  busyAction: string | null;
  onSignIn: () => void;
  onSubmitRequest: (input: {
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
  onGoToFeed: () => void;
  onGoToCalculator?: () => void;
  embedded?: boolean;
  hideHeaderBanner?: boolean;
  lockedMerchantId?: string;
  sectionTitle?: string;
  sectionSubtitle?: string;
}

const STATUS_LABELS: Record<SellRequest['status'], string> = {
  submitted: 'Submitted to Shapes Devices',
  reviewing: 'Lab reviewing',
  offer_sent: 'Quote received',
  accepted: 'Quote accepted — awaiting relist',
  relisted: 'Relisted live on Shapes',
  declined: 'Closed / declined',
};

export function SellViaStoreView({
  merchants,
  selectedMerchantId,
  sellPrefill,
  customerRequests,
  isSignedIn,
  busyAction,
  onSignIn,
  onSubmitRequest,
  onSubscribeMessages,
  onSendMessage,
  onRespondOffer,
  onGoToFeed,
  onGoToCalculator,
  embedded = false,
  hideHeaderBanner = false,
  lockedMerchantId,
  sectionTitle,
  sectionSubtitle,
}: SellViaStoreViewProps) {
  const [merchantId, setMerchantId] = useState(
    lockedMerchantId || selectedMerchantId || merchants[0]?.id || '',
  );
  const [gadgetTitle, setGadgetTitle] = useState('');
  const [category, setCategory] = useState<GadgetCategory>('Audio');
  const [condition, setCondition] = useState<GadgetCondition>('Mint Open-Box');
  const [askingPrice, setAskingPrice] = useState('450');
  const [description, setDescription] = useState('');
  const [referenceImageUrl, setReferenceImageUrl] = useState<string>(
    STUDIO_MEDIA_PRESETS[1].url,
  );

  const [activeRequestId, setActiveRequestId] = useState<string | null>(null);
  const [messages, setMessages] = useState<SellMessage[]>([]);
  const [chatInput, setChatInput] = useState('');

  useEffect(() => {
    if (lockedMerchantId) {
      setMerchantId(lockedMerchantId);
    } else if (selectedMerchantId) {
      setMerchantId(selectedMerchantId);
    } else if (!merchantId && merchants[0]?.id) {
      setMerchantId(merchants[0].id);
    }
  }, [lockedMerchantId, selectedMerchantId, merchantId, merchants]);

  useEffect(() => {
    if (!sellPrefill) return;
    setGadgetTitle(sellPrefill.gadgetTitle);
    setCategory(sellPrefill.category);
    setCondition(sellPrefill.condition);
    setAskingPrice(String(sellPrefill.askingPrice));
    setDescription(sellPrefill.description);
  }, [sellPrefill]);

  useEffect(() => {
    if (!activeRequestId && customerRequests.length > 0) {
      setActiveRequestId(customerRequests[0].id);
    }
  }, [activeRequestId, customerRequests]);

  useEffect(() => {
    if (!activeRequestId || !isSignedIn) {
      setMessages([]);
      return;
    }
    return onSubscribeMessages(activeRequestId, setMessages);
  }, [activeRequestId, isSignedIn, onSubscribeMessages]);

  const activeRequest =
    customerRequests.find((r) => r.id === activeRequestId) || null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const merchant = merchants.find((m) => m.id === merchantId) || merchants[0];
    if (!merchant) return;
    const createdId = await onSubmitRequest({
      merchant,
      gadgetTitle,
      category,
      condition,
      askingPrice: Number(askingPrice),
      description,
      referenceImageUrl,
    });
    if (createdId) {
      setGadgetTitle('');
      setDescription('');
      setActiveRequestId(createdId);
    }
  };

  const handleChatSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRequest || !chatInput.trim()) return;
    await onSendMessage(activeRequest.id, chatInput, 'customer');
    setChatInput('');
  };

  const targetMerchant =
    merchants.find((m) => m.id === (lockedMerchantId || merchantId)) || merchants[0];

  const scopedRequests = lockedMerchantId
    ? customerRequests.filter((r) => r.merchantId === lockedMerchantId)
    : customerRequests;

  return (
    <div className={embedded ? 'space-y-5' : 'space-y-8'}>
      {/* Explicit Role Access Notice */}
      {!hideHeaderBanner && (
        <div className="bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="flex items-center gap-2 text-xs font-medium text-[#D94E28]">
              <Lock className="w-3.5 h-3.5" />
              <span>
                {targetMerchant?.storeName || 'Shapes Devices'} Consignment · Store-Mediated
                Relisting
              </span>
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#141413] dark:text-[#F4F4F0]">
              {sectionTitle ||
                `Sell or swap your gadget via ${targetMerchant?.storeName || 'Shapes Devices'}`}
            </h2>
            <p className="text-sm text-[#686763] dark:text-[#A1A19B] leading-relaxed">
              {sectionSubtitle ||
                `Submit your gadget specs below—${targetMerchant?.storeName || 'the store'} inspects, agrees on a price with you in direct chat, and relists it under verified protection.`}
            </p>
          </div>
          <div className="flex flex-col sm:flex-row md:flex-col items-stretch sm:items-center md:items-end gap-2 shrink-0">
            <div className="flex items-center gap-2 text-xs text-[#686763] dark:text-[#A1A19B] bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg px-4 py-2.5">
              <ShieldCheck className="w-4 h-4 text-[#141413] dark:text-[#F4F4F0]" />
              <span>Flat {targetMerchant?.commissionRate ?? 10}% calibration fee</span>
            </div>
            {onGoToCalculator && (
              <button
                type="button"
                onClick={onGoToCalculator}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-[#F7F7F5] dark:bg-[#232320] text-[#141413] dark:text-[#F4F4F0] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg hover:border-[#D94E28] whitespace-nowrap"
              >
                <Calculator className="w-3.5 h-3.5 text-[#D94E28]" />
                <span>Estimate with Price Calculator</span>
              </button>
            )}
          </div>
        </div>
      )}

      <div
        className={`grid grid-cols-1 ${
          embedded ? 'xl:grid-cols-12 gap-5' : 'lg:grid-cols-12 gap-6 sm:gap-8'
        } items-start`}
      >
        {/* Left: Submit Gadget Form */}
        <form
          onSubmit={handleSubmit}
          className={`${
            embedded ? 'xl:col-span-6 p-4 sm:p-5' : 'lg:col-span-6 p-5 sm:p-6'
          } bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl space-y-4`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-base sm:text-lg font-semibold text-[#141413] dark:text-[#F4F4F0]">
              Submit Device to {targetMerchant?.storeName || 'Store'}
            </h3>
            {hideHeaderBanner && onGoToCalculator && (
              <button
                type="button"
                onClick={onGoToCalculator}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#D94E28] hover:underline whitespace-nowrap"
              >
                <Calculator className="w-3.5 h-3.5" />
                <span>Calculator</span>
              </button>
            )}
          </div>

          {!lockedMerchantId ? (
            <label className="block text-xs font-medium text-[#141413] dark:text-[#F4F4F0]">
              Receiving Store Desk
              <select
                value={merchantId}
                onChange={(e) => setMerchantId(e.target.value)}
                className="mt-1.5 w-full px-3 py-2 text-sm bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg text-[#141413] dark:text-[#F4F4F0] focus:outline-none focus:border-[#141413] dark:focus:border-[#F4F4F0]"
              >
                {merchants.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.storeName} ({m.city} · {m.commissionRate}% flat fee)
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] text-xs">
              <span className="text-[#686763] dark:text-[#A1A19B]">Receiving Store</span>
              <span className="font-semibold text-[#141413] dark:text-[#F4F4F0]">
                {targetMerchant?.storeName} · {targetMerchant?.commissionRate ?? 10}% fee
              </span>
            </div>
          )}

          <label className="block text-xs font-medium text-[#141413] dark:text-[#F4F4F0]">
            Gadget Model &amp; Name
            <input
              type="text"
              required
              minLength={FIELD_LIMITS.titleMin}
              maxLength={FIELD_LIMITS.titleMax}
              value={gadgetTitle}
              onChange={(e) => setGadgetTitle(e.target.value)}
              placeholder="e.g., Sony WH-1000XM5 Midnight or Fujifilm X100V"
              className="mt-1.5 w-full px-3 py-2 text-sm bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg text-[#141413] dark:text-[#F4F4F0] focus:outline-none focus:border-[#141413] dark:focus:border-[#F4F4F0]"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="block text-xs font-medium text-[#141413] dark:text-[#F4F4F0]">
              Category
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as GadgetCategory)}
                className="mt-1.5 w-full px-3 py-2 text-sm bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg text-[#141413] dark:text-[#F4F4F0] focus:outline-none focus:border-[#141413] dark:focus:border-[#F4F4F0]"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-xs font-medium text-[#141413] dark:text-[#F4F4F0]">
              Condition
              <select
                value={condition}
                onChange={(e) => setCondition(e.target.value as GadgetCondition)}
                className="mt-1.5 w-full px-3 py-2 text-sm bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg text-[#141413] dark:text-[#F4F4F0] focus:outline-none focus:border-[#141413] dark:focus:border-[#F4F4F0]"
              >
                {CONDITIONS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-xs font-medium text-[#141413] dark:text-[#F4F4F0]">
              Asking Price ($)
              <input
                type="number"
                required
                min={1}
                max={FIELD_LIMITS.maxPrice}
                value={askingPrice}
                onChange={(e) => setAskingPrice(e.target.value)}
                className="mt-1.5 w-full px-3 py-2 text-sm font-mono tabular-nums bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg text-[#141413] dark:text-[#F4F4F0] focus:outline-none focus:border-[#141413] dark:focus:border-[#F4F4F0]"
              />
            </label>
          </div>

          <label className="block text-xs font-medium text-[#141413] dark:text-[#F4F4F0]">
            Reference Photo Preset
            <select
              value={referenceImageUrl}
              onChange={(e) => setReferenceImageUrl(e.target.value)}
              className="mt-1.5 w-full px-3 py-2 text-sm bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg text-[#141413] dark:text-[#F4F4F0] focus:outline-none focus:border-[#141413] dark:focus:border-[#F4F4F0]"
            >
              {STUDIO_MEDIA_PRESETS.map((p) => (
                <option key={p.url} value={p.url}>
                  {p.label}
                </option>
              ))}
            </select>
          </label>

          <label className="block text-xs font-medium text-[#141413] dark:text-[#F4F4F0]">
            Condition Notes, Accessories &amp; Serial Details
            <textarea
              required
              rows={4}
              minLength={FIELD_LIMITS.descriptionMin}
              maxLength={FIELD_LIMITS.descriptionMax}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe purchase year, battery cycles, original box, cables, or cosmetic wear so the merchant can appraise and relist accurately."
              className="mt-1.5 w-full px-3 py-2 text-sm bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg text-[#141413] dark:text-[#F4F4F0] focus:outline-none focus:border-[#141413] dark:focus:border-[#F4F4F0]"
            />
          </label>

          {!isSignedIn ? (
            <button
              type="button"
              onClick={onSignIn}
              className="w-full py-2.5 px-4 text-sm font-medium bg-[#141413] dark:bg-[#F4F4F0] text-white dark:text-[#141413] rounded-lg hover:bg-[#2A2A28] dark:hover:bg-white transition-colors"
            >
              Sign in with Google to Contact Store
            </button>
          ) : (
            <button
              type="submit"
              disabled={busyAction === 'sellRequest'}
              className="w-full py-2.5 px-4 text-sm font-medium bg-[#D94E28] text-white rounded-lg hover:bg-[#BF411F] disabled:opacity-50 transition-colors"
            >
              {busyAction === 'sellRequest'
                ? 'Sending to Store...'
                : 'Send Sell Request to Store'}
            </button>
          )}
        </form>

        {/* Right: Customer's Requests & Live Merchant DM Thread */}
        <div
          className={`${
            embedded ? 'xl:col-span-6 min-h-[360px]' : 'lg:col-span-6 min-h-[460px]'
          } bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl overflow-hidden flex flex-col`}
        >
          <div className="px-5 py-4 border-b border-[#E4E4E0] dark:border-[#2A2A27] flex items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-[#141413] dark:text-[#F4F4F0]" />
              <h3 className="font-display text-base sm:text-lg font-semibold text-[#141413] dark:text-[#F4F4F0]">
                Your Store Inquiries
              </h3>
            </div>
            <span className="font-mono text-xs text-[#686763] dark:text-[#A1A19B] tabular-nums">
              {scopedRequests.length} active
            </span>
          </div>

          {!isSignedIn ? (
            <div className="p-8 text-center space-y-3 my-auto">
              <p className="text-sm text-[#686763] dark:text-[#A1A19B]">
                Sign in with Google to track your sell requests and chat with{' '}
                {targetMerchant?.storeName || 'verified stores'}.
              </p>
              <button
                type="button"
                onClick={onSignIn}
                className="px-4 py-2 text-xs font-medium bg-[#141413] dark:bg-[#F4F4F0] text-white dark:text-[#141413] rounded-lg hover:bg-[#2A2A28] dark:hover:bg-white"
              >
                Sign in
              </button>
            </div>
          ) : scopedRequests.length === 0 ? (
            <div className="p-8 text-center space-y-2 my-auto">
              <p className="font-display text-base font-semibold text-[#141413] dark:text-[#F4F4F0]">
                No inquiries sent yet
              </p>
              <p className="text-sm text-[#686763] dark:text-[#A1A19B]">
                Submit the form to message {targetMerchant?.storeName || 'this store'} about a
                gadget you want to sell or swap.
              </p>
            </div>
          ) : (
            <div className="flex-1 flex flex-col">
              <div className="px-4 py-2.5 border-b border-[#F0F0EC] dark:border-[#262623] flex items-center gap-2 overflow-x-auto bg-[#FAF9F6] dark:bg-[#141413]">
                {scopedRequests.map((req) => (
                  <button
                    key={req.id}
                    type="button"
                    onClick={() => setActiveRequestId(req.id)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors ${
                      activeRequestId === req.id
                        ? 'bg-[#141413] dark:bg-[#F4F4F0] text-white dark:text-[#141413]'
                        : 'bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] text-[#686763] dark:text-[#A1A19B] hover:text-[#141413] dark:hover:text-[#F4F4F0]'
                    }`}
                  >
                    {req.gadgetTitle}
                  </button>
                ))}
              </div>

              {activeRequest && (
                <>
                  <div className="px-5 py-3.5 border-b border-[#F0F0EC] dark:border-[#262623] space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-xs text-[#686763] dark:text-[#A1A19B]">
                          To {activeRequest.merchantName} · Asking{' '}
                          <span className="font-mono text-[#141413] dark:text-[#F4F4F0] tabular-nums">
                            ${activeRequest.askingPrice.toLocaleString()}
                          </span>
                        </p>
                        <p className="text-xs font-semibold text-[#D94E28]">
                          {STATUS_LABELS[activeRequest.status]}
                        </p>
                      </div>

                      {activeRequest.status === 'offer_sent' &&
                        activeRequest.merchantOfferPrice !== undefined && (
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-semibold text-[#141413] dark:text-[#F4F4F0] tabular-nums">
                              Offer: ${activeRequest.merchantOfferPrice.toLocaleString()}
                            </span>
                            <button
                              type="button"
                              onClick={() => void onRespondOffer(activeRequest.id, 'accepted')}
                              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-[#141413] dark:bg-[#F4F4F0] text-white dark:text-[#141413] rounded-lg"
                            >
                              <Check className="w-3 h-3" />
                              Accept Offer
                            </button>
                          </div>
                        )}

                      {activeRequest.status === 'relisted' && (
                        <button
                          type="button"
                          onClick={onGoToFeed}
                          className="px-3 py-1.5 text-xs font-medium bg-[#141413] dark:bg-[#F4F4F0] text-white dark:text-[#141413] rounded-lg"
                        >
                          View Relisted Post
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="flex-1 p-5 space-y-3 overflow-y-auto max-h-[280px]">
                    {messages.map((m) => {
                      const mine = m.senderRole === 'customer';
                      return (
                        <div
                          key={m.id}
                          className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}
                        >
                          <span className="text-[11px] text-[#686763] dark:text-[#A1A19B] mb-0.5">
                            {m.senderName} · {m.senderRole === 'customer' ? 'You' : 'Store'}
                          </span>
                          <div
                            className={`px-3.5 py-2 rounded-xl text-xs max-w-[85%] leading-relaxed ${
                              mine
                                ? 'bg-[#141413] dark:bg-[#F4F4F0] text-white dark:text-[#141413]'
                                : 'bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] text-[#141413] dark:text-[#F4F4F0]'
                            }`}
                          >
                            {m.text}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {activeRequest.status !== 'declined' && activeRequest.status !== 'relisted' && (
                    <form
                      onSubmit={handleChatSubmit}
                      className="p-3 border-t border-[#E4E4E0] dark:border-[#2A2A27] flex items-center gap-2"
                    >
                      <input
                        type="text"
                        maxLength={FIELD_LIMITS.messageMax}
                        value={chatInput}
                        onChange={(e) => setChatInput(e.target.value)}
                        placeholder={`Message ${activeRequest.merchantName}...`}
                        className="flex-1 px-3 py-2 text-xs bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg text-[#141413] dark:text-[#F4F4F0] focus:outline-none focus:border-[#141413] dark:focus:border-[#F4F4F0]"
                      />
                      <button
                        type="submit"
                        aria-label="Send message"
                        className="p-2 bg-[#141413] dark:bg-[#F4F4F0] text-white dark:text-[#141413] rounded-lg"
                      >
                        <Send className="w-3.5 h-3.5" />
                      </button>
                    </form>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
