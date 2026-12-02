export type MatchStatus = 'scheduled' | 'completed' | 'postponed';
export type FormOutcome = 'W' | 'D' | 'L';

export interface TeamRecord {
  id: number;
  name: string;
  slug: string;
  shortName: string;
  abbreviation: string;
  logoUrl: string;
  stadium: string;
  city: string;
  foundedYear: number;
  primaryColor: string;
  secondaryColor: string;
  description: string;
  active: boolean;
}

export interface MatchRecord {
  id: number;
  seasonId: number;
  competitionId: number;
  matchweek: number;
  homeTeamId: number;
  awayTeamId: number;
  matchDate: string | Date;
  venue: string;
  referee?: string | null;
  homeScore: number | null;
  awayScore: number | null;
  homeShots?: number | null;
  awayShots?: number | null;
  homeShotsOnTarget?: number | null;
  awayShotsOnTarget?: number | null;
  homePossession?: number | null;
  homeYellowCards: number;
  awayYellowCards: number;
  homeRedCards: number;
  awayRedCards: number;
  homeFouls?: number | null;
  awayFouls?: number | null;
  homeTackles?: number | null;
  awayTackles?: number | null;
  homeInterceptions?: number | null;
  awayInterceptions?: number | null;
  homeClearances?: number | null;
  awayClearances?: number | null;
  homeBigChances?: number | null;
  awayBigChances?: number | null;
  homeXg?: string | number | null;
  awayXg?: string | number | null;
  status: string;
  attendance?: number | null;
  source?: string;
  lastSyncedAt?: string | Date;
  syncStatus?: string;
}

export interface PlayerRecord {
  id: number;
  teamId: number;
  firstName: string;
  lastName: string;
  position: string; // GK | DEF | MID | FWD
  shirtNumber: number;
  nationality: string;
  dateOfBirth: string;
  active: boolean;
}

export interface PlayerMatchStatRecord {
  id?: number;
  matchId: number;
  playerId: number;
  started: boolean;
  minutes: number;
  goals: number;
  assists: number;
  shots: number;
  shotsOnTarget: number;
  yellowCards: number;
  redCards: number;
  saves: number;
  penaltiesSaved: number;
  goalsConceded: number;
}

export interface SplitRecord {
  matchesPlayed: number;
  wins: number;
  draws: number;
  losses: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDifference: number;
  points: number;
  pointsPerGame: number;
  winPercentage: number;
  cleanSheets: number;
}

export interface FormEntry {
  matchId: number;
  matchweek: number;
  date: string;
  opponentId: number;
  opponentName: string;
  opponentShortName: string;
  opponentAbbr: string;
  venue: 'Home' | 'Away';
  goalsFor: number;
  goalsAgainst: number;
  score: string;
  result: FormOutcome;
}

export interface FormAnalysis {
  recent: FormEntry[];
  last5Points: number;
  last10Points: number;
  formPercentage: number;
  currentWinningStreak: number;
  currentUnbeatenStreak: number;
  currentLosingStreak: number;
  longestUnbeatenStreak: number;
}

export interface TeamStanding {
  position: number;
  team: TeamRecord;
  matchesPlayed: number;
  wins: number;
  draws: number;
  losses: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDifference: number;
  points: number;
  pointsPerGame: number;
  winPercentage: number;
  unbeatenPercentage: number;
  cleanSheets: number;
  cleanSheetPercentage: number;
  goalsPerGame: number;
  goalsConcededPerGame: number;
  home: SplitRecord;
  away: SplitRecord;
  attacking: {
    shots: number | null;
    shotsOnTarget: number | null;
    conversionRate: number | null;
    bigChances: number | null;
    xg: number | null;
  };
  defensive: {
    shotsConceded: number | null;
    tackles: number | null;
    interceptions: number | null;
    clearances: number | null;
    xga: number | null;
  };
  discipline: {
    yellowCards: number;
    redCards: number;
    foulsCommitted: number | null;
    foulsSuffered: number | null;
  };
  form: FormAnalysis;
}

export interface MatchweekPoint {
  matchweek: number;
  date: string;
  position: number;
  points: number;
  cumulativeGf: number;
  cumulativeGa: number;
  goalDifference: number;
  ppg: number;
  goalsInMatch: number;
  concededInMatch: number;
  result: FormOutcome;
  opponentAbbr: string;
}

