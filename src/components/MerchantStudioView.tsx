import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  CloudUpload,
  Film,
  Inbox,
  Package,
  PlusSquare,
  RefreshCw,
  Send,
  XCircle,
} from 'lucide-react';
import {
  CATEGORIES,
  CONDITIONS,
  FIELD_LIMITS,
  type GadgetCategory,
  type GadgetCondition,
  type GadgetOrder,
  type GadgetPost,
  type MerchantStore,
  type OrderStatus,
  type SellMessage,
  type SellRequest,
} from '../types/marketplace';
import { STUDIO_MEDIA_PRESETS } from '../data/catalogSeeds';

interface MerchantStudioViewProps {
  ownedMerchants: MerchantStore[];
  allMerchants: MerchantStore[];
  posts: GadgetPost[];
  merchantRequests: SellRequest[];
  merchantOrders: GadgetOrder[];
  cloudSeeded: boolean;
  busyAction: string | null;
  onInitializeCatalog: () => Promise<void>;
  onSubscribeMessages: (requestId: string, cb: (msgs: SellMessage[]) => void) => () => void;
  onSendMessage: (requestId: string, text: string, role: 'customer' | 'merchant') => Promise<void>;
  onSendOffer: (requestId: string, offerPrice: number, note?: string) => Promise<void>;
  onDeclineRequest: (requestId: string) => Promise<void>;
  onRelistGadget: (
    req: SellRequest,
    overrides: {
      title: string;
      price: number;
      caption: string;
      imageUrl: string;
      specs: string[];
    },
  ) => Promise<string | null>;
  onPublishPost: (input: {
    merchant: MerchantStore;
    title: string;
    caption: string;
    category: GadgetCategory;
    condition: GadgetCondition;
    price: number;
    imageUrl: string;
    specs: string[];
  }) => Promise<string | null>;
  onPublishReel: (input: {
    merchant: MerchantStore;
    title: string;
    caption: string;
    category: GadgetCategory;
    price: number;
    durationSec: number;
    posterUrl: string;
    audioTrack: string;
    linkedPostId?: string;
  }) => Promise<string | null>;
  onUpdateOrderStatus: (orderId: string, status: OrderStatus) => Promise<void>;
}

type StudioTab = 'inbox' | 'publish' | 'orders';

