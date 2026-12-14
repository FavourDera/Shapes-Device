import { useState } from 'react';
import { Check, Lock, Mail, Phone, Search, ShieldAlert, Smartphone } from 'lucide-react';
import type { LostDeviceReport } from '../types/marketplace';

interface TrackingViewProps {
  defaultCity?: string;
  onNotify?: (msg: string) => void;
}

export function TrackingView({ defaultCity = '', onNotify }: TrackingViewProps) {
  const [deviceModel, setDeviceModel] = useState('');
  const [accountEmail, setAccountEmail] = useState('');
  const [imei, setImei] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [lastCity, setLastCity] = useState(defaultCity);
  const [details, setDetails] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [activeReport, setActiveReport] = useState<LostDeviceReport | null>(null);

  const [lookupId, setLookupId] = useState('');
  const [lookingUp, setLookingUp] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);

  const handleRegisterLostDevice = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/public/tracking', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          deviceModel: deviceModel.trim(),
          accountEmail: accountEmail.trim(),
          imei: imei.trim(),
          phoneNumber: phoneNumber.trim(),
          lastCity: lastCity.trim(),
          details: details.trim(),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        report?: LostDeviceReport;
        error?: string;
      };
      if (!res.ok || !data.report) {
        setSubmitError(data.error || 'Could not register lost device alert.');
        return;
      }
      setActiveReport(data.report);
      setLookupId(data.report.caseId);
      setDeviceModel('');
      setImei('');
      setPhoneNumber('');
      setDetails('');
      onNotify?.(`Lost-device watch ${data.report.caseId} is active.`);
    } catch {
      setSubmitError('Network error submitting lost-device report.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = lookupId.trim().toUpperCase();
    if (!clean) return;
    setLookupError(null);
    setLookingUp(true);
    try {
      const res = await fetch(`/api/public/tracking/${encodeURIComponent(clean)}`);
      const data = (await res.json().catch(() => ({}))) as {
        report?: LostDeviceReport;
        error?: string;
      };
      if (!res.ok || !data.report) {
        setLookupError(data.error || 'Case ID not found.');
        return;
      }
      setActiveReport(data.report);
    } catch {
      setLookupError('Network error checking tracking case.');
    } finally {
      setLookingUp(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Header + Case Lookup */}
      <div className="border-b border-[#E4E4E0] dark:border-[#2A2A27] pb-5 flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-medium text-[#D94E28]">
            <ShieldAlert className="w-4 h-4" />
            <span>Shapes Devices Lost Device Tracking &amp; Trade-In Watch</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#141413] dark:text-[#F4F4F0]">
            Lost Device Tracking
          </h1>
          <p className="text-sm text-[#686763] dark:text-[#A1A19B] max-w-2xl">
            Register your missing phone, MacBook, or camera with its signed-in Apple ID or Gmail
            account, IMEI, and SIM number to trigger cross-hub trade-in blocking and recovery steps.
          </p>
        </div>

        <form onSubmit={handleLookup} className="flex items-center gap-2 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-56">
            <Search className="w-3.5 h-3.5 text-[#686763] dark:text-[#A1A19B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={lookupId}
              onChange={(e) => setLookupId(e.target.value)}
              placeholder="Case ID (SHP-LOST-...)"
              aria-label="Lookup lost device Case ID"
              className="w-full pl-8 pr-3 py-2 text-xs font-mono uppercase bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg text-[#141413] dark:text-[#F4F4F0] focus:outline-none focus:border-[#141413] dark:focus:border-[#F4F4F0]"
            />
          </div>
          <button
            type="submit"
            disabled={lookingUp}
            className="px-3.5 py-2 text-xs font-medium bg-[#141413] dark:bg-[#F4F4F0] text-white dark:text-[#141413] rounded-lg hover:bg-[#2A2A28] dark:hover:bg-white transition-colors whitespace-nowrap shrink-0"
          >
            {lookingUp ? 'Checking...' : 'Check Case'}
          </button>
        </form>
      </div>

      {lookupError && (
        <div
          role="alert"
          className="p-3.5 rounded-xl bg-[#FFF5F2] dark:bg-[#2A1B17] border border-[#D94E28]/40 text-xs font-medium text-[#D94E28]"
        >
          {lookupError}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Lost Device Registration Form */}
        <form
          onSubmit={handleRegisterLostDevice}
          className="lg:col-span-7 bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl p-5 sm:p-6 space-y-4"
        >
          <div className="space-y-1">
            <h2 className="font-display text-lg font-semibold text-[#141413] dark:text-[#F4F4F0]">
              Submit Lost Device Details
            </h2>
            <p className="text-xs text-[#686763] dark:text-[#A1A19B]">
              Sensitive identifiers are masked automatically in public lookup cards.
            </p>
          </div>

          {submitError && (
            <div
              role="alert"
              className="p-3 rounded-lg bg-[#FFF5F2] dark:bg-[#2A1B17] border border-[#D94E28]/40 text-xs text-[#D94E28]"
            >
              {submitError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block text-xs font-medium text-[#141413] dark:text-[#F4F4F0]">
              Device Model &amp; Color *
              <div className="relative mt-1.5">
                <Smartphone className="w-3.5 h-3.5 text-[#686763] dark:text-[#A1A19B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={100}
                  value={deviceModel}
                  onChange={(e) => setDeviceModel(e.target.value)}
                  placeholder="e.g., iPhone 16 Pro Max Titanium"
                  className="w-full pl-8 pr-3 py-2 text-sm bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg text-[#141413] dark:text-[#F4F4F0] focus:outline-none focus:border-[#141413] dark:focus:border-[#F4F4F0]"
                />
              </div>
            </label>

            <label className="block text-xs font-medium text-[#141413] dark:text-[#F4F4F0]">
              Signed-In Apple ID or Gmail Email *
              <div className="relative mt-1.5">
                <Mail className="w-3.5 h-3.5 text-[#686763] dark:text-[#A1A19B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="email"
                  required
                  maxLength={120}
                  value={accountEmail}
                  onChange={(e) => setAccountEmail(e.target.value)}
                  placeholder="appleid@icloud.com or name@gmail.com"
                  className="w-full pl-8 pr-3 py-2 text-sm bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg text-[#141413] dark:text-[#F4F4F0] focus:outline-none focus:border-[#141413] dark:focus:border-[#F4F4F0]"
                />
              </div>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block text-xs font-medium text-[#141413] dark:text-[#F4F4F0]">
              IMEI / Serial Number (if available)
              <input
                type="text"
                maxLength={40}
                value={imei}
                onChange={(e) => setImei(e.target.value)}
                placeholder="15-digit IMEI or Serial"
                className="mt-1.5 w-full px-3 py-2 text-sm font-mono bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg text-[#141413] dark:text-[#F4F4F0] focus:outline-none focus:border-[#141413] dark:focus:border-[#F4F4F0]"
              />
            </label>

            <label className="block text-xs font-medium text-[#141413] dark:text-[#F4F4F0]">
              Phone Number in Lost Device
              <div className="relative mt-1.5">
                <Phone className="w-3.5 h-3.5 text-[#686763] dark:text-[#A1A19B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="tel"
                  maxLength={30}
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  placeholder="+234 800 ... or +1 ..."
                  className="w-full pl-8 pr-3 py-2 text-sm bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg text-[#141413] dark:text-[#F4F4F0] focus:outline-none focus:border-[#141413] dark:focus:border-[#F4F4F0]"
                />
              </div>
            </label>
          </div>

          <label className="block text-xs font-medium text-[#141413] dark:text-[#F4F4F0]">
            Last Seen City / Area *
            <input
              type="text"
              required
              minLength={2}
              maxLength={100}
              value={lastCity}
              onChange={(e) => setLastCity(e.target.value)}
              placeholder="e.g., Lekki Phase 1, Lagos or SoHo, New York"
              className="mt-1.5 w-full px-3 py-2 text-sm bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg text-[#141413] dark:text-[#F4F4F0] focus:outline-none focus:border-[#141413] dark:focus:border-[#F4F4F0]"
            />
          </label>

          <label className="block text-xs font-medium text-[#141413] dark:text-[#F4F4F0]">
            Additional Tracking Details (Case, Wallpaper, Last Ping Time)
            <textarea
              rows={3}
              maxLength={500}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="Distinguishing scratches, MagSafe case color, last Find My / Google Find Hub ping time, police report ref..."
              className="mt-1.5 w-full px-3 py-2 text-sm bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg text-[#141413] dark:text-[#F4F4F0] focus:outline-none focus:border-[#141413] dark:focus:border-[#F4F4F0]"
            />
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="w-full sm:w-auto px-5 py-2.5 text-xs font-medium bg-[#D94E28] text-white rounded-lg hover:bg-[#BF411F] disabled:opacity-50 transition-colors"
          >
            {submitting ? 'Registering Watch...' : 'Activate Lost-Device Watch'}
          </button>
        </form>

        {/* Active Case Status & Guided Device Lock Steps */}
        <div className="lg:col-span-5 space-y-5">
          {activeReport ? (
            <div className="bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl p-5 space-y-4">
              <div className="flex items-center justify-between gap-2 border-b border-[#F0F0EC] dark:border-[#262623] pb-3">
                <div>
                  <p className="font-mono text-xs text-[#D94E28] font-semibold">
                    {activeReport.caseId}
                  </p>
                  <h3 className="font-display text-lg font-semibold text-[#141413] dark:text-[#F4F4F0]">
                    {activeReport.deviceModel}
                  </h3>
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-medium text-[#D94E28]">
                  <Check className="w-3.5 h-3.5" />
                  <span>{activeReport.status}</span>
                </span>
              </div>

              <dl className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <dt className="text-[#686763] dark:text-[#A1A19B]">Signed-In Account</dt>
                  <dd className="font-mono font-medium mt-0.5">{activeReport.accountEmailMasked}</dd>
                </div>
                <div>
                  <dt className="text-[#686763] dark:text-[#A1A19B]">Last Seen Location</dt>
                  <dd className="font-medium mt-0.5">{activeReport.lastCity}</dd>
                </div>
                {activeReport.imeiMasked && (
                  <div>
                    <dt className="text-[#686763] dark:text-[#A1A19B]">IMEI / Serial</dt>
                    <dd className="font-mono font-medium mt-0.5">{activeReport.imeiMasked}</dd>
                  </div>
                )}
                {activeReport.phoneMasked && (
                  <div>
                    <dt className="text-[#686763] dark:text-[#A1A19B]">SIM Number</dt>
                    <dd className="font-mono font-medium mt-0.5">{activeReport.phoneMasked}</dd>
                  </div>
                )}
              </dl>

              <div className="p-3 rounded-lg bg-[#F7F7F5] dark:bg-[#232320] text-xs space-y-1">
                <p className="font-semibold text-[#141413] dark:text-[#F4F4F0] inline-flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-[#D94E28]" />
                  <span>Workshop Blocklist State</span>
                </p>
                <p className="text-[#686763] dark:text-[#A1A19B] leading-relaxed">
                  {activeReport.serialLockState}
                </p>
              </div>
            </div>
          ) : (
            <div className="bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl p-5 space-y-2">
              <h3 className="font-display text-base font-semibold text-[#141413] dark:text-[#F4F4F0]">
                How Shapes Tracking Protects Your Device
              </h3>
              <p className="text-xs text-[#686763] dark:text-[#A1A19B] leading-relaxed">
                Submitting your signed-in Apple ID or Gmail, IMEI, and phone number generates a
                unique <span className="font-mono">SHP-LOST</span> case ID and flags the device across
                Shapes Devices workshops in Lagos, Zurich, New York, Tokyo, and London.
              </p>
            </div>
          )}

          <div className="bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl p-5 space-y-3">
            <h3 className="font-display text-sm font-semibold text-[#141413] dark:text-[#F4F4F0]">
              Immediate Owner Recovery Checklist
            </h3>
            <ul className="space-y-2 text-xs text-[#686763] dark:text-[#A1A19B] leading-relaxed">
              <li>
                1. Enable <strong className="text-[#141413] dark:text-[#F4F4F0]">Lost Mode</strong>{' '}
                using Apple iCloud Find My or Google Find My Device with the exact email signed into
                the device.
              </li>
              <li>
                2. Ask your mobile carrier to suspend the SIM / eSIM phone number while keeping call
                forwarding or IMEI blacklist active.
              </li>
              <li>
                3. Never remove the device from your Apple ID or Gmail account — Activation Lock
                prevents unauthorized wiping or resale.
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