export interface HeadToHeadSummary {
  team1: TeamRecord;
  team2: TeamRecord;
  totalMeetings: number;
  team1Wins: number;
  draws: number;
  team2Wins: number;
  team1Goals: number;
  team2Goals: number;
  biggestTeam1Win: { matchId: number; score: string; date: string; margin: number } | null;
  biggestTeam2Win: { matchId: number; score: string; date: string; margin: number } | null;
  highestScoringMatch: { matchId: number; score: string; date: string; totalGoals: number } | null;
  recentMeetings: Array<{
    matchId: number;
    date: string;
    matchweek: number;
    venue: string;
    homeTeamId: number;
    awayTeamId: number;
    homeScore: number;
    awayScore: number;
  }>;
}

export interface PlayerAggregate {
  player: PlayerRecord;
  team: TeamRecord | null;
  appearances: number;
  starts: number;
  minutes: number;
  goals: number;
  assists: number;
  goalContributions: number;
  shots: number;
  shotsOnTarget: number;
  yellowCards: number;
  redCards: number;
  saves: number;
  penaltiesSaved: number;
  goalsConceded: number;
  cleanSheets: number;
  savePercentage: number | null;
  goalsConcededPer90: number | null;
}

export interface AnalyticalInsight {
  id: string;
  category: 'form' | 'attack' | 'defence' | 'home_away' | 'discipline';
  title: string;
  statement: string;
  teamId?: number;
}

export function round2(val: number): number {
  return Math.round(val * 100) / 100;
}

function emptySplit(): SplitRecord {
  return {
    matchesPlayed: 0,
    wins: 0,
    draws: 0,
    losses: 0,
    goalsFor: 0,
    goalsAgainst: 0,
    goalDifference: 0,
    points: 0,
    pointsPerGame: 0,
    winPercentage: 0,
    cleanSheets: 0,
  };
}

function finalizeSplit(s: SplitRecord): SplitRecord {
  s.goalDifference = s.goalsFor - s.goalsAgainst;
  s.points = s.wins * 3 + s.draws;
  s.pointsPerGame = s.matchesPlayed > 0 ? round2(s.points / s.matchesPlayed) : 0;
  s.winPercentage = s.matchesPlayed > 0 ? round2((s.wins / s.matchesPlayed) * 100) : 0;
  return s;
}

function toIsoDate(d: string | Date): string {
  const dt = typeof d === 'string' ? new Date(d) : d;
  return Number.isNaN(dt.getTime()) ? String(d) : dt.toISOString();
}

export function isCompletedMatch(m: MatchRecord): boolean {
  return (
    m.status === 'completed' &&
    m.homeScore !== null &&
    m.awayScore !== null &&
    m.homeScore >= 0 &&
    m.awayScore >= 0
  );
}

export function calculateFormAnalysis(
  teamId: number,
  completedMatches: MatchRecord[],
  teamMap: Map<number, TeamRecord>,
  limit = 15
): FormAnalysis {
  const teamMatches = completedMatches
    .filter((m) => m.homeTeamId === teamId || m.awayTeamId === teamId)
    .sort((a, b) => new Date(a.matchDate).getTime() - new Date(b.matchDate).getTime());

  const entries: FormEntry[] = teamMatches.map((m) => {
    const isHome = m.homeTeamId === teamId;
    const gf = (isHome ? m.homeScore : m.awayScore) ?? 0;
    const ga = (isHome ? m.awayScore : m.homeScore) ?? 0;
    const oppId = isHome ? m.awayTeamId : m.homeTeamId;
    const opp = teamMap.get(oppId);
    const result: FormOutcome = gf > ga ? 'W' : gf === ga ? 'D' : 'L';
    return {
      matchId: m.id,
      matchweek: m.matchweek,
      date: toIsoDate(m.matchDate),
      opponentId: oppId,
      opponentName: opp?.name ?? `Team #${oppId}`,
      opponentShortName: opp?.shortName ?? `#${oppId}`,
      opponentAbbr: opp?.abbreviation ?? 'TBD',
      venue: isHome ? 'Home' : 'Away',
      goalsFor: gf,
      goalsAgainst: ga,
      score: `${gf}-${ga}`,
      result,
    };
  });

  // Streaks computed chronologically
  let currentWinningStreak = 0;
  let currentUnbeatenStreak = 0;
  let currentLosingStreak = 0;
  let longestUnbeatenStreak = 0;
  let runningUnbeaten = 0;

  for (const e of entries) {
    if (e.result === 'W' || e.result === 'D') {
      runningUnbeaten += 1;
      if (runningUnbeaten > longestUnbeatenStreak) {
        longestUnbeatenStreak = runningUnbeaten;
      }
    } else {
      runningUnbeaten = 0;
    }
  }

  for (let i = entries.length - 1; i >= 0; i--) {
    if (entries[i].result === 'W') currentWinningStreak += 1;
    else break;
  }
  for (let i = entries.length - 1; i >= 0; i--) {
    if (entries[i].result === 'W' || entries[i].result === 'D') currentUnbeatenStreak += 1;
    else break;
  }
  for (let i = entries.length - 1; i >= 0; i--) {
    if (entries[i].result === 'L') currentLosingStreak += 1;
    else break;
  }

  const recent = entries.slice(-limit);
  const last5 = entries.slice(-5);
  const last10 = entries.slice(-10);

  const scoreFn = (arr: FormEntry[]) =>
    arr.reduce((sum, e) => sum + (e.result === 'W' ? 3 : e.result === 'D' ? 1 : 0), 0);

  const last5Points = scoreFn(last5);
  const last10Points = scoreFn(last10);
  const formPercentage = last5.length > 0 ? round2((last5Points / (last5.length * 3)) * 100) : 0;

  return {
    recent,
    last5Points,
    last10Points,
    formPercentage,
    currentWinningStreak,
    currentUnbeatenStreak,
    currentLosingStreak,
    longestUnbeatenStreak,
  };
}

