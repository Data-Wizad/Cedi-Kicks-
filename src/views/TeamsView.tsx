import React, { useEffect, useState } from 'react';
import { MapPin, Calendar, ArrowRight } from 'lucide-react';
import { apiGet } from '../lib/api';
import type { TeamStanding } from '../lib/analytics';
import { TeamBadge } from '../components/TeamBadge';
import { FormIndicator } from '../components/FormIndicator';
import { ErrorMessage, LoadingSkeleton } from '../components/FeedbackStates';

interface TeamsViewProps {
  seasonId: string;
  onNavigate: (path: string) => void;
}

export const TeamsView: React.FC<TeamsViewProps> = ({ seasonId, onNavigate }) => {
  const [standings, setStandings] = useState<TeamStanding[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiGet<{ standings: TeamStanding[] }>(
        `/api/teams?seasonId=${encodeURIComponent(seasonId)}`
      );
      setStandings(data.standings);
    } catch (err: any) {
      setError(err.message || 'Unable to load teams.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [seasonId]);

  if (loading && standings.length === 0) return <LoadingSkeleton rows={5} />;
  if (error) return <ErrorMessage message={error} onRetry={load} />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
          Tracked Ghana Premier League Teams
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Configurable club registry with dynamically calculated seasonal performance profiles.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {standings.map((row) => (
          <div
            key={row.team.id}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-4"
          >
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <TeamBadge team={row.team} size="lg" />
                  <div>
                    <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                      {row.team.name}
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {row.team.abbreviation} · Est. {row.team.foundedYear}
                    </p>
                  </div>
                </div>
                <span className="font-mono tabular-nums text-sm font-bold text-emerald-700 dark:text-emerald-400">
                  #{row.position}
                </span>
              </div>

              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {row.team.description}
              </p>

              <div className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap gap-x-4 gap-y-1">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                  {row.team.stadium}, {row.team.city}
                </span>
                <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                  <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                  {row.matchesPlayed} matches
                </span>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
              <div className="grid grid-cols-4 gap-2 text-center">
                <div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">Pts</div>
                  <div className="font-mono tabular-nums font-bold text-slate-900 dark:text-white">
                    {row.points}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">W-D-L</div>
                  <div className="font-mono tabular-nums font-semibold text-slate-700 dark:text-slate-200">
                    {row.wins}-{row.draws}-{row.losses}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">GD</div>
                  <div className="font-mono tabular-nums font-semibold text-slate-700 dark:text-slate-200">
                    {row.goalDifference > 0 ? `+${row.goalDifference}` : row.goalDifference}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">PPG</div>
                  <div className="font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400">
                    {row.pointsPerGame.toFixed(2)}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2">
                <FormIndicator
                  entries={row.form.recent}
                  limit={5}
                  onSelectMatch={(id) => onNavigate(`/matches/${id}`)}
                />
                <button
                  type="button"
                  onClick={() => onNavigate(`/teams/${row.team.slug}`)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline whitespace-nowrap cursor-pointer"
                >
                  Team Profile
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
