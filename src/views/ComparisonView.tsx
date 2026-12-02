import React, { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  PolarAngleAxis,
  PolarGrid,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { apiGet, formatNumericDate } from '../lib/api';
import type { HeadToHeadSummary, TeamRecord, TeamStanding } from '../lib/analytics';
import { TeamBadge } from '../components/TeamBadge';
import { FormIndicator } from '../components/FormIndicator';
import { ErrorMessage, LoadingSkeleton } from '../components/FeedbackStates';

interface ComparisonViewProps {
  seasonId: string;
  onNavigate: (path: string) => void;
}

interface ComparisonPayload {
  team1: TeamStanding | null;
  team2: TeamStanding | null;
  headToHead: HeadToHeadSummary;
}

export const ComparisonView: React.FC<ComparisonViewProps> = ({ seasonId, onNavigate }) => {
  const [teams, setTeams] = useState<TeamRecord[]>([]);
  const [team1Id, setTeam1Id] = useState<number>(1);
  const [team2Id, setTeam2Id] = useState<number>(2);
  const [data, setData] = useState<ComparisonPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiGet<{ teams: TeamRecord[] }>(`/api/teams?seasonId=${encodeURIComponent(seasonId)}`)
      .then((res) => {
        setTeams(res.teams);
        if (res.teams.length >= 2) {
          setTeam1Id((prev) => (res.teams.some((t) => t.id === prev) ? prev : res.teams[0].id));
          setTeam2Id((prev) => (res.teams.some((t) => t.id === prev) ? prev : res.teams[1].id));
        }
      })
      .catch(() => {});
  }, [seasonId]);

  const loadComparison = async () => {
    if (!team1Id || !team2Id) return;
    setLoading(true);
    setError(null);
    try {
      const res = await apiGet<ComparisonPayload>(
        `/api/comparison?team1=${team1Id}&team2=${team2Id}&seasonId=${encodeURIComponent(seasonId)}`
      );
      setData(res);
    } catch (err: any) {
      setError(err.message || 'Unable to compute team comparison.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadComparison();
  }, [team1Id, team2Id, seasonId]);

  if (loading && !data) return <LoadingSkeleton />;
  if (error || !data || !data.team1 || !data.team2) {
    return <ErrorMessage message={error || 'Select two valid clubs to compare.'} onRetry={loadComparison} />;
  }

  const t1 = data.team1;
  const t2 = data.team2;
  const h2h = data.headToHead;

  const radarData = [
    {
      metric: 'Win %',
      [t1.team.shortName]: Math.round(t1.winPercentage),
      [t2.team.shortName]: Math.round(t2.winPercentage),
    },
    {
      metric: 'Form %',
      [t1.team.shortName]: Math.round(t1.form.formPercentage),
      [t2.team.shortName]: Math.round(t2.form.formPercentage),
    },
    {
      metric: 'Clean Sheet %',
      [t1.team.shortName]: Math.round(t1.cleanSheetPercentage),
      [t2.team.shortName]: Math.round(t2.cleanSheetPercentage),
    },
    {
      metric: 'Unbeaten %',
      [t1.team.shortName]: Math.round(t1.unbeatenPercentage),
      [t2.team.shortName]: Math.round(t2.unbeatenPercentage),
    },
    {
      metric: 'PPG (x33)',
      [t1.team.shortName]: Math.round((t1.pointsPerGame / 3) * 100),
      [t2.team.shortName]: Math.round((t2.pointsPerGame / 3) * 100),
    },
  ];

  const homeAwayCompare = [
    {
      split: 'Home Pts',
      [t1.team.shortName]: t1.home.points,
      [t2.team.shortName]: t2.home.points,
    },
    {
      split: 'Away Pts',
      [t1.team.shortName]: t1.away.points,
      [t2.team.shortName]: t2.away.points,
    },
    {
      split: 'Home GF',
      [t1.team.shortName]: t1.home.goalsFor,
      [t2.team.shortName]: t2.home.goalsFor,
    },
    {
      split: 'Away GF',
      [t1.team.shortName]: t1.away.goalsFor,
      [t2.team.shortName]: t2.away.goalsFor,
    },
  ];

  const comparisonRows = [
    { label: 'League Position', v1: `#${t1.position}`, v2: `#${t2.position}` },
    { label: 'Matches Played', v1: t1.matchesPlayed, v2: t2.matchesPlayed },
    { label: 'Wins / Draws / Losses', v1: `${t1.wins}-${t1.draws}-${t1.losses}`, v2: `${t2.wins}-${t2.draws}-${t2.losses}` },
    { label: 'Goals Scored', v1: t1.goalsFor, v2: t2.goalsFor },
    { label: 'Goals Conceded', v1: t1.goalsAgainst, v2: t2.goalsAgainst },
    { label: 'Goal Difference', v1: t1.goalDifference > 0 ? `+${t1.goalDifference}` : t1.goalDifference, v2: t2.goalDifference > 0 ? `+${t2.goalDifference}` : t2.goalDifference },
    { label: 'Points', v1: t1.points, v2: t2.points },
    { label: 'Points Per Game', v1: t1.pointsPerGame.toFixed(2), v2: t2.pointsPerGame.toFixed(2) },
    { label: 'Win Percentage', v1: `${t1.winPercentage.toFixed(1)}%`, v2: `${t2.winPercentage.toFixed(1)}%` },
    { label: 'Clean Sheets', v1: t1.cleanSheets, v2: t2.cleanSheets },
    { label: 'Home Record (Pts)', v1: `${t1.home.wins}W-${t1.home.draws}D-${t1.home.losses}L (${t1.home.points})`, v2: `${t2.home.wins}W-${t2.home.draws}D-${t2.home.losses}L (${t2.home.points})` },
    { label: 'Away Record (Pts)', v1: `${t1.away.wins}W-${t1.away.draws}D-${t1.away.losses}L (${t1.away.points})`, v2: `${t2.away.wins}W-${t2.away.draws}D-${t2.away.losses}L (${t2.away.points})` },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
          Club Comparison & Head-to-Head
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Side-by-side statistical comparison, performance radar, and historical meetings.
        </p>
      </div>

      {/* Team Selectors */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] items-center gap-6">
        <div className="flex items-center gap-3">
          <TeamBadge team={t1.team} size="md" />
          <div className="flex-1">
            <label htmlFor="compare-team-1" className="block text-xs font-medium text-slate-500 mb-1">
              Club A
            </label>
            <select
              id="compare-team-1"
              value={team1Id}
              onChange={(e) => setTeam1Id(Number(e.target.value))}
              className="w-full h-9 px-3 rounded-lg text-sm font-medium bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
            >
              {teams.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="text-center font-display font-bold text-slate-400">VS</div>

        <div className="flex items-center gap-3">
          <TeamBadge team={t2.team} size="md" />
          <div className="flex-1">
            <label htmlFor="compare-team-2" className="block text-xs font-medium text-slate-500 mb-1">
              Club B
            </label>
            <select
              id="compare-team-2"
              value={team2Id}
              onChange={(e) => setTeam2Id(Number(e.target.value))}
              className="w-full h-9 px-3 rounded-lg text-sm font-medium bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
            >
              {teams.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {/* Side-by-Side Table + Radar Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-white mb-4">
            Statistical Breakdown
          </h2>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
            {comparisonRows.map((row) => (
              <div key={row.label} className="py-2.5 grid grid-cols-3 items-center gap-2">
                <div className="font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400">
                  {row.v1}
                </div>
                <div className="text-center text-xs text-slate-500 dark:text-slate-400">
                  {row.label}
                </div>
                <div className="text-right font-mono tabular-nums font-semibold text-amber-700 dark:text-amber-400">
                  {row.v2}
                </div>
              </div>
            ))}
            <div className="py-3 grid grid-cols-1 sm:grid-cols-3 items-center gap-2">
              <div className="flex justify-start">
                <FormIndicator entries={t1.form.recent} limit={5} onSelectMatch={(id) => onNavigate(`/matches/${id}`)} />
              </div>
              <div className="text-center text-xs text-slate-500 dark:text-slate-400">Recent Form</div>
              <div className="flex sm:justify-end">
                <FormIndicator entries={t2.form.recent} limit={5} onSelectMatch={(id) => onNavigate(`/matches/${id}`)} />
              </div>
            </div>
          </div>
        </section>

        <section className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-6">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white mb-2">
              Performance Radar
            </h2>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart data={radarData}>
                  <PolarGrid stroke="#94a3b8" strokeOpacity={0.25} />
                  <PolarAngleAxis dataKey="metric" tick={{ fontSize: 11, fill: '#64748b' }} />
                  <Radar name={t1.team.shortName} dataKey={t1.team.shortName} stroke="#047857" fill="#047857" fillOpacity={0.35} isAnimationActive={false} />
                  <Radar name={t2.team.shortName} dataKey={t2.team.shortName} stroke="#D97706" fill="#D97706" fillOpacity={0.3} isAnimationActive={false} />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Tooltip />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div>
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white mb-2">
              Home & Away Splits
            </h3>
            <div className="h-48 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={homeAwayCompare} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
                  <XAxis dataKey="split" tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                  <Tooltip />
                  <Bar dataKey={t1.team.shortName} fill="#047857" radius={[4, 4, 0, 0]} isAnimationActive={false} />
                  <Bar dataKey={t2.team.shortName} fill="#D97706" radius={[4, 4, 0, 0]} isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </section>
      </div>

      {/* Head-to-Head Summary */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            All-Time Head-to-Head Record
          </h2>
          <span className="text-xs font-mono text-slate-500">
            {h2h.totalMeetings} recorded meetings across all seasons
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-center">
          <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
            <div className="text-xs text-slate-500">{t1.team.shortName} Wins</div>
            <div className="font-display text-2xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
              {h2h.team1Wins}
            </div>
          </div>
          <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
            <div className="text-xs text-slate-500">Draws</div>
            <div className="font-display text-2xl font-bold font-mono tabular-nums">
              {h2h.draws}
            </div>
          </div>
          <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
            <div className="text-xs text-slate-500">{t2.team.shortName} Wins</div>
            <div className="font-display text-2xl font-bold font-mono tabular-nums text-amber-700 dark:text-amber-400">
              {h2h.team2Wins}
            </div>
          </div>
          <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
            <div className="text-xs text-slate-500">Goals Scored</div>
            <div className="font-display text-xl font-bold font-mono tabular-nums">
              {h2h.team1Goals} - {h2h.team2Goals}
            </div>
          </div>
          <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
            <div className="text-xs text-slate-500">Most Goals Match</div>
            <div className="font-display text-xl font-bold font-mono tabular-nums">
              {h2h.highestScoringMatch ? h2h.highestScoringMatch.score : '—'}
            </div>
          </div>
        </div>

        {h2h.recentMeetings.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500">
                  <th className="py-2 px-3 text-left font-semibold">Date</th>
                  <th className="py-2 px-3 text-left font-semibold">Home</th>
                  <th className="py-2 px-3 text-center font-semibold">Score</th>
                  <th className="py-2 px-3 text-left font-semibold">Away</th>
                  <th className="py-2 px-3 text-left font-semibold">Venue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {h2h.recentMeetings.map((m) => {
                  const homeName = m.homeTeamId === t1.team.id ? t1.team.name : t2.team.name;
                  const awayName = m.awayTeamId === t1.team.id ? t1.team.name : t2.team.name;
                  return (
                    <tr
                      key={m.matchId}
                      onClick={() => onNavigate(`/matches/${m.matchId}`)}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer"
                    >
                      <td className="py-2 px-3 font-mono tabular-nums text-xs text-slate-500">
                        {formatNumericDate(m.date)}
                      </td>
                      <td className="py-2 px-3 font-medium">{homeName}</td>
                      <td className="py-2 px-3 text-center font-mono tabular-nums font-bold">
                        {m.homeScore} - {m.awayScore}
                      </td>
                      <td className="py-2 px-3 font-medium">{awayName}</td>
                      <td className="py-2 px-3 text-xs text-slate-500">{m.venue}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