export function calculateStandings(
  teams: TeamRecord[],
  matches: MatchRecord[],
  options?: { formLimit?: number; includeInactive?: boolean }
): TeamStanding[] {
  const formLimit = options?.formLimit ?? 15;
  const activeTeams = options?.includeInactive ? teams : teams.filter((t) => t.active);
  const teamMap = new Map<number, TeamRecord>(teams.map((t) => [t.id, t]));
  const completed = matches.filter(isCompletedMatch);

  const rows: TeamStanding[] = activeTeams.map((team) => {
    const home = emptySplit();
    const away = emptySplit();

    let shotsSum = 0;
    let shotsCount = 0;
    let sotSum = 0;
    let sotCount = 0;
    let bigChancesSum = 0;
    let bigChancesCount = 0;
    let xgSum = 0;
    let xgCount = 0;

    let shotsConcededSum = 0;
    let shotsConcededCount = 0;
    let tacklesSum = 0;
    let tacklesCount = 0;
    let interceptionsSum = 0;
    let interceptionsCount = 0;
    let clearancesSum = 0;
    let clearancesCount = 0;
    let xgaSum = 0;
    let xgaCount = 0;

    let yellowCards = 0;
    let redCards = 0;
    let foulsCommittedSum = 0;
    let foulsCommittedCount = 0;
    let foulsSufferedSum = 0;
    let foulsSufferedCount = 0;

    for (const m of completed) {
      const isHome = m.homeTeamId === team.id;
      const isAway = m.awayTeamId === team.id;
      if (!isHome && !isAway) continue;

      const gf = (isHome ? m.homeScore : m.awayScore) ?? 0;
      const ga = (isHome ? m.awayScore : m.homeScore) ?? 0;
      const bucket = isHome ? home : away;

      bucket.matchesPlayed += 1;
      bucket.goalsFor += gf;
      bucket.goalsAgainst += ga;
      if (gf > ga) bucket.wins += 1;
      else if (gf === ga) bucket.draws += 1;
      else bucket.losses += 1;
      if (ga === 0) bucket.cleanSheets += 1;

      const shotsFor = isHome ? m.homeShots : m.awayShots;
      if (shotsFor !== null && shotsFor !== undefined) {
        shotsSum += shotsFor;
        shotsCount += 1;
      }
      const sotFor = isHome ? m.homeShotsOnTarget : m.awayShotsOnTarget;
      if (sotFor !== null && sotFor !== undefined) {
        sotSum += sotFor;
        sotCount += 1;
      }
      const bcFor = isHome ? m.homeBigChances : m.awayBigChances;
      if (bcFor !== null && bcFor !== undefined) {
        bigChancesSum += bcFor;
        bigChancesCount += 1;
      }
      const xgFor = isHome ? m.homeXg : m.awayXg;
      if (xgFor !== null && xgFor !== undefined && !Number.isNaN(Number(xgFor))) {
        xgSum += Number(xgFor);
        xgCount += 1;
      }

      const shotsAgainst = isHome ? m.awayShots : m.homeShots;
      if (shotsAgainst !== null && shotsAgainst !== undefined) {
        shotsConcededSum += shotsAgainst;
        shotsConcededCount += 1;
      }
      const tackles = isHome ? m.homeTackles : m.awayTackles;
      if (tackles !== null && tackles !== undefined) {
        tacklesSum += tackles;
        tacklesCount += 1;
      }
      const interceptions = isHome ? m.homeInterceptions : m.awayInterceptions;
      if (interceptions !== null && interceptions !== undefined) {
        interceptionsSum += interceptions;
        interceptionsCount += 1;
      }
      const clearances = isHome ? m.homeClearances : m.awayClearances;
      if (clearances !== null && clearances !== undefined) {
        clearancesSum += clearances;
        clearancesCount += 1;
      }
      const xgaVal = isHome ? m.awayXg : m.homeXg;
      if (xgaVal !== null && xgaVal !== undefined && !Number.isNaN(Number(xgaVal))) {
        xgaSum += Number(xgaVal);
        xgaCount += 1;
      }

      yellowCards += isHome ? m.homeYellowCards ?? 0 : m.awayYellowCards ?? 0;
      redCards += isHome ? m.homeRedCards ?? 0 : m.awayRedCards ?? 0;

      const foulsFor = isHome ? m.homeFouls : m.awayFouls;
      if (foulsFor !== null && foulsFor !== undefined) {
        foulsCommittedSum += foulsFor;
        foulsCommittedCount += 1;
      }
      const foulsAgainst = isHome ? m.awayFouls : m.homeFouls;
      if (foulsAgainst !== null && foulsAgainst !== undefined) {
        foulsSufferedSum += foulsAgainst;
        foulsSufferedCount += 1;
      }
    }

    finalizeSplit(home);
    finalizeSplit(away);

    const mp = home.matchesPlayed + away.matchesPlayed;
    const wins = home.wins + away.wins;
    const draws = home.draws + away.draws;
    const losses = home.losses + away.losses;
    const goalsFor = home.goalsFor + away.goalsFor;
    const goalsAgainst = home.goalsAgainst + away.goalsAgainst;
    const goalDifference = goalsFor - goalsAgainst;
    const points = wins * 3 + draws;
    const cleanSheets = home.cleanSheets + away.cleanSheets;

    const form = calculateFormAnalysis(team.id, completed, teamMap, formLimit);

    return {
      position: 0,
      team,
      matchesPlayed: mp,
      wins,
      draws,
      losses,
      goalsFor,
      goalsAgainst,
      goalDifference,
      points,
      pointsPerGame: mp > 0 ? round2(points / mp) : 0,
      winPercentage: mp > 0 ? round2((wins / mp) * 100) : 0,
      unbeatenPercentage: mp > 0 ? round2(((wins + draws) / mp) * 100) : 0,
      cleanSheets,
      cleanSheetPercentage: mp > 0 ? round2((cleanSheets / mp) * 100) : 0,
      goalsPerGame: mp > 0 ? round2(goalsFor / mp) : 0,
      goalsConcededPerGame: mp > 0 ? round2(goalsAgainst / mp) : 0,
      home,
      away,
      attacking: {
        shots: shotsCount > 0 ? shotsSum : null,
        shotsOnTarget: sotCount > 0 ? sotSum : null,
        conversionRate: shotsCount > 0 && shotsSum > 0 ? round2((goalsFor / shotsSum) * 100) : null,
        bigChances: bigChancesCount > 0 ? bigChancesSum : null,
        xg: xgCount > 0 ? round2(xgSum) : null,
      },
      defensive: {
        shotsConceded: shotsConcededCount > 0 ? shotsConcededSum : null,
        tackles: tacklesCount > 0 ? tacklesSum : null,
        interceptions: interceptionsCount > 0 ? interceptionsSum : null,
        clearances: clearancesCount > 0 ? clearancesSum : null,
        xga: xgaCount > 0 ? round2(xgaSum) : null,
      },
      discipline: {
        yellowCards,
        redCards,
        foulsCommitted: foulsCommittedCount > 0 ? foulsCommittedSum : null,
        foulsSuffered: foulsSufferedCount > 0 ? foulsSufferedSum : null,
      },
      form,
    };
  });

  rows.sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    if (b.goalDifference !== a.goalDifference) return b.goalDifference - a.goalDifference;
    if (b.goalsFor !== a.goalsFor) return b.goalsFor - a.goalsFor;
    return a.team.name.localeCompare(b.team.name);
  });

  rows.forEach((row, index) => {
    row.position = index + 1;
  });

  return rows;
}

