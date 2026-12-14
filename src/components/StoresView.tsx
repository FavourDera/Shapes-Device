import {
  ArrowRight,
  BadgeCheck,
  Clock,
  FileText,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { SHAPES_HUBS, SHAPES_PUBLIC_INFO } from '../data/shapesData';
import type { ActiveView, CmsPageContent, GadgetPost, MerchantStore } from '../types/marketplace';
import { ShapesLogo } from './ShapesLogo';

interface StoresViewProps {
  merchants: MerchantStore[];
  posts: GadgetPost[];
  aboutOverrides?: CmsPageContent['about'];
  isNativeAdminOrMerchant: boolean;
  viewAsCustomer: boolean;
  setViewAsCustomer: (val: boolean) => void;
  onSelectStoreToSell: (merchantId: string) => void;
  onFilterFeedByMerchant: (merchantId: string) => void;
  onNavigate: (view: ActiveView) => void;
}

export function StoresView({
  merchants,
  posts,
  aboutOverrides,
  isNativeAdminOrMerchant,
  viewAsCustomer,
  setViewAsCustomer,
  onSelectStoreToSell,
  onFilterFeedByMerchant,
  onNavigate,
}: StoresViewProps) {
  const shapesStore = merchants[0] || {
    id: 'shapes_inc',
    ownerUid: 'seed_admin',
    storeName: 'Shapes Devices',
    handle: 'shapes_devices',
    city: 'Zurich · NY · Tokyo · London',
    specialty: 'Official Store & Hardware Labs',
    bio: 'Shapes Devices directly inspects, calibrates, warrants, and publishes every device and accessory on the Shapes marketplace.',
    commissionRate: 10,
    turnaroundDays: 1,
    status: 'verified' as const,
    listingsCount: posts.length,
  };

  const publicInfo = {
    ...SHAPES_PUBLIC_INFO,
    supportEmail: aboutOverrides?.supportEmail || SHAPES_PUBLIC_INFO.supportEmail,
    warranty: aboutOverrides?.warranty || SHAPES_PUBLIC_INFO.warranty,
    returnPolicy: aboutOverrides?.returnPolicy || SHAPES_PUBLIC_INFO.returnPolicy,
    consignmentTerms: aboutOverrides?.consignmentTerms || SHAPES_PUBLIC_INFO.consignmentTerms,
  };
  const bioText = aboutOverrides?.bio || shapesStore.bio;

  const liveCount = posts.length;

  return (
    <div className="space-y-8">
      {/* Shapes Devices Public Header & Identity */}
      <section className="bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-6">
          <div className="flex items-start gap-4 min-w-0">
            <div className="w-14 h-14 rounded-xl bg-[#141413] dark:bg-[#F4F4F0] text-white dark:text-[#141413] flex items-center justify-center shrink-0">
              <ShapesLogo className="w-7 h-7" />
            </div>
            <div className="space-y-1.5 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#141413] dark:text-[#F4F4F0]">
                  {shapesStore.storeName}
                </h1>
                <BadgeCheck className="w-5 h-5 text-[#D94E28] shrink-0" />
                <span className="text-xs font-mono text-[#686763] dark:text-[#A1A19B]">
                  @{shapesStore.handle}
                </span>
              </div>
              <p className="text-xs font-medium text-[#D94E28]">
                Official Single-Merchant Marketplace · Owned &amp; Operated by Shapes Devices
              </p>
              <p className="text-sm text-[#686763] dark:text-[#A1A19B] max-w-2xl leading-relaxed pt-1">
                {bioText}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {isNativeAdminOrMerchant && (
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1 p-1 bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg">
                  <button
                    type="button"
                    onClick={() => setViewAsCustomer(true)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      viewAsCustomer
                        ? 'bg-white dark:bg-[#191918] text-[#141413] dark:text-[#F4F4F0] shadow-xs'
                        : 'text-[#686763] dark:text-[#A1A19B]'
                    }`}
                  >
                    Public View
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setViewAsCustomer(false);
                      onNavigate('studio');
                    }}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      !viewAsCustomer
                        ? 'bg-[#D94E28] text-white'
                        : 'text-[#686763] dark:text-[#A1A19B] hover:text-[#141413] dark:hover:text-[#F4F4F0]'
                    }`}
                  >
                    Store Studio
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Key Metrics */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-5 border-t border-[#F0F0EC] dark:border-[#262623]">
          <div>
            <p className="text-xs text-[#686763] dark:text-[#A1A19B]">Active Catalog</p>
            <p className="font-mono text-lg font-semibold text-[#141413] dark:text-[#F4F4F0] tabular-nums">
              {liveCount} Verified Items
            </p>
          </div>
          <div>
            <p className="text-xs text-[#686763] dark:text-[#A1A19B]">Service &amp; Relist Fee</p>
            <p className="font-mono text-lg font-semibold text-[#141413] dark:text-[#F4F4F0] tabular-nums">
              {shapesStore.commissionRate}% Flat
            </p>
          </div>
          <div>
            <p className="text-xs text-[#686763] dark:text-[#A1A19B]">Lab Turnaround</p>
            <p className="font-mono text-lg font-semibold text-[#141413] dark:text-[#F4F4F0] tabular-nums">
              {shapesStore.turnaroundDays}–2 Days
            </p>
          </div>
          <div>
            <p className="text-xs text-[#686763] dark:text-[#A1A19B]">Global Hubs</p>
            <p className="font-mono text-lg font-semibold text-[#141413] dark:text-[#F4F4F0] tabular-nums">
              {SHAPES_HUBS.length} Workshops
            </p>
          </div>
        </div>

        {/* Store Actions */}
        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="button"
            onClick={() => onSelectStoreToSell(shapesStore.id)}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium bg-[#D94E28] text-white rounded-lg hover:bg-[#BF411F] transition-colors whitespace-nowrap"
          >
            <span>Sell a Gadget to Shapes Devices</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onFilterFeedByMerchant(shapesStore.id)}
            className="px-4 py-2.5 text-xs font-medium bg-[#F7F7F5] dark:bg-[#232320] text-[#141413] dark:text-[#F4F4F0] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg hover:bg-[#EBEBE6] dark:hover:bg-[#2C2C28] transition-colors whitespace-nowrap"
          >
            Browse All Stock
          </button>
          <button
            type="button"
            onClick={() => onNavigate('ai')}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium bg-[#F7F7F5] dark:bg-[#232320] text-[#141413] dark:text-[#F4F4F0] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg hover:bg-[#EBEBE6] dark:hover:bg-[#2C2C28] transition-colors whitespace-nowrap"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#D94E28]" />
            <span>Ask Shapes AI Support</span>
          </button>
        </div>
      </section>

      {/* Public Info, Warranty & Rules Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-5 bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#D94E28]" />
            <h2 className="font-display text-lg font-semibold text-[#141413] dark:text-[#F4F4F0]">
              Public Information &amp; Support
            </h2>
          </div>

          <dl className="space-y-3 text-xs">
            <div className="flex justify-between gap-4 border-b border-[#F0F0EC] dark:border-[#262623] pb-2">
              <dt className="text-[#686763] dark:text-[#A1A19B]">Legal Entity</dt>
              <dd className="font-medium text-[#141413] dark:text-[#F4F4F0] text-right">
                {SHAPES_PUBLIC_INFO.legalName}
              </dd>
            </div>
            <div className="flex justify-between gap-4 border-b border-[#F0F0EC] dark:border-[#262623] pb-2">
              <dt className="text-[#686763] dark:text-[#A1A19B]">Founded / HQ</dt>
              <dd className="font-medium text-[#141413] dark:text-[#F4F4F0] text-right">
                {SHAPES_PUBLIC_INFO.founded} · {SHAPES_PUBLIC_INFO.headquarters}
              </dd>
            </div>
            <div className="flex justify-between gap-4 border-b border-[#F0F0EC] dark:border-[#262623] pb-2">
              <dt className="text-[#686763] dark:text-[#A1A19B] flex items-center gap-1">
                <Mail className="w-3.5 h-3.5" />
                <span>Support</span>
              </dt>
              <dd className="font-mono text-[#141413] dark:text-[#F4F4F0]">
                {publicInfo.supportEmail}
              </dd>
            </div>
            <div className="space-y-1 pt-1">
              <dt className="text-[#686763] dark:text-[#A1A19B] font-medium">Hardware Warranty</dt>
              <dd className="text-[#141413] dark:text-[#F4F4F0] leading-relaxed">
                {publicInfo.warranty}
              </dd>
            </div>
            <div className="space-y-1 pt-1">
              <dt className="text-[#686763] dark:text-[#A1A19B] font-medium">14-Day Return Policy</dt>
              <dd className="text-[#141413] dark:text-[#F4F4F0] leading-relaxed">
                {publicInfo.returnPolicy}
              </dd>
            </div>
            <div className="space-y-1 pt-1">
              <dt className="text-[#686763] dark:text-[#A1A19B] font-medium">
                Consignment &amp; Service Terms
              </dt>
              <dd className="text-[#141413] dark:text-[#F4F4F0] leading-relaxed">
                {publicInfo.consignmentTerms}
              </dd>
            </div>
          </dl>
        </section>

        <section className="lg:col-span-7 bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-[#D94E28]" />
              <h2 className="font-display text-lg font-semibold text-[#141413] dark:text-[#F4F4F0]">
                Shapes Devices Rules &amp; Regulations
              </h2>
            </div>
          </div>

          <ul className="space-y-3">
            {SHAPES_PUBLIC_INFO.rulesAndRegulations.map((rule, idx) => (
              <li
                key={idx}
                className="p-3.5 rounded-lg bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] text-xs sm:text-sm text-[#141413] dark:text-[#F4F4F0] leading-relaxed"
              >
                {rule}
              </li>
            ))}
          </ul>
        </section>
      </div>

      {/* Physical Store Locations & Workshops */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#141413] dark:text-[#F4F4F0]">
              Shapes Devices Physical Workshops &amp; Store Locations
            </h2>
            <p className="text-xs sm:text-sm text-[#686763] dark:text-[#A1A19B]">
              Visit any Shapes Devices location for in-person inspection, acoustic listening, or local pickup.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('delivery')}
            className="text-xs font-medium text-[#D94E28] hover:underline"
          >
            View All Hubs on Delivery Map →
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {SHAPES_HUBS.map((hub) => (
            <article
              key={hub.id}
              className="bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl p-5 space-y-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-display text-base font-semibold text-[#141413] dark:text-[#F4F4F0]">
                    {hub.name}
                  </h3>
                  <p className="text-xs text-[#686763] dark:text-[#A1A19B] flex items-center gap-1 mt-0.5">
                    <MapPin className="w-3.5 h-3.5 text-[#D94E28]" />
                    <span>{hub.address}</span>
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-4 text-xs text-[#686763] dark:text-[#A1A19B]">
                <span className="inline-flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" />
                  {hub.hours}
                </span>
                <span className="inline-flex items-center gap-1 font-mono">
                  <Phone className="w-3.5 h-3.5" />
                  {hub.phone}
                </span>
              </div>

              <p className="text-xs font-medium text-[#141413] dark:text-[#F4F4F0] pt-2 border-t border-[#F0F0EC] dark:border-[#262623]">
                Services: {hub.services.join(' · ')}
              </p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
