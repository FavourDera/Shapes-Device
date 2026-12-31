import { useEffect, useRef, useState } from 'react';
import {
  Calculator,
  CheckCircle2,
  Compass,
  FileText,
  MapPin,
  RotateCcw,
  Search,
  Send,
  Tag,
  TrendingUp,
} from 'lucide-react';
import type { AiChatTurn, SuggestedGadgetRequest } from '../hooks/useShapesAi';
import type { ActiveView, CurrencyCode, GadgetPost } from '../types/marketplace';

interface AiAssistantViewProps {
  posts: GadgetPost[];
  turns: AiChatTurn[];
  loading: boolean;
  isSignedIn: boolean;
  busyAction: string | null;
  onSendPrompt: (promptText: string, posts: GadgetPost[]) => Promise<void>;
  onSubmitGadgetRequest: (input: {
    modelTitle: string;
    category: string;
    storage: string;
    condition: string;
    budget: number;
    currency: CurrencyCode;
    deliveryCity: string;
    notes?: string;
  }) => Promise<string | null>;
  onMarkSuggestionSubmitted: (turnId: string, requestId: string) => void;
  onRequireSignIn: (reason: string) => void;
  onNavigate: (view: ActiveView) => void;
  onClearChat: () => void;
}

const IN_CHAT_WORKFLOWS = [
  {
    label: 'Request a Gadget',
    icon: Search,
    prompt:
      'I want to submit a Gadget Request so verified merchants send me offers. Ask me for model, storage, condition, budget, currency (₦ or $), and delivery city.',
  },
  {
    label: 'Delivery Schedule',
    icon: MapPin,
    prompt:
      'I want to check a Shapes delivery schedule right here. Ask me for my tracking ID or delivery city and device.',
  },
  {
    label: 'Price Tracker',
    icon: TrendingUp,
    prompt:
      'I want worldwide Price Tracker info right here. Ask me which gadget or device model I want price history for.',
  },
  {
    label: 'Calculator',
    icon: Calculator,
    prompt:
      'I want to use the Device Valuation Calculator right here. Prompt me for the device model, age, battery health, scratches, cracks, or defects so you can calculate its value.',
  },
  {
    label: 'Policy & About',
    icon: FileText,
    prompt:
      'I need Shapes Devices policy or store information. Ask me what exact info or policy I need (such as Lagos shop locations, global hubs, device swapping policies, or return policy).',
  },
  {
    label: 'Sell to Shapes',
    icon: Tag,
    prompt:
      'I want to sell or swap a device through Shapes Devices. Guide me step by step right here and ask for my device details and asking price.',
  },
];

const QUICK_TIPS = [
  {
    label: 'Request iPhone 15 Pro 256GB · ₦850,000',
    prompt: 'Request iPhone 15 Pro, 256GB, Excellent condition, budget ₦850,000, deliver to Nsukka.',
  },
  {
    label: 'Shop locations in Lagos & worldwide',
    prompt: 'What are Shapes Devices shop locations in Lagos and worldwide, with opening hours?',
  },
  {
    label: 'Live in-stock price list',
    prompt: 'Show me the current in-stock Shapes Devices price list of devices and accessories.',
  },
  {
    label: 'Best device for my needs',
    prompt: 'Guide me on the best iPhone, MacBook, camera, or solar inverter setup to get right now.',
  },
];

