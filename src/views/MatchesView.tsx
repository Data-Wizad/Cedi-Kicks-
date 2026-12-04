import React, { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiGet, formatNumericDate } from '../lib/api';
import type { MatchRecord, TeamRecord } from '../lib/analytics';
import { MatchCard } from '../components/MatchCard';
import { EmptyState, ErrorMessage, LoadingSkeleton } from '../components/FeedbackStates';

interface MatchesViewProps {
  seasonId: string;
  onNavigate: (path: string) => void;
}

interface MatchesPayload {
  matches: MatchRecord[];
  teams: TeamRecord[];
  competitions: Array<{ id: number; name: string }>;
}

export const MatchesView: React.FC<MatchesViewProps> = ({ seasonId, onNavigate }) => {
  const { trackActivity } = useAuth();
  const [data, setData] = useState<MatchesPayload | null>(null);
  const [teamFilter, setTeamFilter] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [dateFrom, setDateFrom] = useState<string>('');
  const [dateTo, setDateTo] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ seasonId });
      if (teamFilter) params.set('teamId', teamFilter);
      if (statusFilter !== 'all') params.set('status', statusFilter);
      if (dateFrom) params.set('dateFrom', dateFrom);
      if (dateTo) params.set('dateTo', dateTo);

      const res = await apiGet<MatchesPayload>(`/api/matches?${params.toString()}`);
      setData(res);
    } catch (err: any) {
      setError(err.message || 'Unable to load matches.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [seasonId, teamFilter, statusFilter, dateFrom, dateTo]);

  if (loading && !data) return <LoadingSkeleton />;
  if (error || !data) return <ErrorMessage message={error || 'Unable to load matches.'} onRetry={load} />;

  const teamMap = new Map(data.teams.map((t) => [t.id, t]));
  const compMap = new Map(data.competitions.map((c) => [c.id, c.name]));

  const completed = data.matches.filter((m) => m.status === 'completed');
  const scheduled = data.matches
    .filter((m) => m.status === 'scheduled')
    .sort((a, b) => new Date(a.matchDate).getTime() - new Date(b.matchDate).getTime());

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Matches & Upcoming Fixtures
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Filter match results and upcoming fixtures across clubs and dates.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate('/predictions')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-emerald-700 text-white hover:bg-emerald-800 transition-colors cursor-pointer whitespace-nowrap"
          >
            ML Scoreline Predictor
          </button>
          <a
            href={`/api/export/matches.csv?seasonId=${encodeURIComponent(seasonId)}`}
            onClick={() => trackActivity('export', 'matches', 'Exported Match Results CSV')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Export CSV
          </a>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div>
          <label htmlFor="match-team-filter" className="block text-xs font-medium text-slate-500 mb-1">
            Club
          </label>
          <select
            id="match-team-filter"
            value={teamFilter}
            onChange={(e) => setTeamFilter(e.target.value)}
            className="w-full h-9 px-3 rounded-lg text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
          >
            <option value="">All Tracked Clubs</option>
            {data.teams.map((t) => (
              <option key={t.id} value={String(t.id)}>
                {t.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="match-status-filter" className="block text-xs font-medium text-slate-500 mb-1">
            Match Status
          </label>
          <select
            id="match-status-filter"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full h-9 px-3 rounded-lg text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
          >
            <option value="all">All Matches</option>
            <option value="completed">Completed Results</option>
            <option value="scheduled">Upcoming Fixtures</option>
          </select>
        </div>

        <div>
          <label htmlFor="match-date-from" className="block text-xs font-medium text-slate-500 mb-1">
            From Date
          </label>
          <input
            id="match-date-from"
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="w-full h-9 px-3 rounded-lg text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
          />
        </div>

        <div>
          <label htmlFor="match-date-to" className="block text-xs font-medium text-slate-500 mb-1">
            To Date
          </label>
          <input
            id="match-date-to"
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="w-full h-9 px-3 rounded-lg text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
          />
        </div>
      </div>

      {data.matches.length === 0 ? (
        <EmptyState
          title="No matches match your filter"
          description="Adjust the club, status, or date range filters to view fixtures."
          actionLabel="Reset Filters"
          onAction={() => {
            setTeamFilter('');
            setStatusFilter('all');
            setDateFrom('');
            setDateTo('');
          }}
        />
      ) : (
        <div className="space-y-8">
          {scheduled.length > 0 && (
            <section className="space-y-3">
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Upcoming Fixtures ({scheduled.length})
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {scheduled.map((m) => {
                  const h = teamMap.get(m.homeTeamId);
                  const a = teamMap.get(m.awayTeamId);
                  if (!h || !a) return null;
                  return (
                    <MatchCard
                      key={m.id}
                      match={m}
                      homeTeam={h}
                      awayTeam={a}
                      competitionName={compMap.get(m.competitionId)}
                      onClick={() => onNavigate(`/matches/${m.id}`)}
                    />
                  );
                })}
              </div>
            </section>
          )}

          {completed.length > 0 && (
            <section className="space-y-3">
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Completed Results ({completed.length})
              </h2>
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 text-xs text-slate-500">
                        <th className="py-2.5 px-4 text-left font-semibold">Date</th>
                        <th className="py-2.5 px-3 text-left font-semibold">MW</th>
                        <th className="py-2.5 px-3 text-left font-semibold">Home Team</th>
                        <th className="py-2.5 px-3 text-center font-semibold">Score</th>
                        <th className="py-2.5 px-3 text-left font-semibold">Away Team</th>
                        <th className="py-2.5 px-3 text-left font-semibold">Venue</th>
                        <th className="py-2.5 px-4 text-right font-semibold">Attendance</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {completed.map((m) => {
                        const h = teamMap.get(m.homeTeamId);
                        const a = teamMap.get(m.awayTeamId);
                        return (
                          <tr
                            key={m.id}
                            onClick={() => onNavigate(`/matches/${m.id}`)}
                            className="hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer"
                          >
                            <td className="py-2.5 px-4 font-mono tabular-nums text-xs text-slate-500">
                              {formatNumericDate(m.matchDate)}
                            </td>
                            <td className="py-2.5 px-3 font-mono tabular-nums text-xs text-slate-500">
                              {m.matchweek}
                            </td>
                            <td className="py-2.5 px-3 font-medium text-slate-900 dark:text-slate-100">
                              {h?.name ?? m.homeTeamId}
                            </td>
                            <td className="py-2.5 px-3 text-center font-mono tabular-nums font-bold">
                              {m.homeScore} - {m.awayScore}
                            </td>
                            <td className="py-2.5 px-3 font-medium text-slate-900 dark:text-slate-100">
                              {a?.name ?? m.awayTeamId}
                            </td>
                            <td className="py-2.5 px-3 text-xs text-slate-500">{m.venue}</td>
                            <td className="py-2.5 px-4 text-right font-mono tabular-nums text-xs text-slate-500">
                              {m.attendance ? m.attendance.toLocaleString() : '—'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
};
