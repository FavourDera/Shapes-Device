import { useState } from 'react';
import { Check, Lock, ShieldCheck, ShoppingBag, Store, X } from 'lucide-react';

interface SignInModalProps {
  open: boolean;
  reason: string | null;
  onClose: () => void;
  onSignIn: () => Promise<boolean>;
}

export function SignInModal({ open, reason, onClose, onSignIn }: SignInModalProps) {
  const [loading, setLoading] = useState(false);

  if (!open) return null;

  const handleContinue = async () => {
    setLoading(true);
    try {
      const ok = await onSignIn();
      if (ok) onClose();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs px-4 py-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="signin-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-[#E6E2DB] dark:border-[#2C2824] bg-white dark:bg-[#191714] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#EFECE6] dark:border-[#26221F] px-6 py-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#D94E28]/10 text-[#D94E28]">
              <Lock className="h-5 w-5" />
            </div>
            <div>
              <h2
                id="signin-modal-title"
                className="text-base font-semibold tracking-tight text-[#141311] dark:text-[#F5F2EC]"
              >
                Sign in to continue
              </h2>
              <p className="text-xs text-[#6E685F] dark:text-[#A39B90]">
                Shapes Devices keeps your login session active
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sign in prompt"
            className="rounded-lg p-1.5 text-[#6E685F] hover:bg-[#F5F2EC] dark:hover:bg-[#26221F] dark:text-[#A39B90]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="px-6 py-5 space-y-5">
          <p className="text-sm leading-relaxed text-[#2C2824] dark:text-[#E5DFD6]">
            {reason ||
              'Create a free account or sign in to interact with posts, save items, share listings, and complete purchases.'}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-xl border border-[#ECE8E0] dark:border-[#2B2622] bg-[#FAF8F4] dark:bg-[#1E1B18] p-3.5 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#141311] dark:text-[#F5F2EC]">
                <ShoppingBag className="h-3.5 w-3.5 text-[#D94E28]" />
                <span>Customer Account</span>
              </div>
              <ul className="space-y-1 text-[11px] text-[#5C564E] dark:text-[#A8A095]">
                <li className="flex items-center gap-1.5">
                  <Check className="h-3 w-3 text-[#2B8A5B] shrink-0" />
                  Buy &amp; check out devices
                </li>
                <li className="flex items-center gap-1.5">
                  <Check className="h-3 w-3 text-[#2B8A5B] shrink-0" />
                  Like, comment &amp; share
                </li>
                <li className="flex items-center gap-1.5">
                  <Check className="h-3 w-3 text-[#2B8A5B] shrink-0" />
                  Upgrade via referral code
                </li>
              </ul>
            </div>

            <div className="rounded-xl border border-[#ECE8E0] dark:border-[#2B2622] bg-[#FAF8F4] dark:bg-[#1E1B18] p-3.5 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#141311] dark:text-[#F5F2EC]">
                <Store className="h-3.5 w-3.5 text-[#2563EB]" />
                <span>Merchant Account</span>
              </div>
              <ul className="space-y-1 text-[11px] text-[#5C564E] dark:text-[#A8A095]">
                <li className="flex items-center gap-1.5">
                  <Check className="h-3 w-3 text-[#2563EB] shrink-0" />
                  Everything customers can do
                </li>
                <li className="flex items-center gap-1.5">
                  <Check className="h-3 w-3 text-[#2563EB] shrink-0" />
                  Publish devices &amp; reels
                </li>
                <li className="flex items-center gap-1.5">
                  <Check className="h-3 w-3 text-[#2563EB] shrink-0" />
                  Issue merchant referral codes
                </li>
              </ul>
            </div>
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={() => void handleContinue()}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#D94E28] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#C2411F] disabled:opacity-60"
          >
            <ShieldCheck className="h-4 w-4" />
            <span>{loading ? 'Connecting to Google...' : 'Continue with Google'}</span>
          </button>

          <p className="text-center text-[11px] text-[#7D766D] dark:text-[#8E867B]">
            Your browser remembers your session automatically until you sign out.
          </p>
        </div>
      </div>
    </div>
  );
}
