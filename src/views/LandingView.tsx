import React, { useEffect, useState } from 'react';
import { ArrowRight, ChevronRight } from 'lucide-react';
import type { SeasonOption } from '../components/AppShell';
import { useAuth } from '../context/AuthContext';
import { apiGet } from '../lib/api';
import type { MatchRecord, TeamRecord, TeamStanding } from '../lib/analytics';
import { TeamBadge } from '../components/TeamBadge';
import { StandingsTable } from '../components/StandingsTable';
import { FormIndicator } from '../components/FormIndicator';
import accraStadiumImg from '../assets/images/accra_sports_stadium_ghana_1796228807376.jpg';
import matchdayAtmosphereImg from '../assets/images/matchday_atmosphere_1796221319981.jpg';

interface LandingViewProps {
  seasonId: string;
  seasonName: string;
  seasons?: SeasonOption[];
  onSeasonChange?: (seasonId: string) => void;
  onNavigate: (path: string) => void;
}

export const LandingView: React.FC<LandingViewProps> = ({
  seasonId,
  seasonName,
  seasons,
  onSeasonChange,
  onNavigate,
}) => {
  const { isAuthenticated, isAdmin } = useAuth();
  const [standings, setStandings] = useState<TeamStanding[]>([]);
  const [matches, setMatches] = useState<MatchRecord[]>([]);
  const [teams, setTeams] = useState<TeamRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [pitchImgFailed, setPitchImgFailed] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([
      apiGet<{ standings: TeamStanding[] }>(`/api/standings?seasonId=${encodeURIComponent(seasonId)}`),
      apiGet<{ matches: MatchRecord[]; teams: TeamRecord[] }>(
        `/api/matches?seasonId=${encodeURIComponent(seasonId)}`,
      ),
    ])
      .then(([standingsRes, matchesRes]) => {
        if (!active) return;
        setStandings(standingsRes.standings);
        setMatches(matchesRes.matches);
        setTeams(matchesRes.teams);
      })
      .catch(() => {
        // Keep landing page functional even if initial live preview fetch fails
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [seasonId]);

  const completedMatches = matches.filter((m) => m.status === 'completed');
  const upcomingMatches = matches.filter((m) => m.status === 'scheduled');
  const totalGoals = completedMatches.reduce(
    (sum, m) => sum + (m.homeScore ?? 0) + (m.awayScore ?? 0),
    0,
  );
  const latestResult = [...completedMatches].sort(
    (a, b) => new Date(b.matchDate).getTime() - new Date(a.matchDate).getTime(),
  )[0];
  const nextFixture = [...upcomingMatches].sort(
    (a, b) => new Date(a.matchDate).getTime() - new Date(b.matchDate).getTime(),
  )[0];
  const teamMap = new Map(teams.map((t) => [t.id, t]));
  const leader = standings[0];

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col">
      {/* Top Bar Contract: strictly 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-40 h-16 bg-white/95 dark:bg-slate-950/95 backdrop-blur border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-[1200px] h-full mx-auto px-3 sm:px-6 lg:px-8 flex items-center justify-between gap-2 sm:gap-6 lg:gap-8">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0"
          >
            Cedi Kicks
          </a>

          <nav
            aria-label="Landing navigation"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300"
          >
            <a
              href="#clubs"
              onClick={(e) => {
                e.preventDefault();
                scrollToSection('clubs');
              }}
              className="hover:text-slate-900 dark:hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Clubs
            </a>
            <a
              href="#capabilities"
              onClick={(e) => {
                e.preventDefault();
                scrollToSection('capabilities');
              }}
              className="hover:text-slate-900 dark:hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Capabilities
            </a>
            <a
              href="#standings"
              onClick={(e) => {
                e.preventDefault();
                scrollToSection('standings');
              }}
              className="hover:text-slate-900 dark:hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Standings
            </a>
            <a
              href="/matches"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/matches');
              }}
              className="hover:text-slate-900 dark:hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Fixtures
            </a>
            <a
              href="/about"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/about');
              }}
              className="hover:text-slate-900 dark:hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              About
            </a>
            <a
              href={isAuthenticated ? '/profile' : '/login'}
              onClick={(e) => {
                e.preventDefault();
                onNavigate(isAuthenticated ? '/profile' : '/login');
              }}
              className="hover:text-slate-900 dark:hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              {isAuthenticated ? 'Usage Profile' : 'Sign In'}
            </a>
          </nav>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0 min-w-0">
            {seasons && seasons.length > 0 && onSeasonChange && (
              <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-2 sm:px-2.5 py-1 max-w-[126px] sm:max-w-none">
                <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider hidden sm:inline">Season:</span>
                <select
                  aria-label="Filter Season"
                  value={seasonId}
                  onChange={(e) => onSeasonChange(e.target.value)}
                  className="bg-transparent text-xs font-semibold text-slate-900 dark:text-white border-0 focus:ring-0 cursor-pointer py-0.5 pr-1 outline-hidden w-full sm:w-auto truncate"
                >
                  <option value="all" className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white">All Seasons</option>
                  {seasons.map((s) => (
                    <option key={s.id} value={String(s.id)} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white">
                      {s.name} {s.active ? '(Active)' : ''}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <button
              type="button"
              onClick={() => onNavigate('/dashboard')}
              className="px-2.5 sm:px-4 py-2 rounded-lg text-xs font-semibold bg-emerald-700 text-white hover:bg-emerald-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Open Dashboard
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Section */}
        <section className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-10 pb-10">
          <div className="relative rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-900 min-h-[420px] lg:min-h-[480px] flex items-end">
            {!heroImgFailed ? (
              <img
                src={accraStadiumImg}
                alt="Accra Sports Stadium pitch under vibrant floodlights with passionate Ghanaian fans"
                referrerPolicy="no-referrer"
                onError={() => setHeroImgFailed(true)}
                className="absolute inset-0 w-full h-full object-cover opacity-65"
              />
            ) : (
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-br from-emerald-950 via-slate-900 to-slate-950"
              />
            )}
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/75 to-slate-950/30"
            />

            <div className="relative z-10 w-full p-6 sm:p-10 lg:p-12 flex flex-col lg:flex-row lg:items-end lg:justify-between gap-8">
              <div className="max-w-2xl space-y-4">
                <p className="text-xs sm:text-sm font-medium text-amber-300 tracking-wide">
                  Ghana Premier League · Club Performance &amp; Match Intelligence
                </p>
                <h1
                  className="font-display font-bold text-white tracking-tight text-balance leading-[1.08]"
                  style={{ fontSize: 'clamp(2.25rem, 4.2vw, 3.6rem)' }}
                >
                  Every match, standing, and club split tracked in one place.
                </h1>
                <p className="text-sm sm:text-base text-slate-200 max-w-xl leading-relaxed">
                  Follow Asante Kotoko, Hearts of Oak, Medeama SC, Aduana Stars, and Bibiani Gold
                  Stars with live league tables, form streaks, home-and-away splits, and player
                  leaderboards computed directly from PostgreSQL match records.
                </p>

                <div className="pt-2 flex flex-wrap items-center gap-5">
                  <button
                    type="button"
                    onClick={() => onNavigate('/dashboard')}
                    className="px-5 py-2.5 rounded-lg text-sm font-semibold bg-emerald-600 text-white hover:bg-emerald-500 transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>Explore Live Dashboard</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => scrollToSection('clubs')}
                    className="text-sm font-medium text-slate-200 hover:text-white underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Inspect Tracked Clubs
                  </button>
                </div>
              </div>

              {leader && (
                <button
                  type="button"
                  onClick={() => onNavigate(`/teams/${leader.team.slug}`)}
                  className="text-left bg-slate-950/80 backdrop-blur border border-white/15 rounded-xl p-4 sm:p-5 flex items-center gap-4 hover:border-amber-400/60 transition-colors shrink-0 cursor-pointer"
                >
                  <TeamBadge team={leader.team} size="lg" />
                  <div className="space-y-1">
                    <div className="text-xs text-amber-300 font-medium">
                      Current Table Leader · {seasonName ? `Season ${seasonName}` : 'All Seasons'}
                    </div>
                    <div className="font-display text-lg font-bold text-white">
                      {leader.team.name}
                    </div>
                    <div className="text-xs font-mono tabular-nums text-slate-300">
                      {leader.points} pts · {leader.wins}W {leader.draws}D {leader.losses}L · GD{' '}
                      {leader.goalDifference > 0
                        ? `+${leader.goalDifference}`
                        : leader.goalDifference}
                    </div>
                  </div>
                </button>
              )}
            </div>
          </div>

          {/* 4-column quantified proof strip below hero */}
          <div className="mt-4 grid grid-cols-2 lg:grid-cols-4 gap-px bg-gradient-to-r from-emerald-500/30 via-amber-500/30 to-blue-500/30 border border-emerald-500/20 dark:border-emerald-500/30 rounded-xl overflow-hidden shadow-lg stadium-glow">
            <div className="bg-white/95 dark:bg-slate-900/95 p-4 sm:p-5 backdrop-blur">
              <div className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">Tracked GPL Clubs</div>
              <div className="mt-1 font-display text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                {standings.length || 5}
              </div>
              <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Expandable club registry
              </div>
            </div>
            <div className="bg-white/95 dark:bg-slate-900/95 p-4 sm:p-5 backdrop-blur">
              <div className="text-xs font-semibold text-amber-600 dark:text-amber-400">Completed Fixtures</div>
              <div className="mt-1 font-display text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                {loading ? '—' : completedMatches.length}
              </div>
              <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {seasonName ? `Season ${seasonName}` : 'Across tracked seasons'}
              </div>
            </div>
            <div className="bg-white/95 dark:bg-slate-900/95 p-4 sm:p-5 backdrop-blur">
              <div className="text-xs font-semibold text-blue-600 dark:text-blue-400">Goals Recorded</div>
              <div className="mt-1 font-display text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                {loading ? '—' : totalGoals}
              </div>
              <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {completedMatches.length > 0
                  ? `${(totalGoals / completedMatches.length).toFixed(2)} goals per match`
                  : 'Derived from match logs'}
              </div>
            </div>
            <div className="bg-white/95 dark:bg-slate-900/95 p-4 sm:p-5 backdrop-blur">
              <div className="text-xs font-semibold text-violet-600 dark:text-violet-400">Upcoming Schedule</div>
              <div className="mt-1 font-display text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                {loading ? '—' : upcomingMatches.length}
              </div>
              <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {nextFixture
                  ? `Next: ${teamMap.get(nextFixture.homeTeamId)?.shortName ?? 'Home'} vs ${teamMap.get(nextFixture.awayTeamId)?.shortName ?? 'Away'}`
                  : 'Fixtures synchronized'}
              </div>
            </div>
          </div>
        </section>

        {/* Tracked Clubs Official Logo Showcase */}
        <section
          id="clubs"
          className="scroll-mt-20 max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-12 border-t border-slate-200 dark:border-slate-800"
        >
          <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
            <div className="max-w-xl">
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white text-balance">
                Tracked Ghana Premier League Clubs
              </h2>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Select any club crest to inspect full squad contributions, venue records, and
                matchweek-by-matchweek form.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('/teams')}
              className="text-sm font-semibold text-emerald-700 dark:text-emerald-400 hover:underline underline-offset-4 inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Directory &amp; profiles</span>
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {standings.map((row) => (
              <button
                key={row.team.id}
                type="button"
                onClick={() => onNavigate(`/teams/${row.team.slug}`)}
                className="group text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-emerald-600 dark:hover:border-emerald-500 rounded-xl p-5 flex flex-col justify-between gap-5 transition-colors cursor-pointer"
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-3">
                    <TeamBadge team={row.team} size="lg" />
                    <span className="font-mono text-xs font-semibold tabular-nums text-slate-500 dark:text-slate-400">
                      Pos #{row.position}
                    </span>
                  </div>

                  <div>
                    <h3 className="font-display text-base font-bold text-slate-900 dark:text-white group-hover:text-emerald-700 dark:group-hover:text-emerald-400 transition-colors">
                      {row.team.name}
                    </h3>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      {row.team.city} · Est. {row.team.foundedYear}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 truncate">
                      {row.team.stadium}
                    </p>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
                  <div className="flex items-baseline justify-between font-mono text-xs tabular-nums">
                    <span className="font-bold text-slate-900 dark:text-white">
                      {row.points} pts
                    </span>
                    <span className="text-slate-500 dark:text-slate-400">
                      {row.wins}W-{row.draws}D-{row.losses}L
                    </span>
                  </div>
                  <FormIndicator entries={row.form.recent} limit={5} />
                </div>
              </button>
            ))}
          </div>
        </section>

        {/* Asymmetric Editorial Capabilities Bento Grid */}
        <section
          id="capabilities"
          className="scroll-mt-20 max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-12 border-t border-slate-200 dark:border-slate-800"
        >
          <div className="max-w-2xl mb-8">
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white text-balance">
              Built for tactical and statistical clarity across every matchweek.
            </h2>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Every metric on Cedi Kicks is computed dynamically from stored fixtures, match events,
              and player appearances rather than static summaries.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-stretch">
            {/* Marquee Card 01 (col-span-2) */}
            <article className="lg:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden grid grid-cols-1 md:grid-cols-5 items-stretch">
              <div className="md:col-span-3 p-6 sm:p-8 flex flex-col justify-between gap-6">
                <div className="space-y-3">
                  <div className="text-xs font-mono text-emerald-700 dark:text-emerald-400">
                    01. Standings &amp; Venue Splits
                  </div>
                  <h3 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                    Sortable League Table, Home Fortress vs Road Form
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                    Rank clubs by points, points per game, goal difference, win rate, or clean
                    sheets. Inspect separate home and away records to see which teams dominate
                    in Kumasi, Accra, Tarkwa, Dormaa Ahenkro, or Bibiani.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-4 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => onNavigate('/standings')}
                    className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    View Standings Table →
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('/matches')}
                    className="text-xs font-medium text-slate-600 dark:text-slate-300 hover:underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Browse Match Results →
                  </button>
                </div>
              </div>

              <div className="md:col-span-2 relative min-h-[200px] bg-slate-900">
                {!pitchImgFailed ? (
                  <img
                    src={matchdayAtmosphereImg}
                    alt="Matchday football on Ghana Premier League turf"
                    referrerPolicy="no-referrer"
                    onError={() => setPitchImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div
                    aria-hidden="true"
                    className="w-full h-full bg-gradient-to-br from-emerald-900 to-slate-950"
                  />
                )}
              </div>
            </article>

            {/* Card 02 (col-span-1) */}
            <article className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-8 flex flex-col justify-between gap-6">
              <div className="space-y-3">
                <div className="text-xs font-mono text-emerald-700 dark:text-emerald-400">
                  02. Form &amp; Position Trends
                </div>
                <h3 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                  Matchweek Rank &amp; Streak Tracking
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  Switch between Last 5, Last 10, and Last 15 windows, track unbeaten runs, and
                  follow matchweek-by-matchweek rank movements across the season.
                </p>
              </div>
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => onNavigate('/analytics')}
                  className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Open Trend Analytics →
                </button>
              </div>
            </article>

            {/* Card 03 (col-span-1) */}
            <article className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-8 flex flex-col justify-between gap-6">
              <div className="space-y-3">
                <div className="text-xs font-mono text-emerald-700 dark:text-emerald-400">
                  03. Head-to-Head &amp; Squads
                </div>
                <h3 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                  Club Comparison &amp; Player Impact
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  Compare any two clubs side by side with multi-axis radar charts, historical derby
                  meetings, top scorers, assist leaders, and goalkeeper clean sheets.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-4 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => onNavigate('/comparison')}
                  className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Compare Clubs →
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('/players')}
                  className="text-xs font-medium text-slate-600 dark:text-slate-300 hover:underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Player Stats →
                </button>
              </div>
            </article>

            {/* Card 04 (col-span-2) */}
            <article className="lg:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-8 flex flex-col justify-between gap-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
                <div className="space-y-3">
                  <div className="text-xs font-mono text-emerald-700 dark:text-emerald-400">
                    04. Configurable Registry &amp; Admin Controls
                  </div>
                  <h3 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                    Add New Teams, Fixtures, and Verified CSV Imports
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                    Clubs are stored in PostgreSQL rather than hardcoded. Authorized administrators
                    can add or deactivate Ghana Premier League clubs, upload official logos, log
                    match events, and import validated CSV match sheets with full audit trails.
                  </p>
                </div>

                <div className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg p-4 space-y-2.5 text-xs">
                  <div className="flex items-center justify-between text-slate-600 dark:text-slate-300">
                    <span>Storage Engine</span>
                    <span className="font-mono font-semibold text-slate-900 dark:text-white">
                      PostgreSQL + Drizzle ORM
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-slate-600 dark:text-slate-300">
                    <span>Admin Access</span>
                    <span className="font-mono font-semibold text-slate-900 dark:text-white">
                      Firebase Auth RBAC
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-slate-600 dark:text-slate-300">
                    <span>Exports &amp; Feeds</span>
                    <span className="font-mono font-semibold text-slate-900 dark:text-white">
                      CSV / JSON / API Sync
                    </span>
                  </div>
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => onNavigate('/admin')}
                  className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Go to Admin Portal →
                </button>
              </div>
            </article>
          </div>
        </section>

        {/* Live Proof Section: Standings & Latest Matchday */}
        <section
          id="standings"
          className="scroll-mt-20 max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-12 border-t border-slate-200 dark:border-slate-800 space-y-6"
        >
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white text-balance">
                Live League Standings Preview
              </h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                Click any column header to sort or select a club to open its profile.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('/dashboard')}
              className="px-4 py-2 rounded-lg text-xs font-semibold bg-emerald-700 text-white hover:bg-emerald-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Launch Full Dashboard
            </button>
          </div>

          {standings.length > 0 && (
            <StandingsTable
              standings={standings}
              onSelectTeam={(slug) => onNavigate(`/teams/${slug}`)}
              onSelectMatch={(id) => onNavigate(`/matches/${id}`)}
            />
          )}

          {(latestResult || nextFixture) && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
              {latestResult && (
                <button
                  type="button"
                  onClick={() => onNavigate(`/matches/${latestResult.id}`)}
                  className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-emerald-600 rounded-xl p-5 flex items-center justify-between gap-4 transition-colors cursor-pointer"
                >
                  <div className="space-y-1">
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      Latest Completed Result · Matchweek {latestResult.matchweek}
                    </div>
                    <div className="font-display text-base font-bold text-slate-900 dark:text-white">
                      {teamMap.get(latestResult.homeTeamId)?.shortName ?? 'Home'}{' '}
                      <span className="font-mono tabular-nums mx-1.5">
                        {latestResult.homeScore} – {latestResult.awayScore}
                      </span>{' '}
                      {teamMap.get(latestResult.awayTeamId)?.shortName ?? 'Away'}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {latestResult.venue} ·{' '}
                      {new Date(latestResult.matchDate).toLocaleDateString('en-GB', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {teamMap.get(latestResult.homeTeamId) && (
                      <TeamBadge team={teamMap.get(latestResult.homeTeamId)!} size="sm" />
                    )}
                    {teamMap.get(latestResult.awayTeamId) && (
                      <TeamBadge team={teamMap.get(latestResult.awayTeamId)!} size="sm" />
                    )}
                  </div>
                </button>
              )}

              {nextFixture && (
                <button
                  type="button"
                  onClick={() => onNavigate(`/matches/${nextFixture.id}`)}
                  className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-amber-500 rounded-xl p-5 flex items-center justify-between gap-4 transition-colors cursor-pointer"
                >
                  <div className="space-y-1">
                    <div className="text-xs text-amber-700 dark:text-amber-400 font-medium">
                      Upcoming Fixture · Matchweek {nextFixture.matchweek}
                    </div>
                    <div className="font-display text-base font-bold text-slate-900 dark:text-white">
                      {teamMap.get(nextFixture.homeTeamId)?.shortName ?? 'Home'} vs{' '}
                      {teamMap.get(nextFixture.awayTeamId)?.shortName ?? 'Away'}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {nextFixture.venue} ·{' '}
                      {new Date(nextFixture.matchDate).toLocaleDateString('en-GB', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {teamMap.get(nextFixture.homeTeamId) && (
                      <TeamBadge team={teamMap.get(nextFixture.homeTeamId)!} size="sm" />
                    )}
                    {teamMap.get(nextFixture.awayTeamId) && (
                      <TeamBadge team={teamMap.get(nextFixture.awayTeamId)!} size="sm" />
                    )}
                  </div>
                </button>
              )}
            </div>
          )}
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 text-xs text-slate-500 dark:text-slate-400">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
            <div className="space-y-1">
              <div className="font-display text-sm font-bold text-slate-900 dark:text-white">
                Cedi Kicks
              </div>
              <p>Ghana Premier League Club Performance &amp; Match Intelligence Platform</p>
            </div>

            <nav aria-label="Footer navigation" className="flex flex-wrap items-center gap-5">
              {[
                ['Dashboard', '/dashboard'],
                ['Teams', '/teams'],
                ['Standings', '/standings'],
                ['Matches', '/matches'],
                ['Players', '/players'],
                ['Comparison', '/comparison'],
                ['Analytics', '/analytics'],
                [isAuthenticated ? 'Usage Profile' : 'Sign In', isAuthenticated ? '/profile' : '/login'],
                ...(isAdmin ? [['Admin Portal', '/admin']] : []),
                ['About', '/about'],
              ].map(([label, href]) => (
                <a
                  key={href}
                  href={href}
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate(href);
                  }}
                  className="hover:text-slate-900 dark:hover:text-white hover:underline underline-offset-4 whitespace-nowrap shrink-0"
                >
                  {label}
                </a>
              ))}
            </nav>
          </div>

          <div className="pt-4 border-t border-slate-100 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
            <p>
              &copy; 2026{' '}
              <a
                href="https://github.com/Data-Wizad"
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-slate-700 dark:text-slate-300 hover:text-emerald-700 dark:hover:text-emerald-400 hover:underline underline-offset-2"
              >
                Data-Wizad
              </a>
              . All rights reserved.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
};
