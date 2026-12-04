import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  BarChart3,
  Check,
  Copy,
  Download,
  KeyRound,
  Lock,
  LogIn,
  RefreshCw,
  Shield,
  ShieldAlert,
  ShieldCheck,
  User,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { DbUser, useAuth } from '../context/AuthContext';
import { formatShortDate } from '../lib/api';

interface ProfileViewProps {
  onNavigate: (path: string) => void;
  initialTab?: 'usage' | 'security';
}

interface UsageActivityEntry {
  id: number;
  eventType: string;
  section: string;
  detail: string;
  createdAt: string;
}

interface AdminAuditEntry {
  id: number;
  action: string;
  entityType: string;
  summary: string;
  createdAt: string;
}

interface UsageSummary {
  totalRecordedActions: number;
  pageViews: number;
  exportsCount: number;
  searchesCount: number;
  signInsRecorded: number;
  mfaVerifications: number;
  datasetEditsCount: number;
  sectionBreakdown: Array<{ section: string; count: number }>;
  recentActivities: UsageActivityEntry[];
  recentAdminEdits: AdminAuditEntry[];
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  onNavigate,
  initialTab = 'usage',
}) => {
  const {
    dbUser,
    isAuthenticated,
    isAdmin,
    mfaRequired,
    loading: authLoading,
    authFetch,
    applyAuthUpdate,
  } = useAuth();

  const [tab, setTab] = useState<'usage' | 'security'>(initialTab);
  const [profileUser, setProfileUser] = useState<DbUser | null>(dbUser);
  const [usage, setUsage] = useState<UsageSummary | null>(null);
  const [recoveryRemaining, setRecoveryRemaining] = useState(0);
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);

  // Display name edit
  const [editingName, setEditingName] = useState(false);
  const [nameInput, setNameInput] = useState('');
  const [savingName, setSavingName] = useState(false);

  // MFA Setup
  const [mfaSetupData, setMfaSetupData] = useState<{
    secret: string;
    otpauthUri: string;
    qrDataUrl: string;
  } | null>(null);
  const [mfaConfirmCode, setMfaConfirmCode] = useState('');
  const [freshRecoveryCodes, setFreshRecoveryCodes] = useState<string[] | null>(null);
  const [copiedKey, setCopiedKey] = useState(false);
  const [copiedRecovery, setCopiedRecovery] = useState(false);

  // MFA Manage (Regenerate / Disable)
  const [regenCode, setRegenCode] = useState('');
  const [disableCode, setDisableCode] = useState('');
  const [showDisableForm, setShowDisableForm] = useState(false);

  // Password Update
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  const loadProfile = useCallback(async () => {
    if (!isAuthenticated) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await authFetch('/api/profile');
      if (res.ok) {
        const data = await res.json();
        setProfileUser(data.user);
        setUsage(data.usage);
        setRecoveryRemaining(data.recoveryCodesRemaining ?? 0);
        setNameInput(data.user?.displayName || '');
      }
    } catch (err: any) {
      setBanner({ type: 'err', msg: err?.message || 'Unable to load usage profile.' });
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, authFetch]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  if (authLoading) {
    return <div className="py-12 text-sm text-slate-500">Verifying account session...</div>;
  }

  if (!isAuthenticated) {
    return (
      <div className="max-w-lg mx-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center space-y-4 my-8">
        <Lock className="w-10 h-10 text-emerald-700 dark:text-emerald-400 mx-auto" aria-hidden="true" />
        <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white">
          {mfaRequired ? 'Multi-Factor Verification Pending' : 'Sign In to View Your Usage Profile'}
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          {mfaRequired
            ? 'Complete two-factor verification on the login screen to unlock your usage profile and security controls.'
            : 'Access your personal activity history, export counts, and multi-factor authentication settings.'}
        </p>
        <button
          type="button"
          onClick={() => onNavigate('/login')}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold bg-emerald-700 text-white hover:bg-emerald-800 cursor-pointer"
        >
          <LogIn className="w-4 h-4" aria-hidden="true" />
          <span>{mfaRequired ? 'Complete MFA Verification' : 'Go to Login Page'}</span>
        </button>
      </div>
    );
  }

  const activeUser = profileUser || dbUser!;
  const initials = (activeUser.displayName || activeUser.email)
    .split(/\s+|@/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingName(true);
    setBanner(null);
    try {
      const res = await authFetch('/api/profile', {
        method: 'PATCH',
        body: JSON.stringify({ displayName: nameInput }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBanner({ type: 'err', msg: data.error || 'Unable to update display name.' });
        return;
      }
      setProfileUser(data.user);
      applyAuthUpdate({ user: data.user });
      setEditingName(false);
      setBanner({ type: 'ok', msg: 'Display name updated.' });
      await loadProfile();
    } finally {
      setSavingName(false);
    }
  };

  const handleStartMfaSetup = async () => {
    setBanner(null);
    setFreshRecoveryCodes(null);
    const res = await authFetch('/api/profile/mfa/setup', { method: 'POST' });
    const data = await res.json();
    if (!res.ok) {
      setBanner({ type: 'err', msg: data.error || 'Failed to start authenticator setup.' });
      return;
    }
    setMfaSetupData(data);
    setMfaConfirmCode('');
  };

  const handleConfirmMfa = async (e: React.FormEvent) => {
    e.preventDefault();
    setBanner(null);
    const res = await authFetch('/api/profile/mfa/confirm', {
      method: 'POST',
      body: JSON.stringify({ code: mfaConfirmCode }),
    });
    const data = await res.json();
    if (!res.ok) {
      setBanner({ type: 'err', msg: data.error || 'Invalid authenticator code.' });
      return;
    }
    applyAuthUpdate({
      user: data.user,
      token: data.token,
      mfaAssertionToken: data.mfaAssertionToken,
    });
    setProfileUser(data.user);
    setMfaSetupData(null);
    setMfaConfirmCode('');
    setFreshRecoveryCodes(data.recoveryCodes || []);
    setBanner({
      type: 'ok',
      msg: 'Multi-factor authentication is now enabled. Save your backup recovery codes below.',
    });
    await loadProfile();
  };

  const handleRegenRecovery = async (e: React.FormEvent) => {
    e.preventDefault();
    setBanner(null);
    const res = await authFetch('/api/profile/mfa/recovery-codes', {
      method: 'POST',
      body: JSON.stringify({ code: regenCode }),
    });
    const data = await res.json();
    if (!res.ok) {
      setBanner({ type: 'err', msg: data.error || 'Failed to regenerate backup codes.' });
      return;
    }
    setRegenCode('');
    setFreshRecoveryCodes(data.recoveryCodes || []);
    setBanner({ type: 'ok', msg: 'Generated 8 new single-use backup recovery codes.' });
    await loadProfile();
  };

  const handleDisableMfa = async (e: React.FormEvent) => {
    e.preventDefault();
    setBanner(null);
    const res = await authFetch('/api/profile/mfa/disable', {
      method: 'POST',
      body: JSON.stringify({ code: disableCode }),
    });
    const data = await res.json();
    if (!res.ok) {
      setBanner({ type: 'err', msg: data.error || 'Failed to disable MFA.' });
      return;
    }
    applyAuthUpdate({ user: data.user });
    setProfileUser(data.user);
    setDisableCode('');
    setShowDisableForm(false);
    setFreshRecoveryCodes(null);
    setBanner({ type: 'ok', msg: 'Multi-factor authentication has been turned off.' });
    await loadProfile();
  };

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPassword(true);
    setBanner(null);
    try {
      const res = await authFetch('/api/profile/password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBanner({ type: 'err', msg: data.error || 'Failed to update password.' });
        return;
      }
      applyAuthUpdate({ user: data.user });
      setProfileUser(data.user);
      setCurrentPassword('');
      setNewPassword('');
      setBanner({ type: 'ok', msg: 'Account password saved.' });
    } finally {
      setSavingPassword(false);
    }
  };

  const downloadRecoveryCodes = (codes: string[]) => {
    const content = [
      'Cedi Kicks - Multi-Factor Backup Recovery Codes',
      `Account: ${activeUser.email}`,
      `Generated: ${new Date().toISOString()}`,
      '',
      'Each code can be used once if you lose access to your authenticator app:',
      ...codes.map((c, idx) => `${idx + 1}. ${c}`),
    ].join('\n');
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'cedi-kicks-mfa-recovery-codes.txt';
    a.click();
    URL.revokeObjectURL(url);
  };

  const sectionChartData = (usage?.sectionBreakdown || []).map((item) => ({
    section: item.section.charAt(0).toUpperCase() + item.section.slice(1),
    count: item.count,
  }));

  return (
    <div className="space-y-6">
      {/* Header Identity Card */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-5">
          <div className="flex items-start sm:items-center gap-4">
            <div className="w-14 h-14 rounded-xl bg-emerald-700 text-white font-display font-bold text-lg flex items-center justify-center shrink-0">
              {initials || <User className="w-6 h-6" />}
            </div>

            <div className="space-y-1 min-w-0">
              {editingName ? (
                <form onSubmit={handleSaveName} className="flex flex-wrap items-center gap-2">
                  <label htmlFor="profile-display-name" className="sr-only">
                    Display Name
                  </label>
                  <input
                    id="profile-display-name"
                    type="text"
                    required
                    minLength={2}
                    maxLength={80}
                    value={nameInput}
                    onChange={(e) => setNameInput(e.target.value)}
                    className="h-8 px-2.5 rounded-lg text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                  />
                  <button
                    type="submit"
                    disabled={savingName}
                    className="h-8 px-3 rounded-lg text-xs font-semibold bg-emerald-700 text-white hover:bg-emerald-800 cursor-pointer"
                  >
                    Save
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingName(false);
                      setNameInput(activeUser.displayName || '');
                    }}
                    className="h-8 px-2.5 rounded-lg text-xs border border-slate-200 dark:border-slate-700 cursor-pointer"
                  >
                    Cancel
                  </button>
                </form>
              ) : (
                <div className="flex flex-wrap items-center gap-3">
                  <h1 className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
                    {activeUser.displayName || 'Cedi Kicks Member'}
                  </h1>
                  <button
                    type="button"
                    onClick={() => setEditingName(true)}
                    className="text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
                  >
                    Edit Name
                  </button>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                <span className="text-slate-700 dark:text-slate-300 font-medium">{activeUser.email}</span>
                <span aria-hidden="true">·</span>
                <span className={isAdmin ? 'text-amber-700 dark:text-amber-400 font-semibold' : 'font-medium'}>
                  {isAdmin ? 'Administrator (Full Dataset Edit Access)' : 'Member (Read-Only Analytics)'}
                </span>
                <span aria-hidden="true">·</span>
                <span className={activeUser.mfaEnabled ? 'text-emerald-700 dark:text-emerald-400 font-semibold' : 'text-amber-700 dark:text-amber-400'}>
                  {activeUser.mfaEnabled ? 'MFA Protected' : 'MFA Not Enabled'}
                </span>
              </div>

              <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                Member since {formatShortDate(activeUser.createdAt)}
                {activeUser.lastLoginAt && ` · Last sign-in ${formatShortDate(activeUser.lastLoginAt)}`}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {isAdmin && (
              <button
                type="button"
                onClick={() => onNavigate('/admin')}
                className="px-3.5 py-2 rounded-lg text-xs font-semibold border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap cursor-pointer"
              >
                Open Admin Dashboard
              </button>
            )}
            {!activeUser.mfaEnabled && (
              <button
                type="button"
                onClick={() => setTab('security')}
                className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-emerald-700 text-white hover:bg-emerald-800 whitespace-nowrap cursor-pointer"
              >
                Enable MFA Security
              </button>
            )}
          </div>
        </div>
      </section>

      {banner && (
        <div
          role="status"
          className={`rounded-xl border px-4 py-3 text-sm flex items-center justify-between gap-2 ${
            banner.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-200'
              : 'bg-rose-50 border-rose-200 text-rose-900 dark:bg-rose-950/40 dark:border-rose-800 dark:text-rose-200'
          }`}
        >
          <span>{banner.msg}</span>
          <button type="button" onClick={() => setBanner(null)} className="text-xs underline cursor-pointer">
            Dismiss
          </button>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg w-fit">
        <button
          type="button"
          onClick={() => setTab('usage')}
          className={`px-4 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
            tab === 'usage'
              ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          Usage Profile &amp; Activity
        </button>
        <button
          type="button"
          onClick={() => setTab('security')}
          className={`px-4 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
            tab === 'security'
              ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          Security &amp; Multi-Factor Auth
        </button>
      </div>

      {tab === 'usage' && (
        <div className="space-y-6">
          {/* KPI Metrics Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Sign-Ins</div>
              <div className="mt-1.5 font-display text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                {loading ? '—' : activeUser.loginCount}
              </div>
              <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {usage?.mfaVerifications ? `${usage.mfaVerifications} MFA verified` : 'Authenticated sessions'}
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Pages &amp; Views</div>
              <div className="mt-1.5 font-display text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                {loading ? '—' : usage?.pageViews ?? 0}
              </div>
              <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                League sections explored
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Exports &amp; Reports</div>
              <div className="mt-1.5 font-display text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                {loading ? '—' : usage?.exportsCount ?? 0}
              </div>
              <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                CSV &amp; printable downloads
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {isAdmin ? 'Dataset Edits' : 'Searches Performed'}
              </div>
              <div className="mt-1.5 font-display text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                {loading ? '—' : isAdmin ? usage?.datasetEditsCount ?? 0 : usage?.searchesCount ?? 0}
              </div>
              <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {isAdmin ? 'Admin changes audited' : 'Read-only member queries'}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            {/* Section Breakdown Chart */}
            <section className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-4">
                  <h2 className="font-display text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <BarChart3 className="w-4 h-4 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
                    Activity by App Section
                  </h2>
                  <button
                    type="button"
                    onClick={loadProfile}
                    aria-label="Refresh usage profile"
                    className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                  </button>
                </div>

                {sectionChartData.length === 0 ? (
                  <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400 space-y-2">
                    <p>No section views recorded yet in this account.</p>
                    <button
                      type="button"
                      onClick={() => onNavigate('/standings')}
                      className="text-emerald-700 dark:text-emerald-400 font-semibold hover:underline cursor-pointer"
                    >
                      Explore Standings →
                    </button>
                  </div>
                ) : (
                  <div className="h-60 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={sectionChartData} layout="vertical" margin={{ left: 10, right: 16 }}>
                        <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                        <YAxis dataKey="section" type="category" width={88} tick={{ fontSize: 11 }} />
                        <Tooltip />
                        <Bar dataKey="count" name="Actions" fill="#047857" radius={[0, 4, 4, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>

              <div className="pt-3 mt-4 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                Dataset Permissions:{' '}
                <strong className="text-slate-900 dark:text-white">
                  {isAdmin ? 'Administrator (Read & Write)' : 'Standard Member (Read-Only)'}
                </strong>
              </div>
            </section>

            {/* Recent Activity Timeline */}
            <section className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col">
              <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Activity className="w-4 h-4 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
                  Recent Usage Timeline
                </h2>
                <span className="text-xs font-mono tabular-nums text-slate-500">
                  {usage?.recentActivities.length ?? 0} recent events
                </span>
              </div>

              {loading ? (
                <div className="p-6 text-xs text-slate-500">Loading usage history...</div>
              ) : !usage || usage.recentActivities.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
                  Your page visits, searches, exports, and sign-in security events will appear here automatically.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 text-slate-500">
                        <th className="py-2.5 px-4 text-left">When</th>
                        <th className="py-2.5 px-3 text-left">Section</th>
                        <th className="py-2.5 px-4 text-left">Activity</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {usage.recentActivities.map((act) => (
                        <tr key={act.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                          <td className="py-2.5 px-4 font-mono tabular-nums text-slate-500 whitespace-nowrap">
                            {formatShortDate(act.createdAt)}
                          </td>
                          <td className="py-2.5 px-3 font-medium text-slate-700 dark:text-slate-300 capitalize whitespace-nowrap">
                            {act.section}
                          </td>
                          <td className="py-2.5 px-4 text-slate-900 dark:text-slate-100">
                            {act.detail}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>

          {isAdmin && usage && usage.recentAdminEdits.length > 0 && (
            <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Shield className="w-4 h-4 text-amber-600" aria-hidden="true" />
                  Your Recent Dataset Modifications
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigate('/admin')}
                  className="text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
                >
                  Manage in Admin Portal →
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 text-slate-500">
                      <th className="py-2 px-4 text-left">Date</th>
                      <th className="py-2 px-3 text-left">Action</th>
                      <th className="py-2 px-4 text-left">Summary</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {usage.recentAdminEdits.map((ed) => (
                      <tr key={ed.id}>
                        <td className="py-2 px-4 font-mono tabular-nums text-slate-500">{formatShortDate(ed.createdAt)}</td>
                        <td className="py-2 px-3 font-mono font-semibold text-slate-700 dark:text-slate-300">{ed.action}</td>
                        <td className="py-2 px-4 text-slate-900 dark:text-slate-100">{ed.summary}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </div>
      )}

      {tab === 'security' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Multi-Factor Authentication Panel */}
          <section className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-1">
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  {activeUser.mfaEnabled ? (
                    <ShieldCheck className="w-5 h-5 text-emerald-600" aria-hidden="true" />
                  ) : (
                    <ShieldAlert className="w-5 h-5 text-amber-600" aria-hidden="true" />
                  )}
                  Multi-Factor Authentication (Authenticator App)
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  Require a time-based 6-digit verification code from Google Authenticator, Authy, or 1Password every time you sign in.
                </p>
              </div>
              <span
                className={`text-xs font-semibold ${
                  activeUser.mfaEnabled
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-amber-700 dark:text-amber-400'
                }`}
              >
                {activeUser.mfaEnabled ? 'Active' : 'Not Configured'}
              </span>
            </div>

            {freshRecoveryCodes && freshRecoveryCodes.length > 0 && (
              <div className="rounded-xl border border-amber-300 dark:border-amber-700 bg-amber-50/70 dark:bg-amber-950/30 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-bold text-amber-900 dark:text-amber-200">
                    Save Your Single-Use Backup Recovery Codes
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(freshRecoveryCodes.join('\n'));
                        setCopiedRecovery(true);
                        setTimeout(() => setCopiedRecovery(false), 2000);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-700 cursor-pointer"
                    >
                      {copiedRecovery ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                      {copiedRecovery ? 'Copied' : 'Copy All'}
                    </button>
                    <button
                      type="button"
                      onClick={() => downloadRecoveryCodes(freshRecoveryCodes)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-700 cursor-pointer"
                    >
                      <Download className="w-3 h-3" />
                      Download .txt
                    </button>
                  </div>
                </div>
                <p className="text-[11px] text-amber-800 dark:text-amber-300">
                  These 8 codes are shown only once. Store them safely in case you lose access to your authenticator device.
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-xs tabular-nums">
                  {freshRecoveryCodes.map((code) => (
                    <div
                      key={code}
                      className="px-2.5 py-1.5 rounded bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-800 text-center font-semibold text-slate-900 dark:text-white"
                    >
                      {code}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {!activeUser.mfaEnabled ? (
              mfaSetupData ? (
                <div className="space-y-4 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 items-center">
                    <div className="sm:col-span-5 flex justify-center">
                      <div className="p-3 bg-white rounded-xl border border-slate-200 inline-block">
                        <img
                          src={mfaSetupData.qrDataUrl}
                          alt="Scan this QR code with your authenticator app"
                          referrerPolicy="no-referrer"
                          className="w-40 h-40"
                        />
                      </div>
                    </div>
                    <div className="sm:col-span-7 space-y-3 text-xs">
                      <div className="font-semibold text-slate-900 dark:text-white">
                        1. Scan QR Code or Enter Setup Key
                      </div>
                      <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                        Open your authenticator app and scan the QR code, or enter this secret key manually:
                      </p>
                      <div className="flex items-center gap-2">
                        <code
                          data-testid="mfa-setup-secret"
                          className="flex-1 px-2.5 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 font-mono text-[11px] text-slate-900 dark:text-white break-all"
                        >
                          {mfaSetupData.secret}
                        </code>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(mfaSetupData.secret);
                            setCopiedKey(true);
                            setTimeout(() => setCopiedKey(false), 2000);
                          }}
                          className="px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
                          aria-label="Copy setup key"
                        >
                          {copiedKey ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                        </button>
                      </div>

                      <form onSubmit={handleConfirmMfa} className="space-y-2.5 pt-1">
                        <label
                          htmlFor="mfa-confirm-code"
                          className="block font-semibold text-slate-900 dark:text-white"
                        >
                          2. Enter 6-Digit Code to Activate
                        </label>
                        <div className="flex items-center gap-2">
                          <input
                            id="mfa-confirm-code"
                            type="text"
                            inputMode="numeric"
                            required
                            maxLength={6}
                            value={mfaConfirmCode}
                            onChange={(e) => setMfaConfirmCode(e.target.value)}
                            placeholder="000000"
                            className="w-36 h-9 px-3 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-sm tracking-widest text-center text-slate-900 dark:text-white"
                          />
                          <button
                            type="submit"
                            className="h-9 px-4 rounded-lg text-xs font-semibold bg-emerald-700 text-white hover:bg-emerald-800 cursor-pointer whitespace-nowrap"
                          >
                            Verify &amp; Enable
                          </button>
                          <button
                            type="button"
                            onClick={() => setMfaSetupData(null)}
                            className="h-9 px-3 rounded-lg text-xs border border-slate-200 dark:border-slate-700 cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      </form>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={handleStartMfaSetup}
                    className="px-4 py-2.5 rounded-lg text-xs font-semibold bg-emerald-700 text-white hover:bg-emerald-800 cursor-pointer inline-flex items-center gap-2"
                  >
                    <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                    <span>Set Up Authenticator App (MFA)</span>
                  </button>
                </div>
              )
            ) : (
              <div className="space-y-4 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 text-slate-600 dark:text-slate-300">
                  <span>
                    Enrolled Method: <strong className="text-slate-900 dark:text-white">TOTP Authenticator App</strong>
                  </span>
                  <span className="font-mono tabular-nums">
                    Backup codes remaining: <strong>{recoveryRemaining}</strong>
                  </span>
                </div>

                <form onSubmit={handleRegenRecovery} className="space-y-1.5 pt-2">
                  <label
                    htmlFor="mfa-regen-code"
                    className="block font-medium text-slate-700 dark:text-slate-300"
                  >
                    Enter 6-digit code to regenerate backup codes
                  </label>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      id="mfa-regen-code"
                      type="text"
                      inputMode="numeric"
                      required
                      maxLength={6}
                      value={regenCode}
                      onChange={(e) => setRegenCode(e.target.value)}
                      placeholder="000000"
                      className="w-36 h-9 px-3 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-center"
                    />
                    <button
                      type="submit"
                      className="h-9 px-3.5 rounded-lg font-semibold border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
                    >
                      Regenerate Recovery Codes
                    </button>
                  </div>
                </form>

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
                  {!showDisableForm ? (
                    <button
                      type="button"
                      onClick={() => setShowDisableForm(true)}
                      className="text-xs font-medium text-rose-600 hover:underline cursor-pointer"
                    >
                      Disable Multi-Factor Authentication
                    </button>
                  ) : (
                    <form onSubmit={handleDisableMfa} className="space-y-1.5">
                      <label
                        htmlFor="mfa-disable-code"
                        className="block font-medium text-rose-700 dark:text-rose-400"
                      >
                        Confirm with 6-digit authenticator or recovery code
                      </label>
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          id="mfa-disable-code"
                          type="text"
                          required
                          value={disableCode}
                          onChange={(e) => setDisableCode(e.target.value)}
                          placeholder="000000 or XXXX-XXXX"
                          className="w-44 h-9 px-3 rounded-lg bg-slate-50 dark:bg-slate-800 border border-rose-300 dark:border-rose-800 font-mono"
                        />
                        <button
                          type="submit"
                          className="h-9 px-3.5 rounded-lg font-semibold bg-rose-600 text-white hover:bg-rose-700 cursor-pointer"
                        >
                          Confirm Disable
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowDisableForm(false)}
                          className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              </div>
            )}
          </section>

          {/* Password Credentials Panel */}
          <section className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
            <div className="space-y-1">
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <KeyRound className="w-5 h-5 text-slate-600 dark:text-slate-300" aria-hidden="true" />
                {activeUser.hasPassword ? 'Change Account Password' : 'Set Account Password'}
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                {activeUser.hasPassword
                  ? 'Update the password used to sign in with your email address.'
                  : 'Add an email password so you can also sign in directly on the login screen.'}
              </p>
            </div>

            <form onSubmit={handleUpdatePassword} className="space-y-3 text-xs">
              {activeUser.hasPassword && (
                <div>
                  <label
                    htmlFor="profile-current-password"
                    className="block font-medium text-slate-700 dark:text-slate-300 mb-1"
                  >
                    Current Password
                  </label>
                  <input
                    id="profile-current-password"
                    type="password"
                    required
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    className="w-full h-9 px-3 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                  />
                </div>
              )}

              <div>
                <label
                  htmlFor="profile-new-password"
                  className="block font-medium text-slate-700 dark:text-slate-300 mb-1"
                >
                  New Password
                </label>
                <input
                  id="profile-new-password"
                  type="password"
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="At least 8 characters with letters & numbers"
                  className="w-full h-9 px-3 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                />
              </div>

              <button
                type="submit"
                disabled={savingPassword}
                className="px-4 py-2 rounded-lg text-xs font-semibold bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:opacity-90 disabled:opacity-60 cursor-pointer"
              >
                {savingPassword
                  ? 'Saving...'
                  : activeUser.hasPassword
                    ? 'Update Password'
                    : 'Save Password'}
              </button>
            </form>
          </section>
        </div>
      )}
    </div>
  );
};
