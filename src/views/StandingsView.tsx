import React, { useEffect, useMemo, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiGet } from '../lib/api';
import type { TeamStanding } from '../lib/analytics';
import { buildStandingsReportData, type AnalyticalRankingsData } from '../lib/standingsReport';
import { StandingsTable } from '../components/StandingsTable';
import { StandingsPrintModal } from '../components/StandingsPrintModal';
import { TeamBadge } from '../components/TeamBadge';
import { ErrorMessage, LoadingSkeleton } from '../components/FeedbackStates';

interface StandingsViewProps {
  seasonId: string;
  seasonName?: string;
  onNavigate: (path: string) => void;
}

interface StandingsPayload {
  standings: TeamStanding[];
  analyticalRankings: AnalyticalRankingsData | null;
}

export const StandingsView: React.FC<StandingsViewProps> = ({
  seasonId,
  seasonName,
  onNavigate,
}) => {
  const { trackActivity } = useAuth();
  const [data, setData] = useState<StandingsPayload | null>(null);
  const [splitMode, setSplitMode] = useState<'overall' | 'home' | 'away'>('overall');
  const [printModalOpen, setPrintModalOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiGet<StandingsPayload>(
        `/api/standings?seasonId=${encodeURIComponent(seasonId)}`
      );
      setData(res);
    } catch (err: any) {
      setError(err.message || 'Unable to load standings.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [seasonId]);

  const reportData = useMemo(() => {
    if (!data) return null;
    const seasonLabel =
      seasonName?.trim() ||
      (seasonId === 'all' ? 'All Seasons' : `Season ${seasonId}`);
    return buildStandingsReportData({
      standings: data.standings,
      analyticalRankings: data.analyticalRankings,
      splitMode,
      seasonLabel,
    });
  }, [data, splitMode, seasonName, seasonId]);

  if (loading && !data) return <LoadingSkeleton />;
  if (error || !data) return <ErrorMessage message={error || 'Unable to load standings.'} onRetry={load} />;

  const rankings = data.analyticalRankings;

  const rankingCards = rankings
    ? [
        { label: 'Best Attack', team: rankings.bestAttack.team, stat: `${rankings.bestAttack.goalsFor} GF (${rankings.bestAttack.goalsPerGame.toFixed(2)}/g)` },
        { label: 'Best Defence', team: rankings.bestDefence.team, stat: `${rankings.bestDefence.goalsAgainst} GA (${rankings.bestDefence.goalsConcededPerGame.toFixed(2)}/g)` },
        { label: 'Best Form (Last 5)', team: rankings.bestForm.team, stat: `${rankings.bestForm.form.last5Points} / 15 pts` },
        { label: 'Best Home Record', team: rankings.bestHome.team, stat: `${rankings.bestHome.home.points} pts (${rankings.bestHome.home.wins}W)` },
        { label: 'Best Away Record', team: rankings.bestAway.team, stat: `${rankings.bestAway.away.points} pts (${rankings.bestAway.away.wins}W)` },
        { label: 'Highest PPG', team: rankings.highestPpg.team, stat: `${rankings.highestPpg.pointsPerGame.toFixed(2)} PPG` },
        { label: 'Most Clean Sheets', team: rankings.mostCleanSheets.team, stat: `${rankings.mostCleanSheets.cleanSheets} clean sheets` },
        { label: 'Longest Unbeaten', team: rankings.longestUnbeaten.team, stat: `${rankings.longestUnbeaten.form.longestUnbeatenStreak} matches` },
      ]
    : [];

  return (
    <>
      <div className={printModalOpen ? 'no-print space-y-8' : 'space-y-8'}>
        <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Official Standings & Rankings
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Official league position is calculated strictly by Points, Goal Difference, and Goals Scored.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 no-print">
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
            {(['overall', 'home', 'away'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setSplitMode(mode)}
                className={`px-3 py-1 rounded-md text-xs font-medium capitalize transition-colors cursor-pointer ${
                  splitMode === mode
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>

          <a
            href={`/api/export/standings.csv?seasonId=${encodeURIComponent(seasonId)}`}
            onClick={() => trackActivity('export', 'standings', 'Exported League Standings CSV')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Export CSV
          </a>
          <button
            type="button"
            onClick={() => {
              trackActivity('export', 'standings', 'Opened Printable Standings Report');
              setPrintModalOpen(true);
            }}
            aria-haspopup="dialog"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" aria-hidden="true" />
            Print / PDF
          </button>
        </div>
      </div>

      <StandingsTable
        standings={data.standings}
        splitMode={splitMode}
        onSelectTeam={(slug) => onNavigate(`/teams/${slug}`)}
        onSelectMatch={(id) => onNavigate(`/matches/${id}`)}
      />

      {rankingCards.length > 0 && (
        <section className="space-y-3">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Analytical Category Leaders
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Performance leaders separated from official league table standings.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {rankingCards.map((c) => (
              <button
                key={c.label}
                type="button"
                onClick={() => onNavigate(`/teams/${c.team.slug}`)}
                className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 hover:border-emerald-500/60 transition-colors flex items-center gap-3 cursor-pointer"
              >
                <TeamBadge team={c.team} size="sm" />
                <div className="min-w-0">
                  <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    {c.label}
                  </div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                    {c.team.name}
                  </div>
                  <div className="text-xs font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                    {c.stat}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}
      </div>

      {reportData && (
        <StandingsPrintModal
          open={printModalOpen}
          onClose={() => setPrintModalOpen(false)}
          report={reportData}
          standings={data.standings}
          analyticalRankings={data.analyticalRankings}
        />
      )}
    </>
  );
};
