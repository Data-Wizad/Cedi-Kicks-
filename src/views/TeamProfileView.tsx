import React, { useEffect, useState } from 'react';
import { ArrowLeft, Calendar, MapPin, Shield, Target, Trophy } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { apiGet, formatNumericDate, formatShortDate } from '../lib/api';
import type {
  MatchRecord,
  MatchweekPoint,
  PlayerAggregate,
  TeamRecord,
  TeamStanding,
} from '../lib/analytics';
import { TeamBadge } from '../components/TeamBadge';
import { StatCard } from '../components/StatCard';
import { FormIndicator } from '../components/FormIndicator';
import { MatchCard } from '../components/MatchCard';
import { ErrorMessage, LoadingSkeleton } from '../components/FeedbackStates';

interface TeamProfileViewProps {
  slugOrId: string;
  seasonId: string;
  onNavigate: (path: string) => void;
}

interface TeamProfileResponse {
  team: TeamRecord;
  standing: TeamStanding | null;
  matches: MatchRecord[];
  allTeams: TeamRecord[];
  players: PlayerAggregate[];
  trends: MatchweekPoint[];
}

export const TeamProfileView: React.FC<TeamProfileViewProps> = ({
  slugOrId,
  seasonId,
  onNavigate,
}) => {
  const [data, setData] = useState<TeamProfileResponse | null>(null);
  const [formLimit, setFormLimit] = useState<5 | 10 | 15>(5);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiGet<TeamProfileResponse>(
        `/api/teams/${encodeURIComponent(slugOrId)}?seasonId=${encodeURIComponent(seasonId)}`
      );
      setData(res);
    } catch (err: any) {
      setError(err.message || 'Unable to load team profile.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [slugOrId, seasonId]);

  if (loading && !data) return <LoadingSkeleton />;
  if (error || !data) return <ErrorMessage message={error || 'Team not found.'} onRetry={load} />;

  const { team, standing, matches, allTeams, players } = data;
  const teamMap = new Map(allTeams.map((t) => [t.id, t]));
  const completed = matches.filter((m) => m.status === 'completed');
  const upcoming = matches
    .filter((m) => m.status === 'scheduled')
    .sort((a, b) => new Date(a.matchDate).getTime() - new Date(b.matchDate).getTime());

  const homeAwayChartData = standing
    ? [
        {
          metric: 'Points',
          Home: standing.home.points,
          Away: standing.away.points,
        },
        {
          metric: 'Wins',
          Home: standing.home.wins,
          Away: standing.away.wins,
        },
        {
          metric: 'Goals For',
          Home: standing.home.goalsFor,
          Away: standing.away.goalsFor,
        },
        {
          metric: 'Goals Against',
          Home: standing.home.goalsAgainst,
          Away: standing.away.goalsAgainst,
        },
        {
          metric: 'Clean Sheets',
          Home: standing.home.cleanSheets,
          Away: standing.away.cleanSheets,
        },
      ]
    : [];

  return (
    <div className="space-y-6">
      <button
        type="button"
        onClick={() => onNavigate('/teams')}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
      >
        <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
        Back to Teams
      </button>

      {/* Club Header */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-start sm:items-center gap-4">
          <TeamBadge team={team} size="lg" />
          <div className="space-y-1">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Cedi Kicks · Teams · {team.abbreviation}
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
              {team.name}
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300 max-w-2xl">
              {team.description}
            </p>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400 pt-1">
              <span className="inline-flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                {team.stadium}, {team.city}
              </span>
              <span className="inline-flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                Founded {team.foundedYear}
              </span>
            </div>
          </div>
        </div>

        {standing && (
          <div className="flex items-center gap-6 shrink-0 border-t md:border-t-0 md:border-l border-slate-200 dark:border-slate-800 pt-4 md:pt-0 md:pl-6">
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">Position</div>
              <div className="font-display text-3xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                #{standing.position}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">Points</div>
              <div className="font-display text-3xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                {standing.points}
              </div>
            </div>
          </div>
        )}
      </section>

      {standing && (
        <>
          {/* KPI Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <StatCard label="Matches Played" value={standing.matchesPlayed} />
            <StatCard label="Wins" value={standing.wins} subtext={`${standing.winPercentage.toFixed(1)}% win rate`} accent="emerald" />
            <StatCard label="Draws / Losses" value={`${standing.draws} / ${standing.losses}`} />
            <StatCard label="Goals Scored" value={standing.goalsFor} subtext={`${standing.goalsPerGame.toFixed(2)} per match`} icon={Target} />
            <StatCard label="Goals Conceded" value={standing.goalsAgainst} subtext={`${standing.goalsConcededPerGame.toFixed(2)} per match`} icon={Shield} />
            <StatCard
              label="Goal Difference"
              value={standing.goalDifference > 0 ? `+${standing.goalDifference}` : standing.goalDifference}
              subtext={`${standing.pointsPerGame.toFixed(2)} PPG`}
              icon={Trophy}
              accent="gold"
            />
          </div>

          {/* Current Form & Streaks */}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Current Form & Streaks
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Click any result badge to inspect match details
                </p>
              </div>
              <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
                {([5, 10, 15] as const).map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setFormLimit(n)}
                    className={`px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                      formLimit === n
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    Last {n}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4">
              <FormIndicator
                entries={standing.form.recent}
                limit={formLimit}
                onSelectMatch={(id) => onNavigate(`/matches/${id}`)}
              />
              <div className="flex flex-wrap items-center gap-6 text-xs">
                <div>
                  <span className="text-slate-500 dark:text-slate-400">Last 5 Pts: </span>
                  <span className="font-mono font-bold tabular-nums">{standing.form.last5Points} / 15</span>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400">Form %: </span>
                  <span className="font-mono font-bold tabular-nums">{standing.form.formPercentage.toFixed(1)}%</span>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400">Win Streak: </span>
                  <span className="font-mono font-bold tabular-nums">{standing.form.currentWinningStreak}</span>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400">Unbeaten Streak: </span>
                  <span className="font-mono font-bold tabular-nums">{standing.form.currentUnbeatenStreak}</span>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400">Best Unbeaten Run: </span>
                  <span className="font-mono font-bold tabular-nums">{standing.form.longestUnbeatenStreak}</span>
                </div>
              </div>
            </div>
          </section>

          {/* Home vs Away + Attacking/Defensive/Discipline */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <section className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Home vs Away Performance
              </h2>
              <div className="grid grid-cols-2 gap-4 text-xs">
                <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-1">
                  <div className="font-semibold text-emerald-700 dark:text-emerald-400">Home ({standing.home.matchesPlayed} MP)</div>
                  <div className="font-mono tabular-nums">W {standing.home.wins} · D {standing.home.draws} · L {standing.home.losses}</div>
                  <div className="font-mono tabular-nums">GF {standing.home.goalsFor} · GA {standing.home.goalsAgainst} · Pts {standing.home.points}</div>
                </div>
                <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-1">
                  <div className="font-semibold text-amber-700 dark:text-amber-400">Away ({standing.away.matchesPlayed} MP)</div>
                  <div className="font-mono tabular-nums">W {standing.away.wins} · D {standing.away.draws} · L {standing.away.losses}</div>
                  <div className="font-mono tabular-nums">GF {standing.away.goalsFor} · GA {standing.away.goalsAgainst} · Pts {standing.away.points}</div>
                </div>
              </div>
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={homeAwayChartData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
                    <XAxis dataKey="metric" tick={{ fontSize: 11, fill: '#64748b' }} />
                    <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0F172A',
                        borderColor: '#1E293B',
                        color: '#F8FAFC',
                        borderRadius: '8px',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="Home" fill="#047857" radius={[4, 4, 0, 0]} isAnimationActive={false} />
                    <Bar dataKey="Away" fill="#D97706" radius={[4, 4, 0, 0]} isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-5">
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Attacking, Defensive & Discipline Metrics
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                <div className="space-y-2">
                  <div className="font-semibold text-emerald-700 dark:text-emerald-400">Attacking</div>
                  <dl className="space-y-1.5 font-mono tabular-nums">
                    <div className="flex justify-between"><dt className="text-slate-500">Goals / Match</dt><dd>{standing.goalsPerGame.toFixed(2)}</dd></div>
                    <div className="flex justify-between"><dt className="text-slate-500">Shots</dt><dd>{standing.attacking.shots ?? 'Data unavailable'}</dd></div>
                    <div className="flex justify-between"><dt className="text-slate-500">On Target</dt><dd>{standing.attacking.shotsOnTarget ?? 'Data unavailable'}</dd></div>
                    <div className="flex justify-between"><dt className="text-slate-500">Conversion</dt><dd>{standing.attacking.conversionRate !== null ? `${standing.attacking.conversionRate}%` : 'Data unavailable'}</dd></div>
                    <div className="flex justify-between"><dt className="text-slate-500">Big Chances</dt><dd>{standing.attacking.bigChances ?? 'Data unavailable'}</dd></div>
                    <div className="flex justify-between"><dt className="text-slate-500">xG</dt><dd>{standing.attacking.xg ?? 'Data unavailable'}</dd></div>
                  </dl>
                </div>

                <div className="space-y-2">
                  <div className="font-semibold text-sky-700 dark:text-sky-400">Defensive</div>
                  <dl className="space-y-1.5 font-mono tabular-nums">
                    <div className="flex justify-between"><dt className="text-slate-500">GA / Match</dt><dd>{standing.goalsConcededPerGame.toFixed(2)}</dd></div>
                    <div className="flex justify-between"><dt className="text-slate-500">Clean Sheets</dt><dd>{standing.cleanSheets} ({standing.cleanSheetPercentage.toFixed(0)}%)</dd></div>
                    <div className="flex justify-between"><dt className="text-slate-500">Shots Faced</dt><dd>{standing.defensive.shotsConceded ?? 'Data unavailable'}</dd></div>
                    <div className="flex justify-between"><dt className="text-slate-500">Tackles</dt><dd>{standing.defensive.tackles ?? 'Data unavailable'}</dd></div>
                    <div className="flex justify-between"><dt className="text-slate-500">Interceptions</dt><dd>{standing.defensive.interceptions ?? 'Data unavailable'}</dd></div>
                    <div className="flex justify-between"><dt className="text-slate-500">xGA</dt><dd>{standing.defensive.xga ?? 'Data unavailable'}</dd></div>
                  </dl>
                </div>

                <div className="space-y-2">
                  <div className="font-semibold text-amber-700 dark:text-amber-400">Discipline</div>
                  <dl className="space-y-1.5 font-mono tabular-nums">
                    <div className="flex justify-between"><dt className="text-slate-500">Yellow Cards</dt><dd>{standing.discipline.yellowCards}</dd></div>
                    <div className="flex justify-between"><dt className="text-slate-500">Red Cards</dt><dd>{standing.discipline.redCards}</dd></div>
                    <div className="flex justify-between"><dt className="text-slate-500">Fouls Won</dt><dd>{standing.discipline.foulsSuffered ?? 'Data unavailable'}</dd></div>
                    <div className="flex justify-between"><dt className="text-slate-500">Fouls Comm.</dt><dd>{standing.discipline.foulsCommitted ?? 'Data unavailable'}</dd></div>
                  </dl>
                </div>
              </div>
            </section>
          </div>
        </>
      )}

      {/* Match History & Upcoming Fixtures */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Match History
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 text-xs text-slate-500">
                  <th className="py-2.5 px-4 text-left font-semibold">Date</th>
                  <th className="py-2.5 px-3 text-left font-semibold">Opponent</th>
                  <th className="py-2.5 px-3 text-left font-semibold">Venue</th>
                  <th className="py-2.5 px-3 text-center font-semibold">Score</th>
                  <th className="py-2.5 px-4 text-right font-semibold">Result</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {completed.map((m) => {
                  const isHome = m.homeTeamId === team.id;
                  const opp = teamMap.get(isHome ? m.awayTeamId : m.homeTeamId);
                  const gf = (isHome ? m.homeScore : m.awayScore) ?? 0;
                  const ga = (isHome ? m.awayScore : m.homeScore) ?? 0;
                  const res = gf > ga ? 'W' : gf === ga ? 'D' : 'L';
                  return (
                    <tr
                      key={m.id}
                      onClick={() => onNavigate(`/matches/${m.id}`)}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer"
                    >
                      <td className="py-2.5 px-4 font-mono tabular-nums text-xs text-slate-500">
                        {formatNumericDate(m.matchDate)}
                      </td>
                      <td className="py-2.5 px-3 font-medium text-slate-900 dark:text-slate-100">
                        {opp?.name ?? 'Opponent'}
                      </td>
                      <td className="py-2.5 px-3 text-xs text-slate-500">
                        {isHome ? 'Home' : 'Away'}
                      </td>
                      <td className="py-2.5 px-3 text-center font-mono tabular-nums font-semibold">
                        {m.homeScore}-{m.awayScore}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono font-bold">
                        <span
                          className={
                            res === 'W'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : res === 'D'
                                ? 'text-amber-600 dark:text-amber-400'
                                : 'text-rose-600 dark:text-rose-400'
                          }
                        >
                          {res}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        <section className="lg:col-span-4 space-y-3">
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
            Upcoming Fixtures
          </h2>
          {upcoming.length > 0 ? (
            upcoming.map((m) => {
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
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 text-sm text-slate-500">
              No upcoming scheduled fixtures.
            </div>
          )}
        </section>
      </div>

      {/* Squad Statistics */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
            Squad Contributions
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 text-xs text-slate-500">
                <th className="py-2.5 px-4 text-left font-semibold">#</th>
                <th className="py-2.5 px-3 text-left font-semibold">Player</th>
                <th className="py-2.5 px-3 text-left font-semibold">Pos</th>
                <th className="py-2.5 px-3 text-right font-semibold">Apps</th>
                <th className="py-2.5 px-3 text-right font-semibold">Mins</th>
                <th className="py-2.5 px-3 text-right font-semibold">Goals</th>
                <th className="py-2.5 px-3 text-right font-semibold">Assists</th>
                <th className="py-2.5 px-4 text-right font-semibold">YC / RC</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {players.map((p) => (
                <tr
                  key={p.player.id}
                  onClick={() => onNavigate(`/players/${p.player.id}`)}
                  className="hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer"
                >
                  <td className="py-2.5 px-4 font-mono tabular-nums text-xs text-slate-500">
                    {p.player.shirtNumber}
                  </td>
                  <td className="py-2.5 px-3 font-medium text-slate-900 dark:text-slate-100">
                    {p.player.firstName} {p.player.lastName}
                  </td>
                  <td className="py-2.5 px-3 font-mono text-xs text-slate-500">
                    {p.player.position}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums">{p.appearances}</td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums">{p.minutes}</td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400">
                    {p.goals}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums">{p.assists}</td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums text-xs">
                    {p.yellowCards} / {p.redCards}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
