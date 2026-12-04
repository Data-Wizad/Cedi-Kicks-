import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import accraStadiumImg from '../assets/images/accra_sports_stadium_ghana_1796228807376.jpg';

interface LoginViewProps {
  onNavigate: (path: string) => void;
  redirectTo?: string;
}

type AuthMode = 'signin' | 'register' | 'admin_setup';

export const LoginView: React.FC<LoginViewProps> = ({ onNavigate, redirectTo = '/dashboard' }) => {
  const {
    isAuthenticated,
    mfaRequired,
    pendingMfaEmail,
    authError,
    signInWithGoogle,
    signInWithPassword,
    registerWithPassword,
    claimAdminPassword,
    verifyMfaCode,
    cancelMfaChallenge,
  } = useAuth();

  const [mode, setMode] = useState<AuthMode>('signin');
  const [email, setEmail] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [mfaCode, setMfaCode] = useState('');
  const [useRecovery, setUseRecovery] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [bootstrapInfo, setBootstrapInfo] = useState<{
    needsAdminPasswordSetup: boolean;
    adminEmail: string | null;
  }>({ needsAdminPasswordSetup: false, adminEmail: null });

  useEffect(() => {
    if (isAuthenticated) {
      onNavigate(redirectTo);
    }
  }, [isAuthenticated, onNavigate, redirectTo]);

  useEffect(() => {
    let active = true;
    fetch('/api/auth/bootstrap-status')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (active && data) {
          setBootstrapInfo(data);
        }
      })
      .catch(() => {
        // Ignore bootstrap probe failure
      });
    return () => {
      active = false;
    };
  }, []);

  const activeError = localError || authError;

  const handleModeSwitch = (next: AuthMode) => {
    setMode(next);
    setLocalError(null);
    if (next === 'admin_setup' && bootstrapInfo.adminEmail) {
      setEmail(bootstrapInfo.adminEmail);
    }
  };

  const handlePrimarySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setSubmitting(true);
    try {
      let res;
      if (mode === 'signin') {
        res = await signInWithPassword(email, password);
      } else if (mode === 'register') {
        res = await registerWithPassword(email, displayName, password);
      } else {
        res = await claimAdminPassword(email, password);
      }

      if (!res.ok) {
        setLocalError(res.error || 'Authentication failed.');
      } else if (!res.requiresMfa) {
        onNavigate(redirectTo);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setLocalError(null);
    setSubmitting(true);
    try {
      const res = await signInWithGoogle();
      if (!res.ok) {
        setLocalError(res.error || 'Google sign-in failed.');
      } else if (!res.requiresMfa) {
        onNavigate(redirectTo);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleMfaSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setSubmitting(true);
    try {
      const res = await verifyMfaCode(mfaCode);
      if (!res.ok) {
        setLocalError(res.error || 'Invalid verification code.');
      } else {
        setMfaCode('');
        onNavigate(redirectTo);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 grid grid-cols-1 lg:grid-cols-12">
      {/* Left Brand & Stadium Panel */}
      <aside className="hidden lg:flex lg:col-span-6 relative bg-slate-900 overflow-hidden flex-col justify-between p-12 text-white">
        {!heroImgFailed ? (
          <img
            src={accraStadiumImg}
            alt="Accra Sports Stadium floodlit pitch in Ghana"
            referrerPolicy="no-referrer"
            onError={() => setHeroImgFailed(true)}
            className="absolute inset-0 w-full h-full object-cover opacity-55"
          />
        ) : (
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-br from-emerald-950 via-slate-900 to-slate-950"
          />
        )}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/70 to-slate-950/35"
        />

        <div className="relative z-10 flex items-center justify-between">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/');
            }}
            className="inline-flex items-center gap-2.5 font-display text-xl font-bold tracking-tight text-white"
          >
            <img src="/icon.svg" alt="" className="w-8 h-8 rounded-lg" />
            <span>Cedi Kicks</span>
          </a>
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-200 hover:text-white cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            Back to Overview
          </button>
        </div>

        <div className="relative z-10 max-w-lg space-y-6">
          <p className="text-xs font-medium tracking-wide text-amber-300">
            Ghana Premier League · Protected Analytics Access
          </p>
          <h1 className="font-display text-3xl xl:text-4xl font-bold leading-tight text-balance">
            Sign in to view your usage profile and manage protected sessions.
          </h1>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-white/15 text-xs text-slate-200 leading-relaxed">
            <div>
              <div className="font-semibold text-white mb-1">Member Accounts</div>
              <p className="text-slate-300">
                Track your match research, exports, and multi-factor authentication in a personal usage profile. Read-only dataset access keeps official league records consistent.
              </p>
            </div>
            <div>
              <div className="font-semibold text-amber-300 mb-1">Administrator Portal</div>
              <p className="text-slate-300">
                Only designated Cedi Kicks administrators can add or edit clubs, squads, fixtures, seasons, and CSV imports.
              </p>
            </div>
          </div>
        </div>
      </aside>

      {/* Right Authentication Panel */}
      <main className="lg:col-span-6 flex flex-col justify-center px-4 sm:px-8 lg:px-14 py-10">
        <div className="w-full max-w-md mx-auto space-y-6">
          <div className="flex items-center justify-between lg:hidden">
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/');
              }}
              className="inline-flex items-center gap-2 font-display text-lg font-bold text-slate-900 dark:text-white"
            >
              <img src="/icon.svg" alt="" className="w-7 h-7 rounded-md" />
              <span>Cedi Kicks</span>
            </a>
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              Overview
            </button>
          </div>

          {mfaRequired ? (
            /* Step 2: Multi-Factor Challenge Screen */
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-8 space-y-5">
              <div className="space-y-2">
                <div className="w-10 h-10 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 flex items-center justify-center text-emerald-700 dark:text-emerald-400">
                  <ShieldCheck className="w-5 h-5" aria-hidden="true" />
                </div>
                <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                  Two-Factor Verification
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  Verify your identity for{' '}
                  <span className="font-medium text-slate-900 dark:text-white">
                    {pendingMfaEmail || 'your account'}
                  </span>{' '}
                  to complete sign-in.
                </p>
              </div>

              {activeError && (
                <div
                  role="alert"
                  className="rounded-lg border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-3.5 py-2.5 text-xs text-rose-800 dark:text-rose-200"
                >
                  {activeError}
                </div>
              )}

              <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
                <button
                  type="button"
                  onClick={() => {
                    setUseRecovery(false);
                    setMfaCode('');
                    setLocalError(null);
                  }}
                  className={`flex-1 py-1.5 px-3 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    !useRecovery
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Authenticator App
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setUseRecovery(true);
                    setMfaCode('');
                    setLocalError(null);
                  }}
                  className={`flex-1 py-1.5 px-3 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    useRecovery
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Recovery Code
                </button>
              </div>

              <form onSubmit={handleMfaSubmit} className="space-y-4">
                <div>
                  <label
                    htmlFor="mfa-verify-input"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                  >
                    {useRecovery ? '8-Character Backup Recovery Code' : '6-Digit Authenticator Code'}
                  </label>
                  <input
                    id="mfa-verify-input"
                    type="text"
                    inputMode={useRecovery ? 'text' : 'numeric'}
                    autoComplete="one-time-code"
                    autoFocus
                    required
                    value={mfaCode}
                    onChange={(e) => setMfaCode(e.target.value)}
                    placeholder={useRecovery ? 'e.g. CK7X-9M2P' : '000000'}
                    maxLength={useRecovery ? 12 : 6}
                    className="w-full h-11 px-3.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white font-mono text-base tracking-widest text-center focus:ring-2 focus:ring-emerald-600 focus:outline-hidden"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full h-10 px-4 rounded-lg text-sm font-semibold bg-emerald-700 text-white hover:bg-emerald-800 disabled:opacity-60 transition-colors cursor-pointer"
                >
                  {submitting ? 'Verifying...' : 'Verify & Continue'}
                </button>
              </form>

              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-center">
                <button
                  type="button"
                  onClick={cancelMfaChallenge}
                  className="text-xs font-medium text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 underline cursor-pointer"
                >
                  Cancel and switch account
                </button>
              </div>
            </div>
          ) : (
            /* Step 1: Primary Sign-In / Registration / First-Run Admin Setup */
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-8 space-y-6">
              <div className="space-y-1">
                <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                  {mode === 'signin'
                    ? 'Sign in to Cedi Kicks'
                    : mode === 'register'
                      ? 'Create member account'
                      : 'Claim administrator password'}
                </h2>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  {mode === 'signin'
                    ? 'Access your usage profile, saved exports, and multi-factor security.'
                    : mode === 'register'
                      ? 'Standard member accounts have read-only analytics access and a personal usage profile.'
                      : 'Set the initial password for the designated administrator account.'}
                </p>
              </div>

              <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
                <button
                  type="button"
                  onClick={() => handleModeSwitch('signin')}
                  className={`flex-1 py-1.5 px-3 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    mode === 'signin'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => handleModeSwitch('register')}
                  className={`flex-1 py-1.5 px-3 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    mode === 'register'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Create Account
                </button>
                {bootstrapInfo.needsAdminPasswordSetup && (
                  <button
                    type="button"
                    onClick={() => handleModeSwitch('admin_setup')}
                    className={`flex-1 py-1.5 px-3 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      mode === 'admin_setup'
                        ? 'bg-white dark:bg-slate-900 text-amber-700 dark:text-amber-300 shadow-xs'
                        : 'text-amber-700 dark:text-amber-400 hover:text-amber-900'
                    }`}
                  >
                    Admin Setup
                  </button>
                )}
              </div>

              {activeError && (
                <div
                  role="alert"
                  className="rounded-lg border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-3.5 py-2.5 text-xs text-rose-800 dark:text-rose-200"
                >
                  {activeError}
                </div>
              )}

              <form onSubmit={handlePrimarySubmit} className="space-y-4">
                {mode === 'register' && (
                  <div>
                    <label
                      htmlFor="login-name-input"
                      className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                    >
                      Full Name
                    </label>
                    <input
                      id="login-name-input"
                      type="text"
                      required
                      minLength={2}
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="e.g. Kwame Mensah"
                      className="w-full h-10 px-3 rounded-lg text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-600 focus:outline-hidden"
                    />
                  </div>
                )}

                <div>
                  <label
                    htmlFor="login-email-input"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                  >
                    Email Address
                  </label>
                  <input
                    id="login-email-input"
                    type="email"
                    required
                    autoComplete="email"
                    readOnly={mode === 'admin_setup' && Boolean(bootstrapInfo.adminEmail)}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full h-10 px-3 rounded-lg text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-600 focus:outline-hidden read-only:opacity-80"
                  />
                </div>

                <div>
                  <label
                    htmlFor="login-password-input"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                  >
                    Password
                  </label>
                  <div className="relative">
                    <input
                      id="login-password-input"
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={mode === 'signin' ? 1 : 8}
                      autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={mode === 'signin' ? 'Enter your password' : 'At least 8 characters with letters & numbers'}
                      className="w-full h-10 pl-3 pr-10 rounded-lg text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-600 focus:outline-hidden"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((s) => !s)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  {mode !== 'signin' && (
                    <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                      Must be at least 8 characters and include both a letter and a number.
                    </p>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full h-10 px-4 rounded-lg text-sm font-semibold bg-emerald-700 text-white hover:bg-emerald-800 disabled:opacity-60 transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
                >
                  {mode === 'signin' && <Lock className="w-4 h-4" aria-hidden="true" />}
                  {mode === 'register' && <UserPlus className="w-4 h-4" aria-hidden="true" />}
                  {mode === 'admin_setup' && <KeyRound className="w-4 h-4" aria-hidden="true" />}
                  <span>
                    {submitting
                      ? 'Please wait...'
                      : mode === 'signin'
                        ? 'Sign In'
                        : mode === 'register'
                          ? 'Create Member Account'
                          : 'Set Administrator Password'}
                  </span>
                </button>
              </form>

              {mode !== 'admin_setup' && (
                <>
                  <div className="relative flex items-center py-1">
                    <div className="flex-grow border-t border-slate-200 dark:border-slate-800" />
                    <span className="shrink mx-3 text-[11px] font-medium text-slate-400">
                      or continue with
                    </span>
                    <div className="flex-grow border-t border-slate-200 dark:border-slate-800" />
                  </div>

                  <button
                    type="button"
                    onClick={handleGoogleSignIn}
                    disabled={submitting}
                    className="w-full h-10 px-4 rounded-lg text-sm font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-700/80 disabled:opacity-60 transition-colors inline-flex items-center justify-center gap-2.5 whitespace-nowrap cursor-pointer"
                  >
                    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        fill="#4285F4"
                        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                      />
                    </svg>
                    <span>Sign in with Google</span>
                  </button>
                </>
              )}
            </div>
          )}

          <p className="text-center text-xs text-slate-500 dark:text-slate-400">
            Looking for league standings without signing in?
            <button
              type="button"
              onClick={() => onNavigate('/standings')}
              className="ml-1 font-medium text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
            >
              Browse Public Standings
            </button>
          </p>

          <p className="text-center text-xs text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-200/70 dark:border-slate-800/80">
            &copy; 2026{' '}
            <a
              href="https://github.com/Data-Wizad"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-slate-700 dark:text-slate-300 hover:text-emerald-700 dark:hover:text-emerald-400 hover:underline underline-offset-2"
            >
              Data-Wizad
            </a>
            . All rights reserved.
          </p>
        </div>
      </main>
    </div>
  );
};
