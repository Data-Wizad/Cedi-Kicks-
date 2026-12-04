import React, { useEffect, useState } from 'react';
import { ArrowLeft, Calendar, MapPin, UserCheck, Users } from 'lucide-react';
import { apiGet, formatKickoffTime, formatShortDate } from '../lib/api';
import type { MatchRecord, PlayerMatchStatRecord, PlayerRecord, TeamRecord } from '../lib/analytics';
import { TeamBadge } from '../components/TeamBadge';
import { ErrorMessage, LoadingSkeleton } from '../components/FeedbackStates';
import matchdayAtmosphereImg from '../assets/images/matchday_atmosphere_1796221319981.jpg';

interface MatchEventRecord {
  id: number;
  teamId: number;
  playerId: number | null;
  assistPlayerId: number | null;
  minute: number;
  eventType: string;
  detail: string | null;
}

interface MatchDetailPrediction {
  expectedHomeGoals: number;
  expectedAwayGoals: number;
  predictedScoreline: { homeGoals: number; awayGoals: number; probability: number };
  homeWinProb: number;
  drawProb: number;
  awayWinProb: number;
  over25Prob: number;
  bttsProb: number;
}

interface MatchDetailResponse {
  match: MatchRecord;
  events: MatchEventRecord[];
  playerStats: PlayerMatchStatRecord[];
  teams: TeamRecord[];
  players: PlayerRecord[];
  competitions: Array<{ id: number; name: string }>;
  prediction?: MatchDetailPrediction | null;
}

interface MatchDetailViewProps {
  matchId: string;
  onNavigate: (path: string) => void;
}