export function calculateMatchweekTrends(
  teams: TeamRecord[],
  matches: MatchRecord[]
): Record<number, MatchweekPoint[]> {
  const activeTeams = teams.filter((t) => t.active);
  const teamMap = new Map<number, TeamRecord>(teams.map((t) => [t.id, t]));
  const completed = matches
    .filter(isCompletedMatch)
    .sort((a, b) => a.matchweek - b.matchweek || new Date(a.matchDate).getTime() - new Date(b.matchDate).getTime());

  const matchweeks = Array.from(new Set(completed.map((m) => m.matchweek))).sort((a, b) => a - b);
  const result: Record<number, MatchweekPoint[]> = {};
  for (const t of activeTeams) {
    result[t.id] = [];
  }

  for (const mw of matchweeks) {
    const upToMw = completed.filter((m) => m.matchweek <= mw);
    const mwStandings = calculateStandings(activeTeams, upToMw);
    const mwMatches = completed.filter((m) => m.matchweek === mw);

    for (const row of mwStandings) {
      const m = mwMatches.find(
        (x) => x.homeTeamId === row.team.id || x.awayTeamId === row.team.id
      );
      if (!m) continue;
      const isHome = m.homeTeamId === row.team.id;
      const gf = (isHome ? m.homeScore : m.awayScore) ?? 0;
      const ga = (isHome ? m.awayScore : m.homeScore) ?? 0;
      const opp = teamMap.get(isHome ? m.awayTeamId : m.homeTeamId);
      const outcome: FormOutcome = gf > ga ? 'W' : gf === ga ? 'D' : 'L';

      result[row.team.id]?.push({
        matchweek: mw,
        date: toIsoDate(m.matchDate),
        position: row.position,
        points: row.points,
        cumulativeGf: row.goalsFor,
        cumulativeGa: row.goalsAgainst,
        goalDifference: row.goalDifference,
        ppg: row.pointsPerGame,
        goalsInMatch: gf,
        concededInMatch: ga,
        result: outcome,
        opponentAbbr: opp?.abbreviation ?? 'TBD',
      });
    }
  }

  return result;
}

