import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  Check,
  ChevronRight,
  CircleHelp,
  DollarSign,
  Download,
  FileText,
  History,
  Info,
  Link2,
  Lock,
  LogOut,
  MapPin,
  MessageSquare,
  MessageSquarePlus,
  Moon,
  Package,
  Play,
  Radio,
  Settings,
  Shield,
  ShieldCheck,
  SlidersHorizontal,
  Store,
  Sun,
  Tag,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import type {
  ActiveView,
  GadgetOrder,
  GadgetRequest,
  MerchantEnquiry,
  MerchantStore,
  OrderStatus,
  ReferralCode,
  UserProfile,
} from '../types/marketplace';
import type { UserPreferences } from '../hooks/useUserPreferences';
import { ReferralNetworkPanel } from './ReferralNetworkPanel';
import { SafeImage } from './SafeImage';

export type SettingsPanelId =
  | 'root'
  | 'general'
  | 'accounts'
  | 'referrals'
  | 'currency'
  | 'notifications'
  | 'orders'
  | 'history'
  | 'data'
  | 'privacy'
  | 'connected'
  | 'playback'
  | 'offline'
  | 'feedback';

interface SettingsViewProps {
  open: boolean;
  initialPanel?: SettingsPanelId;
  onClose: () => void;
  userProfile: UserProfile | null;
  prefs: UserPreferences;
  onUpdatePref: <K extends keyof UserPreferences>(key: K, val: UserPreferences[K]) => void;
  onToggleTheme: () => void;
  onClearHistory: () => void;
  onResetLocalCache: () => void;
  bagCount: number;
  likedCount: number;
  customerOrders: GadgetOrder[];
  gadgetRequests: GadgetRequest[];
  customerEnquiries: MerchantEnquiry[];
  merchants: MerchantStore[];
  ownedMerchants: MerchantStore[];
  referralCodes: ReferralCode[];
  isNativeAdminOrMerchant: boolean;
  viewAsCustomer: boolean;
  setViewAsCustomer: (val: boolean) => void;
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
  onOpenMerchantStore: (merchantId: string, subpage?: 'channel' | 'info' | 'rules') => void;
  onNavigate: (view: ActiveView) => void;
  onNotify: (msg: string) => void;
}

const PANEL_TITLES: Record<SettingsPanelId, string> = {
  root: 'Settings',
  general: 'General',
  accounts: 'Switch or manage account',
  referrals: 'Referral & merchant access',
  currency: 'Currency & pricing',
  notifications: 'Notifications',
  orders: 'Purchases and orders',
  history: 'Manage all history',
  data: 'Your data in Shapes',
  privacy: 'Privacy',
  connected: 'Connected apps',
  playback: 'Playback',
  offline: 'Offline cache',
  feedback: 'Send feedback',
};

