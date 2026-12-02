import React, { useEffect, useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { apiGet } from '../lib/api';
import type { AnalyticalInsight, MatchweekPoint, TeamStanding } from '../lib/analytics';
import { TeamBadge } from '../components/TeamBadge';
import { ErrorMessage, LoadingSkeleton } from '../components/FeedbackStates';

interface AnalyticsViewProps {
  seasonId: string;
  onNavigate: (path: string) => void;
}

interface AnalyticsOverviewPayload {
  standings: TeamStanding[];
  trends: Record<number, MatchweekPoint[]>;
  insights: AnalyticalInsight[];
}

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({ seasonId, onNavigate }) => {
  const [data, setData] = useState<AnalyticsOverviewPayload | null>(null);
  const [selectedTeamId, setSelectedTeamId] = useState<number | null>(null);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ seasonId });
      if (dateFrom) params.set('dateFrom', dateFrom);
      if (dateTo) params.set('dateTo', dateTo);
      const res = await apiGet<AnalyticsOverviewPayload>(`/api/analytics/overview?${params.toString()}`);
      setData(res);
      if (!selectedTeamId && res.standings[0]) {
        setSelectedTeamId(res.standings[0].team.id);
      }
    } catch (err: any) {
      setError(err.message || 'Unable to load performance analytics.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [seasonId, dateFrom, dateTo]);

  const standings = data?.standings ?? [];
  const activeTeam = standings.find((s) => s.team.id === selectedTeamId) ?? standings[0] ?? null;

  // Build League Position Tracker chart data across matchweeks (carrying forward position on bye matchweeks)
  const positionChartData = useMemo(() => {
    if (!data?.trends) return [];
    const mwSet = new Set<number>();
    Object.values(data.trends).forEach((arr) => arr.forEach((p) => mwSet.add(p.matchweek)));
    const mws = Array.from(mwSet).sort((a, b) => a - b);

    const lastKnown = new Map<number, number>();
    return mws.map((mw) => {
      const row: Record<string, string | number> = { matchweek: `MW ${mw}` };
      for (const s of standings) {
        const pt = data.trends[s.team.id]?.find((x) => x.matchweek === mw);
        if (pt) {
          lastKnown.set(s.team.id, pt.position);
          row[s.team.shortName] = pt.position;
        } else if (lastKnown.has(s.team.id)) {
          row[s.team.shortName] = lastKnown.get(s.team.id)!;
        }
      }
      return row;
    });
  }, [data, standings]);

  const lineColors = ['#047857', '#D97706', '#2563EB', '#7C3AED', '#DC2626'];

  if (loading && !data) return <LoadingSkeleton />;
  if (error || !data) return <ErrorMessage message={error || 'Unable to load analytics.'} onRetry={load} />;

  const activeTrends = activeTeam ? data.trends[activeTeam.team.id] ?? [] : [];
  const wdlDistribution = activeTeam
    ? [
        { name: 'Wins', value: activeTeam.wins, color: '#047857' },
        { name: 'Draws', value: activeTeam.draws, color: '#F59E0B' },
        { name: 'Losses', value: activeTeam.losses, color: '#E11D48' },
      ]
    : [];

  const formBarData = standings.map((s) => ({
    name: s.team.abbreviation,
    Last5Pts: s.form.last5Points,
    Last10Pts: s.form.last10Points,
  }));

  // Simple transparent PPG + Form-based predictive probability estimate for top 2 clubs
  const topTwo = standings.slice(0, 2);
  let predictionEstimate: { teamA: TeamStanding; teamB: TeamStanding; probA: number; probDraw: number; probB: number } | null = null;
  if (topTwo.length === 2 && topTwo[0].matchesPlayed > 0 && topTwo[1].matchesPlayed > 0) {
    const scoreA = topTwo[0].pointsPerGame * 0.65 + (topTwo[0].form.formPercentage / 100) * 1.1;
    const scoreB = topTwo[1].pointsPerGame * 0.65 + (topTwo[1].form.formPercentage / 100) * 1.1;
    const drawBase = 26;
    const remaining = 100 - drawBase;
    const total = Math.max(0.1, scoreA + scoreB);
    const probA = Math.round((scoreA / total) * remaining);
    const probB = remaining - probA;
    predictionEstimate = { teamA: topTwo[0], teamB: topTwo[1], probA, probDraw: drawBase, probB };
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Performance Analytics & Trends
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Matchweek position progression, scoring trajectories, form scoring, and rate metrics.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="analytics-from" className="text-xs text-slate-500">From</label>
          <input
            id="analytics-from"
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="h-8 px-2.5 rounded-lg text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
          />
          <label htmlFor="analytics-to" className="text-xs text-slate-500">To</label>
          <input
            id="analytics-to"
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="h-8 px-2.5 rounded-lg text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
          />
          {(dateFrom || dateTo) && (
            <button
              type="button"
              onClick={() => {
                setDateFrom('');
                setDateTo('');
              }}
              className="text-xs text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {/* League Position Tracker (Reversed Y-Axis) */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
        <div>
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
            League Position Tracker (Matchweek by Matchweek)
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Position 1 is anchored at the top of the reversed vertical axis.
          </p>
        </div>

        <div className="h-72 w-full" data-testid="position-tracker-chart">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={positionChartData} margin={{ top: 10, right: 16, left: -16, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
              <XAxis dataKey="matchweek" tick={{ fontSize: 11, fill: '#64748b' }} />
              <YAxis
                reversed
                domain={[1, Math.max(5, standings.length)]}
                allowDecimals={false}
                tick={{ fontSize: 11, fill: '#64748b' }}
              />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              {standings.map((s, idx) => (
                <Line
                  key={s.team.id}
                  type="monotone"
                  dataKey={s.team.shortName}
                  stroke={lineColors[idx % lineColors.length]}
                  strokeWidth={2.5}
                  dot={{ r: 3 }}
                  activeDot={{ r: 5 }}
                  connectNulls
                  isAnimationActive={false}
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Team Trend Deep Dive */}
      {activeTeam && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <TeamBadge team={activeTeam.team} size="sm" />
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                {activeTeam.team.name} Trend & Rate Analysis
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {standings.map((s) => (
                <button
                  key={s.team.id}
                  type="button"
                  onClick={() => setSelectedTeamId(s.team.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                    s.team.id === activeTeam.team.id
                      ? 'bg-emerald-700 text-white'
                      : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {s.team.shortName}
                </button>
              ))}
            </div>
          </div>

          {/* 6 Core Rate KPIs */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
              <div className="text-xs text-slate-500">Win Percentage</div>
              <div className="font-mono tabular-nums text-xl font-bold text-emerald-700 dark:text-emerald-400 mt-1">
                {activeTeam.winPercentage.toFixed(1)}%
              </div>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
              <div className="text-xs text-slate-500">Points Per Game</div>
              <div className="font-mono tabular-nums text-xl font-bold mt-1">
                {activeTeam.pointsPerGame.toFixed(2)}
              </div>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
              <div className="text-xs text-slate-500">Goals Per Game</div>
              <div className="font-mono tabular-nums text-xl font-bold mt-1">
                {activeTeam.goalsPerGame.toFixed(2)}
              </div>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
              <div className="text-xs text-slate-500">Conceded / Game</div>
              <div className="font-mono tabular-nums text-xl font-bold mt-1">
                {activeTeam.goalsConcededPerGame.toFixed(2)}
              </div>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
              <div className="text-xs text-slate-500">Clean Sheet %</div>
              <div className="font-mono tabular-nums text-xl font-bold mt-1">
                {activeTeam.cleanSheetPercentage.toFixed(1)}%
              </div>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
              <div className="text-xs text-slate-500">Unbeaten %</div>
              <div className="font-mono tabular-nums text-xl font-bold text-amber-700 dark:text-amber-400 mt-1">
                {activeTeam.unbeatenPercentage.toFixed(1)}%
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Cumulative Points & Goals Trajectory
              </h3>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={activeTrends} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
                    <XAxis dataKey="matchweek" tickFormatter={(v) => `MW ${v}`} tick={{ fontSize: 11, fill: '#64748b' }} />
                    <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Area type="monotone" dataKey="points" name="Cumulative Pts" stroke="#047857" fill="#047857" fillOpacity={0.2} isAnimationActive={false} />
                    <Area type="monotone" dataKey="cumulativeGf" name="Goals For" stroke="#D97706" fill="#D97706" fillOpacity={0.15} isAnimationActive={false} />
                    <Area type="monotone" dataKey="cumulativeGa" name="Goals Against" stroke="#64748B" fill="#64748B" fillOpacity={0.15} isAnimationActive={false} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Win / Draw / Loss Split
              </h3>
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={wdlDistribution}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={52}
                      outerRadius={80}
                      paddingAngle={3}
                      isAnimationActive={false}
                    >
                      {wdlDistribution.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Form Index Bar Chart + Model Estimate */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
            Form Scoring Index (Last 5 vs Last 10 Matches)
          </h2>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={formBarData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="Last5Pts" name="Last 5 Pts" fill="#047857" radius={[4, 4, 0, 0]} isAnimationActive={false} />
                <Bar dataKey="Last10Pts" name="Last 10 Pts" fill="#D97706" radius={[4, 4, 0, 0]} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        {predictionEstimate && (
          <section className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
            <div>
              <div className="text-xs font-semibold text-amber-700 dark:text-amber-400">
                Model-generated estimate · Not factual outcome
              </div>
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white mt-0.5">
                Projected Top-2 Matchup Probability
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Weighted heuristic combining seasonal PPG and recent 5-match form index.
              </p>
            </div>

            <div className="flex items-center justify-between text-sm font-semibold">
              <button
                type="button"
                onClick={() => onNavigate(`/teams/${predictionEstimate.teamA.team.slug}`)}
                className="hover:underline cursor-pointer"
              >
                {predictionEstimate.teamA.team.shortName}
              </button>
              <span className="text-slate-400 text-xs">vs</span>
              <button
                type="button"
                onClick={() => onNavigate(`/teams/${predictionEstimate.teamB.team.slug}`)}
                className="hover:underline cursor-pointer"
              >
                {predictionEstimate.teamB.team.shortName}
              </button>
            </div>

            <div className="h-4 rounded-full overflow-hidden flex bg-slate-100 dark:bg-slate-800">
              <div style={{ width: `${predictionEstimate.probA}%` }} className="bg-emerald-600" />
              <div style={{ width: `${predictionEstimate.probDraw}%` }} className="bg-amber-400" />
              <div style={{ width: `${predictionEstimate.probB}%` }} className="bg-slate-600" />
            </div>

            <div className="grid grid-cols-3 text-center text-xs font-mono tabular-nums">
              <div>
                <div className="font-bold text-emerald-700 dark:text-emerald-400">{predictionEstimate.probA}%</div>
                <div className="text-slate-500">{predictionEstimate.teamA.team.abbreviation} Win</div>
              </div>
              <div>
                <div className="font-bold text-amber-600 dark:text-amber-400">{predictionEstimate.probDraw}%</div>
                <div className="text-slate-500">Draw</div>
              </div>
              <div>
                <div className="font-bold text-slate-700 dark:text-slate-300">{predictionEstimate.probB}%</div>
                <div className="text-slate-500">{predictionEstimate.teamB.team.abbreviation} Win</div>
              </div>
            </div>
          </section>
        )}
      </div>
    </div>
  );
};