export function AiAssistantView({
  posts,
  turns,
  loading,
  isSignedIn,
  busyAction,
  onSendPrompt,
  onSubmitGadgetRequest,
  onMarkSuggestionSubmitted,
  onRequireSignIn,
  onNavigate,
  onClearChat,
}: AiAssistantViewProps) {
  const [input, setInput] = useState('');
  const listEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Auto-resize compact textarea height based on lines typed, shrinking back when cleared
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    const nextHeight = Math.min(132, Math.max(32, el.scrollHeight));
    el.style.height = `${nextHeight}px`;
  }, [input]);

  useEffect(() => {
    if (turns.length > 0) {
      window.setTimeout(() => listEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 40);
    }
  }, [turns.length]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = input.trim();
    if (!clean || loading) return;
    setInput('');
    void onSendPrompt(clean, posts);
  };

  const handleConfirmAiRequest = async (turnId: string, req: SuggestedGadgetRequest) => {
    if (!isSignedIn) {
      onRequireSignIn(`Sign in to broadcast your ${req.modelTitle} request to verified merchants.`);
      return;
    }
    const id = await onSubmitGadgetRequest(req);
    if (id) {
      onMarkSuggestionSubmitted(turnId, id);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      const clean = input.trim();
      if (!clean || loading) return;
      setInput('');
      void onSendPrompt(clean, posts);
    }
  };

  return (
    <div className="space-y-4 max-w-4xl mx-auto">
      {/* In-Chat Action Bar (Runs inside AI Chat without redirecting away) */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-1">
        <div className="flex flex-wrap items-center gap-1.5">
          {IN_CHAT_WORKFLOWS.map((wf) => {
            const Icon = wf.icon;
            return (
              <button
                key={wf.label}
                type="button"
                disabled={loading}
                onClick={() => void onSendPrompt(wf.prompt, posts)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg hover:border-[#D94E28] text-[#141413] dark:text-[#F4F4F0] transition-colors disabled:opacity-50"
              >
                <Icon className="w-3.5 h-3.5 text-[#D94E28]" />
                <span>{wf.label}</span>
              </button>
            );
          })}
        </div>

        {turns.length > 0 && (
          <button
            type="button"
            onClick={onClearChat}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs text-[#686763] dark:text-[#A1A19B] hover:text-[#141413] dark:hover:text-[#F4F4F0]"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>
        )}
      </div>

      {/* Conversation Surface (No welcome banner or guide subtitle) */}
      <div className="bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl overflow-hidden flex flex-col min-h-[440px] max-h-[680px]">
        <div className="flex-1 p-4 sm:p-5 space-y-4 overflow-y-auto">
          {turns.length === 0 && (
            <div
              aria-label="Quick Tip suggestions"
              className="bg-[#FAF9F6] dark:bg-[#141413] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl p-3.5 space-y-2.5"
            >
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#D94E28]">
                <Compass className="w-3.5 h-3.5" />
                <span>Quick Tip</span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {QUICK_TIPS.map((q) => (
                  <button
                    key={q.label}
                    type="button"
                    disabled={loading}
                    onClick={() => void onSendPrompt(q.prompt, posts)}
                    className="px-2.5 py-1.5 text-xs font-medium bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg text-[#141413] dark:text-[#F4F4F0] hover:border-[#D94E28] transition-colors disabled:opacity-50 text-left"
                  >
                    {q.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {turns.map((turn) => {
            const isUser = turn.role === 'user';
            return (
              <div key={turn.id} className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}>
                <span className="text-[11px] text-[#686763] dark:text-[#A1A19B] mb-1">
                  {isUser ? 'You' : 'Shapes AI'}
                </span>
                <div
                  className={`px-4 py-3 rounded-xl text-xs sm:text-sm max-w-[88%] whitespace-pre-wrap leading-relaxed ${
                    isUser
                      ? 'bg-[#141413] dark:bg-[#F4F4F0] text-white dark:text-[#141413]'
                      : turn.isError
                        ? 'bg-[#FFF5F2] dark:bg-[#2A1B17] border border-[#D94E28]/40 text-[#141413] dark:text-[#F4F4F0]'
                        : 'bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] text-[#141413] dark:text-[#F4F4F0]'
                  }`}
                >
                  {turn.text}
                </div>
                {turn.suggestedRequest && (
                  <div className="mt-2 w-full max-w-sm bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl p-3.5 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-mono text-[10px] uppercase tracking-wider text-[#D94E28]">
                          Gadget Request Ready
                        </p>
                        <p className="font-display text-sm font-bold text-[#141413] dark:text-[#F4F4F0]">
                          {turn.suggestedRequest.modelTitle}
                        </p>
                      </div>
                      <span className="font-mono text-xs font-bold tabular-nums text-[#141413] dark:text-[#F4F4F0] shrink-0">
                        {turn.suggestedRequest.currency === 'NGN' ? '₦' : '$'}
                        {Math.round(turn.suggestedRequest.budget).toLocaleString()}
                      </span>
                    </div>
                    <p className="text-xs text-[#686763] dark:text-[#A1A19B]">
                      {turn.suggestedRequest.storage} · {turn.suggestedRequest.condition} ·{' '}
                      {turn.suggestedRequest.deliveryCity}
                    </p>
                    {turn.submittedRequestId ? (
                      <button
                        type="button"
                        onClick={() => onNavigate('request_gadget')}
                        className="w-full inline-flex items-center justify-center gap-1.5 py-2 text-xs font-semibold bg-[#141413] dark:bg-[#F4F4F0] text-white dark:text-[#141413] rounded-lg"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#D94E28]" />
                        <span>Submitted · View Merchant Offers</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={busyAction === 'gadgetRequest'}
                        onClick={() =>
                          void handleConfirmAiRequest(turn.id, turn.suggestedRequest!)
                        }
                        className="w-full inline-flex items-center justify-center gap-1.5 py-2 text-xs font-semibold bg-[#D94E28] text-white rounded-lg hover:bg-[#BF411F] disabled:opacity-50"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>
                          {busyAction === 'gadgetRequest'
                            ? 'Broadcasting...'
                            : 'Broadcast Request to Merchants'}
                        </span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}

          {loading && (
            <div className="flex flex-col items-start">
              <span className="text-[11px] text-[#686763] dark:text-[#A1A19B] mb-1">
                Shapes AI
              </span>
              <div className="px-4 py-3 rounded-xl text-xs bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] text-[#686763] dark:text-[#A1A19B]">
                Checking Shapes Devices stock, valuations, and policy...
              </div>
            </div>
          )}
          <div ref={listEndRef} />
        </div>

        {/* Compact Auto-Expanding Chat Bar */}
        <form
          onSubmit={handleSubmit}
          className="px-3 py-2 border-t border-[#E4E4E0] dark:border-[#2A2A27] bg-[#FAF9F6] dark:bg-[#141413] flex items-end justify-center"
        >
          <div className="w-full max-w-2xl flex items-end gap-2 bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl px-2.5 py-1.5 focus-within:border-[#141413] dark:focus-within:border-[#F4F4F0] transition-colors">
            <textarea
              ref={textareaRef}
              rows={1}
              maxLength={1200}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Message Shapes AI (Shift+Enter for new line)..."
              aria-label="Message Shapes AI"
              className="flex-1 resize-none overflow-y-auto px-1.5 py-1 text-xs sm:text-sm leading-5 bg-transparent text-[#141413] dark:text-[#F4F4F0] placeholder:text-[#686763] dark:placeholder:text-[#A1A19B] focus:outline-none max-h-[132px]"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              aria-label="Send message to Shapes AI"
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-[#D94E28] text-white rounded-lg hover:bg-[#BF411F] disabled:opacity-45 transition-colors shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Send</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