export const MatchDetailView: React.FC<MatchDetailViewProps> = ({ matchId, onNavigate }) => {
  const [data, setData] = useState<MatchDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [imgFailed, setImgFailed] = useState(false);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiGet<MatchDetailResponse>(`/api/matches/${encodeURIComponent(matchId)}`);
      setData(res);
    } catch (err: any) {
      setError(err.message || 'Unable to load match details.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [matchId]);

  if (loading && !data) return <LoadingSkeleton />;
  if (error || !data) return <ErrorMessage message={error || 'Match not found.'} onRetry={load} />;

  const { match, events, playerStats, teams, players, competitions, prediction } = data;
  const teamMap = new Map(teams.map((t) => [t.id, t]));
  const playerMap = new Map(players.map((p) => [p.id, p]));
  const home = teamMap.get(match.homeTeamId);
  const away = teamMap.get(match.awayTeamId);
  const comp = competitions.find((c) => c.id === match.competitionId)?.name ?? 'Ghana Premier League';

  const homePlayerStats = playerStats.filter((s) => playerMap.get(s.playerId)?.teamId === match.homeTeamId);
  const awayPlayerStats = playerStats.filter((s) => playerMap.get(s.playerId)?.teamId === match.awayTeamId);

  const statRows: Array<{ label: string; homeVal: string | number; awayVal: string | number }> = [
    { label: 'Possession', homeVal: match.homePossession != null ? `${match.homePossession}%` : '—', awayVal: match.homePossession != null ? `${100 - match.homePossession}%` : '—' },
    { label: 'Total Shots', homeVal: match.homeShots ?? '—', awayVal: match.awayShots ?? '—' },
    { label: 'Shots on Target', homeVal: match.homeShotsOnTarget ?? '—', awayVal: match.awayShotsOnTarget ?? '—' },
    { label: 'Big Chances', homeVal: match.homeBigChances ?? '—', awayVal: match.awayBigChances ?? '—' },
    { label: 'Expected Goals (xG)', homeVal: match.homeXg ?? '—', awayVal: match.awayXg ?? '—' },
    { label: 'Tackles', homeVal: match.homeTackles ?? '—', awayVal: match.awayTackles ?? '—' },
    { label: 'Clearances', homeVal: match.homeClearances ?? '—', awayVal: match.awayClearances ?? '—' },
    { label: 'Fouls Committed', homeVal: match.homeFouls ?? '—', awayVal: match.awayFouls ?? '—' },
    { label: 'Yellow Cards', homeVal: match.homeYellowCards, awayVal: match.awayYellowCards },
    { label: 'Red Cards', homeVal: match.homeRedCards, awayVal: match.awayRedCards },
  ];

  return (
    <div className="space-y-6">
      <button
        type="button"
        onClick={() => onNavigate('/matches')}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
      >
        <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
        Back to Matches
      </button>

      {/* Scoreboard Banner */}
      <section className="relative rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-900 p-6 sm:p-8 text-white">
        {!imgFailed ? (
          <img
            src={matchdayAtmosphereImg}
            alt="Matchday pitch atmosphere"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="absolute inset-0 w-full h-full object-cover opacity-35"
          />
        ) : null}
        <div className="relative z-10 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300">
            <span>{comp} · Matchweek {match.matchweek}</span>
            <span className="font-mono tabular-nums">
              {formatShortDate(match.matchDate)} · {formatKickoffTime(match.matchDate)}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] items-center gap-6 text-center">
            {home && (
              <button
                type="button"
                onClick={() => onNavigate(`/teams/${home.slug}`)}
                className="flex flex-col items-center gap-2 hover:opacity-90 cursor-pointer"
              >
                <TeamBadge team={home} size="lg" />
                <span className="font-display text-lg font-bold">{home.name}</span>
              </button>
            )}

            <div className="px-6 py-3 rounded-xl bg-slate-950/75 border border-white/15">
              <div className="font-display text-3xl sm:text-4xl font-bold font-mono tabular-nums">
                {match.status === 'completed'
                  ? `${match.homeScore} - ${match.awayScore}`
                  : 'VS'}
              </div>
              <div className="text-[11px] text-slate-300 uppercase tracking-wider mt-1">
                {match.status === 'completed' ? 'Full Time' : 'Scheduled'}
              </div>
            </div>

            {away && (
              <button
                type="button"
                onClick={() => onNavigate(`/teams/${away.slug}`)}
                className="flex flex-col items-center gap-2 hover:opacity-90 cursor-pointer"
              >
                <TeamBadge team={away} size="lg" />
                <span className="font-display text-lg font-bold">{away.name}</span>
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-slate-300 pt-2 border-t border-white/15">
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
              {match.venue}
            </span>
            {match.referee && (
              <span className="inline-flex items-center gap-1.5">
                <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                Referee: {match.referee}
              </span>
            )}
            {match.attendance && (
              <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                <Users className="w-3.5 h-3.5" aria-hidden="true" />
                Attendance: {match.attendance.toLocaleString()}
              </span>
            )}
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
              Source: {match.source}
            </span>
          </div>
        </div>
      </section>

      {match.status === 'scheduled' && prediction && (
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
              ML Scoreline Forecast · Dixon-Coles Poisson + Elo Model
            </div>
            <div className="font-display text-lg font-bold text-slate-900 dark:text-white font-mono tabular-nums">
              Predicted Score: {prediction.predictedScoreline.homeGoals} - {prediction.predictedScoreline.awayGoals}{' '}
              <span className="text-sm font-normal text-slate-500">
                ({prediction.predictedScoreline.probability.toFixed(1)}% likely · xG {prediction.expectedHomeGoals.toFixed(2)} vs {prediction.expectedAwayGoals.toFixed(2)})
              </span>
            </div>
            <div className="text-xs text-slate-600 dark:text-slate-400 font-mono tabular-nums">
              Win {home?.abbreviation}: {prediction.homeWinProb}% · Draw: {prediction.drawProb}% · Win {away?.abbreviation}: {prediction.awayWinProb}% · Over 2.5: {prediction.over25Prob.toFixed(0)}%
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('/predictions')}
            className="px-4 py-2 rounded-lg text-xs font-semibold bg-emerald-700 text-white hover:bg-emerald-800 transition-colors cursor-pointer whitespace-nowrap shrink-0 self-start md:self-auto"
          >
            Inspect Scoreline Matrix →
          </button>
        </section>
      )}

      {/* Match Events & Team Comparison */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
            Match Timeline
          </h2>
          {events.length === 0 ? (
            <p className="text-sm text-slate-500">
              {match.status === 'completed'
                ? 'No minute-by-minute events recorded for this match.'
                : 'Timeline events will appear once the match is played.'}
            </p>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {events.map((ev) => {
                const p = ev.playerId ? playerMap.get(ev.playerId) : null;
                const assist = ev.assistPlayerId ? playerMap.get(ev.assistPlayerId) : null;
                const t = teamMap.get(ev.teamId);
                const label =
                  ev.eventType === 'goal'
                    ? 'Goal'
                    : ev.eventType === 'yellow_card'
                      ? 'Yellow Card'
                      : ev.eventType === 'red_card'
                        ? 'Red Card'
                        : ev.eventType;
                return (
                  <li key={ev.id} className="py-2.5 flex items-center justify-between gap-3 text-sm">
                    <div className="flex items-center gap-3">
                      <span className="font-mono tabular-nums text-xs font-bold w-8 text-slate-500">
                        {ev.minute}'
                      </span>
                      <div>
                        <div className="font-medium text-slate-900 dark:text-slate-100">
                          {p ? `${p.firstName} ${p.lastName}` : t?.shortName} ·{' '}
                          <span
                            className={
                              ev.eventType === 'goal'
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : ev.eventType === 'red_card'
                                  ? 'text-rose-600 dark:text-rose-400'
                                  : 'text-amber-600 dark:text-amber-400'
                            }
                          >
                            {label}
                          </span>
                        </div>
                        {assist && (
                          <div className="text-xs text-slate-500">
                            Assist: {assist.firstName} {assist.lastName}
                          </div>
                        )}
                      </div>
                    </div>
                    <span className="text-xs font-mono text-slate-400">{t?.abbreviation}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
            Team Match Statistics
          </h2>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
            {statRows.map((r) => (
              <div key={r.label} className="py-2.5 grid grid-cols-3 items-center">
                <div className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                  {r.homeVal}
                </div>
                <div className="text-center text-xs text-slate-500 dark:text-slate-400">
                  {r.label}
                </div>
                <div className="text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                  {r.awayVal}
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Lineups & Player Match Stats */}
      {(homePlayerStats.length > 0 || awayPlayerStats.length > 0) && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {[
            { team: home, stats: homePlayerStats },
            { team: away, stats: awayPlayerStats },
          ].map(
            (side, idx) =>
              side.team && (
                <section
                  key={idx}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden"
                >
                  <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2.5">
                    <TeamBadge team={side.team} size="xs" />
                    <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                      {side.team.name} Lineup & Stats
                    </h3>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 text-slate-500">
                          <th className="py-2 px-3 text-left font-semibold">Player</th>
                          <th className="py-2 px-2 text-right font-semibold">Min</th>
                          <th className="py-2 px-2 text-right font-semibold">G</th>
                          <th className="py-2 px-2 text-right font-semibold">A</th>
                          <th className="py-2 px-2 text-right font-semibold">Sh</th>
                          <th className="py-2 px-3 text-right font-semibold">Sv</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {side.stats.map((st) => {
                          const p = playerMap.get(st.playerId);
                          return (
                            <tr
                              key={st.playerId}
                              onClick={() => onNavigate(`/players/${st.playerId}`)}
                              className="hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer"
                            >
                              <td className="py-2 px-3 font-medium text-slate-900 dark:text-slate-100">
                                {p ? `#${p.shirtNumber} ${p.firstName} ${p.lastName}` : `Player #${st.playerId}`}
                              </td>
                              <td className="py-2 px-2 text-right font-mono tabular-nums">{st.minutes}'</td>
                              <td className="py-2 px-2 text-right font-mono tabular-nums font-bold">{st.goals}</td>
                              <td className="py-2 px-2 text-right font-mono tabular-nums">{st.assists}</td>
                              <td className="py-2 px-2 text-right font-mono tabular-nums">{st.shots}</td>
                              <td className="py-2 px-3 text-right font-mono tabular-nums">{st.saves}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </section>
              )
          )}
        </div>
      )}
    </div>
  );
};
