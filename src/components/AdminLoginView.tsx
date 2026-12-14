import { useEffect, useState } from 'react';
import { ArrowLeft, KeyRound, Lock, ShieldCheck } from 'lucide-react';
import { signInWithPopup } from 'firebase/auth';
import { auth, googleProvider } from '../lib/firebase';
import { ShapesLogo } from './ShapesLogo';

export interface AdminIdentity {
  email: string;
  role: 'admin';
  authMethod: 'passcode' | 'google';
}

interface AdminLoginViewProps {
  onSuccess: (token: string, admin: AdminIdentity) => void;
  onBackPublic: () => void;
}

interface AuthStatusResponse {
  configured: boolean;
  envPasscodeActive: boolean;
  emailHint: string;
}

export function AdminLoginView({ onSuccess, onBackPublic }: AdminLoginViewProps) {
  const [status, setStatus] = useState<AuthStatusResponse | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(true);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/admin/auth/status')
      .then((r) => r.json())
      .then((data: AuthStatusResponse) => {
        if (active) setStatus(data);
      })
      .catch(() => {
        if (active) {
          setError('Unable to reach Shapes admin authentication service.');
        }
      })
      .finally(() => {
        if (active) setLoadingStatus(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handlePasscodeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const isSetup = status && !status.configured;
    if (isSetup && password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setBusy(true);
    try {
      const endpoint = isSetup ? '/api/admin/auth/setup' : '/api/admin/auth/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim(),
          password,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        token?: string;
        admin?: AdminIdentity;
        error?: string;
        setupRequired?: boolean;
      };

      if (data.setupRequired) {
        setStatus((prev) => (prev ? { ...prev, configured: false } : prev));
      }

      if (!res.ok || !data.token || !data.admin) {
        setError(data.error || 'Authentication failed.');
        return;
      }

      onSuccess(data.token, data.admin);
    } catch {
      setError('Network error during administrator sign-in.');
    } finally {
      setBusy(false);
    }
  };

  const handleGoogleAdminVerify = async () => {
    setError(null);
    setBusy(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const idToken = await cred.user.getIdToken();
      const res = await fetch('/api/admin/auth/google', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        token?: string;
        admin?: AdminIdentity;
        error?: string;
      };
      if (!res.ok || !data.token || !data.admin) {
        setError(data.error || 'This Google account does not have administrator permissions.');
        return;
      }
      onSuccess(data.token, data.admin);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google verification cancelled.');
    } finally {
      setBusy(false);
    }
  };

  const isFirstRunSetup = Boolean(status && !status.configured);

  return (
    <div className="min-h-screen bg-[#F7F7F5] dark:bg-[#111110] text-[#141413] dark:text-[#F4F4F0] flex flex-col justify-between p-4 sm:p-6">
      <div className="max-w-md w-full mx-auto my-auto space-y-6">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={onBackPublic}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#686763] dark:text-[#A1A19B] hover:text-[#141413] dark:hover:text-[#F4F4F0]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Public Storefront</span>
          </button>
          <span className="inline-flex items-center gap-1 text-[11px] font-mono text-[#D94E28]">
            <Lock className="w-3 h-3" />
            <span>/admin/login</span>
          </span>
        </div>

        <div className="bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-2xl p-6 sm:p-8 space-y-6 shadow-sm">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 font-display text-xl font-bold">
              <ShapesLogo className="w-5 h-5" />
              <span>Shapes Admin Portal</span>
            </div>
            <p className="text-xs text-[#686763] dark:text-[#A1A19B] leading-relaxed">
              {isFirstRunSetup
                ? 'First-time setup: initialize a private administrator password for your Shapes CMS dashboard.'
                : 'Private administration gateway — strictly separated from customer browsing accounts.'}
            </p>
            {status?.emailHint && (
              <p className="text-[11px] font-mono text-[#686763] dark:text-[#A1A19B]">
                Designated Admin: {status.emailHint}
              </p>
            )}
          </div>

          {error && (
            <div
              role="alert"
              className="p-3 rounded-lg bg-[#FFF5F2] dark:bg-[#2A1B17] border border-[#D94E28]/40 text-xs text-[#D94E28]"
            >
              {error}
            </div>
          )}

          {loadingStatus ? (
            <p className="text-xs text-[#686763] dark:text-[#A1A19B] py-4">
              Checking administrator configuration...
            </p>
          ) : (
            <form onSubmit={handlePasscodeSubmit} className="space-y-4">
              <label className="block text-xs font-medium">
                Administrator Email
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter Shapes admin email"
                  autoComplete="username"
                  className="mt-1.5 w-full px-3 py-2 text-sm bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg focus:outline-none focus:border-[#141413] dark:focus:border-[#F4F4F0]"
                />
              </label>

              <label className="block text-xs font-medium">
                {isFirstRunSetup ? 'Create Admin Password (min 8 chars)' : 'Admin Password'}
                <input
                  type="password"
                  required
                  minLength={isFirstRunSetup ? 8 : 6}
                  maxLength={128}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  autoComplete={isFirstRunSetup ? 'new-password' : 'current-password'}
                  className="mt-1.5 w-full px-3 py-2 text-sm bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg focus:outline-none focus:border-[#141413] dark:focus:border-[#F4F4F0]"
                />
              </label>

              {isFirstRunSetup && (
                <label className="block text-xs font-medium">
                  Confirm Admin Password
                  <input
                    type="password"
                    required
                    minLength={8}
                    maxLength={128}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter admin password"
                    autoComplete="new-password"
                    className="mt-1.5 w-full px-3 py-2 text-sm bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg focus:outline-none focus:border-[#141413] dark:focus:border-[#F4F4F0]"
                  />
                </label>
              )}

              <button
                type="submit"
                disabled={busy}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium bg-[#D94E28] text-white rounded-lg hover:bg-[#BF411F] disabled:opacity-50 transition-colors"
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>
                  {busy
                    ? 'Verifying...'
                    : isFirstRunSetup
                      ? 'Initialize & Enter Admin Dashboard'
                      : 'Sign In to Admin Dashboard'}
                </span>
              </button>
            </form>
          )}

          <div className="relative py-1">
            <div className="border-t border-[#E4E4E0] dark:border-[#2A2A27]" />
            <span className="absolute left-1/2 -top-2 -translate-x-1/2 px-2 bg-white dark:bg-[#191918] text-[10px] uppercase tracking-wider text-[#686763] dark:text-[#A1A19B]">
              Or verify Admin Google Identity
            </span>
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={() => void handleGoogleAdminVerify()}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg hover:bg-[#EBEBE6] dark:hover:bg-[#2C2C28] disabled:opacity-50 transition-colors"
          >
            <ShieldCheck className="w-3.5 h-3.5 text-[#D94E28]" />
            <span>Continue with Authorized Admin Google</span>
          </button>
        </div>

        <p className="text-[11px] text-center text-[#686763] dark:text-[#A1A19B]">
          Admin sessions stay strictly in memory for security and protect all CMS uploads and edits.
        </p>
      </div>
    </div>
  );
}
