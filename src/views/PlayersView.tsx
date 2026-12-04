import React, { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiGet, calculateAge } from '../lib/api';
import type { PlayerAggregate, TeamRecord } from '../lib/analytics';
import { TeamBadge } from '../components/TeamBadge';
import { EmptyState, ErrorMessage, LoadingSkeleton } from '../components/FeedbackStates';

interface PlayersViewProps {
  seasonId: string;
  onNavigate: (path: string) => void;
}

interface PlayersPayload {
  players: PlayerAggregate[];
  topScorers: PlayerAggregate[];
  goalkeepers: PlayerAggregate[];
  teams: TeamRecord[];
}

export const PlayersView: React.FC<PlayersViewProps> = ({ seasonId, onNavigate }) => {
  const { trackActivity } = useAuth();
  const [data, setData] = useState<PlayersPayload | null>(null);
  const [teamFilter, setTeamFilter] = useState('');
  const [posFilter, setPosFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ seasonId });
      if (teamFilter) params.set('teamId', teamFilter);
      if (posFilter !== 'ALL') params.set('position', posFilter);
      const res = await apiGet<PlayersPayload>(`/api/players?${params.toString()}`);
      setData(res);
    } catch (err: any) {
      setError(err.message || 'Unable to load player statistics.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [seasonId, teamFilter, posFilter]);

  if (loading && !data) return <LoadingSkeleton />;
  if (error || !data) return <ErrorMessage message={error || 'Unable to load players.'} onRetry={load} />;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Player & Goalkeeper Statistics
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Goal scorers, creative playmakers, discipline totals, and goalkeeping metrics.
          </p>
        </div>

        <a
          href={`/api/export/players.csv?seasonId=${encodeURIComponent(seasonId)}`}
          onClick={() => trackActivity('export', 'players', 'Exported Player Statistics CSV')}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          Export CSV
        </a>
      </div>

      {/* Filters */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-wrap items-center gap-4">
        <div>
          <label htmlFor="player-team-filter" className="block text-xs font-medium text-slate-500 mb-1">
            Team
          </label>
          <select
            id="player-team-filter"
            value={teamFilter}
            onChange={(e) => setTeamFilter(e.target.value)}
            className="h-9 px-3 rounded-lg text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
          >
            <option value="">All Tracked Teams</option>
            {data.teams.map((t) => (
              <option key={t.id} value={String(t.id)}>
                {t.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <span className="block text-xs font-medium text-slate-500 mb-1">Position</span>
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
            {['ALL', 'GK', 'DEF', 'MID', 'FWD'].map((pos) => (
              <button
                key={pos}
                type="button"
                onClick={() => setPosFilter(pos)}
                className={`px-3 py-1 rounded-md text-xs font-medium cursor-pointer ${
                  posFilter === pos
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {pos}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Top Scorers + Goalkeepers */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Top Scorers Leaderboard
            </h2>
          </div>
          {data.topScorers.length === 0 ? (
            <div className="p-6 text-sm text-slate-500">No goal scorers matching this filter.</div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {data.topScorers.slice(0, 8).map((s, idx) => (
                <button
                  key={s.player.id}
                  type="button"
                  onClick={() => onNavigate(`/players/${s.player.id}`)}
                  className="w-full px-5 py-3 flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/40 text-left cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-5 font-mono text-xs font-bold text-slate-400 tabular-nums">
                      {idx + 1}.
                    </span>
                    {s.team && <TeamBadge team={s.team} size="xs" />}
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-slate-900 dark:text-white truncate">
                        {s.player.firstName} {s.player.lastName}
                      </div>
                      <div className="text-xs text-slate-500 truncate">
                        {s.team?.shortName} · {s.player.position} · {s.appearances} apps
                      </div>
                    </div>
                  </div>
                  <div className="text-right font-mono tabular-nums shrink-0">
                    <div className="text-sm font-bold text-emerald-700 dark:text-emerald-400">
                      {s.goals} goals
                    </div>
                    <div className="text-[11px] text-slate-500">{s.assists} assists</div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>

        <section className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Goalkeeper Performance
            </h2>
          </div>
          {data.goalkeepers.length === 0 ? (
            <div className="p-6 text-sm text-slate-500">No goalkeepers matching this filter.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 text-xs text-slate-500">
                    <th className="py-2.5 px-4 text-left font-semibold">Goalkeeper</th>
                    <th className="py-2.5 px-2 text-right font-semibold">Apps</th>
                    <th className="py-2.5 px-2 text-right font-semibold">Mins</th>
                    <th className="py-2.5 px-2 text-right font-semibold">Saves</th>
                    <th className="py-2.5 px-2 text-right font-semibold">Save%</th>
                    <th className="py-2.5 px-2 text-right font-semibold">GA</th>
                    <th className="py-2.5 px-2 text-right font-semibold">CS</th>
                    <th className="py-2.5 px-4 text-right font-semibold">GA/90</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {data.goalkeepers.map((gk) => (
                    <tr
                      key={gk.player.id}
                      onClick={() => onNavigate(`/players/${gk.player.id}`)}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer"
                    >
                      <td className="py-2.5 px-4">
                        <div className="flex items-center gap-2">
                          {gk.team && <TeamBadge team={gk.team} size="xs" />}
                          <div>
                            <div className="font-medium text-slate-900 dark:text-white">
                              {gk.player.firstName} {gk.player.lastName}
                            </div>
                            <div className="text-[11px] text-slate-500">{gk.team?.shortName}</div>
                          </div>
                        </div>
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums">{gk.appearances}</td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums">{gk.minutes}</td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums font-semibold">{gk.saves}</td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums">
                        {gk.savePercentage !== null ? `${gk.savePercentage.toFixed(1)}%` : '—'}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums">{gk.goalsConceded}</td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums font-bold text-emerald-700 dark:text-emerald-400">
                        {gk.cleanSheets}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                        {gk.goalsConcededPer90 !== null ? gk.goalsConcededPer90.toFixed(2) : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {/* Full Player Roster Table */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
            All Squad Players ({data.players.length})
          </h2>
        </div>
        {data.players.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title="No players found"
              description="Try clearing the team or position filter."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 text-xs text-slate-500">
                  <th className="py-2.5 px-4 text-left font-semibold">Player</th>
                  <th className="py-2.5 px-3 text-left font-semibold">Team</th>
                  <th className="py-2.5 px-2 text-left font-semibold">Pos</th>
                  <th className="py-2.5 px-2 text-right font-semibold">Age</th>
                  <th className="py-2.5 px-2 text-right font-semibold">Apps</th>
                  <th className="py-2.5 px-2 text-right font-semibold">Starts</th>
                  <th className="py-2.5 px-2 text-right font-semibold">Mins</th>
                  <th className="py-2.5 px-2 text-right font-semibold">G</th>
                  <th className="py-2.5 px-2 text-right font-semibold">A</th>
                  <th className="py-2.5 px-4 text-right font-semibold">YC / RC</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {data.players.map((p) => (
                  <tr
                    key={p.player.id}
                    onClick={() => onNavigate(`/players/${p.player.id}`)}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer"
                  >
                    <td className="py-2.5 px-4 font-medium text-slate-900 dark:text-white">
                      #{p.player.shirtNumber} {p.player.firstName} {p.player.lastName}
                    </td>
                    <td className="py-2.5 px-3 text-xs text-slate-600 dark:text-slate-300">
                      {p.team?.shortName ?? '—'}
                    </td>
                    <td className="py-2.5 px-2 font-mono text-xs text-slate-500">{p.player.position}</td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums text-xs">
                      {calculateAge(p.player.dateOfBirth)}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums">{p.appearances}</td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums">{p.starts}</td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums">{p.minutes}</td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400">
                      {p.goals}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums">{p.assists}</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-xs">
                      {p.yellowCards} / {p.redCards}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
