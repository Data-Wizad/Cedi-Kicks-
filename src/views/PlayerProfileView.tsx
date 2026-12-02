import React, { useEffect, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { apiGet, calculateAge, formatNumericDate } from '../lib/api';
import type { MatchRecord, PlayerAggregate, PlayerMatchStatRecord, TeamRecord } from '../lib/analytics';
import { TeamBadge } from '../components/TeamBadge';
import { StatCard } from '../components/StatCard';
import { ErrorMessage, LoadingSkeleton } from '../components/FeedbackStates';

interface PlayerProfileViewProps {
  playerId: string;
  seasonId: string;
  onNavigate: (path: string) => void;
}

interface PlayerProfileResponse {
  player: PlayerAggregate;
  matchLog: Array<PlayerMatchStatRecord & { match: MatchRecord }>;
  teams: TeamRecord[];
}

export const PlayerProfileView: React.FC<PlayerProfileViewProps> = ({
  playerId,
  seasonId,
  onNavigate,
}) => {
  const [data, setData] = useState<PlayerProfileResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiGet<PlayerProfileResponse>(
        `/api/players/${encodeURIComponent(playerId)}?seasonId=${encodeURIComponent(seasonId)}`
      );
      setData(res);
    } catch (err: any) {
      setError(err.message || 'Unable to load player profile.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [playerId, seasonId]);

  if (loading && !data) return <LoadingSkeleton />;
  if (error || !data) return <ErrorMessage message={error || 'Player not found.'} onRetry={load} />;

  const { player, matchLog, teams } = data;
  const teamMap = new Map(teams.map((t) => [t.id, t]));
  const isGk = player.player.position === 'GK';

  return (
    <div className="space-y-6">
      <button
        type="button"
        onClick={() => onNavigate('/players')}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
      >
        <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
        Back to Players
      </button>

      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          {player.team && <TeamBadge team={player.team} size="lg" />}
          <div>
            <div className="text-xs text-slate-500">
              #{player.player.shirtNumber} · {player.player.position} · {player.player.nationality} · Age {calculateAge(player.player.dateOfBirth)}
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
              {player.player.firstName} {player.player.lastName}
            </h1>
            {player.team && (
              <button
                type="button"
                onClick={() => onNavigate(`/teams/${player.team!.slug}`)}
                className="text-sm font-medium text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
              >
                {player.team.name}
              </button>
            )}
          </div>
        </div>
      </section>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <StatCard label="Appearances" value={player.appearances} subtext={`${player.starts} starts`} />
        <StatCard label="Minutes" value={player.minutes} />
        {isGk ? (
          <>
            <StatCard label="Clean Sheets" value={player.cleanSheets} accent="emerald" />
            <StatCard label="Saves" value={player.saves} subtext={player.savePercentage !== null ? `${player.savePercentage.toFixed(1)}% save rate` : undefined} />
            <StatCard label="Goals Conceded" value={player.goalsConceded} subtext={player.goalsConcededPer90 !== null ? `${player.goalsConcededPer90.toFixed(2)} / 90` : undefined} />
            <StatCard label="Penalties Saved" value={player.penaltiesSaved} accent="gold" />
          </>
        ) : (
          <>
            <StatCard label="Goals" value={player.goals} accent="emerald" />
            <StatCard label="Assists" value={player.assists} accent="gold" />
            <StatCard label="Shots / On Target" value={`${player.shots} / ${player.shotsOnTarget}`} />
            <StatCard label="Yellow / Red Cards" value={`${player.yellowCards} / ${player.redCards}`} />
          </>
        )}
      </div>

      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
            Match-by-Match Appearance Log
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 text-xs text-slate-500">
                <th className="py-2.5 px-4 text-left font-semibold">Date</th>
                <th className="py-2.5 px-3 text-left font-semibold">Fixture</th>
                <th className="py-2.5 px-3 text-right font-semibold">Min</th>
                <th className="py-2.5 px-3 text-right font-semibold">Goals</th>
                <th className="py-2.5 px-3 text-right font-semibold">Assists</th>
                <th className="py-2.5 px-3 text-right font-semibold">Saves</th>
                <th className="py-2.5 px-4 text-right font-semibold">YC / RC</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {matchLog.map((row) => {
                const h = teamMap.get(row.match.homeTeamId);
                const a = teamMap.get(row.match.awayTeamId);
                return (
                  <tr
                    key={row.matchId}
                    onClick={() => onNavigate(`/matches/${row.matchId}`)}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer"
                  >
                    <td className="py-2.5 px-4 font-mono tabular-nums text-xs text-slate-500">
                      {formatNumericDate(row.match.matchDate)}
                    </td>
                    <td className="py-2.5 px-3 font-medium">
                      {h?.shortName} {row.match.homeScore}-{row.match.awayScore} {a?.shortName}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">{row.minutes}'</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold">{row.goals}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">{row.assists}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">{row.saves}</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-xs">
                      {row.yellowCards} / {row.redCards}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
