import { useEffect, useState } from 'react';
import { LogOut, Trash2, X } from 'lucide-react';
import type { GadgetOrder, GadgetPost, UserProfile } from '../types/marketplace';
import { SafeImage } from './SafeImage';

interface BagDrawerProps {
  open: boolean;
  onClose: () => void;
  userProfile: UserProfile | null;
  bagPosts: GadgetPost[];
  orders: GadgetOrder[];
  defaultCity: string;
  onRemoveFromBag: (postId: string) => void;
  onCheckoutItem: (post: GadgetPost, city: string) => Promise<boolean>;
  onSignOut: () => Promise<void>;
  onRequireSignIn: (reason: string) => void;
}

export function BagDrawer({
  open,
  onClose,
  userProfile,
  bagPosts,
  orders,
  defaultCity,
  onRemoveFromBag,
  onCheckoutItem,
  onSignOut,
  onRequireSignIn,
}: BagDrawerProps) {
  const [city, setCity] = useState(defaultCity);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (defaultCity && !city) setCity(defaultCity);
  }, [defaultCity, city]);

  if (!open) return null;

  const subtotal = bagPosts.reduce((sum, p) => sum + p.price, 0);

  const handleReserveAll = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userProfile) {
      onRequireSignIn('Sign in to buy and check out items in your bag.');
      return;
    }
    if (!city.trim() || bagPosts.length === 0) return;
    setSubmitting(true);
    for (const post of bagPosts) {
      await onCheckoutItem(post, city);
    }
    setSubmitting(false);
    setCity(defaultCity);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping bag and orders"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-[#191918] w-full max-w-md h-full flex flex-col border-l border-[#E4E4E0] dark:border-[#2A2A27]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-[#E4E4E0] dark:border-[#2A2A27] flex items-center justify-between">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#141413] dark:text-[#F4F4F0]">
              Bag &amp; Reservations
            </h2>
            {userProfile && (
              <p className="text-xs text-[#686763] dark:text-[#A1A19B]">
                {userProfile.displayName} · {userProfile.email}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close bag"
            className="p-2 rounded-lg text-[#686763] dark:text-[#A1A19B] hover:text-[#141413] dark:hover:text-[#F4F4F0] hover:bg-[#F7F7F5] dark:hover:bg-[#232320]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {!userProfile && (
            <div className="rounded-xl border border-[#D94E28]/35 bg-[#D94E28]/8 p-4 space-y-2.5">
              <p className="text-xs font-semibold text-[#141413] dark:text-[#F4F4F0]">
                Sign in to save items &amp; check out
              </p>
              <p className="text-xs text-[#686763] dark:text-[#A1A19B]">
                Create a free account to add devices to your bag, place orders, and track delivery.
              </p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onRequireSignIn('Sign in to save items and complete checkout.');
                }}
                className="px-4 py-2 text-xs font-semibold bg-[#D94E28] text-white rounded-lg hover:bg-[#BF411F]"
              >
                Sign in with Google
              </button>
            </div>
          )}

          <div className="space-y-3">
            <h3 className="text-xs font-semibold text-[#686763] dark:text-[#A1A19B]">
              Saved in Bag ({bagPosts.length})
            </h3>
            {bagPosts.length === 0 ? (
              <p className="text-sm text-[#686763] dark:text-[#A1A19B] py-4">
                No gadgets saved in your bag yet.
              </p>
            ) : (
              <>
                <ul className="divide-y divide-[#F0F0EC] dark:divide-[#262623] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl">
                  {bagPosts.map((post) => (
                    <li key={post.id} className="p-3 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-12 h-12 rounded-lg overflow-hidden bg-[#EBEBE6] dark:bg-[#232320] shrink-0">
                          <SafeImage
                            src={post.imageUrl}
                            alt={post.title}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-[#141413] dark:text-[#F4F4F0] truncate">
                            {post.title}
                          </p>
                          <p className="font-mono text-xs text-[#686763] dark:text-[#A1A19B] tabular-nums">
                            ${post.price.toLocaleString()} · {post.merchantName}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onRemoveFromBag(post.id)}
                        aria-label={`Remove ${post.title}`}
                        className="p-1.5 text-[#686763] dark:text-[#A1A19B] hover:text-[#141413] dark:hover:text-[#F4F4F0]"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </li>
                  ))}
                </ul>

                <form onSubmit={handleReserveAll} className="space-y-3 pt-2">
                  <div className="flex items-center justify-between text-sm font-medium text-[#141413] dark:text-[#F4F4F0]">
                    <span>Subtotal</span>
                    <span className="font-mono tabular-nums">${subtotal.toLocaleString()}</span>
                  </div>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={100}
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="Delivery city (e.g., London, New York)"
                    className="w-full px-3 py-2 text-xs bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg text-[#141413] dark:text-[#F4F4F0]"
                  />
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-2.5 text-xs font-medium bg-[#D94E28] text-white rounded-lg hover:bg-[#BF411F] disabled:opacity-50"
                  >
                    {submitting ? 'Reserving...' : 'Reserve All Items'}
                  </button>
                </form>
              </>
            )}
          </div>

          <div className="space-y-3 pt-4 border-t border-[#E4E4E0] dark:border-[#2A2A27]">
            <h3 className="text-xs font-semibold text-[#686763] dark:text-[#A1A19B]">
              Your Orders ({orders.length})
            </h3>
            {orders.length === 0 ? (
              <p className="text-xs text-[#686763] dark:text-[#A1A19B]">
                No completed or reserved orders yet.
              </p>
            ) : (
              <ul className="space-y-2.5">
                {orders.map((ord) => (
                  <li
                    key={ord.id}
                    className="p-3 bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#141413] dark:text-[#F4F4F0] truncate">
                        {ord.itemTitle}
                      </span>
                      <span className="font-mono text-xs text-[#141413] dark:text-[#F4F4F0] tabular-nums">
                        ${ord.price.toLocaleString()}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#686763] dark:text-[#A1A19B]">
                      {ord.merchantName} · {ord.shippingCity} · Status: {ord.status}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {userProfile && (
          <div className="p-4 border-t border-[#E4E4E0] dark:border-[#2A2A27]">
            <button
              type="button"
              onClick={() => {
                void onSignOut();
                onClose();
              }}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-[#141413] dark:text-[#F4F4F0] bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg hover:bg-[#EBEBE6] dark:hover:bg-[#2C2C28]"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign out</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
