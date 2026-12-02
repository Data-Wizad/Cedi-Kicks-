import type { TeamStanding } from './analytics';

export type SplitMode = 'overall' | 'home' | 'away';

export interface AnalyticalRankingsData {
  bestAttack: TeamStanding;
  bestDefence: TeamStanding;
  bestForm: TeamStanding;
  bestHome: TeamStanding;
  bestAway: TeamStanding;
  highestPpg: TeamStanding;
  mostCleanSheets: TeamStanding;
  longestUnbeaten: TeamStanding;
}

export interface StandingsReportRow {
  position: number;
  teamName: string;
  city: string;
  mp: number;
  w: number;
  d: number;
  l: number;
  gf: number;
  ga: number;
  gd: number;
  gdLabel: string;
  pts: number;
  ppg: string;
  winPct: string;
  cs: number;
  form: string;
}

export interface StandingsReportLeader {
  category: string;
  teamName: string;
  stat: string;
}

export interface StandingsReportData {
  title: string;
  subtitle: string;
  seasonLabel: string;
  splitMode: SplitMode;
  splitLabel: string;
  generatedDateLabel: string;
  filename: string;
  methodologyNote: string;
  rows: StandingsReportRow[];
  leaders: StandingsReportLeader[];
}

export function formatSplitLabel(splitMode: SplitMode): string {
  if (splitMode === 'home') return 'Home Record';
  if (splitMode === 'away') return 'Away Record';
  return 'Overall Standings';
}

export function buildStandingsPdfFilename(seasonLabel: string, splitMode: SplitMode): string {
  const cleanSeason = (seasonLabel || 'all-seasons')
    .toLowerCase()
    .replace(/^season\s+/i, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `cedi-kicks-standings-${cleanSeason || 'all'}-${splitMode}.pdf`;
}

export function buildStandingsReportData(params: {
  standings: TeamStanding[];
  analyticalRankings: AnalyticalRankingsData | null;
  splitMode: SplitMode;
  seasonLabel: string;
  generatedAt?: Date;
}): StandingsReportData {
  const { standings, analyticalRankings, splitMode, seasonLabel } = params;
  const generatedAt = params.generatedAt ?? new Date();

  const normalizedSeason = seasonLabel.trim() || 'All Seasons';
  const displaySeason =
    normalizedSeason.toLowerCase() === 'all seasons' || /^season\s+/i.test(normalizedSeason)
      ? normalizedSeason
      : `Season ${normalizedSeason}`;

  const rows: StandingsReportRow[] = standings.map((s) => {
    const bucket = splitMode === 'home' ? s.home : splitMode === 'away' ? s.away : null;
    const mp = bucket ? bucket.matchesPlayed : s.matchesPlayed;
    const w = bucket ? bucket.wins : s.wins;
    const d = bucket ? bucket.draws : s.draws;
    const l = bucket ? bucket.losses : s.losses;
    const gf = bucket ? bucket.goalsFor : s.goalsFor;
    const ga = bucket ? bucket.goalsAgainst : s.goalsAgainst;
    const gd = bucket ? bucket.goalDifference : s.goalDifference;
    const pts = bucket ? bucket.points : s.points;
    const ppg = bucket ? bucket.pointsPerGame : s.pointsPerGame;
    const winPct = bucket ? bucket.winPercentage : s.winPercentage;
    const cs = bucket ? bucket.cleanSheets : s.cleanSheets;
    const recentForm = s.form.recent
      .slice(-5)
      .map((f) => f.result)
      .join(' ');

    return {
      position: s.position,
      teamName: s.team.name,
      city: s.team.city,
      mp,
      w,
      d,
      l,
      gf,
      ga,
      gd,
      gdLabel: gd > 0 ? `+${gd}` : `${gd}`,
      pts,
      ppg: ppg.toFixed(2),
      winPct: `${winPct.toFixed(1)}%`,
      cs,
      form: recentForm || '—',
    };
  });

  const leaders: StandingsReportLeader[] = analyticalRankings
    ? [
        {
          category: 'Best Attack',
          teamName: analyticalRankings.bestAttack.team.name,
          stat: `${analyticalRankings.bestAttack.goalsFor} GF (${analyticalRankings.bestAttack.goalsPerGame.toFixed(2)}/g)`,
        },
        {
          category: 'Best Defence',
          teamName: analyticalRankings.bestDefence.team.name,
          stat: `${analyticalRankings.bestDefence.goalsAgainst} GA (${analyticalRankings.bestDefence.goalsConcededPerGame.toFixed(2)}/g)`,
        },
        {
          category: 'Best Form (Last 5)',
          teamName: analyticalRankings.bestForm.team.name,
          stat: `${analyticalRankings.bestForm.form.last5Points} / 15 pts`,
        },
        {
          category: 'Best Home Record',
          teamName: analyticalRankings.bestHome.team.name,
          stat: `${analyticalRankings.bestHome.home.points} pts (${analyticalRankings.bestHome.home.wins}W)`,
        },
        {
          category: 'Best Away Record',
          teamName: analyticalRankings.bestAway.team.name,
          stat: `${analyticalRankings.bestAway.away.points} pts (${analyticalRankings.bestAway.away.wins}W)`,
        },
        {
          category: 'Highest PPG',
          teamName: analyticalRankings.highestPpg.team.name,
          stat: `${analyticalRankings.highestPpg.pointsPerGame.toFixed(2)} PPG`,
        },
        {
          category: 'Most Clean Sheets',
          teamName: analyticalRankings.mostCleanSheets.team.name,
          stat: `${analyticalRankings.mostCleanSheets.cleanSheets} clean sheets`,
        },
        {
          category: 'Longest Unbeaten',
          teamName: analyticalRankings.longestUnbeaten.team.name,
          stat: `${analyticalRankings.longestUnbeaten.form.longestUnbeatenStreak} matches`,
        },
      ]
    : [];

  const generatedDateLabel = generatedAt.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  return {
    title: 'Official Standings & Rankings',
    subtitle: 'Cedi Kicks · Ghana Premier League Performance Tracker',
    seasonLabel: displaySeason,
    splitMode,
    splitLabel: formatSplitLabel(splitMode),
    generatedDateLabel,
    filename: buildStandingsPdfFilename(normalizedSeason, splitMode),
    methodologyNote:
      'Official league position is calculated strictly by Points, Goal Difference, and Goals Scored.',
    rows,
    leaders,
  };
}