export function calculateHeadToHead(
  team1: TeamRecord,
  team2: TeamRecord,
  matches: MatchRecord[]
): HeadToHeadSummary {
  const h2hMatches = matches
    .filter(
      (m) =>
        isCompletedMatch(m) &&
        ((m.homeTeamId === team1.id && m.awayTeamId === team2.id) ||
          (m.homeTeamId === team2.id && m.awayTeamId === team1.id))
    )
    .sort((a, b) => new Date(b.matchDate).getTime() - new Date(a.matchDate).getTime());

  let team1Wins = 0;
  let draws = 0;
  let team2Wins = 0;
  let team1Goals = 0;
  let team2Goals = 0;
  let biggestTeam1Win: HeadToHeadSummary['biggestTeam1Win'] = null;
  let biggestTeam2Win: HeadToHeadSummary['biggestTeam2Win'] = null;
  let highestScoringMatch: HeadToHeadSummary['highestScoringMatch'] = null;

  for (const m of h2hMatches) {
    const hs = m.homeScore ?? 0;
    const as = m.awayScore ?? 0;
    const t1Goals = m.homeTeamId === team1.id ? hs : as;
    const t2Goals = m.homeTeamId === team1.id ? as : hs;
    team1Goals += t1Goals;
    team2Goals += t2Goals;

    const total = hs + as;
    const dateStr = toIsoDate(m.matchDate);

    if (!highestScoringMatch || total > highestScoringMatch.totalGoals) {
      highestScoringMatch = {
        matchId: m.id,
        score: `${hs}-${as}`,
        date: dateStr,
        totalGoals: total,
      };
    }

    if (t1Goals > t2Goals) {
      team1Wins += 1;
      const margin = t1Goals - t2Goals;
      if (!biggestTeam1Win || margin > biggestTeam1Win.margin) {
        biggestTeam1Win = {
          matchId: m.id,
          score: `${t1Goals}-${t2Goals}`,
          date: dateStr,
          margin,
        };
      }
    } else if (t2Goals > t1Goals) {
      team2Wins += 1;
      const margin = t2Goals - t1Goals;
      if (!biggestTeam2Win || margin > biggestTeam2Win.margin) {
        biggestTeam2Win = {
          matchId: m.id,
          score: `${t2Goals}-${t1Goals}`,
          date: dateStr,
          margin,
        };
      }
    } else {
      draws += 1;
    }
  }

  return {
    team1,
    team2,
    totalMeetings: h2hMatches.length,
    team1Wins,
    draws,
    team2Wins,
    team1Goals,
    team2Goals,
    biggestTeam1Win,
    biggestTeam2Win,
    highestScoringMatch,
    recentMeetings: h2hMatches.map((m) => ({
      matchId: m.id,
      date: toIsoDate(m.matchDate),
      matchweek: m.matchweek,
      venue: m.venue,
      homeTeamId: m.homeTeamId,
      awayTeamId: m.awayTeamId,
      homeScore: m.homeScore ?? 0,
      awayScore: m.awayScore ?? 0,
    })),
  };
}

