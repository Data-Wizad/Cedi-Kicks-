import React, { useEffect, useState } from 'react';
import {
  Award,
  BarChart2,
  Calendar,
  Flame,
  Shield,
  Target,
  TrendingUp,
  Trophy,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { apiGet, formatShortDate } from '../lib/api';
import type {
  AnalyticalInsight,
  MatchRecord,
  PlayerAggregate,
  TeamRecord,
  TeamStanding,
} from '../lib/analytics';
import { StandingsTable } from '../components/StandingsTable';
import { StatCard } from '../components/StatCard';
import { MatchCard } from '../components/MatchCard';
import { TeamBadge } from '../components/TeamBadge';
import { ErrorMessage, LoadingSkeleton } from '../components/FeedbackStates';
import heroGhanaStadiumImg from '../assets/images/hero_ghana_stadium_1796221319945.jpg';

interface HomeViewProps {
  seasonId: string;
  onNavigate: (path: string) => void;
}

interface StandingsResponse {
  standings: TeamStanding[];
  insights: AnalyticalInsight[];
  freshness: { lastUpdated: string; primarySource: string };
}

interface MatchesResponse {
  matches: MatchRecord[];
  teams: TeamRecord[];
}

interface PlayersResponse {
  topScorers: PlayerAggregate[];
}

export const HomeView: React.FC<HomeViewProps> = ({ seasonId, onNavigate }) => {
  const [standingsData, setStandingsData] = useState<StandingsResponse | null>(null);
  const [matchesData, setMatchesData] = useState<MatchesResponse | null>(null);
  const [scorers, setScorers] = useState<PlayerAggregate[]>([]);
  const [focusedTeamId, setFocusedTeamId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = `seasonId=${encodeURIComponent(seasonId)}`;
      const [st, mt, pl] = await Promise.all([
        apiGet<StandingsResponse>(`/api/standings?${qs}`),
        apiGet<MatchesResponse>(`/api/matches?${qs}`),
        apiGet<PlayersResponse>(`/api/players?${qs}`),
      ]);
      setStandingsData(st);
      setMatchesData(mt);
      setScorers(pl.topScorers.slice(0, 5));
      if (!focusedTeamId && st.standings[0]) {
        setFocusedTeamId(st.standings[0].team.id);
      }
    } catch (err: any) {
      setError(err.message || 'Unable to load dashboard statistics.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [seasonId]);

  if (loading && !standingsData) {
    return <LoadingSkeleton label="Loading Cedi Kicks dashboard" />;
  }

  if (error) {
    return <ErrorMessage message={error} onRetry={load} />;
  }

  const standings = standingsData?.standings ?? [];
  const activeFocus =
    standings.find((s) => s.team.id === focusedTeamId) ?? standings[0] ?? null;

  const teamMap = new Map((matchesData?.teams ?? []).map((t) => [t.id, t]));
  const completedMatches = (matchesData?.matches ?? [])
    .filter((m) => m.status === 'completed')
    .slice(0, 4);
  const upcomingMatches = (matchesData?.matches ?? [])
    .filter((m) => m.status === 'scheduled')
    .sort((a, b) => new Date(a.matchDate).getTime() - new Date(b.matchDate).getTime())
    .slice(0, 4);

  const chartData = standings.map((s) => ({
    name: s.team.abbreviation,
    Points: s.points,
    Goals: s.goalsFor,
    Conceded: s.goalsAgainst,
  }));

  return (
    <div className="space-y-8">
      {/* Hero Section */}
      <section className="relative rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-900 min-h-[280px] flex items-end">
        {!heroImgFailed ? (
          <img
            src={heroGhanaStadiumImg}
            alt="Ghana Premier League stadium pitch under evening floodlights"
            referrerPolicy="no-referrer"
            onError={() => setHeroImgFailed(true)}
            className="absolute inset-0 w-full h-full object-cover"
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-emerald-950 via-slate-900 to-amber-950" />
        )}
        <div
          className="absolute inset-0 bg-gradient-to-t from-slate-950/95 via-slate-950/70 to-slate-950/30"
          aria-hidden="true"
        />

        <div className="relative z-10 w-full p-6 sm:p-8 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-2xl space-y-2">
            <p className="text-xs font-medium text-amber-300 tracking-wide">
              Ghana Premier League · Team Performance Tracker
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-white tracking-tight text-balance">
              Cedi Kicks: Track. Compare. Analyse.
            </h1>
            <p className="text-sm sm:text-base text-slate-200 max-w-xl leading-relaxed">
              Centralized match intelligence, live league standings, player contributions, and head-to-head trends across Ghana’s top tracked clubs.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('/teams')}
              className="px-4 py-2.5 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-500 transition-colors whitespace-nowrap cursor-pointer"
            >
              Explore Teams
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/standings')}
              className="px-4 py-2.5 rounded-lg text-xs font-semibold bg-white/10 text-white border border-white/25 hover:bg-white/20 transition-colors whitespace-nowrap cursor-pointer"
            >
              View Standings
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/comparison')}
              className="px-4 py-2.5 rounded-lg text-xs font-semibold bg-amber-500 text-slate-950 hover:bg-amber-400 transition-colors whitespace-nowrap cursor-pointer"
            >
              Compare Teams
            </button>
          </div>
        </div>
      </section>

      {/* Team Focus KPI Strip */}
      {activeFocus && (
        <section aria-labelledby="kpi-section-heading" className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <TeamBadge team={activeFocus.team} size="sm" />
              <div>
                <h2
                  id="kpi-section-heading"
                  className="font-display text-lg font-bold text-slate-900 dark:text-white"
                >
                  {activeFocus.team.name} Snapshot
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Position #{activeFocus.position} · {activeFocus.team.stadium} · {activeFocus.team.city}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {standings.map((s) => (
                <button
                  key={s.team.id}
                  type="button"
                  onClick={() => setFocusedTeamId(s.team.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    s.team.id === activeFocus.team.id
                      ? 'bg-emerald-700 text-white'
                      : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {s.team.shortName}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <StatCard label="Matches" value={activeFocus.matchesPlayed} icon={Calendar} />
            <StatCard
              label="Wins / Draws / Losses"
              value={`${activeFocus.wins}-${activeFocus.draws}-${activeFocus.losses}`}
              subtext={`${activeFocus.winPercentage.toFixed(1)}% win rate`}
              icon={Award}
              accent="emerald"
            />
            <StatCard
              label="Goals (GF / GA)"
              value={`${activeFocus.goalsFor} / ${activeFocus.goalsAgainst}`}
              subtext={`GD ${activeFocus.goalDifference > 0 ? `+${activeFocus.goalDifference}` : activeFocus.goalDifference}`}
              icon={Target}
            />
            <StatCard
              label="Points"
              value={activeFocus.points}
              subtext={`${activeFocus.pointsPerGame.toFixed(2)} PPG`}
              icon={Trophy}
              accent="gold"
            />
            <StatCard
              label="Clean Sheets"
              value={activeFocus.cleanSheets}
              subtext={`${activeFocus.cleanSheetPercentage.toFixed(1)}% of matches`}
              icon={Shield}
            />
            <StatCard
              label="Current Position"
              value={`#${activeFocus.position}`}
              subtext={`${activeFocus.form.currentUnbeatenStreak} match unbeaten run`}
              icon={TrendingUp}
              accent="emerald"
            />
          </div>
        </section>
      )}

      {/* Standings Table */}
      <section aria-labelledby="standings-heading" className="space-y-3">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 id="standings-heading" className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Tracked Club Standings
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Click any column header to sort · Select a club row to inspect full team profile
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('/standings')}
            className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline whitespace-nowrap cursor-pointer"
          >
            Full table & splits →
          </button>
        </div>

        <StandingsTable
          standings={standings}
          selectedTeamId={activeFocus?.team.id}
          onSelectTeam={(slug) => onNavigate(`/teams/${slug}`)}
          onSelectMatch={(id) => onNavigate(`/matches/${id}`)}
        />
      </section>

      {/* Charts + Insights */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <BarChart2 className="w-4 h-4 text-emerald-600" aria-hidden="true" />
                Points & Goal Output Comparison
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Points accumulated vs goals scored and conceded
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('/analytics')}
              className="text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
            >
              Position tracker →
            </button>
          </div>

          <div className="h-64 w-full" data-testid="home-performance-chart">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#64748b' }} />
                <YAxis tick={{ fontSize: 12, fill: '#64748b' }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0F172A',
                    borderColor: '#1E293B',
                    color: '#F8FAFC',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="Points" fill="#047857" radius={[4, 4, 0, 0]} isAnimationActive={false} />
                <Bar dataKey="Goals" fill="#D97706" radius={[4, 4, 0, 0]} isAnimationActive={false} />
                <Bar dataKey="Conceded" fill="#64748B" radius={[4, 4, 0, 0]} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Flame className="w-4 h-4 text-amber-600" aria-hidden="true" />
              Automated Analytical Insights
            </h2>
          </div>

          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {(standingsData?.insights ?? []).slice(0, 5).map((ins) => (
              <li key={ins.id} className="py-2.5 first:pt-0 last:pb-0">
                <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  {ins.title}
                </div>
                <p className="text-sm text-slate-700 dark:text-slate-300 mt-0.5 leading-snug">
                  {ins.statement}
                </p>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {/* Recent Results, Upcoming Fixtures & Top Scorers */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Recent Results
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('/matches')}
              className="text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
            >
              All matches →
            </button>
          </div>
          <div className="space-y-3">
            {completedMatches.map((m) => {
              const h = teamMap.get(m.homeTeamId);
              const a = teamMap.get(m.awayTeamId);
              if (!h || !a) return null;
              return (
                <MatchCard
                  key={m.id}
                  match={m}
                  homeTeam={h}
                  awayTeam={a}
                  onClick={() => onNavigate(`/matches/${m.id}`)}
                />
              );
            })}
          </div>
        </section>

        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Upcoming Fixtures
            </h2>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('/predictions')}
                className="text-xs font-semibold text-amber-700 dark:text-amber-400 hover:underline cursor-pointer whitespace-nowrap"
              >
                ML Predictions
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/matches')}
                className="text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer whitespace-nowrap"
              >
                Schedule →
              </button>
            </div>
          </div>
          <div className="space-y-3">
            {upcomingMatches.length > 0 ? (
              upcomingMatches.map((m) => {
                const h = teamMap.get(m.homeTeamId);
                const a = teamMap.get(m.awayTeamId);
                if (!h || !a) return null;
                return (
                  <MatchCard
                    key={m.id}
                    match={m}
                    homeTeam={h}
                    awayTeam={a}
                    onClick={() => onNavigate(`/matches/${m.id}`)}
                  />
                );
              })
            ) : (
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 text-sm text-slate-500 dark:text-slate-400">
                No upcoming fixtures scheduled for this season filter.
              </div>
            )}
          </div>
        </section>

        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Top Scorers
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('/players')}
              className="text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
            >
              Player stats →
            </button>
          </div>
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-100 dark:divide-slate-800">
            {scorers.map((s, idx) => (
              <button
                key={s.player.id}
                type="button"
                onClick={() => onNavigate(`/players/${s.player.id}`)}
                className="w-full px-4 py-3 flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/40 text-left cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-5 text-xs font-mono font-bold text-slate-400 tabular-nums">
                    {idx + 1}.
                  </span>
                  {s.team && <TeamBadge team={s.team} size="xs" />}
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                      {s.player.firstName} {s.player.lastName}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {s.team?.shortName} · {s.appearances} apps
                    </div>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-sm font-mono font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                    {s.goals} goals
                  </div>
                  <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                    {s.assists} assists
                  </div>
                </div>
              </button>
            ))}
          </div>
        </section>
      </div>

      {/* Data Freshness Bar */}
      {standingsData?.freshness && (
        <div className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
          <span>
            Data source: {standingsData.freshness.primarySource === 'seed_dev' ? 'Ghana Premier League Development Dataset' : standingsData.freshness.primarySource}
          </span>
          <span className="font-mono tabular-nums">
            Last updated: {formatShortDate(standingsData.freshness.lastUpdated)}
          </span>
        </div>
      )}
    </div>
  );
};
