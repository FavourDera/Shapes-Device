import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Ban,
  Check,
  Copy,
  KeyRound,
  Network,
  Plus,
  ShieldCheck,
  Store,
} from 'lucide-react';
import type { MerchantStore, ReferralCode, UserProfile } from '../types/marketplace';

interface ReferralNetworkPanelProps {
  userProfile: UserProfile | null;
  merchants: MerchantStore[];
  ownedMerchants: MerchantStore[];
  referralCodes: ReferralCode[];
  busyAction: string | null;
  onGenerateCode: (note?: string, preferredMerchantId?: string) => Promise<ReferralCode | null>;
  onRevokeCode: (code: string) => Promise<void>;
  onRedeemAndUpgrade: (input: {
    code: string;
    storeName: string;
    handle: string;
    city: string;
    specialty: string;
    bio: string;
  }) => Promise<{ ok: boolean; error?: string; merchantId?: string }>;
  onOpenMerchantStudio?: () => void;
  onOpenMerchantStore?: (merchantId: string) => void;
  onNotify: (msg: string) => void;
}

function formatDate(value: unknown): string {
  if (!value) return 'Just now';
  if (typeof (value as { toDate?: () => Date }).toDate === 'function') {
    return (value as { toDate: () => Date }).toDate().toLocaleDateString();
  }
  if (value instanceof Date) return value.toLocaleDateString();
  return 'Synced';
}

