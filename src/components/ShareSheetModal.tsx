import { useState } from 'react';
import { Check, Copy, Mail, MessageCircle, Send, Share2, X } from 'lucide-react';
import type { SharePayload } from '../types/marketplace';

interface ShareSheetModalProps {
  payload: SharePayload | null;
  onClose: () => void;
  onNotify: (msg: string) => void;
}

export function ShareSheetModal({ payload, onClose, onNotify }: ShareSheetModalProps) {
  const [copied, setCopied] = useState(false);

  if (!payload) return null;

  const shareMessage = payload.price
    ? `${payload.title} ($${payload.price.toLocaleString()}) — ${payload.text}`
    : `${payload.title} — ${payload.text}`;

  const encodedUrl = encodeURIComponent(payload.url);
  const encodedText = encodeURIComponent(shareMessage);
  const encodedCombined = encodeURIComponent(`${shareMessage} ${payload.url}`);

  const canNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(payload.url);
      setCopied(true);
      onNotify('Link copied to clipboard.');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      onNotify('Could not copy link automatically.');
    }
  };

  const handleNativeShare = async () => {
    if (!canNativeShare) return;
    try {
      await navigator.share({
        title: payload.title,
        text: shareMessage,
        url: payload.url,
      });
      onClose();
    } catch {
      // User cancelled native share sheet
    }
  };

  const platforms = [
    {
      label: 'WhatsApp',
      href: `https://wa.me/?text=${encodedCombined}`,
      icon: MessageCircle,
      tint: 'text-[#1F8A4C] bg-[#1F8A4C]/10',
    },
    {
      label: 'X / Twitter',
      href: `https://twitter.com/intent/tweet?text=${encodedText}&url=${encodedUrl}`,
      icon: Share2,
      tint: 'text-[#141311] dark:text-[#F5F2EC] bg-[#141311]/10 dark:bg-white/10',
    },
    {
      label: 'Telegram',
      href: `https://t.me/share/url?url=${encodedUrl}&text=${encodedText}`,
      icon: Send,
      tint: 'text-[#2285C5] bg-[#2285C5]/10',
    },
    {
      label: 'Email',
      href: `mailto:?subject=${encodeURIComponent(payload.title)}&body=${encodedCombined}`,
      icon: Mail,
      tint: 'text-[#D94E28] bg-[#D94E28]/10',
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-sheet-title"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl border border-[#E6E2DB] dark:border-[#2C2824] bg-white dark:bg-[#191714] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#EFECE6] dark:border-[#26221F] px-5 py-4">
          <div className="flex items-center gap-2">
            <Share2 className="h-4 w-4 text-[#D94E28]" />
            <h2
              id="share-sheet-title"
              className="text-sm font-semibold text-[#141311] dark:text-[#F5F2EC]"
            >
              Share to platforms
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close share sheet"
            className="rounded-lg p-1.5 text-[#6E685F] hover:bg-[#F5F2EC] dark:hover:bg-[#26221F]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="px-5 py-4 space-y-4">
          <div className="flex items-center gap-3 rounded-xl border border-[#EFECE6] dark:border-[#282420] bg-[#FAF8F4] dark:bg-[#201D1A] p-3">
            {payload.imageUrl && (
              <img
                src={payload.imageUrl}
                alt={payload.title}
                className="h-12 w-12 rounded-lg object-cover shrink-0 border border-[#E6E2DB] dark:border-[#2F2A25]"
              />
            )}
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-[#141311] dark:text-[#F5F2EC] truncate">
                {payload.title}
              </p>
              <p className="text-xs text-[#6E685F] dark:text-[#A39B90] truncate">
                {payload.merchantName ? `${payload.merchantName}` : 'Shapes Devices'}
                {typeof payload.price === 'number' ? ` · $${payload.price.toLocaleString()}` : ''}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {platforms.map(({ label, href, icon: Icon, tint }) => (
              <a
                key={label}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                onClick={onClose}
                className="flex flex-col items-center gap-2 rounded-xl border border-[#ECE8E0] dark:border-[#2B2622] px-2 py-3 text-center transition hover:border-[#D94E28]/50 hover:bg-[#FAF8F4] dark:hover:bg-[#221F1B]"
              >
                <span className={`flex h-9 w-9 items-center justify-center rounded-full ${tint}`}>
                  <Icon className="h-4 w-4" />
                </span>
                <span className="text-xs font-medium text-[#2C2824] dark:text-[#E5DFD6]">
                  {label}
                </span>
              </a>
            ))}
          </div>

          {canNativeShare && (
            <button
              type="button"
              onClick={() => void handleNativeShare()}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-[#D94E28]/40 bg-[#D94E28]/10 px-4 py-2.5 text-sm font-semibold text-[#D94E28] hover:bg-[#D94E28]/15"
            >
              <Share2 className="h-4 w-4" />
              <span>More apps on this device</span>
            </button>
          )}

          <div className="flex items-center gap-2 rounded-xl border border-[#E6E2DB] dark:border-[#2C2824] bg-[#FAF8F4] dark:bg-[#1E1B18] p-1.5 pl-3">
            <span className="min-w-0 flex-1 truncate text-xs text-[#5C564E] dark:text-[#A39B90]">
              {payload.url}
            </span>
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="shrink-0 inline-flex items-center gap-1.5 rounded-lg bg-[#141311] dark:bg-[#F5F2EC] px-3 py-1.5 text-xs font-semibold text-white dark:text-[#141311] hover:opacity-90"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copied ? 'Copied' : 'Copy link'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