export function calculatePlayerAggregates(
  players: PlayerRecord[],
  teams: TeamRecord[],
  stats: PlayerMatchStatRecord[],
  matches: MatchRecord[]
): PlayerAggregate[] {
  const teamMap = new Map(teams.map((t) => [t.id, t]));
  const completedIds = new Set(matches.filter(isCompletedMatch).map((m) => m.id));
  const statsByPlayer = new Map<number, PlayerMatchStatRecord[]>();

  for (const s of stats) {
    if (!completedIds.has(s.matchId)) continue;
    const arr = statsByPlayer.get(s.playerId) ?? [];
    arr.push(s);
    statsByPlayer.set(s.playerId, arr);
  }

  return players.map((player) => {
    const pStats = statsByPlayer.get(player.id) ?? [];
    let appearances = 0;
    let starts = 0;
    let minutes = 0;
    let goals = 0;
    let assists = 0;
    let shots = 0;
    let shotsOnTarget = 0;
    let yellowCards = 0;
    let redCards = 0;
    let saves = 0;
    let penaltiesSaved = 0;
    let goalsConceded = 0;
    let cleanSheets = 0;

    for (const st of pStats) {
      if (st.minutes > 0) appearances += 1;
      if (st.started) starts += 1;
      minutes += st.minutes;
      goals += st.goals;
      assists += st.assists;
      shots += st.shots;
      shotsOnTarget += st.shotsOnTarget;
      yellowCards += st.yellowCards;
      redCards += st.redCards;
      saves += st.saves;
      penaltiesSaved += st.penaltiesSaved;
      goalsConceded += st.goalsConceded;
      if (player.position === 'GK' && st.minutes >= 45 && st.goalsConceded === 0) {
        cleanSheets += 1;
      }
    }

    const totalShotsFaced = saves + goalsConceded;
    const savePercentage =
      player.position === 'GK' && totalShotsFaced > 0
        ? round2((saves / totalShotsFaced) * 100)
        : null;
    const goalsConcededPer90 =
      player.position === 'GK' && minutes > 0
        ? round2((goalsConceded / minutes) * 90)
        : null;

    return {
      player,
      team: teamMap.get(player.teamId) ?? null,
      appearances,
      starts,
      minutes,
      goals,
      assists,
      goalContributions: goals + assists,
      shots,
      shotsOnTarget,
      yellowCards,
      redCards,
      saves,
      penaltiesSaved,
      goalsConceded,
      cleanSheets,
      savePercentage,
      goalsConcededPer90,
    };
  });
}

export function calculateAnalyticalRankings(standings: TeamStanding[]) {
  if (standings.length === 0) {
    return null;
  }
  const withMatches = standings.filter((s) => s.matchesPlayed > 0);
  if (withMatches.length === 0) return null;

  const bestAttack = [...withMatches].sort((a, b) => b.goalsFor - a.goalsFor || b.goalsPerGame - a.goalsPerGame)[0];
  const bestDefence = [...withMatches].sort((a, b) => a.goalsAgainst - b.goalsAgainst || b.cleanSheets - a.cleanSheets)[0];
  const bestForm = [...withMatches].sort((a, b) => b.form.last5Points - a.form.last5Points || b.goalDifference - a.goalDifference)[0];
  const bestHome = [...withMatches].sort((a, b) => b.home.points - a.home.points || b.home.goalDifference - a.home.goalDifference)[0];
  const bestAway = [...withMatches].sort((a, b) => b.away.points - a.away.points || b.away.goalDifference - a.away.goalDifference)[0];
  const highestPpg = [...withMatches].sort((a, b) => b.pointsPerGame - a.pointsPerGame)[0];
  const mostCleanSheets = [...withMatches].sort((a, b) => b.cleanSheets - a.cleanSheets)[0];
  const longestUnbeaten = [...withMatches].sort((a, b) => b.form.longestUnbeatenStreak - a.form.longestUnbeatenStreak)[0];

  return {
    bestAttack,
    bestDefence,
    bestForm,
    bestHome,
    bestAway,
    highestPpg,
    mostCleanSheets,
    longestUnbeaten,
  };
}

