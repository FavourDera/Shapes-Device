import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowUp,
  AudioLines,
  Calculator,
  CheckCircle2,
  Compass,
  FileText,
  Film,
  LayoutGrid,
  MapPin,
  Mic,
  MicOff,
  Plus,
  Search,
  Send,
  SquarePen,
  Store,
  Tag,
  TrendingUp,
  User,
  X,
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
  onBack?: () => void;
  onNotify?: (msg: string) => void;
}

const IN_CHAT_WORKFLOWS = [
  {
    label: 'Request a Gadget',
    icon: Search,
    prompt:
      'I want to submit a Gadget Request so verified merchants send me offers. Ask me for model, storage, condition, budget, currency (₦ or $), and delivery city.',
  },
  {
    label: 'Check live prices',
    icon: TrendingUp,
    prompt:
      'I want worldwide Price Tracker info right here. Ask me which gadget or device model I want price history for.',
  },
  {
    label: 'Estimate device value',
    icon: Calculator,
    prompt:
      'I want to use the Device Valuation Calculator right here. Prompt me for the device model, age, battery health, scratches, cracks, or defects so you can calculate its value.',
  },
  {
    label: 'Delivery schedule',
    icon: MapPin,
    prompt:
      'I want to check a Shapes delivery schedule right here. Ask me for my tracking ID or delivery city and device.',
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

const FEATURED_SHORTCUTS = IN_CHAT_WORKFLOWS.slice(0, 4);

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

const EXIT_NAV_ITEMS: { id: ActiveView; label: string; icon: typeof LayoutGrid }[] = [
  { id: 'feed', label: 'Feed', icon: LayoutGrid },
  { id: 'reels', label: 'Reels', icon: Film },
  { id: 'stores', label: 'Stores', icon: Store },
  { id: 'profile', label: 'Profile', icon: User },
];

type SpeechRecognitionResultEvent = {
  results: ArrayLike<{ 0: { transcript: string } }>;
};

type SpeechRecognitionInstance = {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((ev: SpeechRecognitionResultEvent) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

type SpeechRecognitionCtor = new () => SpeechRecognitionInstance;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as Window & {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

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
  onBack,
  onNotify,
}: AiAssistantViewProps) {
  const [input, setInput] = useState('');
  const [isMultiline, setIsMultiline] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [attachOpen, setAttachOpen] = useState(false);
  const [isListening, setIsListening] = useState(false);

  const listEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const attachRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  // Auto-resize compact textarea height based on lines typed, shrinking back when cleared
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    const measured = el.scrollHeight;
    const nextHeight = Math.min(132, Math.max(24, measured));
    el.style.height = `${nextHeight}px`;
    setIsMultiline(measured > 38);
  }, [input]);

  // Keep latest reply visible
  useEffect(() => {
    if (turns.length > 0) {
      const timer = window.setTimeout(
        () => listEndRef.current?.scrollIntoView({ behavior: 'smooth' }),
        40,
      );
      return () => window.clearTimeout(timer);
    }
  }, [turns.length, loading]);

  // Close menus on outside click/tap or Escape
  useEffect(() => {
    if (!menuOpen && !attachOpen) return;

    const handleOutside = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node;
      if (menuOpen && menuRef.current && !menuRef.current.contains(target)) {
        setMenuOpen(false);
      }
      if (attachOpen && attachRef.current && !attachRef.current.contains(target)) {
        setAttachOpen(false);
      }
    };

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
        setAttachOpen(false);
      }
    };

    window.addEventListener('mousedown', handleOutside);
    window.addEventListener('touchstart', handleOutside);
    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('touchstart', handleOutside);
      window.removeEventListener('keydown', handleKey);
    };
  }, [menuOpen, attachOpen]);

  // Stop voice recognition on unmount
  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {
        // Ignore teardown errors
      }
    };
  }, []);

  const stopListening = () => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // Ignore stop errors
    }
    recognitionRef.current = null;
    setIsListening(false);
  };

  const toggleVoiceInput = () => {
    if (isListening) {
      stopListening();
      return;
    }
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      onNotify?.('Voice input is not supported on this browser.');
      setAttachOpen(true);
      textareaRef.current?.focus();
      return;
    }
    try {
      const rec = new Ctor();
      rec.continuous = false;
      rec.interimResults = false;
      rec.lang = 'en-US';
      rec.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript?.trim();
        if (transcript) {
          setInput((prev) => (prev.trim() ? `${prev.trim()} ${transcript}` : transcript));
          textareaRef.current?.focus();
        }
      };
      rec.onerror = () => {
        setIsListening(false);
        recognitionRef.current = null;
        onNotify?.('Could not capture voice input. Try typing instead.');
      };
      rec.onend = () => {
        setIsListening(false);
        recognitionRef.current = null;
      };
      recognitionRef.current = rec;
      setIsListening(true);
      rec.start();
    } catch {
      setIsListening(false);
      recognitionRef.current = null;
      onNotify?.('Microphone access is unavailable.');
    }
  };

  const sendMessage = (text: string) => {
    const clean = text.trim();
    if (!clean || loading) return;
    if (isListening) stopListening();
    setInput('');
    setMenuOpen(false);
    setAttachOpen(false);
    void onSendPrompt(clean, posts);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessage(input);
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
      sendMessage(input);
    }
  };

  const handleNewChat = () => {
    setMenuOpen(false);
    setAttachOpen(false);
    if (isListening) stopListening();
    if (turns.length > 0) {
      onClearChat();
    }
    setInput('');
    window.setTimeout(() => textareaRef.current?.focus(), 30);
  };

  const hasText = input.trim().length > 0;

  return (
    <section
      aria-label="Shapes AI chat"
      className="h-[100dvh] w-full flex flex-col bg-[#F7F7F5] dark:bg-[#050505] text-[#141413] dark:text-[#F4F4F0] overflow-hidden"
    >
      {/* Minimal Top Bar */}
      <header className="relative z-30 shrink-0 px-3 sm:px-6 pt-[max(0.75rem,env(safe-area-inset-top))] pb-2 flex items-center justify-between max-w-3xl w-full mx-auto">
        <div ref={menuRef} className="relative flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setAttachOpen(false);
              setMenuOpen((prev) => !prev);
            }}
            aria-label="Open Shapes AI menu"
            aria-expanded={menuOpen}
            className="w-11 h-11 rounded-full inline-flex items-center justify-center text-[#141413] dark:text-[#F4F4F0] hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
          >
            <svg
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.1"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <line x1="4" y1="8.5" x2="20" y2="8.5" />
              <line x1="4" y1="15.5" x2="14" y2="15.5" />
            </svg>
          </button>

          <span className="font-display text-base font-semibold tracking-tight text-[#141413] dark:text-[#F4F4F0] whitespace-nowrap">
            Shapes AI
          </span>

          {/* Slide-down Workflow & Navigation Menu */}
          {menuOpen && (
            <div
              role="menu"
              aria-label="Shapes AI workflows and navigation"
              className="absolute left-0 top-12 w-72 max-w-[calc(100vw-24px)] bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-2xl shadow-xl p-2 space-y-1 z-40"
            >
              <p className="px-3 pt-1.5 pb-1 text-[11px] font-medium text-[#686763] dark:text-[#A1A19B]">
                Workflows
              </p>
              {IN_CHAT_WORKFLOWS.map((wf) => {
                const Icon = wf.icon;
                return (
                  <button
                    key={wf.label}
                    type="button"
                    role="menuitem"
                    disabled={loading}
                    onClick={() => sendMessage(wf.prompt)}
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl flex items-center gap-3 text-left text-sm font-medium text-[#141413] dark:text-[#F4F4F0] hover:bg-[#F3F3EE] dark:hover:bg-[#242422] transition-colors disabled:opacity-50"
                  >
                    <Icon className="w-4 h-4 text-[#D94E28] shrink-0" />
                    <span className="truncate">{wf.label}</span>
                  </button>
                );
              })}

              <div className="my-1.5 border-t border-[#E4E4E0] dark:border-[#2A2A27]" />
              <p className="px-3 pt-1 pb-1 text-[11px] font-medium text-[#686763] dark:text-[#A1A19B]">
                Go to
              </p>
              <div className="grid grid-cols-2 gap-1 px-1 pb-1">
                {EXIT_NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onNavigate(item.id);
                      }}
                      className="min-h-[40px] px-2.5 rounded-xl flex items-center gap-2 text-xs font-medium text-[#141413] dark:text-[#F4F4F0] hover:bg-[#F3F3EE] dark:hover:bg-[#242422] transition-colors"
                    >
                      <Icon className="w-4 h-4 text-[#686763] dark:text-[#A1A19B]" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={handleNewChat}
            aria-label="New chat"
            title="New chat"
            className="w-11 h-11 rounded-full inline-flex items-center justify-center text-[#141413] dark:text-[#F4F4F0] hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
          >
            <SquarePen className="w-[19px] h-[19px]" />
          </button>

          <button
            type="button"
            onClick={() => (onBack ? onBack() : onNavigate('feed'))}
            aria-label="Close Shapes AI"
            title="Back"
            className="w-11 h-11 rounded-full inline-flex items-center justify-center text-[#686763] dark:text-[#A1A19B] hover:text-[#141413] dark:hover:text-[#F4F4F0] hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Scrollable Conversation Area (Open calm canvas when empty — no welcome banner) */}
      <div className="flex-1 overflow-y-auto overscroll-contain px-4 sm:px-6 max-w-3xl w-full mx-auto flex flex-col">
        {turns.length === 0 ? (
          <div className="flex-1" />
        ) : (
          <div className="py-4 space-y-5 flex-1">
            {turns.map((turn) => {
              const isUser = turn.role === 'user';
              return (
                <div
                  key={turn.id}
                  className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                >
                  {isUser ? (
                    <div className="max-w-[85%] px-4 py-2.5 rounded-3xl bg-[#141413] dark:bg-[#222220] text-white dark:text-[#F4F4F0] text-[15px] leading-relaxed whitespace-pre-wrap">
                      {turn.text}
                    </div>
                  ) : turn.isError ? (
                    <div className="max-w-[92%] px-4 py-3 rounded-2xl bg-[#FFF5F2] dark:bg-[#241612] border border-[#D94E28]/35 text-[15px] leading-relaxed text-[#141413] dark:text-[#F4F4F0] flex items-start gap-2.5">
                      <AlertCircle className="w-4 h-4 text-[#D94E28] shrink-0 mt-1" />
                      <span className="whitespace-pre-wrap">{turn.text}</span>
                    </div>
                  ) : (
                    <div className="max-w-[94%] text-[15px] leading-[1.65] text-[#141413] dark:text-[#F4F4F0] whitespace-pre-wrap">
                      {turn.text}
                    </div>
                  )}

                  {turn.suggestedRequest && (
                    <div className="mt-3 w-full max-w-sm bg-white dark:bg-[#161615] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-2xl p-4 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-[11px] font-medium text-[#D94E28]">
                            Gadget request ready
                          </p>
                          <p className="font-display text-base font-semibold text-[#141413] dark:text-[#F4F4F0]">
                            {turn.suggestedRequest.modelTitle}
                          </p>
                        </div>
                        <span className="font-mono text-sm font-semibold tabular-nums text-[#141413] dark:text-[#F4F4F0] shrink-0">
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
                          className="w-full min-h-[42px] inline-flex items-center justify-center gap-1.5 py-2 text-xs font-semibold bg-[#141413] dark:bg-[#F4F4F0] text-white dark:text-[#141413] rounded-xl"
                        >
                          <CheckCircle2 className="w-4 h-4 text-[#D94E28]" />
                          <span>Submitted · View Merchant Offers</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={busyAction === 'gadgetRequest'}
                          onClick={() =>
                            void handleConfirmAiRequest(turn.id, turn.suggestedRequest!)
                          }
                          className="w-full min-h-[42px] inline-flex items-center justify-center gap-1.5 py-2 text-xs font-semibold bg-[#D94E28] text-white rounded-xl hover:bg-[#BF411F] disabled:opacity-50 transition-colors"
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
              <div className="flex items-center gap-2 text-sm text-[#686763] dark:text-[#A1A19B] py-1">
                <span className="inline-block w-2 h-2 rounded-full bg-[#D94E28] animate-pulse" />
                <span>Checking Shapes Devices...</span>
              </div>
            )}
            <div ref={listEndRef} />
          </div>
        )}
      </div>

      {/* Bottom Stack: Quick Actions (empty state) + Rounded-Full Pill Composer */}
      <div className="shrink-0 px-3 sm:px-6 pb-[max(0.9rem,env(safe-area-inset-bottom))] pt-1 max-w-3xl w-full mx-auto">
        {turns.length === 0 && (
          <div aria-label="Quick actions" className="mb-2.5 px-1 space-y-0.5">
            {FEATURED_SHORTCUTS.map((wf) => {
              const Icon = wf.icon;
              return (
                <button
                  key={wf.label}
                  type="button"
                  disabled={loading}
                  onClick={() => sendMessage(wf.prompt)}
                  className="w-full min-h-[46px] px-2.5 py-2 rounded-xl flex items-center gap-3.5 text-left text-[15px] font-medium text-[#141413] dark:text-[#F4F4F0] hover:bg-black/5 dark:hover:bg-white/10 active:bg-black/10 dark:active:bg-white/15 transition-colors disabled:opacity-50"
                >
                  <Icon className="w-[19px] h-[19px] text-[#141413]/85 dark:text-[#F4F4F0]/90 shrink-0" />
                  <span className="whitespace-nowrap truncate">{wf.label}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Composer Wrapper with anchored '+' upward menu */}
        <div ref={attachRef} className="relative">
          {attachOpen && (
            <div
              role="menu"
              aria-label="Shapes AI quick actions and tips"
              className="absolute bottom-full left-0 mb-2.5 w-80 max-w-[calc(100vw-24px)] bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-2xl shadow-xl p-2 space-y-1 z-40"
            >
              <p className="px-3 pt-1.5 pb-1 text-[11px] font-medium text-[#686763] dark:text-[#A1A19B]">
                Actions
              </p>
              {IN_CHAT_WORKFLOWS.map((wf) => {
                const Icon = wf.icon;
                return (
                  <button
                    key={wf.label}
                    type="button"
                    role="menuitem"
                    disabled={loading}
                    onClick={() => sendMessage(wf.prompt)}
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl flex items-center gap-3 text-left text-sm font-medium text-[#141413] dark:text-[#F4F4F0] hover:bg-[#F3F3EE] dark:hover:bg-[#242422] transition-colors disabled:opacity-50"
                  >
                    <Icon className="w-4 h-4 text-[#D94E28] shrink-0" />
                    <span className="truncate">{wf.label}</span>
                  </button>
                );
              })}

              <div className="my-1.5 border-t border-[#E4E4E0] dark:border-[#2A2A27]" />
              <div className="flex items-center gap-1.5 px-3 pt-1 pb-1 text-[11px] font-medium text-[#686763] dark:text-[#A1A19B]">
                <Compass className="w-3.5 h-3.5 text-[#D94E28]" />
                <span>Quick prompts</span>
              </div>
              {QUICK_TIPS.map((tip) => (
                <button
                  key={tip.label}
                  type="button"
                  role="menuitem"
                  disabled={loading}
                  onClick={() => sendMessage(tip.prompt)}
                  className="w-full min-h-[40px] px-3 py-2 rounded-xl text-left text-xs font-medium text-[#141413] dark:text-[#F4F4F0] hover:bg-[#F3F3EE] dark:hover:bg-[#242422] transition-colors disabled:opacity-50"
                >
                  {tip.label}
                </button>
              ))}
            </div>
          )}

          <form
            onSubmit={handleSubmit}
            className={`flex items-end gap-1.5 pl-1.5 pr-1.5 py-1.5 bg-white dark:bg-[#1C1C1B] border border-[#E4E4E0] dark:border-[#2C2C2A] shadow-sm focus-within:border-[#141413]/30 dark:focus-within:border-white/25 transition-colors ${
              isMultiline ? 'rounded-3xl' : 'rounded-full'
            }`}
          >
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                setAttachOpen((prev) => !prev);
              }}
              aria-label="Open actions and prompts"
              aria-expanded={attachOpen}
              className="w-10 h-10 rounded-full inline-flex items-center justify-center text-[#141413] dark:text-[#F4F4F0] hover:bg-black/5 dark:hover:bg-white/10 transition-colors shrink-0"
            >
              <Plus
                className={`w-[22px] h-[22px] transition-transform duration-150 ${
                  attachOpen ? 'rotate-45' : ''
                }`}
              />
            </button>

            <textarea
              ref={textareaRef}
              rows={1}
              maxLength={1200}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ask Shapes AI"
              aria-label="Ask Shapes AI"
              className="flex-1 resize-none overflow-y-auto bg-transparent py-2 px-1 text-[16px] leading-6 text-[#141413] dark:text-[#F4F4F0] placeholder:text-[#686763] dark:placeholder:text-[#8E8E88] focus:outline-none max-h-[132px]"
            />

            <button
              type="button"
              onClick={toggleVoiceInput}
              aria-label={isListening ? 'Stop voice input' : 'Start voice input'}
              title={isListening ? 'Stop voice input' : 'Voice input'}
              className={`w-10 h-10 rounded-full inline-flex items-center justify-center transition-colors shrink-0 ${
                isListening
                  ? 'bg-[#D94E28]/15 text-[#D94E28]'
                  : 'text-[#141413]/80 dark:text-[#F4F4F0]/90 hover:bg-black/5 dark:hover:bg-white/10'
              }`}
            >
              {isListening ? <MicOff className="w-[19px] h-[19px]" /> : <Mic className="w-[19px] h-[19px]" />}
            </button>

            {hasText ? (
              <button
                type="submit"
                disabled={loading}
                aria-label="Send message to Shapes AI"
                className="w-10 h-10 rounded-full inline-flex items-center justify-center bg-[#D94E28] text-white hover:bg-[#BF411F] disabled:opacity-45 transition-colors shrink-0"
              >
                <ArrowUp className="w-5 h-5" />
              </button>
            ) : (
              <button
                type="button"
                disabled={loading}
                onClick={() => {
                  const hasSpeech = Boolean(getSpeechRecognitionCtor());
                  if (hasSpeech) {
                    toggleVoiceInput();
                  } else {
                    setAttachOpen((prev) => !prev);
                  }
                }}
                aria-label={isListening ? 'Stop listening' : 'Voice or quick actions'}
                className="w-10 h-10 rounded-full inline-flex items-center justify-center bg-[#D94E28] text-white hover:bg-[#BF411F] disabled:opacity-45 transition-colors shrink-0"
              >
                <AudioLines className={`w-5 h-5 ${isListening ? 'animate-pulse' : ''}`} />
              </button>
            )}
          </form>
        </div>
      </div>
    </section>
  );
}
