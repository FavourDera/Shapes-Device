import { useEffect, useState } from 'react';
import {
  Bell,
  Check,
  Lock,
  LogOut,
  MapPin,
  Moon,
  Package,
  ShoppingBag,
  SlidersHorizontal,
  Store,
  Sun,
  Tag,
  User as UserIcon,
} from 'lucide-react';
import type {
  ActiveView,
  GadgetOrder,
  MerchantStore,
  OrderStatus,
  ReferralCode,
  SellRequest,
  UserProfile,
} from '../types/marketplace';
import type { UserPreferences } from '../hooks/useUserPreferences';
import { SafeImage } from './SafeImage';
import { ReferralNetworkPanel } from './ReferralNetworkPanel';

interface ProfileViewProps {
  userProfile: UserProfile | null;
  prefs: UserPreferences;
  onUpdatePref: <K extends keyof UserPreferences>(key: K, val: UserPreferences[K]) => void;
  onToggleTheme: () => void;
  likedCount: number;
  bagCount: number;
  customerRequests: SellRequest[];
  customerOrders: GadgetOrder[];
  merchants: MerchantStore[];
  ownedMerchants: MerchantStore[];
  referralCodes: ReferralCode[];
  busyAction: string | null;
  onSignIn: () => void;
  onSignOut: () => Promise<void>;
  onUpdateDisplayName: (name: string) => Promise<void>;
  onUpdateOrderStatus: (orderId: string, status: OrderStatus) => Promise<void>;
  onGenerateReferralCode: (note?: string, preferredMerchantId?: string) => Promise<ReferralCode | null>;
  onRevokeReferralCode: (code: string) => Promise<void>;
  onRedeemReferralCode: (input: {
    code: string;
    storeName: string;
    handle: string;
    city: string;
    specialty: string;
    bio: string;
  }) => Promise<{ ok: boolean; error?: string; merchantId?: string }>;
  onOpenMerchantStore: (merchantId: string) => void;
  onNavigate: (view: ActiveView) => void;
  onOpenBag: () => void;
  onNotify: (msg: string) => void;
}