export function generateAnalyticalInsights(standings: TeamStanding[]): AnalyticalInsight[] {
  const rankings = calculateAnalyticalRankings(standings);
  if (!rankings) return [];

  const insights: AnalyticalInsight[] = [];

  const formWins = rankings.bestForm.form.recent.slice(-5).filter((r) => r.result === 'W').length;
  insights.push({
    id: 'insight-form',
    category: 'form',
    title: 'Peak Current Form',
    statement: `${rankings.bestForm.team.name} leads the form index with ${rankings.bestForm.form.last5Points} points (${formWins} wins) from its last ${Math.min(5, rankings.bestForm.form.recent.length)} matches.`,
    teamId: rankings.bestForm.team.id,
  });

  insights.push({
    id: 'insight-attack',
    category: 'attack',
    title: 'Most Potent Attack',
    statement: `${rankings.bestAttack.team.name} has scored the most goals (${rankings.bestAttack.goalsFor} GF, averaging ${rankings.bestAttack.goalsPerGame} goals per game).`,
    teamId: rankings.bestAttack.team.id,
  });

  insights.push({
    id: 'insight-defence',
    category: 'defence',
    title: 'Strongest Defensive Record',
    statement: `${rankings.bestDefence.team.name} has conceded the fewest goals this campaign (${rankings.bestDefence.goalsAgainst} GA, ${rankings.bestDefence.cleanSheets} clean sheets).`,
    teamId: rankings.bestDefence.team.id,
  });

  insights.push({
    id: 'insight-home',
    category: 'home_away',
    title: 'Fortress at Home',
    statement: `${rankings.bestHome.team.name} holds the strongest home record with ${rankings.bestHome.home.points} points from ${rankings.bestHome.home.matchesPlayed} home fixtures.`,
    teamId: rankings.bestHome.team.id,
  });

  insights.push({
    id: 'insight-away',
    category: 'home_away',
    title: 'Best Road Performers',
    statement: `${rankings.bestAway.team.name} leads away form with ${rankings.bestAway.away.points} points and ${rankings.bestAway.away.wins} away wins.`,
    teamId: rankings.bestAway.team.id,
  });

  if (rankings.longestUnbeaten.form.longestUnbeatenStreak >= 2) {
    insights.push({
      id: 'insight-streak',
      category: 'form',
      title: 'Longest Unbeaten Sequence',
      statement: `${rankings.longestUnbeaten.team.name} posted the longest unbeaten run among tracked clubs at ${rankings.longestUnbeaten.form.longestUnbeatenStreak} consecutive matches.`,
      teamId: rankings.longestUnbeaten.team.id,
    });
  }

  return insights;
}

export interface CsvMatchRow {
  rowNumber: number;
  date: string;
  homeTeamId: number;
  awayTeamId: number;
  homeScore: number;
  awayScore: number;
  competition: string;
  venue: string;
  matchweek: number;
}

export interface CsvImportValidationResult {
  totalRecords: number;
  validCount: number;
  invalidCount: number;
  validRows: CsvMatchRow[];
  errors: Array<{ rowNumber: number; raw: string; reason: string }>;
}