export function MerchantStudioView({
  ownedMerchants,
  allMerchants,
  posts,
  merchantRequests,
  merchantOrders,
  cloudSeeded,
  busyAction,
  onInitializeCatalog,
  onSubscribeMessages,
  onSendMessage,
  onSendOffer,
  onDeclineRequest,
  onRelistGadget,
  onPublishPost,
  onPublishReel,
  onUpdateOrderStatus,
}: MerchantStudioViewProps) {
  const activeStores = ownedMerchants.length > 0 ? ownedMerchants : allMerchants;
  const [tab, setTab] = useState<StudioTab>('inbox');

  const [selectedReqId, setSelectedReqId] = useState<string | null>(null);
  const [messages, setMessages] = useState<SellMessage[]>([]);
  const [chatText, setChatText] = useState('');
  const [offerPrice, setOfferPrice] = useState('');
  const [offerNote, setOfferNote] = useState('');

  const [relistTitle, setRelistTitle] = useState('');
  const [relistPrice, setRelistPrice] = useState('');
  const [relistCaption, setRelistCaption] = useState('');
  const [relistImage, setRelistImage] = useState<string>(STUDIO_MEDIA_PRESETS[0].url);
  const [relistSpecs, setRelistSpecs] = useState('Store Inspected, 90-Day Warranty');

  const [postStoreId, setPostStoreId] = useState(activeStores[0]?.id || '');
  const [postTitle, setPostTitle] = useState('');
  const [postCategory, setPostCategory] = useState<GadgetCategory>('Audio');
  const [postCondition, setPostCondition] = useState<GadgetCondition>('Brand New');
  const [postPrice, setPostPrice] = useState('590');
  const [postCaption, setPostCaption] = useState('');
  const [postImage, setPostImage] = useState<string>(STUDIO_MEDIA_PRESETS[1].url);
  const [postSpecs, setPostSpecs] = useState('Bench Tested, Original Box');

  const [reelStoreId, setReelStoreId] = useState(activeStores[0]?.id || '');
  const [reelTitle, setReelTitle] = useState('');
  const [reelCategory, setReelCategory] = useState<GadgetCategory>('Audio');
  const [reelPrice, setReelPrice] = useState('890');
  const [reelDuration, setReelDuration] = useState('24');
  const [reelCaption, setReelCaption] = useState('');
  const [reelPoster, setReelPoster] = useState<string>(STUDIO_MEDIA_PRESETS[4].url);
  const [reelAudio, setReelAudio] = useState('Studio Room Tone · Analog');

  useEffect(() => {
    if (!postStoreId && activeStores[0]) setPostStoreId(activeStores[0].id);
    if (!reelStoreId && activeStores[0]) setReelStoreId(activeStores[0].id);
  }, [activeStores, postStoreId, reelStoreId]);

  useEffect(() => {
    if (!selectedReqId && merchantRequests.length > 0) {
      setSelectedReqId(merchantRequests[0].id);
    }
  }, [selectedReqId, merchantRequests]);

  const selectedReq = merchantRequests.find((r) => r.id === selectedReqId) || null;

  useEffect(() => {
    if (!selectedReq) {
      setMessages([]);
      return;
    }
    setOfferPrice(String(selectedReq.merchantOfferPrice ?? selectedReq.askingPrice));
    setRelistTitle(selectedReq.gadgetTitle);
    setRelistPrice(String(selectedReq.merchantOfferPrice ?? selectedReq.askingPrice));
    setRelistCaption(selectedReq.description);
    setRelistImage(selectedReq.referenceImageUrl || STUDIO_MEDIA_PRESETS[0].url);
    return onSubscribeMessages(selectedReq.id, setMessages);
  }, [selectedReq, onSubscribeMessages]);

  const handleChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedReq || !chatText.trim()) return;
    await onSendMessage(selectedReq.id, chatText, 'merchant');
    setChatText('');
  };

  const handleRelist = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedReq) return;
    await onRelistGadget(selectedReq, {
      title: relistTitle,
      price: Number(relistPrice),
      caption: relistCaption,
      imageUrl: relistImage,
      specs: relistSpecs.split(',').map((s) => s.trim()).filter(Boolean),
    });
  };

  const handlePublishPost = async (e: React.FormEvent) => {
    e.preventDefault();
    const store = activeStores.find((s) => s.id === postStoreId);
    if (!store) return;
    const id = await onPublishPost({
      merchant: store,
      title: postTitle,
      caption: postCaption,
      category: postCategory,
      condition: postCondition,
      price: Number(postPrice),
      imageUrl: postImage,
      specs: postSpecs.split(',').map((s) => s.trim()).filter(Boolean),
    });
    if (id) {
      setPostTitle('');
      setPostCaption('');
    }
  };

  const handlePublishReel = async (e: React.FormEvent) => {
    e.preventDefault();
    const store = activeStores.find((s) => s.id === reelStoreId);
    if (!store) return;
    const id = await onPublishReel({
      merchant: store,
      title: reelTitle,
      caption: reelCaption,
      category: reelCategory,
      price: Number(reelPrice),
      durationSec: Number(reelDuration),
      posterUrl: reelPoster,
      audioTrack: reelAudio,
      linkedPostId: posts[0]?.id,
    });
    if (id) {
      setReelTitle('');
      setReelCaption('');
    }
  };

  return (
    <div className="space-y-8">
      <div className="bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-2xl font-bold text-[#141413] dark:text-[#F4F4F0]">
            Shapes Devices Store Studio
          </h1>
          <p className="text-sm text-[#686763] dark:text-[#A1A19B]">
            Publish verified Shapes Devices gadget posts &amp; reels, appraise customer sell requests,
            and manage live dispatches.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {!cloudSeeded && (
            <button
              type="button"
              disabled={busyAction === 'seed'}
              onClick={() => void onInitializeCatalog()}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-[#D94E28] text-white rounded-lg hover:bg-[#BF411F] disabled:opacity-50 transition-colors"
            >
              <CloudUpload className="w-3.5 h-3.5" />
              <span>
                {busyAction === 'seed' ? 'Syncing...' : 'Sync Store Catalog to Cloud'}
              </span>
            </button>
          )}

          <div className="flex items-center gap-1 p-1 bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg overflow-x-auto max-w-full">
            <button
              type="button"
              onClick={() => setTab('inbox')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                tab === 'inbox'
                  ? 'bg-white dark:bg-[#191918] text-[#141413] dark:text-[#F4F4F0] shadow-xs'
                  : 'text-[#686763] dark:text-[#A1A19B] hover:text-[#141413] dark:hover:text-[#F4F4F0]'
              }`}
            >
              <Inbox className="w-3.5 h-3.5" />
              <span>Inbox ({merchantRequests.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('publish')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                tab === 'publish'
                  ? 'bg-white dark:bg-[#191918] text-[#141413] dark:text-[#F4F4F0] shadow-xs'
                  : 'text-[#686763] dark:text-[#A1A19B] hover:text-[#141413] dark:hover:text-[#F4F4F0]'
              }`}
            >
              <PlusSquare className="w-3.5 h-3.5" />
              <span>Publish</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('orders')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                tab === 'orders'
                  ? 'bg-white dark:bg-[#191918] text-[#141413] dark:text-[#F4F4F0] shadow-xs'
                  : 'text-[#686763] dark:text-[#A1A19B] hover:text-[#141413] dark:hover:text-[#F4F4F0]'
              }`}
            >
              <Package className="w-3.5 h-3.5" />
              <span>Orders ({merchantOrders.length})</span>
            </button>
          </div>
        </div>
      </div>

      {/* TAB 1: Customer Consignment Inbox & Relisting */}
      {tab === 'inbox' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-4 bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl divide-y divide-[#F0F0EC] dark:divide-[#262623]">
            <div className="px-4 py-3">
              <h2 className="text-xs font-semibold text-[#686763] dark:text-[#A1A19B]">
                Customer Sell Requests
              </h2>
            </div>
            {merchantRequests.length === 0 ? (
              <div className="p-6 text-center space-y-2">
                <p className="text-sm font-medium text-[#141413] dark:text-[#F4F4F0]">
                  No incoming requests yet
                </p>
                <p className="text-xs text-[#686763] dark:text-[#A1A19B] leading-relaxed">
                  Switch to Customer View in your Profile and submit a gadget under Sell via Store
                  to test the relisting pipeline.
                </p>
              </div>
            ) : (
              merchantRequests.map((req) => (
                <button
                  key={req.id}
                  type="button"
                  onClick={() => setSelectedReqId(req.id)}
                  className={`w-full p-4 text-left transition-colors ${
                    selectedReqId === req.id
                      ? 'bg-[#F7F7F5] dark:bg-[#232320]'
                      : 'hover:bg-[#FAF9F6] dark:hover:bg-[#20201E]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-sm font-semibold text-[#141413] dark:text-[#F4F4F0] truncate">
                      {req.gadgetTitle}
                    </span>
                    <span className="font-mono text-xs text-[#141413] dark:text-[#F4F4F0] tabular-nums shrink-0">
                      ${req.askingPrice.toLocaleString()}
                    </span>
                  </div>
                  <p className="text-xs text-[#686763] dark:text-[#A1A19B] mt-1 truncate">
                    From {req.customerName} · {req.status}
                  </p>
                </button>
              ))
            )}
          </div>

          <div className="lg:col-span-8 space-y-6">
            {!selectedReq ? (
              <div className="bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl p-10 text-center text-sm text-[#686763] dark:text-[#A1A19B]">
                Select a customer sell request to chat, quote an offer, and relist onto the feed.
              </div>
            ) : (
              <>
                <div className="bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl overflow-hidden">
                  <div className="px-5 py-4 border-b border-[#E4E4E0] dark:border-[#2A2A27] flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="font-display text-lg font-semibold text-[#141413] dark:text-[#F4F4F0]">
                        {selectedReq.gadgetTitle}
                      </h3>
                      <p className="text-xs text-[#686763] dark:text-[#A1A19B]">
                        Seller: {selectedReq.customerName} · {selectedReq.category} ·{' '}
                        {selectedReq.condition} · Status: {selectedReq.status}
                      </p>
                    </div>
                    {selectedReq.status !== 'relisted' && selectedReq.status !== 'declined' && (
                      <button
                        type="button"
                        onClick={() => void onDeclineRequest(selectedReq.id)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-[#686763] dark:text-[#A1A19B] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg hover:text-[#141413] dark:hover:text-[#F4F4F0]"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        Decline
                      </button>
                    )}
                  </div>

                  <div className="p-5 space-y-4">
                    <p className="text-sm text-[#141413] dark:text-[#F4F4F0] bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg p-3.5 leading-relaxed">
                      {selectedReq.description}
                    </p>

                    <div className="space-y-2.5 max-h-[200px] overflow-y-auto pr-1">
                      {messages.map((m) => {
                        const mine = m.senderRole === 'merchant';
                        return (
                          <div
                            key={m.id}
                            className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}
                          >
                            <span className="text-[11px] text-[#686763] dark:text-[#A1A19B]">
                              {m.senderName} ({m.senderRole})
                            </span>
                            <div
                              className={`px-3.5 py-2 rounded-xl text-xs max-w-[85%] ${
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

                    {selectedReq.status !== 'relisted' && selectedReq.status !== 'declined' && (
                      <div className="space-y-3 pt-2 border-t border-[#F0F0EC] dark:border-[#262623]">
                        <form onSubmit={handleChat} className="flex items-center gap-2">
                          <input
                            type="text"
                            maxLength={FIELD_LIMITS.messageMax}
                            value={chatText}
                            onChange={(e) => setChatText(e.target.value)}
                            placeholder="Reply to customer..."
                            className="flex-1 px-3 py-2 text-xs bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg text-[#141413] dark:text-[#F4F4F0] focus:outline-none focus:border-[#141413] dark:focus:border-[#F4F4F0]"
                          />
                          <button
                            type="submit"
                            aria-label="Send reply"
                            className="p-2 bg-[#141413] dark:bg-[#F4F4F0] text-white dark:text-[#141413] rounded-lg"
                          >
                            <Send className="w-3.5 h-3.5" />
                          </button>
                        </form>

                        <div className="flex flex-wrap items-end gap-2 bg-[#FAF9F6] dark:bg-[#141413] p-3 rounded-lg border border-[#E4E4E0] dark:border-[#2A2A27]">
                          <label className="text-xs font-medium text-[#141413] dark:text-[#F4F4F0]">
                            Send Quote ($)
                            <input
                              type="number"
                              min={1}
                              value={offerPrice}
                              onChange={(e) => setOfferPrice(e.target.value)}
                              className="mt-1 block w-28 px-2.5 py-1.5 text-xs font-mono tabular-nums bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
                            />
                          </label>
                          <label className="flex-1 min-w-[160px] text-xs font-medium text-[#141413] dark:text-[#F4F4F0]">
                            Note
                            <input
                              type="text"
                              value={offerNote}
                              onChange={(e) => setOfferNote(e.target.value)}
                              placeholder="e.g., Includes 12% inspection fee"
                              className="mt-1 block w-full px-2.5 py-1.5 text-xs bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
                            />
                          </label>
                          <button
                            type="button"
                            onClick={() =>
                              void onSendOffer(selectedReq.id, Number(offerPrice), offerNote)
                            }
                            className="px-3.5 py-1.5 text-xs font-medium bg-[#141413] dark:bg-[#F4F4F0] text-white dark:text-[#141413] rounded-lg"
                          >
                            Send Offer
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {selectedReq.status !== 'relisted' && selectedReq.status !== 'declined' ? (
                  <form
                    onSubmit={handleRelist}
                    className="bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl p-5 sm:p-6 space-y-4"
                  >
                    <div className="flex items-center gap-2">
                      <RefreshCw className="w-4 h-4 text-[#D94E28]" />
                      <h3 className="font-display text-lg font-semibold text-[#141413] dark:text-[#F4F4F0]">
                        Approve &amp; Relist onto Shapes Feed
                      </h3>
                    </div>
                    <p className="text-xs text-[#686763] dark:text-[#A1A19B]">
                      Publishing turns this customer request into an official verified listing under{' '}
                      {selectedReq.merchantName} with consignment attribution.
                    </p>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <label className="block text-xs font-medium text-[#141413] dark:text-[#F4F4F0]">
                        Final Listing Title
                        <input
                          type="text"
                          required
                          value={relistTitle}
                          onChange={(e) => setRelistTitle(e.target.value)}
                          className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
                        />
                      </label>
                      <label className="block text-xs font-medium text-[#141413] dark:text-[#F4F4F0]">
                        Final Feed Price ($)
                        <input
                          type="number"
                          required
                          min={1}
                          value={relistPrice}
                          onChange={(e) => setRelistPrice(e.target.value)}
                          className="mt-1 w-full px-3 py-2 text-sm font-mono tabular-nums bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
                        />
                      </label>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <label className="block text-xs font-medium text-[#141413] dark:text-[#F4F4F0]">
                        Studio Image
                        <select
                          value={relistImage}
                          onChange={(e) => setRelistImage(e.target.value)}
                          className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
                        >
                          {STUDIO_MEDIA_PRESETS.map((p) => (
                            <option key={p.url} value={p.url}>
                              {p.label}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="block text-xs font-medium text-[#141413] dark:text-[#F4F4F0]">
                        Verified Specs (comma-separated)
                        <input
                          type="text"
                          value={relistSpecs}
                          onChange={(e) => setRelistSpecs(e.target.value)}
                          className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
                        />
                      </label>
                    </div>

                    <label className="block text-xs font-medium text-[#141413] dark:text-[#F4F4F0]">
                      Store Inspection Caption
                      <textarea
                        rows={3}
                        required
                        value={relistCaption}
                        onChange={(e) => setRelistCaption(e.target.value)}
                        className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
                      />
                    </label>

                    <button
                      type="submit"
                      disabled={busyAction === `relist_${selectedReq.id}`}
                      className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-medium bg-[#D94E28] text-white rounded-lg hover:bg-[#BF411F] disabled:opacity-50"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>
                        {busyAction === `relist_${selectedReq.id}`
                          ? 'Relisting...'
                          : 'Approve & Relist on Feed'}
                      </span>
                    </button>
                  </form>
                ) : (
                  <div className="bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl p-5 text-sm text-[#686763] dark:text-[#A1A19B]">
                    This request is finalized ({selectedReq.status}).
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: Publish Direct Post & Reel */}
      {tab === 'publish' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <form
            onSubmit={handlePublishPost}
            className="bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl p-5 sm:p-6 space-y-4"
          >
            <div className="flex items-center gap-2">
              <PlusSquare className="w-4 h-4 text-[#D94E28]" />
              <h2 className="font-display text-lg font-semibold text-[#141413] dark:text-[#F4F4F0]">
                Publish Gadget Post
              </h2>
            </div>

            <label className="block text-xs font-medium text-[#141413] dark:text-[#F4F4F0]">
              Store Account
              <select
                value={postStoreId}
                onChange={(e) => setPostStoreId(e.target.value)}
                className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
              >
                {activeStores.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.storeName} (@{s.handle})
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-xs font-medium text-[#141413] dark:text-[#F4F4F0]">
              Post Title
              <input
                type="text"
                required
                minLength={3}
                maxLength={100}
                value={postTitle}
                onChange={(e) => setPostTitle(e.target.value)}
                placeholder="e.g., Teenage Field Desk Recorder"
                className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="block text-xs font-medium text-[#141413] dark:text-[#F4F4F0]">
                Category
                <select
                  value={postCategory}
                  onChange={(e) => setPostCategory(e.target.value as GadgetCategory)}
                  className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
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
                  value={postCondition}
                  onChange={(e) => setPostCondition(e.target.value as GadgetCondition)}
                  className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
                >
                  {CONDITIONS.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block text-xs font-medium text-[#141413] dark:text-[#F4F4F0]">
                Price ($)
                <input
                  type="number"
                  required
                  min={1}
                  value={postPrice}
                  onChange={(e) => setPostPrice(e.target.value)}
                  className="mt-1 w-full px-3 py-2 text-sm font-mono tabular-nums bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
                />
              </label>
            </div>

            <label className="block text-xs font-medium text-[#141413] dark:text-[#F4F4F0]">
              Studio Image
              <select
                value={postImage}
                onChange={(e) => setPostImage(e.target.value)}
                className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
              >
                {STUDIO_MEDIA_PRESETS.map((p) => (
                  <option key={p.url} value={p.url}>
                    {p.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-xs font-medium text-[#141413] dark:text-[#F4F4F0]">
              Specs (comma-separated)
              <input
                type="text"
                value={postSpecs}
                onChange={(e) => setPostSpecs(e.target.value)}
                className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
              />
            </label>

            <label className="block text-xs font-medium text-[#141413] dark:text-[#F4F4F0]">
              Editorial Caption
              <textarea
                rows={3}
                required
                minLength={5}
                maxLength={600}
                value={postCaption}
                onChange={(e) => setPostCaption(e.target.value)}
                placeholder="Share bench test notes, included accessories, and warranty coverage."
                className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
              />
            </label>

            <button
              type="submit"
              disabled={busyAction === 'publishPost'}
              className="w-full py-2.5 text-sm font-medium bg-[#141413] dark:bg-[#F4F4F0] text-white dark:text-[#141413] rounded-lg hover:bg-[#2A2A28] dark:hover:bg-white disabled:opacity-50"
            >
              {busyAction === 'publishPost' ? 'Publishing...' : 'Publish Post to Feed'}
            </button>
          </form>

          <form
            onSubmit={handlePublishReel}
            className="bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl p-5 sm:p-6 space-y-4"
          >
            <div className="flex items-center gap-2">
              <Film className="w-4 h-4 text-[#D94E28]" />
              <h2 className="font-display text-lg font-semibold text-[#141413] dark:text-[#F4F4F0]">
                Upload Vertical Hardware Reel
              </h2>
            </div>

            <label className="block text-xs font-medium text-[#141413] dark:text-[#F4F4F0]">
              Store Account
              <select
                value={reelStoreId}
                onChange={(e) => setReelStoreId(e.target.value)}
                className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
              >
                {activeStores.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.storeName} (@{s.handle})
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-xs font-medium text-[#141413] dark:text-[#F4F4F0]">
              Reel Title
              <input
                type="text"
                required
                minLength={3}
                maxLength={90}
                value={reelTitle}
                onChange={(e) => setReelTitle(e.target.value)}
                placeholder="e.g., Soundcheck & Acoustic Demo"
                className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="block text-xs font-medium text-[#141413] dark:text-[#F4F4F0]">
                Category
                <select
                  value={reelCategory}
                  onChange={(e) => setReelCategory(e.target.value as GadgetCategory)}
                  className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block text-xs font-medium text-[#141413] dark:text-[#F4F4F0]">
                Price ($)
                <input
                  type="number"
                  required
                  min={1}
                  value={reelPrice}
                  onChange={(e) => setReelPrice(e.target.value)}
                  className="mt-1 w-full px-3 py-2 text-sm font-mono tabular-nums bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
                />
              </label>

              <label className="block text-xs font-medium text-[#141413] dark:text-[#F4F4F0]">
                Length (sec)
                <input
                  type="number"
                  required
                  min={5}
                  max={120}
                  value={reelDuration}
                  onChange={(e) => setReelDuration(e.target.value)}
                  className="mt-1 w-full px-3 py-2 text-sm font-mono tabular-nums bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
                />
              </label>
            </div>

            <label className="block text-xs font-medium text-[#141413] dark:text-[#F4F4F0]">
              Vertical Frame Preset
              <select
                value={reelPoster}
                onChange={(e) => setReelPoster(e.target.value)}
                className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
              >
                {STUDIO_MEDIA_PRESETS.map((p) => (
                  <option key={p.url} value={p.url}>
                    {p.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-xs font-medium text-[#141413] dark:text-[#F4F4F0]">
              Audio Track Label
              <input
                type="text"
                required
                minLength={2}
                maxLength={80}
                value={reelAudio}
                onChange={(e) => setReelAudio(e.target.value)}
                className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
              />
            </label>

            <label className="block text-xs font-medium text-[#141413] dark:text-[#F4F4F0]">
              Reel Caption
              <textarea
                rows={3}
                required
                minLength={5}
                maxLength={400}
                value={reelCaption}
                onChange={(e) => setReelCaption(e.target.value)}
                placeholder="Describe what customers see and hear in this hardware clip."
                className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
              />
            </label>

            <button
              type="submit"
              disabled={busyAction === 'publishReel'}
              className="w-full py-2.5 text-sm font-medium bg-[#D94E28] text-white rounded-lg hover:bg-[#BF411F] disabled:opacity-50"
            >
              {busyAction === 'publishReel' ? 'Publishing...' : 'Publish Reel'}
            </button>
          </form>
        </div>
      )}

      {/* TAB 3: Store Orders */}
      {tab === 'orders' && (
        <div className="bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl divide-y divide-[#F0F0EC] dark:divide-[#262623]">
          {merchantOrders.length === 0 ? (
            <div className="p-10 text-center text-sm text-[#686763] dark:text-[#A1A19B]">
              No customer orders received yet.
            </div>
          ) : (
            merchantOrders.map((ord) => (
              <div
                key={ord.id}
                className="p-5 flex flex-wrap items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <p className="font-display text-base font-semibold text-[#141413] dark:text-[#F4F4F0]">
                    {ord.itemTitle}
                  </p>
                  <p className="text-xs text-[#686763] dark:text-[#A1A19B]">
                    Buyer: {ord.buyerName} · Destination: {ord.shippingCity} ·{' '}
                    <span className="font-mono text-[#141413] dark:text-[#F4F4F0] tabular-nums">
                      ${ord.price.toLocaleString()}
                    </span>
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium text-[#D94E28] mr-2">
                    {ord.status}
                  </span>
                  {ord.status === 'reserved' && (
                    <button
                      type="button"
                      onClick={() => void onUpdateOrderStatus(ord.id, 'confirmed')}
                      className="px-3 py-1.5 text-xs font-medium bg-[#141413] dark:bg-[#F4F4F0] text-white dark:text-[#141413] rounded-lg"
                    >
                      Confirm
                    </button>
                  )}
                  {ord.status === 'confirmed' && (
                    <button
                      type="button"
                      onClick={() => void onUpdateOrderStatus(ord.id, 'shipped')}
                      className="px-3 py-1.5 text-xs font-medium bg-[#141413] dark:bg-[#F4F4F0] text-white dark:text-[#141413] rounded-lg"
                    >
                      Mark Shipped
                    </button>
                  )}
                  {ord.status === 'shipped' && (
                    <button
                      type="button"
                      onClick={() => void onUpdateOrderStatus(ord.id, 'completed')}
                      className="px-3 py-1.5 text-xs font-medium bg-[#141413] dark:bg-[#F4F4F0] text-white dark:text-[#141413] rounded-lg"
                    >
                      Complete
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