export function ReferralNetworkPanel({
  userProfile,
  merchants,
  ownedMerchants,
  referralCodes,
  busyAction,
  onGenerateCode,
  onRevokeCode,
  onRedeemAndUpgrade,
  onOpenMerchantStudio,
  onOpenMerchantStore,
  onNotify,
}: ReferralNetworkPanelProps) {
  // Customer upgrade form state
  const [codeInput, setCodeInput] = useState('');
  const [storeName, setStoreName] = useState('');
  const [handle, setHandle] = useState('');
  const [city, setCity] = useState('');
  const [specialty, setSpecialty] = useState('Phones & Laptops');
  const [bio, setBio] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [upgradeSuccess, setUpgradeSuccess] = useState(false);

  // Merchant code generator state
  const [noteInput, setNoteInput] = useState('');
  const [selectedStoreId, setSelectedStoreId] = useState(ownedMerchants[0]?.id || '');
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const isMerchantOrAdmin = userProfile?.role === 'merchant' || userProfile?.role === 'admin';

  const networkEdges = useMemo(() => {
    return referralCodes.filter((c) => c.status === 'redeemed' && c.redeemedStoreName);
  }, [referralCodes]);

  const activeCount = useMemo(
    () => referralCodes.filter((c) => c.status === 'active').length,
    [referralCodes],
  );

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      onNotify(`Copied code ${code}.`);
      window.setTimeout(() => setCopiedCode(null), 1800);
    } catch {
      onNotify('Could not copy code automatically.');
    }
  };

  const handleCreateCode = async () => {
    const storeId = selectedStoreId || ownedMerchants[0]?.id;
    const created = await onGenerateCode(noteInput, storeId);
    if (created) {
      setNoteInput('');
      void handleCopyCode(created.code);
    }
  };

  const handleSubmitUpgrade = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const result = await onRedeemAndUpgrade({
      code: codeInput,
      storeName,
      handle: handle || storeName.toLowerCase().replace(/[^a-z0-9]+/g, '_'),
      city,
      specialty,
      bio,
    });
    if (!result.ok) {
      setFormError(result.error || 'Could not verify this referral code.');
      return;
    }
    setUpgradeSuccess(true);
    setCodeInput('');
  };

  if (!userProfile) return null;

  // CUSTOMER VIEW: Redeem Referral Code to Become a Verified Merchant
  if (!isMerchantOrAdmin) {
    return (
      <section className="rounded-2xl border border-[#E6E2DB] dark:border-[#2C2824] bg-white dark:bg-[#191714] p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-[#D94E28]" />
              <h3 className="text-base font-semibold tracking-tight text-[#141311] dark:text-[#F5F2EC]">
                Upgrade to Merchant Account
              </h3>
            </div>
            <p className="text-xs leading-relaxed text-[#6E685F] dark:text-[#A39B90] max-w-xl">
              Merchant accounts are unlocked exclusively by a traceable verification code issued by an existing verified merchant or platform admin. Every verification links both stores in the Shapes Devices trust network.
            </p>
          </div>
          <span className="text-[11px] font-medium text-[#D94E28] uppercase tracking-wider">
            Referral Only
          </span>
        </div>

        {upgradeSuccess ? (
          <div className="rounded-xl border border-[#2B8A5B]/30 bg-[#2B8A5B]/10 p-4 space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#1E6A44] dark:text-[#7CDAA7]">
              <ShieldCheck className="h-4 w-4" />
              <span>Your Merchant Store is now verified!</span>
            </div>
            <p className="text-xs text-[#2C2824] dark:text-[#E5DFD6]">
              You can now publish devices and reels for customers or other merchants, and generate referral verification codes for partners you vouch for.
            </p>
            {onOpenMerchantStudio && (
              <button
                type="button"
                onClick={onOpenMerchantStudio}
                className="inline-flex items-center gap-2 rounded-xl bg-[#D94E28] px-4 py-2 text-xs font-semibold text-white hover:bg-[#C2411F]"
              >
                <Store className="h-3.5 w-3.5" />
                <span>Open Merchant Studio</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        ) : (
          <form onSubmit={(e) => void handleSubmitUpgrade(e)} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="space-y-1 sm:col-span-2">
                <span className="text-xs font-medium text-[#3D3832] dark:text-[#D7D0C6]">
                  Merchant verification code
                </span>
                <input
                  type="text"
                  required
                  value={codeInput}
                  onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
                  placeholder="SHP-XXXX-XXXX"
                  className="w-full rounded-xl border border-[#DDD7CE] dark:border-[#322D28] bg-[#FAF8F4] dark:bg-[#1E1B18] px-3.5 py-2.5 text-sm font-mono tracking-wider uppercase text-[#141311] dark:text-[#F5F2EC] focus:outline-none focus:ring-2 focus:ring-[#D94E28]/35"
                />
              </label>

              <label className="space-y-1">
                <span className="text-xs font-medium text-[#3D3832] dark:text-[#D7D0C6]">
                  Store name
                </span>
                <input
                  type="text"
                  required
                  value={storeName}
                  onChange={(e) => {
                    setStoreName(e.target.value);
                    if (!handle) {
                      setHandle(
                        e.target.value
                          .toLowerCase()
                          .replace(/[^a-z0-9]+/g, '_')
                          .replace(/^_+|_+$/g, '')
                          .slice(0, 28),
                      );
                    }
                  }}
                  placeholder="e.g. Harbor Audio Lab"
                  className="w-full rounded-xl border border-[#DDD7CE] dark:border-[#322D28] bg-[#FAF8F4] dark:bg-[#1E1B18] px-3.5 py-2 text-sm text-[#141311] dark:text-[#F5F2EC] focus:outline-none focus:ring-2 focus:ring-[#D94E28]/35"
                />
              </label>

              <label className="space-y-1">
                <span className="text-xs font-medium text-[#3D3832] dark:text-[#D7D0C6]">
                  Store handle
                </span>
                <input
                  type="text"
                  required
                  value={handle}
                  onChange={(e) =>
                    setHandle(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))
                  }
                  placeholder="harbor_audio"
                  className="w-full rounded-xl border border-[#DDD7CE] dark:border-[#322D28] bg-[#FAF8F4] dark:bg-[#1E1B18] px-3.5 py-2 text-sm font-mono text-[#141311] dark:text-[#F5F2EC] focus:outline-none focus:ring-2 focus:ring-[#D94E28]/35"
                />
              </label>

              <label className="space-y-1">
                <span className="text-xs font-medium text-[#3D3832] dark:text-[#D7D0C6]">
                  City
                </span>
                <input
                  type="text"
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Austin, TX"
                  className="w-full rounded-xl border border-[#DDD7CE] dark:border-[#322D28] bg-[#FAF8F4] dark:bg-[#1E1B18] px-3.5 py-2 text-sm text-[#141311] dark:text-[#F5F2EC] focus:outline-none focus:ring-2 focus:ring-[#D94E28]/35"
                />
              </label>

              <label className="space-y-1">
                <span className="text-xs font-medium text-[#3D3832] dark:text-[#D7D0C6]">
                  Specialty
                </span>
                <input
                  type="text"
                  required
                  value={specialty}
                  onChange={(e) => setSpecialty(e.target.value)}
                  placeholder="Cameras & Optics"
                  className="w-full rounded-xl border border-[#DDD7CE] dark:border-[#322D28] bg-[#FAF8F4] dark:bg-[#1E1B18] px-3.5 py-2 text-sm text-[#141311] dark:text-[#F5F2EC] focus:outline-none focus:ring-2 focus:ring-[#D94E28]/35"
                />
              </label>

              <label className="space-y-1 sm:col-span-2">
                <span className="text-xs font-medium text-[#3D3832] dark:text-[#D7D0C6]">
                  Short store description
                </span>
                <textarea
                  rows={2}
                  required
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Certified pre-owned flagship devices inspected before dispatch."
                  className="w-full rounded-xl border border-[#DDD7CE] dark:border-[#322D28] bg-[#FAF8F4] dark:bg-[#1E1B18] px-3.5 py-2 text-sm text-[#141311] dark:text-[#F5F2EC] focus:outline-none focus:ring-2 focus:ring-[#D94E28]/35"
                />
              </label>
            </div>

            {formError && (
              <p className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs font-medium text-red-700 dark:text-red-300">
                {formError}
              </p>
            )}

            <button
              type="submit"
              disabled={busyAction === 'redeemReferral'}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#D94E28] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#C2411F] disabled:opacity-60"
            >
              <ShieldCheck className="h-4 w-4" />
              <span>
                {busyAction === 'redeemReferral'
                  ? 'Verifying code & creating store...'
                  : 'Verify code & upgrade to Merchant'}
              </span>
            </button>
          </form>
        )}
      </section>
    );
  }

  // MERCHANT / ADMIN VIEW: Issue Codes & View Accountability Lineage Network
  const sponsorMerchant = userProfile.referredByMerchantId
    ? merchants.find((m) => m.id === userProfile.referredByMerchantId)
    : undefined;

  return (
    <section className="rounded-2xl border border-[#E6E2DB] dark:border-[#2C2824] bg-white dark:bg-[#191714] p-5 sm:p-6 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Network className="h-4 w-4 text-[#D94E28]" />
            <h3 className="text-base font-semibold tracking-tight text-[#141311] dark:text-[#F5F2EC]">
              Merchant Referral &amp; Trust Network
            </h3>
          </div>
          <p className="text-xs text-[#6E685F] dark:text-[#A39B90]">
            Generate single-use verification codes to onboard trusted merchants. Every redemption records an auditable link showing who verified each store.
          </p>
        </div>
        <div className="flex items-center gap-4 text-xs tabular-nums">
          <div>
            <span className="text-[#6E685F] dark:text-[#A39B90]">Active: </span>
            <strong className="text-[#141311] dark:text-[#F5F2EC]">{activeCount}</strong>
          </div>
          <div>
            <span className="text-[#6E685F] dark:text-[#A39B90]">Verified: </span>
            <strong className="text-[#2B8A5B]">{networkEdges.length}</strong>
          </div>
        </div>
      </div>

      {/* Who verified this account */}
      {(userProfile.referredByName || userProfile.role === 'admin') && (
        <div className="rounded-xl border border-[#ECE8E0] dark:border-[#2B2622] bg-[#FAF8F4] dark:bg-[#1E1B18] px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-[#2C2824] dark:text-[#E5DFD6]">
            <ShieldCheck className="h-4 w-4 text-[#2B8A5B] shrink-0" />
            {userProfile.role === 'admin' ? (
              <span>
                <strong>Root Verifier</strong> — authorized platform administrator account
              </span>
            ) : (
              <span>
                Verified by <strong>{userProfile.referredByName}</strong>
                {sponsorMerchant ? ` (${sponsorMerchant.storeName})` : ''} via code{' '}
                <span className="font-mono font-semibold">{userProfile.referredByCode}</span>
              </span>
            )}
          </div>
          {sponsorMerchant && onOpenMerchantStore && (
            <button
              type="button"
              onClick={() => onOpenMerchantStore(sponsorMerchant.id)}
              className="font-semibold text-[#D94E28] hover:underline"
            >
              View sponsor store
            </button>
          )}
        </div>
      )}

      {/* Generator controls */}
      <div className="flex flex-col sm:flex-row gap-2.5">
        {ownedMerchants.length > 1 && (
          <select
            value={selectedStoreId || ownedMerchants[0]?.id || ''}
            onChange={(e) => setSelectedStoreId(e.target.value)}
            aria-label="Issuing store"
            className="rounded-xl border border-[#DDD7CE] dark:border-[#322D28] bg-[#FAF8F4] dark:bg-[#1E1B18] px-3 py-2 text-xs text-[#141311] dark:text-[#F5F2EC]"
          >
            {ownedMerchants.map((m) => (
              <option key={m.id} value={m.id}>
                {m.storeName}
              </option>
            ))}
          </select>
        )}
        <input
          type="text"
          value={noteInput}
          onChange={(e) => setNoteInput(e.target.value)}
          placeholder="Optional note (e.g. Partner invite — Nairobi)"
          className="flex-1 rounded-xl border border-[#DDD7CE] dark:border-[#322D28] bg-[#FAF8F4] dark:bg-[#1E1B18] px-3.5 py-2 text-xs text-[#141311] dark:text-[#F5F2EC] focus:outline-none focus:ring-2 focus:ring-[#D94E28]/35"
        />
        <button
          type="button"
          disabled={busyAction === 'generateReferral'}
          onClick={() => void handleCreateCode()}
          className="shrink-0 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#D94E28] px-4 py-2 text-xs font-semibold text-white hover:bg-[#C2411F] disabled:opacity-60"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>
            {busyAction === 'generateReferral' ? 'Generating...' : 'Generate code'}
          </span>
        </button>
      </div>

      {/* Issued codes table */}
      {referralCodes.length === 0 ? (
        <p className="rounded-xl border border-dashed border-[#DDD7CE] dark:border-[#322D28] px-4 py-6 text-center text-xs text-[#6E685F] dark:text-[#A39B90]">
          No verification codes issued yet. Generate your first single-use code to invite a trusted partner merchant.
        </p>
      ) : (
        <div className="divide-y divide-[#EFECE6] dark:divide-[#26221F] rounded-xl border border-[#ECE8E0] dark:border-[#2B2622] overflow-hidden">
          {referralCodes.map((rc) => (
            <div
              key={rc.code}
              className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 bg-white dark:bg-[#191714]"
            >
              <div className="min-w-0 space-y-0.5">
                <div className="flex items-center gap-2.5">
                  <span className="font-mono text-sm font-semibold tracking-wider text-[#141311] dark:text-[#F5F2EC]">
                    {rc.code}
                  </span>
                  <span
                    className={`text-[10px] font-semibold uppercase tracking-wider ${
                      rc.status === 'active'
                        ? 'text-[#2563EB]'
                        : rc.status === 'redeemed'
                        ? 'text-[#2B8A5B]'
                        : 'text-[#8E867B]'
                    }`}
                  >
                    {rc.status}
                  </span>
                </div>
                <p className="text-[11px] text-[#6E685F] dark:text-[#A39B90]">
                  Issued by {rc.issuerStoreName} · {formatDate(rc.createdAt)}
                  {rc.note ? ` · ${rc.note}` : ''}
                </p>
                {rc.status === 'redeemed' && (
                  <p className="text-[11px] text-[#2B8A5B] flex flex-wrap items-center gap-1">
                    <span>Verified:</span>
                    <strong>{rc.redeemedByName}</strong>
                    {rc.redeemedStoreName && (
                      <>
                        <ArrowRight className="h-3 w-3 inline" />
                        {rc.redeemedMerchantId && onOpenMerchantStore ? (
                          <button
                            type="button"
                            onClick={() => onOpenMerchantStore(rc.redeemedMerchantId!)}
                            className="font-semibold underline hover:text-[#D94E28]"
                          >
                            {rc.redeemedStoreName}
                          </button>
                        ) : (
                          <strong>{rc.redeemedStoreName}</strong>
                        )}
                      </>
                    )}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => void handleCopyCode(rc.code)}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#DDD7CE] dark:border-[#322D28] px-2.5 py-1.5 text-[11px] font-medium text-[#2C2824] dark:text-[#E5DFD6] hover:bg-[#FAF8F4] dark:hover:bg-[#221F1B]"
                >
                  {copiedCode === rc.code ? (
                    <Check className="h-3 w-3 text-[#2B8A5B]" />
                  ) : (
                    <Copy className="h-3 w-3" />
                  )}
                  <span>{copiedCode === rc.code ? 'Copied' : 'Copy'}</span>
                </button>
                {rc.status === 'active' && (
                  <button
                    type="button"
                    onClick={() => void onRevokeCode(rc.code)}
                    className="inline-flex items-center gap-1 rounded-lg border border-red-500/30 px-2.5 py-1.5 text-[11px] font-medium text-red-700 dark:text-red-300 hover:bg-red-500/10"
                  >
                    <Ban className="h-3 w-3" />
                    <span>Revoke</span>
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Accountability Lineage Summary */}
      {networkEdges.length > 0 && (
        <div className="space-y-2 pt-1">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6E685F] dark:text-[#A39B90]">
            Accountability Chain
          </p>
          <div className="space-y-1.5">
            {networkEdges.map((edge) => (
              <div
                key={`edge_${edge.code}`}
                className="flex flex-wrap items-center gap-2 text-xs text-[#2C2824] dark:text-[#E5DFD6] rounded-lg bg-[#FAF8F4] dark:bg-[#1E1B18] px-3 py-2"
              >
                <span className="font-medium">{edge.issuerStoreName}</span>
                <span className="text-[10px] font-mono text-[#7D766D]">({edge.code})</span>
                <ArrowRight className="h-3 w-3 text-[#D94E28] shrink-0" />
                <span className="font-semibold text-[#141311] dark:text-[#F5F2EC]">
                  {edge.redeemedStoreName}
                </span>
                <span className="text-[#6E685F] dark:text-[#A39B90]">
                  · {edge.redeemedByName}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
