import React, { useEffect, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  Database,
  Download,
  FileSpreadsheet,
  Lock,
  LogIn,
  RefreshCw,
  Trash2,
  Upload,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { formatShortDate } from '../lib/api';
import type { MatchRecord, PlayerRecord, TeamRecord } from '../lib/analytics';
import { ErrorMessage } from '../components/FeedbackStates';

interface AdminViewProps {
  seasonId: string;
  seasons: Array<{ id: number; name: string; slug: string; startDate?: string; endDate?: string; active: boolean }>;
  onDataChanged: () => void;
  onNavigate?: (path: string) => void;
}

type AdminTab =
  | 'overview'
  | 'matches'
  | 'teams'
  | 'players'
  | 'seasons'
  | 'import_export'
  | 'audit'
  | 'users';

interface SystemHealth {
  database: string;
  api: string;
  dataProvider: string;
  authentication: string;
  lastSync: string;
  counts: { teams: number; players: number; matches: number; seasons: number; users: number };
  syncLogs: Array<{ id: number; provider: string; status: string; recordsProcessed: number; recordsRejected: number; errorMessage: string | null; syncedAt: string }>;
}

interface CsvValidation {
  totalRecords: number;
  validCount: number;
  invalidCount: number;
  errors: Array<{ rowNumber: number; raw: string; reason: string }>;
}

export const AdminView: React.FC<AdminViewProps> = ({ seasonId, seasons, onDataChanged, onNavigate }) => {
  const { dbUser, isAuthenticated, isAdmin, mfaRequired, loading: authLoading, authFetch, authError } = useAuth();
  const [tab, setTab] = useState<AdminTab>('overview');
  const [health, setHealth] = useState<SystemHealth | null>(null);
  const [teams, setTeams] = useState<TeamRecord[]>([]);
  const [matches, setMatches] = useState<MatchRecord[]>([]);
  const [players, setPlayers] = useState<PlayerRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<Array<{ id: number; userEmail: string; action: string; summary: string; ipAddress: string | null; createdAt: string }>>([]);
  const [userList, setUserList] = useState<Array<{ id: number; email: string; displayName: string | null; role: 'user' | 'admin' }>>([]);
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);
  const [syncingExternal, setSyncingExternal] = useState(false);

  // Match form
  const [mSeason, setMSeason] = useState(seasonId === 'all' ? String(seasons[0]?.id ?? '') : seasonId);
  const [mWeek, setMWeek] = useState('11');
  const [mHome, setMHome] = useState('');
  const [mAway, setMAway] = useState('');
  const [mDate, setMDate] = useState('2026-12-08T15:00');
  const [mStatus, setMStatus] = useState<'completed' | 'scheduled'>('completed');
  const [mHs, setMHs] = useState('2');
  const [mAs, setMAs] = useState('1');
  const [mAtt, setMAtt] = useState('18500');
  const [editingMatchId, setEditingMatchId] = useState<number | null>(null);

  // Team form
  const [tName, setTName] = useState('');
  const [tShort, setTShort] = useState('');
  const [tAbbr, setTAbbr] = useState('');
  const [tStadium, setTStadium] = useState('');
  const [tCity, setTCity] = useState('');
  const [tFounded, setTFounded] = useState('2000');
  const [tPrimary, setTPrimary] = useState('#047857');
  const [tSecondary, setTSecondary] = useState('#FFFFFF');
  const [tDesc, setTDesc] = useState('');
  const [editingTeamId, setEditingTeamId] = useState<number | null>(null);

  // Player form
  const [pTeam, setPTeam] = useState('');
  const [pFirst, setPFirst] = useState('');
  const [pLast, setPLast] = useState('');
  const [pPos, setPPos] = useState<'GK' | 'DEF' | 'MID' | 'FWD'>('FWD');
  const [pNum, setPNum] = useState('24');
  const [pNat, setPNat] = useState('Ghana');
  const [pDob, setPDob] = useState('2002-05-15');

  // Season form
  const [sName, setSName] = useState('');
  const [sStart, setSStart] = useState('2027-09-01');
  const [sEnd, setSEnd] = useState('2028-05-30');
  const [sActive, setSActive] = useState(false);

  // CSV Import
  const [csvText, setCsvText] = useState(
    'date,home_team,away_team,home_score,away_score,competition\n2026-12-01,Asante Kotoko,Medeama SC,2,0,Ghana Premier League'
  );
  const [csvReport, setCsvReport] = useState<CsvValidation | null>(null);

  const loadAdminData = async () => {
    if (!isAdmin) return;
    try {
      const [hRes, tRes, mRes, pRes, aRes, uRes] = await Promise.all([
        authFetch('/api/admin/system-health'),
        authFetch('/api/teams?includeInactive=true'),
        authFetch(`/api/matches?seasonId=${encodeURIComponent(seasonId)}`),
        authFetch('/api/players'),
        authFetch('/api/admin/audit-logs'),
        authFetch('/api/admin/users'),
      ]);

      if (hRes.ok) setHealth(await hRes.json());
      if (tRes.ok) {
        const td = await tRes.json();
        setTeams(td.teams);
        if (!mHome && td.teams[0]) setMHome(String(td.teams[0].id));
        if (!mAway && td.teams[1]) setMAway(String(td.teams[1].id));
        if (!pTeam && td.teams[0]) setPTeam(String(td.teams[0].id));
      }
      if (mRes.ok) setMatches((await mRes.json()).matches);
      if (pRes.ok) setPlayers((await pRes.json()).players.map((x: any) => x.player));
      if (aRes.ok) setAuditLogs((await aRes.json()).logs);
      if (uRes.ok) setUserList((await uRes.json()).users);
    } catch (err: any) {
      setBanner({ type: 'err', msg: err.message || 'Failed to load admin workspace.' });
    }
  };

  useEffect(() => {
    if (!mSeason && seasons.length > 0) {
      setMSeason(seasonId === 'all' ? String(seasons[0].id) : seasonId);
    }
  }, [seasons, seasonId, mSeason]);

  useEffect(() => {
    if (isAdmin) loadAdminData();
  }, [isAdmin, seasonId]);

  if (authLoading) {
    return <div className="p-8 text-sm text-slate-500">Verifying session...</div>;
  }

  if (!isAuthenticated) {
    return (
      <div className="max-w-lg mx-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center space-y-4 my-8">
        <Lock className="w-10 h-10 text-amber-600 mx-auto" aria-hidden="true" />
        <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white">
          {mfaRequired ? 'Multi-Factor Verification Required' : 'Administrator Authentication Required'}
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          {mfaRequired
            ? 'Complete your two-factor authenticator challenge on the login screen before editing Ghana Premier League records.'
            : 'Only the Cedi Kicks administrator can edit clubs, squads, match scores, seasons, or CSV imports. Sign in with the administrator account to continue.'}
        </p>
        {authError && <ErrorMessage title="Sign-in failed" message={authError} />}
        <button
          type="button"
          onClick={() => onNavigate?.('/login')}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold bg-emerald-700 text-white hover:bg-emerald-800 cursor-pointer"
        >
          <LogIn className="w-4 h-4" aria-hidden="true" />
          <span>{mfaRequired ? 'Complete MFA Verification' : 'Go to Login Page'}</span>
        </button>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="max-w-lg mx-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center space-y-4 my-8">
        <Lock className="w-10 h-10 text-rose-600 mx-auto" aria-hidden="true" />
        <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white">
          Administrator Access Restricted
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          Signed in as <strong>{dbUser?.email}</strong> (role: <code>{dbUser?.role}</code>). Only the administrator is permitted to edit the dataset on Cedi Kicks.
        </p>
        <div className="flex flex-wrap justify-center gap-3 pt-1">
          <button
            type="button"
            onClick={() => onNavigate?.('/profile')}
            className="px-4 py-2 rounded-lg text-xs font-semibold bg-emerald-700 text-white hover:bg-emerald-800 cursor-pointer"
          >
            View Usage Profile
          </button>
          <button
            type="button"
            onClick={() => onNavigate?.('/dashboard')}
            className="px-4 py-2 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            Return to Dashboard
          </button>
        </div>
      </div>
    );
  }

  const teamMap = new Map(teams.map((t) => [t.id, t]));

  const notify = (type: 'ok' | 'err', msg: string) => {
    setBanner({ type, msg });
  };

  const handleCreateOrUpdateMatch = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      seasonId: Number(mSeason || seasons[0]?.id),
      matchweek: Number(mWeek),
      homeTeamId: Number(mHome),
      awayTeamId: Number(mAway),
      matchDate: mDate,
      status: mStatus,
      homeScore: mStatus === 'completed' ? Number(mHs) : null,
      awayScore: mStatus === 'completed' ? Number(mAs) : null,
      attendance: mAtt ? Number(mAtt) : null,
    };

    const url = editingMatchId ? `/api/admin/matches/${editingMatchId}` : '/api/admin/matches';
    const method = editingMatchId ? 'PUT' : 'POST';
    const res = await authFetch(url, { method, body: JSON.stringify(payload) });
    const data = await res.json();
    if (!res.ok) return notify('err', data.error || 'Match save failed.');

    notify('ok', editingMatchId ? 'Match updated and standings recalculated.' : 'Match created and standings recalculated.');
    setEditingMatchId(null);
    setMDate('2026-12-08T15:00');
    setMAtt('18500');
    await loadAdminData();
    onDataChanged();
  };

  const handleDeleteMatch = async (id: number) => {
    const res = await authFetch(`/api/admin/matches/${id}`, { method: 'DELETE' });
    if (!res.ok) return notify('err', 'Failed to delete match.');
    notify('ok', `Match #${id} deleted.`);
    await loadAdminData();
    onDataChanged();
  };

  const handleStartEditTeam = (t: TeamRecord) => {
    setEditingTeamId(t.id);
    setTName(t.name);
    setTShort(t.shortName);
    setTAbbr(t.abbreviation);
    setTStadium(t.stadium);
    setTCity(t.city);
    setTFounded(String(t.foundedYear));
    setTPrimary(t.primaryColor || '#047857');
    setTSecondary(t.secondaryColor || '#FFFFFF');
    setTDesc(t.description || '');
  };

  const handleCancelEditTeam = () => {
    setEditingTeamId(null);
    setTName('');
    setTShort('');
    setTAbbr('');
    setTStadium('');
    setTCity('');
    setTFounded('2000');
    setTPrimary('#047857');
    setTSecondary('#FFFFFF');
    setTDesc('');
  };

  const handleCreateOrUpdateTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      name: tName,
      shortName: tShort,
      abbreviation: tAbbr,
      stadium: tStadium,
      city: tCity,
      foundedYear: Number(tFounded),
      primaryColor: tPrimary,
      secondaryColor: tSecondary,
      description: tDesc,
    };

    const url = editingTeamId ? `/api/admin/teams/${editingTeamId}` : '/api/admin/teams';
    const method = editingTeamId ? 'PUT' : 'POST';

    const res = await authFetch(url, {
      method,
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) return notify('err', data.error || (editingTeamId ? 'Failed to update team.' : 'Failed to add team.'));
    notify('ok', editingTeamId ? `Team ${data.team.name} updated successfully.` : `Team ${data.team.name} added successfully.`);
    handleCancelEditTeam();
    await loadAdminData();
    onDataChanged();
  };

  const handleToggleTeamActive = async (t: TeamRecord) => {
    const res = await authFetch(`/api/admin/teams/${t.id}`, {
      method: 'PUT',
      body: JSON.stringify({ active: !t.active }),
    });
    if (!res.ok) return notify('err', 'Failed to update team status.');
    notify('ok', `${t.name} marked ${!t.active ? 'active' : 'inactive'}.`);
    await loadAdminData();
    onDataChanged();
  };

  const handleCreatePlayer = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await authFetch('/api/admin/players', {
      method: 'POST',
      body: JSON.stringify({
        teamId: Number(pTeam),
        firstName: pFirst,
        lastName: pLast,
        position: pPos,
        shirtNumber: Number(pNum),
        nationality: pNat,
        dateOfBirth: pDob,
      }),
    });
    const data = await res.json();
    if (!res.ok) return notify('err', data.error || 'Failed to add player.');
    notify('ok', `Player ${data.player.firstName} ${data.player.lastName} added.`);
    setPFirst('');
    setPLast('');
    await loadAdminData();
    onDataChanged();
  };

  const handleCreateSeason = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await authFetch('/api/admin/seasons', {
      method: 'POST',
      body: JSON.stringify({ name: sName, startDate: sStart, endDate: sEnd, active: sActive }),
    });
    const data = await res.json();
    if (!res.ok) return notify('err', data.error || 'Failed to create season.');
    notify('ok', `Season ${data.season.name} created.`);
    setSName('');
    await loadAdminData();
    onDataChanged();
  };

  const handleCsvAction = async (dryRun: boolean) => {
    const res = await authFetch('/api/admin/import/csv', {
      method: 'POST',
      body: JSON.stringify({ csvText, seasonId, dryRun }),
    });
    const data = await res.json();
    if (!res.ok) return notify('err', data.error || 'CSV processing failed.');
    setCsvReport(data);
    if (!dryRun) {
      notify('ok', `CSV import complete: ${data.validCount} imported, ${data.invalidCount} rejected.`);
      await loadAdminData();
      onDataChanged();
    }
  };

  const downloadCsvErrorReport = () => {
    if (!csvReport?.errors?.length) return;
    const rows = ['Row,Reason,Raw', ...csvReport.errors.map((e) => `${e.rowNumber},"${e.reason.replace(/"/g, '""')}","${e.raw.replace(/"/g, '""')}"`)];
    const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'cedi-kicks-import-errors.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExternalSync = async () => {
    setSyncingExternal(true);
    try {
      const res = await authFetch('/api/admin/sync/external', {
        method: 'POST',
        body: JSON.stringify({ seasonId }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify('err', data.error || 'External sync request failed.');
        return;
      }
      notify(data.status === 'success' ? 'ok' : 'err', data.message || 'Sync completed.');
      await loadAdminData();
    } catch (err: unknown) {
      notify('err', err instanceof Error ? err.message : 'External sync request failed.');
    } finally {
      setSyncingExternal(false);
    }
  };

  const handleRoleToggle = async (uid: number, nextRole: 'admin' | 'user') => {
    const res = await authFetch(`/api/admin/users/${uid}/role`, {
      method: 'PATCH',
      body: JSON.stringify({ role: nextRole }),
    });
    const data = await res.json();
    if (!res.ok) return notify('err', data.error || 'Failed to update role.');
    notify('ok', `Updated user role to ${nextRole}.`);
    await loadAdminData();
  };

  const tabs: Array<{ id: AdminTab; label: string }> = [
    { id: 'overview', label: 'System Health' },
    { id: 'matches', label: 'Matches' },
    { id: 'teams', label: 'Teams' },
    { id: 'players', label: 'Players' },
    { id: 'seasons', label: 'Seasons' },
    { id: 'import_export', label: 'CSV Import & Export' },
    { id: 'audit', label: 'Audit Logs' },
    { id: 'users', label: 'Users' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Administrator Dashboard
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Manage clubs, squads, match results, CSV ingestion, exports, and system health. Only administrators can edit dataset records.
          </p>
        </div>

        {dbUser && !dbUser.mfaEnabled && onNavigate && (
          <button
            type="button"
            onClick={() => onNavigate('/profile')}
            className="px-3.5 py-2 rounded-lg text-xs font-semibold border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-950/70 whitespace-nowrap cursor-pointer"
          >
            Enable Multi-Factor Auth in Profile →
          </button>
        )}
      </div>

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

      {/* Tab Bar */}
      <div className="flex flex-wrap gap-1.5 border-b border-slate-200 dark:border-slate-800 pb-3">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer ${
              tab === t.id
                ? 'bg-emerald-700 text-white'
                : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Overview & System Health */}
      {tab === 'overview' && health && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
              <div className="text-xs text-slate-500">Teams</div>
              <div className="font-mono text-2xl font-bold mt-1">{health.counts.teams}</div>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
              <div className="text-xs text-slate-500">Players</div>
              <div className="font-mono text-2xl font-bold mt-1">{health.counts.players}</div>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
              <div className="text-xs text-slate-500">Matches</div>
              <div className="font-mono text-2xl font-bold mt-1">{health.counts.matches}</div>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
              <div className="text-xs text-slate-500">Seasons</div>
              <div className="font-mono text-2xl font-bold mt-1">{health.counts.seasons}</div>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
              <div className="text-xs text-slate-500">Users</div>
              <div className="font-mono text-2xl font-bold mt-1">{health.counts.users}</div>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-base font-bold flex items-center gap-2">
                <Database className="w-4 h-4 text-emerald-600" aria-hidden="true" />
                System Health & Data Synchronization
              </h2>
              <button
                type="button"
                onClick={handleExternalSync}
                disabled={syncingExternal}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-emerald-700 text-white hover:bg-emerald-800 disabled:opacity-60 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${syncingExternal ? 'animate-spin' : ''}`} aria-hidden="true" />
                {syncingExternal ? 'Syncing Feed...' : 'Test External Provider Sync'}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
              {[
                ['Database', health.database],
                ['API', health.api],
                ['Data Provider', health.dataProvider],
                ['Last Sync', health.lastSync],
                ['Authentication', health.authentication],
              ].map(([k, v]) => (
                <div key={k} className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950/50 border border-slate-200 dark:border-slate-800">
                  <div className="text-slate-500">{k}</div>
                  <div className="font-semibold text-emerald-700 dark:text-emerald-400 mt-0.5 flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                    {v}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Matches Manager */}
      {tab === 'matches' && (
        <div className="space-y-6">
          <form
            onSubmit={handleCreateOrUpdateMatch}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4"
          >
            <h2 className="font-display text-base font-bold">
              {editingMatchId ? `Edit Match #${editingMatchId}` : 'Add Match / Record Score'}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <div>
                <label className="block font-medium text-slate-500 mb-1">Season</label>
                <select value={mSeason} onChange={(e) => setMSeason(e.target.value)} className="w-full h-9 px-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                  {seasons.map((s) => (
                    <option key={s.id} value={String(s.id)}>{s.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-medium text-slate-500 mb-1">Home Team</label>
                <select value={mHome} onChange={(e) => setMHome(e.target.value)} className="w-full h-9 px-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                  {teams.map((t) => (
                    <option key={t.id} value={String(t.id)}>{t.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-medium text-slate-500 mb-1">Away Team</label>
                <select value={mAway} onChange={(e) => setMAway(e.target.value)} className="w-full h-9 px-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                  {teams.map((t) => (
                    <option key={t.id} value={String(t.id)}>{t.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-medium text-slate-500 mb-1">Match Date & Time</label>
                <input type="datetime-local" value={mDate} onChange={(e) => setMDate(e.target.value)} className="w-full h-9 px-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700" required />
              </div>
              <div>
                <label className="block font-medium text-slate-500 mb-1">Matchweek</label>
                <input type="number" min={1} value={mWeek} onChange={(e) => setMWeek(e.target.value)} className="w-full h-9 px-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700" />
              </div>
              <div>
                <label className="block font-medium text-slate-500 mb-1">Status</label>
                <select value={mStatus} onChange={(e) => setMStatus(e.target.value as any)} className="w-full h-9 px-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                  <option value="completed">Completed</option>
                  <option value="scheduled">Scheduled (Upcoming)</option>
                </select>
              </div>
              {mStatus === 'completed' && (
                <>
                  <div>
                    <label className="block font-medium text-slate-500 mb-1">Home Score</label>
                    <input type="number" min={0} value={mHs} onChange={(e) => setMHs(e.target.value)} className="w-full h-9 px-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700" required />
                  </div>
                  <div>
                    <label className="block font-medium text-slate-500 mb-1">Away Score</label>
                    <input type="number" min={0} value={mAs} onChange={(e) => setMAs(e.target.value)} className="w-full h-9 px-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700" required />
                  </div>
                </>
              )}
              <div>
                <label className="block font-medium text-slate-500 mb-1">Attendance</label>
                <input type="number" min={0} value={mAtt} onChange={(e) => setMAtt(e.target.value)} className="w-full h-9 px-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700" />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button type="submit" className="px-4 py-2 rounded-lg text-xs font-semibold bg-emerald-700 text-white hover:bg-emerald-800 cursor-pointer">
                {editingMatchId ? 'Save Match Changes' : 'Save Match & Update Standings'}
              </button>
              {editingMatchId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingMatchId(null);
                    setMDate('2026-12-08T15:00');
                    setMAtt('18500');
                  }}
                  className="px-3 py-2 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 text-slate-500">
                    <th className="py-2.5 px-3 text-left">ID</th>
                    <th className="py-2.5 px-3 text-left">MW</th>
                    <th className="py-2.5 px-3 text-left">Fixture</th>
                    <th className="py-2.5 px-3 text-center">Score</th>
                    <th className="py-2.5 px-3 text-left">Status</th>
                    <th className="py-2.5 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {matches.map((m) => (
                    <tr key={m.id}>
                      <td className="py-2 px-3 font-mono">{m.id}</td>
                      <td className="py-2 px-3 font-mono">{m.matchweek}</td>
                      <td className="py-2 px-3 font-medium">
                        {teamMap.get(m.homeTeamId)?.shortName} vs {teamMap.get(m.awayTeamId)?.shortName}
                      </td>
                      <td className="py-2 px-3 text-center font-mono font-bold">
                        {m.status === 'completed' ? `${m.homeScore}-${m.awayScore}` : '—'}
                      </td>
                      <td className="py-2 px-3">{m.status}</td>
                      <td className="py-2 px-3 text-right space-x-2">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingMatchId(m.id);
                            setMSeason(String(m.seasonId));
                            setMWeek(String(m.matchweek));
                            setMHome(String(m.homeTeamId));
                            setMAway(String(m.awayTeamId));
                            const parsedDate = m.matchDate ? new Date(m.matchDate) : null;
                            if (parsedDate && !Number.isNaN(parsedDate.getTime())) {
                              setMDate(parsedDate.toISOString().slice(0, 16));
                            }
                            setMStatus(m.status === 'scheduled' ? 'scheduled' : 'completed');
                            setMHs(String(m.homeScore ?? 0));
                            setMAs(String(m.awayScore ?? 0));
                            setMAtt(m.attendance != null ? String(m.attendance) : '');
                          }}
                          className="text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteMatch(m.id)}
                          aria-label={`Delete match ${m.id}`}
                          className="text-rose-600 hover:underline inline-flex items-center cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Teams Manager */}
      {tab === 'teams' && (
        <div className="space-y-6">
          <form
            onSubmit={handleCreateOrUpdateTeam}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                {editingTeamId ? 'Edit Ghana Premier League Club' : 'Add New Ghana Premier League Club'}
              </h2>
              {editingTeamId && (
                <button
                  type="button"
                  onClick={handleCancelEditTeam}
                  className="text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 underline cursor-pointer"
                >
                  Cancel Edit
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
              <div>
                <label htmlFor="team-name-input" className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Club Full Name <span className="text-rose-500">*</span>
                </label>
                <input
                  id="team-name-input"
                  placeholder="e.g. Dreams FC"
                  value={tName}
                  onChange={(e) => setTName(e.target.value)}
                  required
                  className="w-full h-9 px-3 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white placeholder:text-slate-400 focus:ring-2 focus:ring-emerald-500 focus:outline-hidden"
                />
              </div>

              <div>
                <label htmlFor="team-short-input" className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Short Name <span className="text-rose-500">*</span>
                </label>
                <input
                  id="team-short-input"
                  placeholder="e.g. Dreams"
                  value={tShort}
                  onChange={(e) => setTShort(e.target.value)}
                  required
                  className="w-full h-9 px-3 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white placeholder:text-slate-400 focus:ring-2 focus:ring-emerald-500 focus:outline-hidden"
                />
              </div>

              <div>
                <label htmlFor="team-abbr-input" className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Abbreviation (e.g. DRE) <span className="text-rose-500">*</span>
                </label>
                <input
                  id="team-abbr-input"
                  placeholder="e.g. DRE"
                  value={tAbbr}
                  onChange={(e) => setTAbbr(e.target.value.toUpperCase().slice(0, 4))}
                  required
                  maxLength={4}
                  className="w-full h-9 px-3 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white font-mono uppercase placeholder:text-slate-400 focus:ring-2 focus:ring-emerald-500 focus:outline-hidden"
                />
              </div>

              <div>
                <label htmlFor="team-stadium-input" className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Home Stadium <span className="text-rose-500">*</span>
                </label>
                <input
                  id="team-stadium-input"
                  placeholder="e.g. Theatre of Dreams"
                  value={tStadium}
                  onChange={(e) => setTStadium(e.target.value)}
                  required
                  className="w-full h-9 px-3 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white placeholder:text-slate-400 focus:ring-2 focus:ring-emerald-500 focus:outline-hidden"
                />
              </div>

              <div>
                <label htmlFor="team-city-input" className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  City / Location <span className="text-rose-500">*</span>
                </label>
                <input
                  id="team-city-input"
                  placeholder="e.g. Dawu"
                  value={tCity}
                  onChange={(e) => setTCity(e.target.value)}
                  required
                  className="w-full h-9 px-3 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white placeholder:text-slate-400 focus:ring-2 focus:ring-emerald-500 focus:outline-hidden"
                />
              </div>

              <div>
                <label htmlFor="team-founded-input" className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Founded Year <span className="text-rose-500">*</span>
                </label>
                <input
                  id="team-founded-input"
                  type="number"
                  min={1850}
                  max={2030}
                  placeholder="e.g. 2009"
                  value={tFounded}
                  onChange={(e) => setTFounded(e.target.value)}
                  required
                  className="w-full h-9 px-3 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white placeholder:text-slate-400 focus:ring-2 focus:ring-emerald-500 focus:outline-hidden"
                />
              </div>

              <div>
                <label htmlFor="team-primary-color-input" className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Primary Club Color
                </label>
                <div className="flex items-center gap-2">
                  <input
                    id="team-primary-color-picker"
                    type="color"
                    aria-label="Pick primary color"
                    value={tPrimary.startsWith('#') && tPrimary.length === 7 ? tPrimary : '#047857'}
                    onChange={(e) => setTPrimary(e.target.value)}
                    className="w-9 h-9 p-0.5 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer shrink-0 bg-slate-50 dark:bg-slate-800"
                  />
                  <input
                    id="team-primary-color-input"
                    type="text"
                    value={tPrimary}
                    onChange={(e) => setTPrimary(e.target.value)}
                    placeholder="#047857"
                    maxLength={7}
                    className="flex-1 h-9 px-3 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white font-mono uppercase text-xs focus:ring-2 focus:ring-emerald-500 focus:outline-hidden"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="team-secondary-color-input" className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Secondary Club Color
                </label>
                <div className="flex items-center gap-2">
                  <input
                    id="team-secondary-color-picker"
                    type="color"
                    aria-label="Pick secondary color"
                    value={tSecondary.startsWith('#') && tSecondary.length === 7 ? tSecondary : '#FFFFFF'}
                    onChange={(e) => setTSecondary(e.target.value)}
                    className="w-9 h-9 p-0.5 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer shrink-0 bg-slate-50 dark:bg-slate-800"
                  />
                  <input
                    id="team-secondary-color-input"
                    type="text"
                    value={tSecondary}
                    onChange={(e) => setTSecondary(e.target.value)}
                    placeholder="#FFFFFF"
                    maxLength={7}
                    className="flex-1 h-9 px-3 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white font-mono uppercase text-xs focus:ring-2 focus:ring-emerald-500 focus:outline-hidden"
                  />
                </div>
              </div>
            </div>

            <div>
              <label htmlFor="team-desc-input" className="block font-medium text-slate-700 dark:text-slate-300 mb-1 text-xs">
                Club Background & Overview
              </label>
              <input
                id="team-desc-input"
                placeholder="Brief background about club history and identity..."
                value={tDesc}
                onChange={(e) => setTDesc(e.target.value)}
                className="w-full h-9 px-3 rounded-lg text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white placeholder:text-slate-400 focus:ring-2 focus:ring-emerald-500 focus:outline-hidden"
              />
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="submit"
                className="px-4 py-2 rounded-lg text-xs font-semibold bg-emerald-700 text-white hover:bg-emerald-800 cursor-pointer shadow-xs"
              >
                {editingTeamId ? 'Save Club Changes' : 'Add Club'}
              </button>
              {editingTeamId && (
                <button
                  type="button"
                  onClick={handleCancelEditTeam}
                  className="px-3 py-2 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 font-display text-xs font-bold text-slate-900 dark:text-white">
              Registered Clubs ({teams.length})
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 text-slate-500">
                    <th className="py-2.5 px-4 text-left">Club</th>
                    <th className="py-2.5 px-3 text-left">City / Stadium</th>
                    <th className="py-2.5 px-3 text-left">Colors</th>
                    <th className="py-2.5 px-3 text-left">Status</th>
                    <th className="py-2.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {teams.map((t) => (
                    <tr key={t.id}>
                      <td className="py-2.5 px-4 font-semibold text-slate-900 dark:text-white">
                        {t.name} ({t.abbreviation})
                      </td>
                      <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300">
                        {t.city} · {t.stadium}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="flex items-center gap-1.5">
                          <span
                            className="w-4 h-4 rounded-full border border-slate-300 dark:border-slate-600 shrink-0 inline-block"
                            style={{ backgroundColor: t.primaryColor }}
                            title={`Primary: ${t.primaryColor}`}
                          />
                          <span
                            className="w-4 h-4 rounded-full border border-slate-300 dark:border-slate-600 shrink-0 inline-block"
                            style={{ backgroundColor: t.secondaryColor }}
                            title={`Secondary: ${t.secondaryColor}`}
                          />
                        </div>
                      </td>
                      <td className="py-2.5 px-3">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                            t.active
                              ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400'
                              : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                          }`}
                        >
                          {t.active ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-right space-x-3 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleStartEditTeam(t)}
                          className="text-emerald-700 dark:text-emerald-400 hover:underline font-medium cursor-pointer"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleTeamActive(t)}
                          className="text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hover:underline cursor-pointer"
                        >
                          {t.active ? 'Deactivate' : 'Activate'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Players Manager */}
      {tab === 'players' && (
        <div className="space-y-6">
          <form
            onSubmit={handleCreatePlayer}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4"
          >
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">Add Squad Player</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
              <div>
                <label htmlFor="player-club-select" className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Club
                </label>
                <select
                  id="player-club-select"
                  value={pTeam}
                  onChange={(e) => setPTeam(e.target.value)}
                  className="w-full h-9 px-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                >
                  {teams.map((t) => (
                    <option key={t.id} value={String(t.id)}>
                      {t.shortName}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="player-first-name" className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  First Name
                </label>
                <input
                  id="player-first-name"
                  placeholder="e.g. Frederick"
                  value={pFirst}
                  onChange={(e) => setPFirst(e.target.value)}
                  required
                  className="w-full h-9 px-3 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label htmlFor="player-last-name" className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Last Name
                </label>
                <input
                  id="player-last-name"
                  placeholder="e.g. Asare"
                  value={pLast}
                  onChange={(e) => setPLast(e.target.value)}
                  required
                  className="w-full h-9 px-3 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label htmlFor="player-pos-select" className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Position
                </label>
                <select
                  id="player-pos-select"
                  value={pPos}
                  onChange={(e) => setPPos(e.target.value as any)}
                  className="w-full h-9 px-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                >
                  <option value="GK">GK (Goalkeeper)</option>
                  <option value="DEF">DEF (Defender)</option>
                  <option value="MID">MID (Midfielder)</option>
                  <option value="FWD">FWD (Forward)</option>
                </select>
              </div>

              <div>
                <label htmlFor="player-shirt-num" className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Shirt Number
                </label>
                <input
                  id="player-shirt-num"
                  type="number"
                  min={1}
                  max={99}
                  placeholder="e.g. 1"
                  value={pNum}
                  onChange={(e) => setPNum(e.target.value)}
                  required
                  className="w-full h-9 px-3 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label htmlFor="player-dob-input" className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Date of Birth
                </label>
                <input
                  id="player-dob-input"
                  type="date"
                  value={pDob}
                  onChange={(e) => setPDob(e.target.value)}
                  required
                  className="w-full h-9 px-3 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                />
              </div>
            </div>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg text-xs font-semibold bg-emerald-700 text-white hover:bg-emerald-800 cursor-pointer shadow-xs"
            >
              Add Player
            </button>
          </form>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 text-xs text-slate-600 dark:text-slate-300">
            Total registered squad players: <strong className="text-slate-900 dark:text-white">{players.length}</strong>
          </div>
        </div>
      )}

      {/* Seasons */}
      {tab === 'seasons' && (
        <form
          onSubmit={handleCreateSeason}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4"
        >
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">Add Competition Season</h2>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 text-xs">
            <div>
              <label htmlFor="season-name-input" className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                Season Name
              </label>
              <input
                id="season-name-input"
                placeholder="e.g. 2027/28"
                value={sName}
                onChange={(e) => setSName(e.target.value)}
                required
                className="w-full h-9 px-3 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label htmlFor="season-start-input" className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                Start Date
              </label>
              <input
                id="season-start-input"
                type="date"
                value={sStart}
                onChange={(e) => setSStart(e.target.value)}
                required
                className="w-full h-9 px-3 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label htmlFor="season-end-input" className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                End Date
              </label>
              <input
                id="season-end-input"
                type="date"
                value={sEnd}
                onChange={(e) => setSEnd(e.target.value)}
                required
                className="w-full h-9 px-3 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
              />
            </div>

            <div className="flex items-center pt-5">
              <label className="flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-300 font-medium">
                <input
                  type="checkbox"
                  checked={sActive}
                  onChange={(e) => setSActive(e.target.checked)}
                  className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                />
                Set as Active Season
              </label>
            </div>
          </div>
          <button
            type="submit"
            className="px-4 py-2 rounded-lg text-xs font-semibold bg-emerald-700 text-white hover:bg-emerald-800 cursor-pointer shadow-xs"
          >
            Create Season
          </button>
        </form>
      )}

      {/* CSV Import & Data Export */}
      {tab === 'import_export' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <section className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
            <h2 className="font-display text-base font-bold flex items-center gap-2">
              <Upload className="w-4 h-4 text-emerald-600" aria-hidden="true" />
              CSV Match Data Import
            </h2>
            <p className="text-xs text-slate-500">
              Required headers: <code>date,home_team,away_team,home_score,away_score,competition</code>
            </p>
            <textarea
              rows={6}
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              className="w-full p-3 rounded-lg font-mono text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
            />
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => handleCsvAction(true)}
                className="px-3 py-2 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                Validate CSV (Dry Run)
              </button>
              <button
                type="button"
                onClick={() => handleCsvAction(false)}
                className="px-4 py-2 rounded-lg text-xs font-semibold bg-emerald-700 text-white hover:bg-emerald-800 cursor-pointer"
              >
                Import Valid Records
              </button>
            </div>

            {csvReport && (
              <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 text-xs space-y-2">
                <div className="font-mono">
                  Records detected: <strong>{csvReport.totalRecords}</strong> · Valid:{' '}
                  <strong className="text-emerald-600">{csvReport.validCount}</strong> · Invalid:{' '}
                  <strong className="text-rose-600">{csvReport.invalidCount}</strong>
                </div>
                {csvReport.errors.length > 0 && (
                  <button
                    type="button"
                    onClick={downloadCsvErrorReport}
                    className="text-rose-600 underline cursor-pointer"
                  >
                    Download error report ({csvReport.errors.length} rejected rows)
                  </button>
                )}
              </div>
            )}
          </section>

          <section className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
            <h2 className="font-display text-base font-bold flex items-center gap-2">
              <FileSpreadsheet className="w-4 h-4 text-amber-600" aria-hidden="true" />
              Export Reports
            </h2>
            <div className="space-y-2 text-xs">
              <a
                href={`/api/export/standings.csv?seasonId=${encodeURIComponent(seasonId)}`}
                className="flex items-center justify-between p-3 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <span>Standings Report (CSV / Excel compatible)</span>
                <Download className="w-4 h-4" />
              </a>
              <a
                href={`/api/export/matches.csv?seasonId=${encodeURIComponent(seasonId)}`}
                className="flex items-center justify-between p-3 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <span>Complete Match History (CSV)</span>
                <Download className="w-4 h-4" />
              </a>
              <a
                href={`/api/export/players.csv?seasonId=${encodeURIComponent(seasonId)}`}
                className="flex items-center justify-between p-3 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <span>Player Statistics (CSV)</span>
                <Download className="w-4 h-4" />
              </a>
            </div>
          </section>
        </div>
      )}

      {/* Audit Logs */}
      {tab === 'audit' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2">
            <Activity className="w-4 h-4 text-emerald-600" aria-hidden="true" />
            <h2 className="font-display text-sm font-bold">Administrative Audit Trail</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 text-slate-500">
                  <th className="py-2 px-4 text-left">Time</th>
                  <th className="py-2 px-3 text-left">User</th>
                  <th className="py-2 px-3 text-left">Action</th>
                  <th className="py-2 px-4 text-left">Summary</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {auditLogs.map((l) => (
                  <tr key={l.id}>
                    <td className="py-2 px-4 font-mono text-slate-500">{formatShortDate(l.createdAt)}</td>
                    <td className="py-2 px-3">{l.userEmail}</td>
                    <td className="py-2 px-3 font-mono font-semibold">{l.action}</td>
                    <td className="py-2 px-4">{l.summary}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* User Management */}
      {tab === 'users' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 text-slate-500">
                  <th className="py-2.5 px-4 text-left">Email</th>
                  <th className="py-2.5 px-3 text-left">Name</th>
                  <th className="py-2.5 px-3 text-left">Role</th>
                  <th className="py-2.5 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {userList.map((u) => (
                  <tr key={u.id}>
                    <td className="py-2.5 px-4 font-medium">{u.email}</td>
                    <td className="py-2.5 px-3">{u.displayName ?? '—'}</td>
                    <td className="py-2.5 px-3 font-mono font-semibold">{u.role}</td>
                    <td className="py-2.5 px-4 text-right">
                      {u.id !== dbUser?.id && (
                        <button
                          type="button"
                          onClick={() => handleRoleToggle(u.id, u.role === 'admin' ? 'user' : 'admin')}
                          className="text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
                        >
                          Make {u.role === 'admin' ? 'User' : 'Admin'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