function ToggleRow({
  label,
  subtitle,
  checked,
  onChange,
}: {
  label: string;
  subtitle?: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="w-full min-h-[56px] px-4 py-3 flex items-center justify-between gap-4 text-left hover:bg-[#EBEBE6]/60 dark:hover:bg-[#232320]/70 transition-colors"
    >
      <div className="min-w-0">
        <p className="text-sm font-medium text-[#141413] dark:text-[#F4F4F0]">{label}</p>
        {subtitle && (
          <p className="text-xs text-[#686763] dark:text-[#A1A19B] mt-0.5">{subtitle}</p>
        )}
      </div>
      <span
        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
          checked ? 'bg-[#D94E28]' : 'bg-[#D6D6D0] dark:bg-[#3A3A36]'
        }`}
      >
        <span
          className={`inline-block h-4.5 w-4.5 rounded-full bg-white shadow-xs transition-transform ${
            checked ? 'translate-x-[22px]' : 'translate-x-[3px]'
          }`}
        />
      </span>
    </button>
  );
}

function SettingListRow({
  icon: Icon,
  label,
  value,
  onClick,
}: {
  icon: typeof Settings;
  label: string;
  value?: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full min-h-[52px] px-4 py-3 flex items-center justify-between gap-4 text-left hover:bg-[#EBEBE6]/70 dark:hover:bg-[#1E1E1C] active:bg-[#E2E2DC] dark:active:bg-[#252522] transition-colors"
    >
      <span className="flex items-center gap-5 min-w-0">
        <Icon className="w-[21px] h-[21px] text-[#141413] dark:text-[#F4F4F0] shrink-0 stroke-[1.75]" />
        <span className="text-[15px] font-normal text-[#141413] dark:text-[#F4F4F0] truncate">
          {label}
        </span>
      </span>
      {value ? (
        <span className="text-xs text-[#686763] dark:text-[#A1A19B] shrink-0 flex items-center gap-1.5">
          <span>{value}</span>
          <ChevronRight className="w-4 h-4 opacity-60" />
        </span>
      ) : null}
    </button>
  );
}

export function SettingsView({
  open,
  initialPanel = 'root',
  onClose,
  userProfile,
  prefs,
  onUpdatePref,
  onToggleTheme,
  onClearHistory,
  onResetLocalCache,
  bagCount,
  likedCount,
  customerOrders,
  gadgetRequests,
  customerEnquiries,
  merchants,
  ownedMerchants,
  referralCodes,
  isNativeAdminOrMerchant,
  viewAsCustomer,
  setViewAsCustomer,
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
  onNotify,
}: SettingsViewProps) {
  const [panel, setPanel] = useState<SettingsPanelId>(initialPanel);
  const [nameDraft, setNameDraft] = useState(userProfile?.displayName || '');
  const [cityDraft, setCityDraft] = useState(prefs.defaultCity);
  const [savingGeneral, setSavingGeneral] = useState(false);

  const [fbName, setFbName] = useState(userProfile?.displayName || '');
  const [fbSubject, setFbSubject] = useState('');
  const [fbDetails, setFbDetails] = useState('');
  const [fbSubmitting, setFbSubmitting] = useState(false);
  const [fbDone, setFbDone] = useState(false);

  useEffect(() => {
    if (open) {
      setPanel(initialPanel);
    }
  }, [open, initialPanel]);

  useEffect(() => {
    setNameDraft(userProfile?.displayName || '');
    setFbName(userProfile?.displayName || '');
  }, [userProfile?.displayName]);

  useEffect(() => {
    setCityDraft(prefs.defaultCity);
  }, [prefs.defaultCity]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (panel !== 'root') {
          setPanel('root');
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, panel, onClose]);

  if (!open) return null;

  const isMerchant = userProfile?.role === 'merchant' || userProfile?.role === 'admin';

  const handleSaveGeneral = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingGeneral(true);
    if (userProfile && nameDraft.trim() && nameDraft.trim() !== userProfile.displayName) {
      await onUpdateDisplayName(nameDraft.trim());
    }
    onUpdatePref('defaultCity', cityDraft.trim());
    setSavingGeneral(false);
    onNotify('Settings saved.');
  };

  const handleExportData = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      account: userProfile
        ? {
            displayName: userProfile.displayName,
            email: userProfile.email,
            role: userProfile.role,
          }
        : null,
      preferences: {
        theme: prefs.theme,
        density: prefs.density,
        currency: prefs.currency,
        defaultCity: prefs.defaultCity,
        autoplayReels: prefs.autoplayReels,
        privacyPublicActivity: prefs.privacyPublicActivity,
        notifications: {
          orders: prefs.notifyOrders,
          merchantOffers: prefs.notifyMerchantOffers,
          newDrops: prefs.notifyNewDrops,
          aiReplies: prefs.notifyAiReplies,
        },
      },
      summary: {
        likedCount,
        bagCount,
        ordersCount: customerOrders.length,
        gadgetRequestsCount: gadgetRequests.length,
        enquiriesCount: customerEnquiries.length,
        recentlyViewedCount: prefs.recentPostIds.length,
      },
      recentPostIds: prefs.recentPostIds,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `shapes-data-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify('Data summary downloaded.');
  };

  const handleSubmitFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    const customerName = (fbName || userProfile?.displayName || 'Shapes Visitor').trim();
    const title = fbSubject.trim();
    if (!title || !fbDetails.trim()) return;

    setFbSubmitting(true);
    try {
      const res = await fetch('/api/public/submissions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'feedback',
          customerName,
          customerEmail: userProfile?.email || undefined,
          title: `[Feedback] ${title}`,
          category: 'Feedback',
          price: 0,
          city: prefs.defaultCity || undefined,
          details: fbDetails.trim(),
        }),
      });
      if (!res.ok) throw new Error('Unable to send feedback right now.');
      setFbDone(true);
      setFbSubject('');
      setFbDetails('');
      onNotify('Feedback received. Thank you.');
    } catch {
      onNotify('Could not send feedback. Please try again.');
    } finally {
      setFbSubmitting(false);
    }
  };

  const jumpAndClose = (fn: () => void) => {
    onClose();
    fn();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={PANEL_TITLES[panel]}
      className="fixed inset-0 z-50 bg-[#F7F7F5] dark:bg-[#111110] text-[#141413] dark:text-[#F4F4F0] flex flex-col overflow-hidden"
    >
      {/* Top Bar matching reference: × Settings (or ← Subpage title) */}
      <header className="sticky top-0 z-10 h-14 shrink-0 px-2 sm:px-4 flex items-center gap-2 bg-[#F7F7F5]/95 dark:bg-[#111110]/95 backdrop-blur-md border-b border-[#E4E4E0]/70 dark:border-[#2A2A27]/70">
        <button
          type="button"
          onClick={() => (panel === 'root' ? onClose() : setPanel('root'))}
          aria-label={panel === 'root' ? 'Close settings' : 'Back to settings'}
          className="w-11 h-11 rounded-full inline-flex items-center justify-center text-[#141413] dark:text-[#F4F4F0] hover:bg-[#EBEBE6] dark:hover:bg-[#1E1E1C] transition-colors shrink-0"
        >
          {panel === 'root' ? <X className="w-5 h-5" /> : <ArrowLeft className="w-5 h-5" />}
        </button>
        <h1 className="font-display text-lg font-bold tracking-tight truncate">
          {PANEL_TITLES[panel]}
        </h1>
      </header>

      <div className="flex-1 overflow-y-auto pb-12">
        <div className="max-w-2xl mx-auto">
          {panel === 'root' && (
            <div className="py-2">
              {/* Group 1: Account */}
              <section className="py-2">
                <h2 className="px-4 pt-3 pb-2 text-[15px] font-bold text-[#141413] dark:text-[#F4F4F0]">
                  Account
                </h2>
                <SettingListRow
                  icon={Settings}
                  label="General"
                  value={prefs.defaultCity || (prefs.theme === 'dark' ? 'Dark' : 'Light')}
                  onClick={() => setPanel('general')}
                />
                <SettingListRow
                  icon={Users}
                  label="Switch or manage account"
                  value={
                    !userProfile
                      ? 'Signed out'
                      : isNativeAdminOrMerchant && !viewAsCustomer
                      ? 'Merchant'
                      : 'Customer'
                  }
                  onClick={() => setPanel('accounts')}
                />
                <SettingListRow
                  icon={ShieldCheck}
                  label="Referral & merchant access"
                  value={isMerchant ? `${referralCodes.length} codes` : 'Upgrade'}
                  onClick={() => setPanel('referrals')}
                />
                <SettingListRow
                  icon={DollarSign}
                  label="Currency & pricing"
                  value={prefs.currency === 'NGN' ? 'NGN (₦)' : 'USD ($)'}
                  onClick={() => setPanel('currency')}
                />
                <SettingListRow
                  icon={Bell}
                  label="Notifications"
                  onClick={() => setPanel('notifications')}
                />
                <SettingListRow
                  icon={Tag}
                  label="Purchases and orders"
                  value={customerOrders.length > 0 ? String(customerOrders.length) : undefined}
                  onClick={() => setPanel('orders')}
                />
                <SettingListRow
                  icon={MessageSquare}
                  label="Gadget requests & enquiries"
                  value={
                    gadgetRequests.length + customerEnquiries.length > 0
                      ? String(gadgetRequests.length + customerEnquiries.length)
                      : undefined
                  }
                  onClick={() => jumpAndClose(() => onNavigate('request_gadget'))}
                />
                <SettingListRow
                  icon={History}
                  label="Manage all history"
                  value={prefs.recentPostIds.length > 0 ? `${prefs.recentPostIds.length}` : undefined}
                  onClick={() => setPanel('history')}
                />
                <SettingListRow
                  icon={Shield}
                  label="Your data in Shapes"
                  onClick={() => setPanel('data')}
                />
                <SettingListRow
                  icon={Lock}
                  label="Privacy"
                  onClick={() => setPanel('privacy')}
                />
                <SettingListRow
                  icon={Link2}
                  label="Connected apps"
                  value={userProfile ? 'Google' : 'None'}
                  onClick={() => setPanel('connected')}
                />
              </section>

              <div className="my-2 border-t border-[#E4E4E0] dark:border-[#2A2A27]" />

              {/* Group 2: Display & preferences */}
              <section className="py-2">
                <h2 className="px-4 pt-3 pb-2 text-[15px] font-bold text-[#141413] dark:text-[#F4F4F0]">
                  Display &amp; preferences
                </h2>
                <SettingListRow
                  icon={prefs.theme === 'dark' ? Sun : Moon}
                  label="Appearance"
                  value={prefs.theme === 'dark' ? 'Dark' : 'Light'}
                  onClick={onToggleTheme}
                />
                <SettingListRow
                  icon={SlidersHorizontal}
                  label="Feed & card density"
                  value={prefs.density === 'compact' ? 'Compact' : 'Comfortable'}
                  onClick={() =>
                    onUpdatePref(
                      'density',
                      prefs.density === 'comfortable' ? 'compact' : 'comfortable',
                    )
                  }
                />
                <SettingListRow
                  icon={Play}
                  label="Playback"
                  value={prefs.autoplayReels ? 'Autoplay' : 'Tap to play'}
                  onClick={() => setPanel('playback')}
                />
                <SettingListRow
                  icon={Download}
                  label="Offline cache"
                  onClick={() => setPanel('offline')}
                />
                <SettingListRow
                  icon={Upload}
                  label="Upload"
                  value={isMerchant ? 'Studio' : 'Merchants'}
                  onClick={() =>
                    isMerchant
                      ? jumpAndClose(() => {
                          setViewAsCustomer(false);
                          onNavigate('studio');
                        })
                      : setPanel('referrals')
                  }
                />
                <SettingListRow
                  icon={Radio}
                  label="Live chat"
                  value="Shapes AI"
                  onClick={() => jumpAndClose(() => onNavigate('ai'))}
                />
              </section>

              <div className="my-2 border-t border-[#E4E4E0] dark:border-[#2A2A27]" />

              {/* Group 3: Help and policies */}
              <section className="py-2">
                <h2 className="px-4 pt-3 pb-2 text-[15px] font-bold text-[#141413] dark:text-[#F4F4F0]">
                  Help and policies
                </h2>
                <SettingListRow
                  icon={CircleHelp}
                  label="Help"
                  onClick={() => jumpAndClose(() => onNavigate('ai'))}
                />
                <SettingListRow
                  icon={MessageSquarePlus}
                  label="Send feedback"
                  onClick={() => {
                    setFbDone(false);
                    setPanel('feedback');
                  }}
                />
                <SettingListRow
                  icon={FileText}
                  label="Shapes Terms of Service"
                  onClick={() =>
                    jumpAndClose(() => onOpenMerchantStore('shapes_inc', 'rules'))
                  }
                />
                <SettingListRow
                  icon={Info}
                  label="About"
                  onClick={() =>
                    jumpAndClose(() => onOpenMerchantStore('shapes_inc', 'info'))
                  }
                />
              </section>
            </div>
          )}

          {/* SUB-PANEL: General */}
          {panel === 'general' && (
            <form onSubmit={handleSaveGeneral} className="p-4 sm:p-6 space-y-5">
              {userProfile ? (
                <label className="block text-xs font-medium text-[#141413] dark:text-[#F4F4F0]">
                  Display Name
                  <input
                    type="text"
                    required
                    minLength={1}
                    maxLength={80}
                    value={nameDraft}
                    onChange={(e) => setNameDraft(e.target.value)}
                    className="mt-1.5 w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl text-[#141413] dark:text-[#F4F4F0] focus:outline-none focus:border-[#141413] dark:focus:border-[#F4F4F0]"
                  />
                </label>
              ) : (
                <div className="bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl p-4 flex items-center justify-between gap-4">
                  <span className="text-sm text-[#686763] dark:text-[#A1A19B]">
                    Sign in to edit your account name.
                  </span>
                  <button
                    type="button"
                    onClick={onSignIn}
                    className="px-4 py-2 text-xs font-semibold rounded-full bg-[#141413] dark:bg-[#F4F4F0] text-white dark:text-[#141413] shrink-0"
                  >
                    Sign in
                  </button>
                </div>
              )}

              <label className="block text-xs font-medium text-[#141413] dark:text-[#F4F4F0]">
                Default Delivery City
                <input
                  type="text"
                  maxLength={100}
                  value={cityDraft}
                  onChange={(e) => setCityDraft(e.target.value)}
                  placeholder="e.g., Lagos, Abuja, Nsukka, Port Harcourt"
                  className="mt-1.5 w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl text-[#141413] dark:text-[#F4F4F0] focus:outline-none focus:border-[#141413] dark:focus:border-[#F4F4F0]"
                />
              </label>

              <div className="bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl divide-y divide-[#F0F0EC] dark:divide-[#262623]">
                <div className="px-4 py-3.5 flex items-center justify-between gap-4">
                  <span className="text-sm font-medium">Appearance</span>
                  <div className="flex items-center gap-1 p-1 bg-[#F7F7F5] dark:bg-[#232320] rounded-lg">
                    <button
                      type="button"
                      onClick={() => onUpdatePref('theme', 'light')}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md inline-flex items-center gap-1.5 ${
                        prefs.theme === 'light'
                          ? 'bg-white text-[#141413] shadow-xs'
                          : 'text-[#686763] dark:text-[#A1A19B]'
                      }`}
                    >
                      <Sun className="w-3.5 h-3.5" />
                      <span>Light</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdatePref('theme', 'dark')}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md inline-flex items-center gap-1.5 ${
                        prefs.theme === 'dark'
                          ? 'bg-[#191918] text-[#F4F4F0] shadow-xs'
                          : 'text-[#686763] dark:text-[#A1A19B]'
                      }`}
                    >
                      <Moon className="w-3.5 h-3.5" />
                      <span>Dark</span>
                    </button>
                  </div>
                </div>

                <div className="px-4 py-3.5 flex items-center justify-between gap-4">
                  <span className="text-sm font-medium">Feed card density</span>
                  <div className="flex items-center gap-1 p-1 bg-[#F7F7F5] dark:bg-[#232320] rounded-lg">
                    <button
                      type="button"
                      onClick={() => onUpdatePref('density', 'comfortable')}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md ${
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
                      className={`px-3 py-1.5 text-xs font-medium rounded-md ${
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

              <button
                type="submit"
                disabled={savingGeneral}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-2.5 text-sm font-semibold rounded-full bg-[#141413] dark:bg-[#F4F4F0] text-white dark:text-[#141413] hover:opacity-90 disabled:opacity-50"
              >
                <Check className="w-4 h-4" />
                <span>{savingGeneral ? 'Saving...' : 'Save changes'}</span>
              </button>
            </form>
          )}

          {/* SUB-PANEL: Accounts */}
          {panel === 'accounts' && (
            <div className="p-4 sm:p-6 space-y-4">
              {userProfile ? (
                <>
                  <div className="bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl p-4 flex items-center gap-3.5">
                    {userProfile.photoURL ? (
                      <SafeImage
                        src={userProfile.photoURL}
                        alt={userProfile.displayName}
                        className="w-12 h-12 rounded-full object-cover shrink-0"
                      />
                    ) : (
                      <div className="w-12 h-12 rounded-full bg-[#141413] dark:bg-[#F4F4F0] text-white dark:text-[#141413] font-bold flex items-center justify-center shrink-0">
                        {userProfile.displayName.slice(0, 2).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold truncate">{userProfile.displayName}</p>
                      <p className="text-xs text-[#686763] dark:text-[#A1A19B] truncate">
                        {userProfile.email}
                      </p>
                    </div>
                  </div>

                  {isNativeAdminOrMerchant && (
                    <div className="bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl divide-y divide-[#F0F0EC] dark:divide-[#262623]">
                      <button
                        type="button"
                        onClick={() => {
                          setViewAsCustomer(true);
                          onNotify('Switched to Customer view.');
                        }}
                        className="w-full min-h-[56px] px-4 py-3 flex items-center justify-between text-left hover:bg-[#F7F7F5] dark:hover:bg-[#232320]"
                      >
                        <div>
                          <p className="text-sm font-medium">Customer view</p>
                          <p className="text-xs text-[#686763] dark:text-[#A1A19B]">
                            Browse and buy as a regular buyer
                          </p>
                        </div>
                        {viewAsCustomer && <Check className="w-4 h-4 text-[#D94E28]" />}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setViewAsCustomer(false);
                          onNotify('Switched to Merchant view.');
                        }}
                        className="w-full min-h-[56px] px-4 py-3 flex items-center justify-between text-left hover:bg-[#F7F7F5] dark:hover:bg-[#232320]"
                      >
                        <div>
                          <p className="text-sm font-medium">Merchant mode</p>
                          <p className="text-xs text-[#686763] dark:text-[#A1A19B]">
                            Manage storefront, leads &amp; publishing
                          </p>
                        </div>
                        {!viewAsCustomer && <Check className="w-4 h-4 text-[#D94E28]" />}
                      </button>
                    </div>
                  )}

                  {ownedMerchants.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-xs font-semibold text-[#686763] dark:text-[#A1A19B] px-1">
                        Your Stores
                      </p>
                      <div className="bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl divide-y divide-[#F0F0EC] dark:divide-[#262623]">
                        {ownedMerchants.map((store) => (
                          <button
                            key={store.id}
                            type="button"
                            onClick={() => jumpAndClose(() => onOpenMerchantStore(store.id, 'channel'))}
                            className="w-full min-h-[56px] px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-[#F7F7F5] dark:hover:bg-[#232320]"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <Store className="w-4 h-4 text-[#D94E28] shrink-0" />
                              <div className="min-w-0">
                                <p className="text-sm font-medium truncate">{store.storeName}</p>
                                <p className="text-xs text-[#686763] dark:text-[#A1A19B] truncate">
                                  @{store.handle} · {store.city}
                                </p>
                              </div>
                            </div>
                            <ChevronRight className="w-4 h-4 text-[#686763]" />
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      void onSignOut();
                      onClose();
                    }}
                    className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-full border border-[#E4E4E0] dark:border-[#2A2A27] bg-white dark:bg-[#191918] text-sm font-medium hover:bg-[#EBEBE6] dark:hover:bg-[#232320]"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Sign out</span>
                  </button>
                </>
              ) : (
                <div className="bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl p-6 text-center space-y-4">
                  <p className="text-sm font-medium">No account signed in</p>
                  <button
                    type="button"
                    onClick={onSignIn}
                    className="px-6 py-2.5 rounded-full bg-[#141413] dark:bg-[#F4F4F0] text-white dark:text-[#141413] text-sm font-semibold"
                  >
                    Sign in with Google
                  </button>
                </div>
              )}
            </div>
          )}

          {/* SUB-PANEL: Referral & Merchant Access */}
          {panel === 'referrals' && (
            <div className="p-4 sm:p-6">
              {userProfile ? (
                <ReferralNetworkPanel
                  userProfile={userProfile}
                  merchants={merchants}
                  ownedMerchants={ownedMerchants}
                  referralCodes={referralCodes}
                  busyAction={busyAction}
                  onGenerateCode={onGenerateReferralCode}
                  onRevokeCode={onRevokeReferralCode}
                  onRedeemAndUpgrade={onRedeemReferralCode}
                  onOpenMerchantStudio={() => jumpAndClose(() => onNavigate('studio'))}
                  onOpenMerchantStore={(id) => jumpAndClose(() => onOpenMerchantStore(id, 'channel'))}
                  onNotify={onNotify}
                />
              ) : (
                <div className="bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl p-6 text-center space-y-4">
                  <p className="text-sm text-[#686763] dark:text-[#A1A19B]">
                    Sign in to redeem a merchant referral code.
                  </p>
                  <button
                    type="button"
                    onClick={onSignIn}
                    className="px-6 py-2.5 rounded-full bg-[#141413] dark:bg-[#F4F4F0] text-white dark:text-[#141413] text-sm font-semibold"
                  >
                    Sign in with Google
                  </button>
                </div>
              )}
            </div>
          )}

          {/* SUB-PANEL: Currency */}
          {panel === 'currency' && (
            <div className="p-4 sm:p-6">
              <div className="bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl divide-y divide-[#F0F0EC] dark:divide-[#262623]">
                {(['NGN', 'USD'] as const).map((code) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => {
                      onUpdatePref('currency', code);
                      onNotify(`Display currency set to ${code}.`);
                    }}
                    className="w-full min-h-[56px] px-4 py-3 flex items-center justify-between text-left hover:bg-[#F7F7F5] dark:hover:bg-[#232320]"
                  >
                    <div>
                      <p className="text-sm font-medium">
                        {code === 'NGN' ? 'Nigerian Naira (₦)' : 'US Dollar ($)'}
                      </p>
                      <p className="text-xs text-[#686763] dark:text-[#A1A19B]">{code}</p>
                    </div>
                    {prefs.currency === code && <Check className="w-4 h-4 text-[#D94E28]" />}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* SUB-PANEL: Notifications */}
          {panel === 'notifications' && (
            <div className="p-4 sm:p-6">
              <div className="bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl divide-y divide-[#F0F0EC] dark:divide-[#262623] overflow-hidden">
                <ToggleRow
                  label="Orders & reservations"
                  subtitle="Status updates and dispatch checkpoints"
                  checked={prefs.notifyOrders}
                  onChange={(v) => onUpdatePref('notifyOrders', v)}
                />
                <ToggleRow
                  label="Merchant offers & replies"
                  subtitle="Quotes on gadget requests and enquiries"
                  checked={prefs.notifyMerchantOffers}
                  onChange={(v) => onUpdatePref('notifyMerchantOffers', v)}
                />
                <ToggleRow
                  label="Shapes AI replies"
                  subtitle="Dot alert when a response is ready"
                  checked={prefs.notifyAiReplies}
                  onChange={(v) => onUpdatePref('notifyAiReplies', v)}
                />
                <ToggleRow
                  label="New drops & reels"
                  subtitle="Verified dealer stock arrivals"
                  checked={prefs.notifyNewDrops}
                  onChange={(v) => onUpdatePref('notifyNewDrops', v)}
                />
              </div>
            </div>
          )}

          {/* SUB-PANEL: Purchases and orders */}
          {panel === 'orders' && (
            <div className="p-4 sm:p-6 space-y-3">
              {customerOrders.length === 0 ? (
                <div className="bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl p-6 text-center space-y-3">
                  <Package className="w-6 h-6 mx-auto text-[#686763]" />
                  <p className="text-sm text-[#686763] dark:text-[#A1A19B]">No orders yet.</p>
                  <button
                    type="button"
                    onClick={() => jumpAndClose(() => onNavigate('feed'))}
                    className="px-5 py-2 rounded-full bg-[#141413] dark:bg-[#F4F4F0] text-white dark:text-[#141413] text-xs font-semibold"
                  >
                    Browse Market
                  </button>
                </div>
              ) : (
                <div className="bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl divide-y divide-[#F0F0EC] dark:divide-[#262623]">
                  {customerOrders.map((ord) => (
                    <div key={ord.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-12 h-12 rounded-lg overflow-hidden bg-[#EBEBE6] dark:bg-[#232320] shrink-0">
                          <SafeImage src={ord.itemImageUrl} alt={ord.itemTitle} className="w-full h-full object-cover" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-medium truncate">{ord.itemTitle}</p>
                          <p className="text-xs text-[#686763] dark:text-[#A1A19B] tabular-nums">
                            {ord.merchantName} · ${ord.price.toLocaleString()} · {ord.status}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => jumpAndClose(() => onNavigate('delivery'))}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-full border border-[#E4E4E0] dark:border-[#2A2A27]"
                        >
                          <MapPin className="w-3 h-3 text-[#D94E28]" />
                          <span>Track</span>
                        </button>
                        {ord.status === 'reserved' && (
                          <button
                            type="button"
                            onClick={() => void onUpdateOrderStatus(ord.id, 'cancelled')}
                            className="px-3 py-1.5 text-xs font-medium rounded-full border border-[#E4E4E0] dark:border-[#2A2A27] text-[#686763] dark:text-[#A1A19B]"
                          >
                            Cancel
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* SUB-PANEL: Manage History */}
          {panel === 'history' && (
            <div className="p-4 sm:p-6 space-y-4">
              <div className="bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl p-5 flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-medium">Recently viewed listings</p>
                  <p className="text-xs text-[#686763] dark:text-[#A1A19B] tabular-nums">
                    {prefs.recentPostIds.length} saved on this device
                  </p>
                </div>
                <button
                  type="button"
                  disabled={prefs.recentPostIds.length === 0}
                  onClick={() => {
                    onClearHistory();
                    onNotify('Viewing history cleared.');
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-full bg-[#D94E28] text-white disabled:opacity-40"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Clear history</span>
                </button>
              </div>
            </div>
          )}

          {/* SUB-PANEL: Your data in Shapes */}
          {panel === 'data' && (
            <div className="p-4 sm:p-6 space-y-4">
              <div className="bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl divide-y divide-[#F0F0EC] dark:divide-[#262623]">
                <div className="p-4 grid grid-cols-2 sm:grid-cols-3 gap-4 text-xs">
                  <div>
                    <p className="text-[#686763] dark:text-[#A1A19B]">Liked</p>
                    <p className="text-lg font-bold tabular-nums">{likedCount}</p>
                  </div>
                  <div>
                    <p className="text-[#686763] dark:text-[#A1A19B]">Orders</p>
                    <p className="text-lg font-bold tabular-nums">{customerOrders.length}</p>
                  </div>
                  <div>
                    <p className="text-[#686763] dark:text-[#A1A19B]">Requests</p>
                    <p className="text-lg font-bold tabular-nums">{gadgetRequests.length}</p>
                  </div>
                </div>
                <div className="p-4 flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={handleExportData}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold rounded-full bg-[#141413] dark:bg-[#F4F4F0] text-white dark:text-[#141413]"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download summary JSON</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* SUB-PANEL: Privacy */}
          {panel === 'privacy' && (
            <div className="p-4 sm:p-6">
              <div className="bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl divide-y divide-[#F0F0EC] dark:divide-[#262623] overflow-hidden">
                <ToggleRow
                  label="Keep liked items private"
                  subtitle="Hide likes from other shoppers on your profile"
                  checked={!prefs.privacyPublicActivity}
                  onChange={(isPrivate) => onUpdatePref('privacyPublicActivity', !isPrivate)}
                />
                <div className="p-4 text-xs text-[#686763] dark:text-[#A1A19B]">
                  Likes, comments, purchases, and enquiries require a signed-in account.
                </div>
              </div>
            </div>
          )}

          {/* SUB-PANEL: Connected apps */}
          {panel === 'connected' && (
            <div className="p-4 sm:p-6">
              <div className="bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl p-5 flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-medium">Google Account</p>
                  <p className="text-xs text-[#686763] dark:text-[#A1A19B]">
                    {userProfile ? userProfile.email : 'Not connected'}
                  </p>
                </div>
                {userProfile ? (
                  <button
                    type="button"
                    onClick={() => void onSignOut()}
                    className="px-4 py-2 text-xs font-medium rounded-full border border-[#E4E4E0] dark:border-[#2A2A27]"
                  >
                    Disconnect
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onSignIn}
                    className="px-4 py-2 text-xs font-semibold rounded-full bg-[#141413] dark:bg-[#F4F4F0] text-white dark:text-[#141413]"
                  >
                    Connect
                  </button>
                )}
              </div>
            </div>
          )}

          {/* SUB-PANEL: Playback */}
          {panel === 'playback' && (
            <div className="p-4 sm:p-6">
              <div className="bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl overflow-hidden">
                <ToggleRow
                  label="Autoplay muted reels"
                  subtitle="Play hardware reels automatically while scrolling"
                  checked={prefs.autoplayReels}
                  onChange={(v) => onUpdatePref('autoplayReels', v)}
                />
              </div>
            </div>
          )}

          {/* SUB-PANEL: Offline cache */}
          {panel === 'offline' && (
            <div className="p-4 sm:p-6">
              <div className="bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl p-5 flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-medium">Local preferences &amp; cache</p>
                  <p className="text-xs text-[#686763] dark:text-[#A1A19B]">
                    Reset saved history and banner preferences on this device
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onResetLocalCache();
                    onNotify('Local cache reset.');
                  }}
                  className="px-4 py-2 text-xs font-semibold rounded-full bg-[#141413] dark:bg-[#F4F4F0] text-white dark:text-[#141413] shrink-0"
                >
                  Reset cache
                </button>
              </div>
            </div>
          )}

          {/* SUB-PANEL: Send Feedback */}
          {panel === 'feedback' && (
            <div className="p-4 sm:p-6">
              {fbDone ? (
                <div className="bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl p-6 text-center space-y-4">
                  <div className="w-12 h-12 rounded-full bg-[#D94E28]/15 text-[#D94E28] flex items-center justify-center mx-auto">
                    <Check className="w-6 h-6" />
                  </div>
                  <p className="text-sm font-semibold">Feedback sent to Shapes team.</p>
                  <button
                    type="button"
                    onClick={() => setPanel('root')}
                    className="px-5 py-2 rounded-full bg-[#141413] dark:bg-[#F4F4F0] text-white dark:text-[#141413] text-xs font-semibold"
                  >
                    Done
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmitFeedback} className="space-y-4">
                  <label className="block text-xs font-medium">
                    Your name
                    <input
                      type="text"
                      required
                      maxLength={80}
                      value={fbName}
                      onChange={(e) => setFbName(e.target.value)}
                      placeholder="Your name"
                      className="mt-1.5 w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl focus:outline-none focus:border-[#141413] dark:focus:border-[#F4F4F0]"
                    />
                  </label>
                  <label className="block text-xs font-medium">
                    Topic
                    <input
                      type="text"
                      required
                      maxLength={100}
                      value={fbSubject}
                      onChange={(e) => setFbSubject(e.target.value)}
                      placeholder="e.g., Price tracker, Merchant checkout, Bug report"
                      className="mt-1.5 w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl focus:outline-none focus:border-[#141413] dark:focus:border-[#F4F4F0]"
                    />
                  </label>
                  <label className="block text-xs font-medium">
                    Message
                    <textarea
                      required
                      rows={5}
                      maxLength={800}
                      value={fbDetails}
                      onChange={(e) => setFbDetails(e.target.value)}
                      placeholder="Share what worked or what we should improve..."
                      className="mt-1.5 w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl focus:outline-none focus:border-[#141413] dark:focus:border-[#F4F4F0] resize-y"
                    />
                  </label>
                  <button
                    type="submit"
                    disabled={fbSubmitting}
                    className="w-full sm:w-auto px-6 py-2.5 rounded-full bg-[#D94E28] text-white text-sm font-semibold hover:bg-[#BF411F] disabled:opacity-50"
                  >
                    {fbSubmitting ? 'Sending...' : 'Submit feedback'}
                  </button>
                </form>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