export function parseAndValidateMatchCsv(
  csvText: string,
  teams: TeamRecord[],
  defaultVenueMap?: Map<number, string>
): CsvImportValidationResult {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length === 0) {
    return { totalRecords: 0, validCount: 0, invalidCount: 0, validRows: [], errors: [] };
  }

  const headerLine = lines[0].toLowerCase();
  const headers = headerLine.split(',').map((h) => h.trim());
  const dateIdx = headers.indexOf('date');
  const homeIdx = headers.indexOf('home_team');
  const awayIdx = headers.indexOf('away_team');
  const hsIdx = headers.indexOf('home_score');
  const asIdx = headers.indexOf('away_score');
  const compIdx = headers.indexOf('competition');
  const mwIdx = headers.indexOf('matchweek');

  if (dateIdx === -1 || homeIdx === -1 || awayIdx === -1 || hsIdx === -1 || asIdx === -1) {
    return {
      totalRecords: Math.max(0, lines.length - 1),
      validCount: 0,
      invalidCount: Math.max(1, lines.length - 1),
      validRows: [],
      errors: [
        {
          rowNumber: 1,
          raw: lines[0],
          reason: 'CSV header must include: date,home_team,away_team,home_score,away_score',
        },
      ],
    };
  }

  const findTeam = (val: string) => {
    const q = val.trim().toLowerCase();
    return teams.find(
      (t) =>
        t.name.toLowerCase() === q ||
        t.shortName.toLowerCase() === q ||
        t.abbreviation.toLowerCase() === q ||
        t.slug.toLowerCase() === q
    );
  };

  const validRows: CsvMatchRow[] = [];
  const errors: Array<{ rowNumber: number; raw: string; reason: string }> = [];

  for (let i = 1; i < lines.length; i++) {
    const raw = lines[i];
    const cols = raw.split(',').map((c) => c.trim());
    const rowNumber = i + 1;

    const dateVal = cols[dateIdx] ?? '';
    const homeVal = cols[homeIdx] ?? '';
    const awayVal = cols[awayIdx] ?? '';
    const hsRaw = cols[hsIdx] ?? '';
    const asRaw = cols[asIdx] ?? '';
    const compVal = compIdx >= 0 && cols[compIdx] ? cols[compIdx] : 'Ghana Premier League';
    const mwRaw = mwIdx >= 0 && cols[mwIdx] ? Number(cols[mwIdx]) : i;

    const parsedDate = new Date(dateVal);
    if (!dateVal || Number.isNaN(parsedDate.getTime())) {
      errors.push({ rowNumber, raw, reason: `Invalid date "${dateVal}".` });
      continue;
    }

    const homeTeam = findTeam(homeVal);
    if (!homeTeam) {
      errors.push({ rowNumber, raw, reason: `Unknown home team "${homeVal}".` });
      continue;
    }

    const awayTeam = findTeam(awayVal);
    if (!awayTeam) {
      errors.push({ rowNumber, raw, reason: `Unknown away team "${awayVal}".` });
      continue;
    }

    if (homeTeam.id === awayTeam.id) {
      errors.push({ rowNumber, raw, reason: 'Home team and away team cannot be the same.' });
      continue;
    }

    const homeScore = Number(hsRaw);
    const awayScore = Number(asRaw);
    if (
      hsRaw === '' ||
      asRaw === '' ||
      !Number.isInteger(homeScore) ||
      !Number.isInteger(awayScore) ||
      homeScore < 0 ||
      awayScore < 0
    ) {
      errors.push({
        rowNumber,
        raw,
        reason: `Scores must be non-negative integers (got ${hsRaw}-${asRaw}).`,
      });
      continue;
    }

    validRows.push({
      rowNumber,
      date: parsedDate.toISOString(),
      homeTeamId: homeTeam.id,
      awayTeamId: awayTeam.id,
      homeScore,
      awayScore,
      competition: compVal,
      venue: defaultVenueMap?.get(homeTeam.id) ?? homeTeam.stadium,
      matchweek: Number.isInteger(mwRaw) && mwRaw > 0 ? mwRaw : i,
    });
  }

  return {
    totalRecords: lines.length - 1,
    validCount: validRows.length,
    invalidCount: errors.length,
    validRows,
    errors,
  };
}

export function validateMatchPayload(input: {
  homeTeamId: number;
  awayTeamId: number;
  homeScore?: number | null;
  awayScore?: number | null;
  homeYellowCards?: number;
  awayYellowCards?: number;
  homeRedCards?: number;
  awayRedCards?: number;
  status: string;
}): string | null {
  if (!input.homeTeamId || !input.awayTeamId) {
    return 'Both home and away teams are required.';
  }
  if (input.homeTeamId === input.awayTeamId) {
    return 'A team cannot play against itself.';
  }
  if (input.status === 'completed') {
    if (input.homeScore === null || input.homeScore === undefined || input.awayScore === null || input.awayScore === undefined) {
      return 'Completed matches require both home and away scores.';
    }
    if (!Number.isInteger(input.homeScore) || input.homeScore < 0 || !Number.isInteger(input.awayScore) || input.awayScore < 0) {
      return 'Match scores cannot be negative.';
    }
  }
  const cardFields = [
    input.homeYellowCards ?? 0,
    input.awayYellowCards ?? 0,
    input.homeRedCards ?? 0,
    input.awayRedCards ?? 0,
  ];
  if (cardFields.some((c) => !Number.isInteger(c) || c < 0)) {
    return 'Card counts cannot be negative.';
  }
  if ((input.homeRedCards ?? 0) > 4 || (input.awayRedCards ?? 0) > 4) {
    return 'Red card count exceeds valid football match limits.';
  }
  return null;
}