export function ProfileView({
  userProfile,
  prefs,
  onUpdatePref,
  onToggleTheme,
  likedCount,
  bagCount,
  customerRequests,
  customerOrders,
  merchants,
  ownedMerchants,
  referralCodes,
  busyAction,
  onSignIn,
  onSignOut,
  onUpdateDisplayName,
  onUpdateOrderStatus,
  onGenerateReferralCode,
  onRevokeReferralCode,
  onRedeemReferralCode,
  onOpenMerchantStore,
  onNavigate,
  onOpenBag,
  onNotify,
}: ProfileViewProps) {
  const [nameDraft, setNameDraft] = useState(userProfile?.displayName || '');
  const [cityDraft, setCityDraft] = useState(prefs.defaultCity);
  const [savingName, setSavingName] = useState(false);

  useEffect(() => {
    setNameDraft(userProfile?.displayName || '');
  }, [userProfile?.displayName]);

  useEffect(() => {
    setCityDraft(prefs.defaultCity);
  }, [prefs.defaultCity]);

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameDraft.trim()) return;
    setSavingName(true);
    await onUpdateDisplayName(nameDraft);
    onUpdatePref('defaultCity', cityDraft.trim());
    setSavingName(false);
  };

  if (!userProfile) {
    return (
      <div className="max-w-2xl mx-auto bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl p-6 sm:p-10 text-center space-y-6">
        <div className="w-14 h-14 rounded-full bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] flex items-center justify-center mx-auto text-[#141413] dark:text-[#F4F4F0]">
          <UserIcon className="w-6 h-6" />
        </div>
        <h1 className="font-display text-2xl font-bold text-[#141413] dark:text-[#F4F4F0]">
          Profile &amp; Preferences
        </h1>

        {/* Visitor Appearance Quick Toggle */}
        <div className="flex items-center justify-between bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg p-4 text-left">
          <div>
            <p className="text-xs font-semibold text-[#141413] dark:text-[#F4F4F0]">
              Appearance Theme
            </p>
            <p className="text-xs text-[#686763] dark:text-[#A1A19B]">
              Switch between light paper and studio dark mode.
            </p>
          </div>
          <button
            type="button"
            onClick={onToggleTheme}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium bg-white dark:bg-[#191918] text-[#141413] dark:text-[#F4F4F0] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
          >
            {prefs.theme === 'dark' ? (
              <>
                <Sun className="w-3.5 h-3.5" />
                <span>Light</span>
              </>
            ) : (
              <>
                <Moon className="w-3.5 h-3.5" />
                <span>Dark</span>
              </>
            )}
          </button>
        </div>

        <button
          type="button"
          onClick={onSignIn}
          className="px-5 py-2.5 text-sm font-medium bg-[#141413] dark:bg-[#F4F4F0] text-white dark:text-[#141413] rounded-lg hover:bg-[#2A2A28] dark:hover:bg-white transition-colors"
        >
          Sign in with Google
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Customer Identity Banner */}
      <section className="bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl p-5 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-center gap-4 min-w-0">
          {userProfile.photoURL ? (
            <SafeImage
              src={userProfile.photoURL}
              alt={userProfile.displayName}
              className="w-14 h-14 sm:w-16 sm:h-16 rounded-full object-cover border border-[#E4E4E0] dark:border-[#2A2A27] shrink-0"
            />
          ) : (
            <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-[#141413] dark:bg-[#F4F4F0] text-white dark:text-[#141413] font-display text-lg font-bold flex items-center justify-center shrink-0">
              {userProfile.displayName.slice(0, 2).toUpperCase()}
            </div>
          )}
          <div className="min-w-0 space-y-1">
            <h1 className="font-display text-xl sm:text-2xl font-bold text-[#141413] dark:text-[#F4F4F0] truncate">
              {userProfile.displayName}
            </h1>
            <p className="text-xs text-[#686763] dark:text-[#A1A19B] truncate">
              {userProfile.email} ·{' '}
              <span className="font-semibold text-[#D94E28] capitalize">
                {userProfile.role === 'admin'
                  ? 'Platform Admin'
                  : userProfile.role === 'merchant'
                  ? 'Verified Merchant'
                  : 'Customer Account'}
              </span>
              {userProfile.referredByName ? ` · Verified by ${userProfile.referredByName}` : ''}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {(userProfile.role === 'merchant' || userProfile.role === 'admin') && (
            <button
              type="button"
              onClick={() => onNavigate('studio')}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#D94E28] text-white rounded-lg hover:bg-[#BF411F] transition-colors whitespace-nowrap"
            >
              <Store className="w-3.5 h-3.5" />
              <span>Merchant Studio</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => onNavigate('stores')}
            className="px-4 py-2 text-xs font-medium bg-[#F7F7F5] dark:bg-[#232320] text-[#141413] dark:text-[#F4F4F0] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg hover:bg-[#EBEBE6] dark:hover:bg-[#2C2C28] transition-colors whitespace-nowrap"
          >
            Browse Stores
          </button>

          <button
            type="button"
            onClick={() => void onSignOut()}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#F7F7F5] dark:bg-[#232320] text-[#141413] dark:text-[#F4F4F0] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg hover:bg-[#EBEBE6] dark:hover:bg-[#2C2C28] transition-colors whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign out</span>
          </button>
        </div>
      </section>

      {/* Distinct Account Role Privileges & Next Steps */}
      <section className="bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F0F0EC] dark:border-[#262623] pb-4">
          <div className="flex items-center gap-2">
            <Lock className="w-4 h-4 text-[#D94E28]" />
            <h2 className="font-display text-lg font-semibold text-[#141413] dark:text-[#F4F4F0]">
              {userProfile.role === 'merchant' || userProfile.role === 'admin'
                ? 'Merchant Privileges & Publishing Access'
                : 'Customer Privileges & Next Steps'}
            </h2>
          </div>
          {userProfile.role === 'merchant' || userProfile.role === 'admin' ? (
            <button
              type="button"
              onClick={() => onNavigate('studio')}
              className="px-3.5 py-2 text-xs font-medium bg-[#D94E28] text-white rounded-lg hover:bg-[#BF411F] transition-colors whitespace-nowrap"
            >
              Publish Devices &amp; Reels
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onNavigate('sell')}
              className="px-3.5 py-2 text-xs font-medium bg-[#D94E28] text-white rounded-lg hover:bg-[#BF411F] transition-colors whitespace-nowrap"
            >
              Sell / Trade-In via Store
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs leading-relaxed">
          <div className="p-4 rounded-lg bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] space-y-1">
            <p className="font-semibold text-[#141413] dark:text-[#F4F4F0]">
              Buy, Like, Comment &amp; Share
            </p>
            <p className="text-[#686763] dark:text-[#A1A19B]">
              Signed-in accounts can reserve devices, check out, comment on listings, like posts &amp;
              reels, and share across platforms.
            </p>
          </div>
          <div className="p-4 rounded-lg bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] space-y-1">
            <p className="font-semibold text-[#141413] dark:text-[#F4F4F0]">
              {userProfile.role === 'merchant' || userProfile.role === 'admin'
                ? 'Post Devices & Hardware Reels'
                : 'Referral-Only Merchant Upgrade'}
            </p>
            <p className="text-[#686763] dark:text-[#A1A19B]">
              {userProfile.role === 'merchant' || userProfile.role === 'admin'
                ? 'List your devices and upload 9:16 reels from Merchant Studio for customers and other merchants to buy.'
                : 'Direct posting is reserved for verified merchants. Enter a referral verification code below to unlock your store.'}
            </p>
          </div>
          <div className="p-4 rounded-lg bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] space-y-1">
            <p className="font-semibold text-[#141413] dark:text-[#F4F4F0]">
              {userProfile.role === 'merchant' || userProfile.role === 'admin'
                ? 'Traceable Referral Verification'
                : 'Live Delivery & Protection'}
            </p>
            <p className="text-[#686763] dark:text-[#A1A19B]">
              {userProfile.role === 'merchant' || userProfile.role === 'admin'
                ? 'Generate single-use verification codes below to onboard trusted partners with full accountability lineage.'
                : 'Track couriers on Google Maps in Delivery, monitor prices, and buy with Shapes Devices buyer protection.'}
            </p>
          </div>
        </div>
      </section>

      {/* Referral Upgrade (Customers) OR Referral Code Generator & Accountability Network (Merchants/Admins) */}
      <ReferralNetworkPanel
        userProfile={userProfile}
        merchants={merchants}
        ownedMerchants={ownedMerchants}
        referralCodes={referralCodes}
        busyAction={busyAction}
        onGenerateCode={onGenerateReferralCode}
        onRevokeCode={onRevokeReferralCode}
        onRedeemAndUpgrade={onRedeemReferralCode}
        onOpenMerchantStudio={() => onNavigate('studio')}
        onOpenMerchantStore={onOpenMerchantStore}
        onNotify={onNotify}
      />

      {/* Metrics Row */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl p-4 space-y-1">
          <p className="text-xs text-[#686763] dark:text-[#A1A19B]">Liked Items</p>
          <p className="font-mono text-2xl font-semibold text-[#141413] dark:text-[#F4F4F0] tabular-nums">
            {likedCount}
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenBag}
          className="bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl p-4 space-y-1 text-left hover:border-[#141413] dark:hover:border-[#F4F4F0] transition-colors"
        >
          <p className="text-xs text-[#686763] dark:text-[#A1A19B] flex items-center justify-between">
            <span>Saved in Bag</span>
            <ShoppingBag className="w-3.5 h-3.5" />
          </p>
          <p className="font-mono text-2xl font-semibold text-[#141413] dark:text-[#F4F4F0] tabular-nums">
            {bagCount}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('sell')}
          className="bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl p-4 space-y-1 text-left hover:border-[#141413] dark:hover:border-[#F4F4F0] transition-colors"
        >
          <p className="text-xs text-[#686763] dark:text-[#A1A19B] flex items-center justify-between">
            <span>Sell Inquiries</span>
            <Tag className="w-3.5 h-3.5" />
          </p>
          <p className="font-mono text-2xl font-semibold text-[#141413] dark:text-[#F4F4F0] tabular-nums">
            {customerRequests.length}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('delivery')}
          className="bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl p-4 space-y-1 text-left hover:border-[#141413] dark:hover:border-[#F4F4F0] transition-colors"
        >
          <p className="text-xs text-[#686763] dark:text-[#A1A19B] flex items-center justify-between">
            <span>Orders</span>
            <Package className="w-3.5 h-3.5" />
          </p>
          <p className="font-mono text-2xl font-semibold text-[#141413] dark:text-[#F4F4F0] tabular-nums">
            {customerOrders.length}
          </p>
        </button>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: User Account Settings & Customizations */}
        <div className="lg:col-span-5 space-y-6">
          <form
            onSubmit={handleSaveName}
            className="bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl p-5 sm:p-6 space-y-4"
          >
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4 text-[#D94E28]" />
              <h2 className="font-display text-lg font-semibold text-[#141413] dark:text-[#F4F4F0]">
                Account Settings &amp; Customizations
              </h2>
            </div>

            <label className="block text-xs font-medium text-[#141413] dark:text-[#F4F4F0]">
              Display Name
              <input
                type="text"
                required
                minLength={1}
                maxLength={80}
                value={nameDraft}
                onChange={(e) => setNameDraft(e.target.value)}
                className="mt-1.5 w-full px-3 py-2 text-sm bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg text-[#141413] dark:text-[#F4F4F0] focus:outline-none focus:border-[#141413] dark:focus:border-[#F4F4F0]"
              />
            </label>

            <label className="block text-xs font-medium text-[#141413] dark:text-[#F4F4F0]">
              Default Delivery City
              <input
                type="text"
                maxLength={100}
                value={cityDraft}
                onChange={(e) => setCityDraft(e.target.value)}
                placeholder="e.g., Zurich, Berlin, Austin"
                className="mt-1.5 w-full px-3 py-2 text-sm bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg text-[#141413] dark:text-[#F4F4F0] focus:outline-none focus:border-[#141413] dark:focus:border-[#F4F4F0]"
              />
            </label>

            <button
              type="submit"
              disabled={savingName}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#141413] dark:bg-[#F4F4F0] text-white dark:text-[#141413] rounded-lg hover:bg-[#2A2A28] dark:hover:bg-white disabled:opacity-50"
            >
              <Check className="w-3.5 h-3.5" />
              <span>{savingName ? 'Saving...' : 'Save Account Details'}</span>
            </button>

            {/* Appearance & Density Customizations */}
            <div className="pt-4 border-t border-[#F0F0EC] dark:border-[#262623] space-y-4">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold text-[#141413] dark:text-[#F4F4F0]">
                    Theme Mode
                  </p>
                  <p className="text-xs text-[#686763] dark:text-[#A1A19B]">
                    Toggle Light or Dark workspace
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onToggleTheme}
                  className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium bg-[#F7F7F5] dark:bg-[#232320] text-[#141413] dark:text-[#F4F4F0] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
                >
                  {prefs.theme === 'dark' ? (
                    <>
                      <Sun className="w-3.5 h-3.5 text-[#D94E28]" />
                      <span>Dark Active</span>
                    </>
                  ) : (
                    <>
                      <Moon className="w-3.5 h-3.5" />
                      <span>Light Active</span>
                    </>
                  )}
                </button>
              </div>

              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold text-[#141413] dark:text-[#F4F4F0]">
                    Feed Card Density
                  </p>
                  <p className="text-xs text-[#686763] dark:text-[#A1A19B]">
                    Adjust spacing on hardware feed cards
                  </p>
                </div>
                <div className="flex items-center gap-1 p-1 bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg">
                  <button
                    type="button"
                    onClick={() => onUpdatePref('density', 'comfortable')}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md ${
                      prefs.density === 'comfortable'
                        ? 'bg-white dark:bg-[#191918] text-[#141413] dark:text-[#F4F4F0] shadow-xs'
                        : 'text-[#686763] dark:text-[#A1A19B]'
                    }`}
                  >
                    Comfortable
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdatePref('density', 'compact')}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md ${
                      prefs.density === 'compact'
                        ? 'bg-white dark:bg-[#191918] text-[#141413] dark:text-[#F4F4F0] shadow-xs'
                        : 'text-[#686763] dark:text-[#A1A19B]'
                    }`}
                  >
                    Compact
                  </button>
                </div>
              </div>
            </div>

            {/* Notification Preferences */}
            <div className="pt-4 border-t border-[#F0F0EC] dark:border-[#262623] space-y-3">
              <p className="text-xs font-semibold text-[#141413] dark:text-[#F4F4F0] flex items-center gap-1.5">
                <Bell className="w-3.5 h-3.5 text-[#D94E28]" />
                <span>Notification Preferences</span>
              </p>

              <label className="flex items-center justify-between text-xs text-[#686763] dark:text-[#A1A19B] cursor-pointer">
                <span>Order &amp; reservation updates</span>
                <input
                  type="checkbox"
                  checked={prefs.notifyOrders}
                  onChange={(e) => onUpdatePref('notifyOrders', e.target.checked)}
                  className="accent-[#D94E28] w-4 h-4"
                />
              </label>

              <label className="flex items-center justify-between text-xs text-[#686763] dark:text-[#A1A19B] cursor-pointer">
                <span>Shapes Devices offers &amp; trade-in messages</span>
                <input
                  type="checkbox"
                  checked={prefs.notifyMerchantOffers}
                  onChange={(e) => onUpdatePref('notifyMerchantOffers', e.target.checked)}
                  className="accent-[#D94E28] w-4 h-4"
                />
              </label>

              <label className="flex items-center justify-between text-xs text-[#686763] dark:text-[#A1A19B] cursor-pointer">
                <span>New Shapes drops &amp; hardware reels</span>
                <input
                  type="checkbox"
                  checked={prefs.notifyNewDrops}
                  onChange={(e) => onUpdatePref('notifyNewDrops', e.target.checked)}
                  className="accent-[#D94E28] w-4 h-4"
                />
              </label>
            </div>
          </form>
        </div>

        {/* Right: Orders & Recent Sell Inquiries */}
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl divide-y divide-[#F0F0EC] dark:divide-[#262623]">
            <div className="px-5 py-4 flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold text-[#141413] dark:text-[#F4F4F0]">
                Your Reservations &amp; Orders
              </h2>
              <span className="font-mono text-xs text-[#686763] dark:text-[#A1A19B] tabular-nums">
                {customerOrders.length}
              </span>
            </div>

            {customerOrders.length === 0 ? (
              <div className="p-6 text-sm text-[#686763] dark:text-[#A1A19B]">
                No orders placed yet. Browse the Feed to reserve verified hardware.
              </div>
            ) : (
              customerOrders.map((ord) => (
                <div
                  key={ord.id}
                  className="p-4 flex flex-wrap items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-12 h-12 rounded-lg overflow-hidden bg-[#EBEBE6] dark:bg-[#232320] shrink-0">
                      <SafeImage
                        src={ord.itemImageUrl}
                        alt={ord.itemTitle}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#141413] dark:text-[#F4F4F0] truncate">
                        {ord.itemTitle}
                      </p>
                      <p className="text-xs text-[#686763] dark:text-[#A1A19B]">
                        {ord.merchantName} · {ord.shippingCity} ·{' '}
                        <span className="font-mono text-[#141413] dark:text-[#F4F4F0] tabular-nums">
                          ${ord.price.toLocaleString()}
                        </span>
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-xs font-medium text-[#D94E28]">{ord.status}</span>
                    <button
                      type="button"
                      onClick={() => onNavigate('delivery')}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg text-[#141413] dark:text-[#F4F4F0] hover:bg-[#F7F7F5] dark:hover:bg-[#232320]"
                    >
                      <MapPin className="w-3 h-3 text-[#D94E28]" />
                      <span>Track</span>
                    </button>
                    {ord.status === 'reserved' && (
                      <button
                        type="button"
                        onClick={() => void onUpdateOrderStatus(ord.id, 'cancelled')}
                        className="px-2.5 py-1 text-xs border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg text-[#686763] dark:text-[#A1A19B] hover:text-[#141413] dark:hover:text-[#F4F4F0]"
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl divide-y divide-[#F0F0EC] dark:divide-[#262623]">
            <div className="px-5 py-4 flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold text-[#141413] dark:text-[#F4F4F0]">
                Your Sell-to-Shapes Inquiries
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('sell')}
                className="text-xs font-medium text-[#D94E28] hover:underline"
              >
                Open Inquiries
              </button>
            </div>
            {customerRequests.length === 0 ? (
              <div className="p-6 text-sm text-[#686763] dark:text-[#A1A19B]">
                You haven&apos;t submitted a gadget to Shapes Devices yet.
              </div>
            ) : (
              customerRequests.map((req) => (
                <button
                  key={req.id}
                  type="button"
                  onClick={() => onNavigate('sell')}
                  className="w-full p-4 text-left flex items-center justify-between gap-4 hover:bg-[#FAF9F6] dark:hover:bg-[#232320] transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#141413] dark:text-[#F4F4F0] truncate">
                      {req.gadgetTitle}
                    </p>
                    <p className="text-xs text-[#686763] dark:text-[#A1A19B]">
                      To {req.merchantName} · {req.status}
                    </p>
                  </div>
                  <span className="font-mono text-xs text-[#141413] dark:text-[#F4F4F0] tabular-nums shrink-0">
                    ${req.askingPrice.toLocaleString()}
                  </span>
                </button>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
