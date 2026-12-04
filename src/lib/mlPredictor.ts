import { isCompletedMatch, MatchRecord, round2, TeamRecord } from './analytics';

export type TrainingHorizon = 'all' | 'recent_3_seasons' | 'current_season';

export interface ScorelineProbability {
  homeGoals: number;
  awayGoals: number;
  probability: number; // 0..100 percentage
}

export interface FeatureDriver {
  key: 'attack_defense' | 'elo_rating' | 'recent_form' | 'home_advantage' | 'head_to_head';
  label: string;
  homeValue: string;
  awayValue: string;
  netEdgeTeam: 'home' | 'away' | 'even';
  edgeMagnitude: number; // log-goal impact magnitude
  explanation: string;
}

export interface MatchPrediction {
  matchId?: number;
  matchweek?: number;
  matchDate?: string;
  venue: string;
  neutralVenue: boolean;
  homeTeam: TeamRecord;
  awayTeam: TeamRecord;
  expectedHomeGoals: number;
  expectedAwayGoals: number;
  predictedScoreline: ScorelineProbability;
  topScorelines: ScorelineProbability[];
  heatmapMatrix: number[][]; // 5x5 matrix [homeGoals 0..4][awayGoals 0..4] in percentage
  homeWinProb: number; // integer 0..100 summing to 100
  drawProb: number;
  awayWinProb: number;
  over25Prob: number; // percentage 0..100
  bttsProb: number; // percentage 0..100
  favoredOutcome: 'home' | 'draw' | 'away';
  confidenceLabel: 'High Conviction' | 'Moderate Edge' | 'Tight Matchup';
  featureDrivers: FeatureDriver[];
}

export interface TeamModelStrength {
  team: TeamRecord;
  matchesStudied: number;
  eloRating: number;
  attackRating: number; // log-space attack strength (>0 above avg)
  defenseRating: number; // positive = concedes fewer goals (-beta)
  recentFormPpg: number;
  recentXgForPerGame: number;
  recentXgAgainstPerGame: number;
  projectedAttackGoals: number; // expected goals vs league-avg opponent at neutral
  projectedDefenseConceded: number;
}

export interface BacktestMatchEvaluation {
  matchId: number;
  matchDate: string;
  matchweek: number;
  homeAbbr: string;
  awayAbbr: string;
  homeName: string;
  awayName: string;
  predictedScore: string;
  actualScore: string;
  expectedGoals: string;
  predictedOutcome: 'H' | 'D' | 'A';
  actualOutcome: 'H' | 'D' | 'A';
  outcomeCorrect: boolean;
  exactScoreHit: boolean;
  goalDiffError: number;
}

export interface BacktestMetrics {
  sampleSize: number;
  trainSize: number;
  outcomeAccuracy: number; // percentage
  exactScoreRate: number; // percentage
  withinOneGoalRate: number; // percentage
  meanGoalMae: number;
  brierScore: number;
  recentEvaluations: BacktestMatchEvaluation[];
}

export interface TrainedScorelineModel {
  horizon: TrainingHorizon;
  matchesTrained: number;
  epochsRun: number;
  baseRateMu: number;
  homeAdvantageGamma: number;
  dixonColesRho: number;
  eloWeight: number;
  formWeight: number;
  h2hWeight: number;
  referenceDateIso: string;
  teamStrengths: TeamModelStrength[];
  backtest: BacktestMetrics;
  predictMatchup: (
    homeTeamId: number,
    awayTeamId: number,
    options?: {
      neutralVenue?: boolean;
      matchId?: number;
      matchweek?: number;
      matchDate?: string;
      venue?: string;
    }
  ) => MatchPrediction | null;
}

interface MatchTrainingSample {
  match: MatchRecord;
  timestampMs: number;
  weight: number;
  yHome: number;
  yAway: number;
  actualHome: number;
  actualAway: number;
  eloDiff: number; // (homeElo - awayElo) / 400
  formDiff: number; // (homeFormSignal - awayFormSignal)
  h2hDiff: number; // prior weighted H2H GD per meeting
}

interface TeamCausalHistory {
  elo: number;
  results: Array<{
    points: number;
    gf: number;
    ga: number;
    xgFor: number;
    xgAgainst: number;
  }>;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function factorial(n: number): number {
  let res = 1;
  for (let i = 2; i <= n; i++) res *= i;
  return res;
}

function poissonPmf(k: number, lambda: number): number {
  if (lambda <= 0) return k === 0 ? 1 : 0;
  return (Math.exp(-lambda) * Math.pow(lambda, k)) / factorial(k);
}

function dixonColesTau(x: number, y: number, lambdaH: number, lambdaA: number, rho: number): number {
  let tau = 1;
  if (x === 0 && y === 0) {
    tau = 1 - lambdaH * lambdaA * rho;
  } else if (x === 0 && y === 1) {
    tau = 1 + lambdaH * rho;
  } else if (x === 1 && y === 0) {
    tau = 1 + lambdaA * rho;
  } else if (x === 1 && y === 1) {
    tau = 1 - rho;
  }
  return Math.max(0.05, tau);
}

function parseTimestamp(d: string | Date): number {
  const ms = new Date(d).getTime();
  return Number.isNaN(ms) ? Date.now() : ms;
}

function computeRollingSignals(hist: TeamCausalHistory) {
  const recent = hist.results.slice(-5);
  if (recent.length === 0) {
    return { formSignal: 0, recentPpg: 1.35, xgForAvg: 1.25, xgAgainstAvg: 1.15 };
  }
  let weightSum = 0;
  let ptsSum = 0;
  let xgFSum = 0;
  let xgASum = 0;
  for (let i = 0; i < recent.length; i++) {
    // Recency weights inside last 5 matches (more recent = higher weight)
    const w = 0.6 + i * 0.2;
    weightSum += w;
    ptsSum += recent[i].points * w;
    xgFSum += (0.55 * recent[i].xgFor + 0.45 * recent[i].gf) * w;
    xgASum += (0.55 * recent[i].xgAgainst + 0.45 * recent[i].ga) * w;
  }
  const recentPpg = ptsSum / weightSum;
  const xgForAvg = xgFSum / weightSum;
  const xgAgainstAvg = xgASum / weightSum;
  // Centered around league average (~1.38 PPG)
  const formSignal = clamp((recentPpg - 1.38) / 1.5, -1, 1);
  return {
    formSignal,
    recentPpg: round2(recentPpg),
    xgForAvg: round2(xgForAvg),
    xgAgainstAvg: round2(xgAgainstAvg),
  };
}

function buildCausalFeatures(
  teams: TeamRecord[],
  chronologicalCompleted: MatchRecord[],
  decayHalfLifeDays: number
) {
  const latestMs =
    chronologicalCompleted.length > 0
      ? parseTimestamp(chronologicalCompleted[chronologicalCompleted.length - 1].matchDate)
      : Date.now();

  const teamState = new Map<number, TeamCausalHistory>();
  for (const t of teams) {
    teamState.set(t.id, { elo: 1500, results: [] });
  }

  // Prior head-to-head tracker keyed by "minId-maxId"
  const h2hHistory = new Map<string, Array<{ winnerTeamId: number | null; gdFromFirst: number; firstId: number }>>();

  const samples: MatchTrainingSample[] = [];
  const halfLifeMs = decayHalfLifeDays * 24 * 60 * 60 * 1000;

  for (const m of chronologicalCompleted) {
    if (!teamState.has(m.homeTeamId)) {
      teamState.set(m.homeTeamId, { elo: 1500, results: [] });
    }
    if (!teamState.has(m.awayTeamId)) {
      teamState.set(m.awayTeamId, { elo: 1500, results: [] });
    }

    const hState = teamState.get(m.homeTeamId)!;
    const aState = teamState.get(m.awayTeamId)!;
    const ms = parseTimestamp(m.matchDate);
    const ageMs = Math.max(0, latestMs - ms);
    const weight = Math.exp((-Math.LN2 * ageMs) / halfLifeMs);

    const eloDiff = clamp((hState.elo - aState.elo) / 400, -1.5, 1.5);
    const hSig = computeRollingSignals(hState);
    const aSig = computeRollingSignals(aState);
    const formDiff = clamp(hSig.formSignal - aSig.formSignal, -1.5, 1.5);

    const minId = Math.min(m.homeTeamId, m.awayTeamId);
    const maxId = Math.max(m.homeTeamId, m.awayTeamId);
    const h2hKey = `${minId}-${maxId}`;
    const priorH2h = h2hHistory.get(h2hKey) ?? [];
    let h2hDiff = 0;
    if (priorH2h.length > 0) {
      const recentMeetings = priorH2h.slice(-6);
      let sum = 0;
      let wSum = 0;
      for (let i = 0; i < recentMeetings.length; i++) {
        const w = 0.65 + i * 0.15;
        const sign = m.homeTeamId === recentMeetings[i].firstId ? 1 : -1;
        sum += recentMeetings[i].gdFromFirst * sign * w;
        wSum += w;
      }
      h2hDiff = clamp(sum / (wSum * 2), -1, 1);
    }

    const hs = m.homeScore ?? 0;
    const as = m.awayScore ?? 0;
    const hXg = m.homeXg != null && !Number.isNaN(Number(m.homeXg)) ? Number(m.homeXg) : hs;
    const aXg = m.awayXg != null && !Number.isNaN(Number(m.awayXg)) ? Number(m.awayXg) : as;

    samples.push({
      match: m,
      timestampMs: ms,
      weight,
      // Blend actual goals (72%) with xG (28%) to suppress noisy finishing variance
      yHome: 0.72 * hs + 0.28 * hXg,
      yAway: 0.72 * as + 0.28 * aXg,
      actualHome: hs,
      actualAway: as,
      eloDiff,
      formDiff,
      h2hDiff,
    });

    // Strictly post-match causal updates for Elo, rolling form, and H2H
    const expectedHomeElo = 1 / (1 + Math.pow(10, (aState.elo - (hState.elo + 55)) / 400));
    const actualOutcomeHome = hs > as ? 1 : hs === as ? 0.5 : 0;
    const gd = Math.abs(hs - as);
    const kFactor = 24 * (1 + 0.35 * Math.log(1 + gd));
    const delta = kFactor * (actualOutcomeHome - expectedHomeElo);
    hState.elo += delta;
    aState.elo -= delta;

    hState.results.push({
      points: hs > as ? 3 : hs === as ? 1 : 0,
      gf: hs,
      ga: as,
      xgFor: hXg,
      xgAgainst: aXg,
    });
    aState.results.push({
      points: as > hs ? 3 : as === hs ? 1 : 0,
      gf: as,
      ga: hs,
      xgFor: aXg,
      xgAgainst: hXg,
    });

    const list = h2hHistory.get(h2hKey) ?? [];
    list.push({
      winnerTeamId: hs > as ? m.homeTeamId : as > hs ? m.awayTeamId : null,
      gdFromFirst: m.homeTeamId === minId ? hs - as : as - hs,
      firstId: minId,
    });
    h2hHistory.set(h2hKey, list);
  }

  return { samples, teamState, h2hHistory, latestMs };
}

function fitPoissonParameters(
  teamIds: number[],
  samples: MatchTrainingSample[],
  epochs = 180
) {
  const attack = new Map<number, number>();
  const defense = new Map<number, number>(); // higher = weaker defense (concedes more)
  for (const id of teamIds) {
    attack.set(id, 0);
    defense.set(id, 0);
  }

  if (samples.length === 0) {
    return {
      mu: Math.log(1.12),
      gamma: 0.22,
      attack,
      defense,
      wElo: 0.28,
      wForm: 0.14,
      wH2h: 0.08,
      rho: -0.06,
      epochsRun: 0,
    };
  }

  let totalWeight = 0;
  let weightedAwayGoals = 0;
  let weightedHomeGoals = 0;
  for (const s of samples) {
    totalWeight += s.weight;
    weightedHomeGoals += s.weight * s.yHome;
    weightedAwayGoals += s.weight * s.yAway;
  }
  const avgHome = Math.max(0.4, weightedHomeGoals / Math.max(1e-6, totalWeight));
  const avgAway = Math.max(0.35, weightedAwayGoals / Math.max(1e-6, totalWeight));

  let mu = Math.log(avgAway);
  let gamma = clamp(Math.log(avgHome / avgAway), -0.1, 0.45);
  let wElo = 0.26;
  let wForm = 0.12;
  let wH2h = 0.07;

  const regTeam = 0.085; // L2 Ridge penalty preventing small-sample overfitting
  const regFeat = 0.12;
  const normScale = Math.max(1, totalWeight);

  for (let epoch = 0; epoch < epochs; epoch++) {
    const lr = 0.08 / (1 + 0.02 * epoch);

    let gMu = 0;
    let gGamma = 0;
    let gWElo = 0;
    let gWForm = 0;
    let gWH2h = 0;

    const gAtt = new Map<number, number>();
    const gDef = new Map<number, number>();
    for (const id of teamIds) {
      gAtt.set(id, 0);
      gDef.set(id, 0);
    }

    for (const s of samples) {
      const hid = s.match.homeTeamId;
      const aid = s.match.awayTeamId;
      const attH = attack.get(hid) ?? 0;
      const defH = defense.get(hid) ?? 0;
      const attA = attack.get(aid) ?? 0;
      const defA = defense.get(aid) ?? 0;

      const featShift = wElo * s.eloDiff + wForm * s.formDiff + wH2h * s.h2hDiff;

      const etaH = clamp(mu + gamma + attH + defA + featShift, -2.0, 2.0);
      const etaA = clamp(mu + attA + defH - featShift, -2.0, 2.0);

      const lamH = Math.exp(etaH);
      const lamA = Math.exp(etaA);

      const errH = s.weight * (lamH - s.yHome);
      const errA = s.weight * (lamA - s.yAway);

      gMu += errH + errA;
      gGamma += errH;

      gAtt.set(hid, (gAtt.get(hid) ?? 0) + errH);
      gDef.set(aid, (gDef.get(aid) ?? 0) + errH);
      gAtt.set(aid, (gAtt.get(aid) ?? 0) + errA);
      gDef.set(hid, (gDef.get(hid) ?? 0) + errA);

      gWElo += (errH - errA) * s.eloDiff;
      gWForm += (errH - errA) * s.formDiff;
      gWH2h += (errH - errA) * s.h2hDiff;
    }

    mu = clamp(mu - lr * (gMu / normScale), -0.8, 0.9);
    gamma = clamp(gamma - lr * (gGamma / normScale + 0.02 * (gamma - 0.18)), -0.15, 0.55);

    wElo = clamp(wElo - lr * (gWElo / normScale + regFeat * wElo), 0, 0.75);
    wForm = clamp(wForm - lr * (gWForm / normScale + regFeat * wForm), 0, 0.45);
    wH2h = clamp(wH2h - lr * (gWH2h / normScale + regFeat * wH2h), 0, 0.3);

    for (const id of teamIds) {
      const nextAtt = clamp((attack.get(id) ?? 0) - lr * ((gAtt.get(id) ?? 0) / normScale + regTeam * (attack.get(id) ?? 0)), -1.1, 1.1);
      const nextDef = clamp((defense.get(id) ?? 0) - lr * ((gDef.get(id) ?? 0) / normScale + regTeam * (defense.get(id) ?? 0)), -1.1, 1.1);
      attack.set(id, nextAtt);
      defense.set(id, nextDef);
    }

    // Center attack and defense parameters (sum-to-zero identifiability constraint)
    if (teamIds.length > 0) {
      let meanAtt = 0;
      let meanDef = 0;
      for (const id of teamIds) {
        meanAtt += attack.get(id) ?? 0;
        meanDef += defense.get(id) ?? 0;
      }
      meanAtt /= teamIds.length;
      meanDef /= teamIds.length;
      for (const id of teamIds) {
        attack.set(id, (attack.get(id) ?? 0) - meanAtt);
        defense.set(id, (defense.get(id) ?? 0) - meanDef);
      }
    }
  }

  // Grid search for Dixon-Coles low-score correlation parameter rho in [-0.16, 0.04]
  let bestRho = -0.05;
  let bestLl = -Infinity;
  for (let r = -0.16; r <= 0.041; r += 0.02) {
    const rhoCand = Math.round(r * 100) / 100;
    let ll = 0;
    for (const s of samples) {
      const hid = s.match.homeTeamId;
      const aid = s.match.awayTeamId;
      const featShift = wElo * s.eloDiff + wForm * s.formDiff + wH2h * s.h2hDiff;
      const lamH = Math.exp(clamp(mu + gamma + (attack.get(hid) ?? 0) + (defense.get(aid) ?? 0) + featShift, -2.0, 2.0));
      const lamA = Math.exp(clamp(mu + (attack.get(aid) ?? 0) + (defense.get(hid) ?? 0) - featShift, -2.0, 2.0));
      const tau = dixonColesTau(s.actualHome, s.actualAway, lamH, lamA, rhoCand);
      ll += s.weight * Math.log(tau);
    }
    if (ll > bestLl) {
      bestLl = ll;
      bestRho = rhoCand;
    }
  }

  return {
    mu,
    gamma,
    attack,
    defense,
    wElo,
    wForm,
    wH2h,
    rho: bestRho,
    epochsRun: epochs,
  };
}

function buildMatchPredictionFromParams(params: {
  homeTeam: TeamRecord;
  awayTeam: TeamRecord;
  lambdaHome: number;
  lambdaAway: number;
  rho: number;
  neutralVenue: boolean;
  drivers: FeatureDriver[];
  matchId?: number;
  matchweek?: number;
  matchDate?: string;
  venue?: string;
}): MatchPrediction {
  const maxGoals = 6;
  const grid: number[][] = [];
  let sumProb = 0;

  for (let h = 0; h <= maxGoals; h++) {
    const row: number[] = [];
    for (let a = 0; a <= maxGoals; a++) {
      const base = poissonPmf(h, params.lambdaHome) * poissonPmf(a, params.lambdaAway);
      const tau = dixonColesTau(h, a, params.lambdaHome, params.lambdaAway, params.rho);
      const cell = base * tau;
      row.push(cell);
      sumProb += cell;
    }
    grid.push(row);
  }

  const allCells: ScorelineProbability[] = [];
  let rawHomeWin = 0;
  let rawDraw = 0;
  let rawAwayWin = 0;
  let rawOver25 = 0;
  let rawBtts = 0;

  const heatmapMatrix: number[][] = [];

  for (let h = 0; h <= maxGoals; h++) {
    const heatRow: number[] = [];
    for (let a = 0; a <= maxGoals; a++) {
      const p = sumProb > 0 ? grid[h][a] / sumProb : 0;
      const pct = round2(p * 100);
      allCells.push({ homeGoals: h, awayGoals: a, probability: pct });

      if (h <= 4 && a <= 4) {
        heatRow.push(pct);
      }
      if (h > a) rawHomeWin += p;
      else if (h === a) rawDraw += p;
      else rawAwayWin += p;

      if (h + a >= 3) rawOver25 += p;
      if (h >= 1 && a >= 1) rawBtts += p;
    }
    if (h <= 4) {
      heatmapMatrix.push(heatRow);
    }
  }

  allCells.sort((a, b) => {
    if (Math.abs(b.probability - a.probability) > 0.05) {
      return b.probability - a.probability;
    }
    // Tie-break closer to expected goals
    const distA = Math.abs(a.homeGoals - params.lambdaHome) + Math.abs(a.awayGoals - params.lambdaAway);
    const distB = Math.abs(b.homeGoals - params.lambdaHome) + Math.abs(b.awayGoals - params.lambdaAway);
    return distA - distB;
  });

  const homeWinProb = Math.round(rawHomeWin * 100);
  const drawProb = Math.round(rawDraw * 100);
  const awayWinProb = Math.max(0, 100 - homeWinProb - drawProb);

  const favoredOutcome: 'home' | 'draw' | 'away' =
    homeWinProb >= drawProb && homeWinProb >= awayWinProb
      ? 'home'
      : awayWinProb >= homeWinProb && awayWinProb >= drawProb
        ? 'away'
        : 'draw';

  const topOutcomeProb = Math.max(homeWinProb, drawProb, awayWinProb);
  const confidenceLabel: MatchPrediction['confidenceLabel'] =
    topOutcomeProb >= 52 ? 'High Conviction' : topOutcomeProb >= 40 ? 'Moderate Edge' : 'Tight Matchup';

  return {
    matchId: params.matchId,
    matchweek: params.matchweek,
    matchDate: params.matchDate,
    venue: params.venue || (params.neutralVenue ? 'Neutral Venue' : params.homeTeam.stadium),
    neutralVenue: params.neutralVenue,
    homeTeam: params.homeTeam,
    awayTeam: params.awayTeam,
    expectedHomeGoals: round2(params.lambdaHome),
    expectedAwayGoals: round2(params.lambdaAway),
    predictedScoreline: allCells[0],
    topScorelines: allCells.slice(0, 6),
    heatmapMatrix,
    homeWinProb,
    drawProb,
    awayWinProb,
    over25Prob: round2(rawOver25 * 100),
    bttsProb: round2(rawBtts * 100),
    favoredOutcome,
    confidenceLabel,
    featureDrivers: params.drivers,
  };
}

function predictSinglePair(params: {
  homeTeam: TeamRecord;
  awayTeam: TeamRecord;
  model: ReturnType<typeof fitPoissonParameters>;
  teamState: Map<number, TeamCausalHistory>;
  h2hHistory: Map<string, Array<{ winnerTeamId: number | null; gdFromFirst: number; firstId: number }>>;
  neutralVenue: boolean;
  matchId?: number;
  matchweek?: number;
  matchDate?: string;
  venue?: string;
}): MatchPrediction {
  const hid = params.homeTeam.id;
  const aid = params.awayTeam.id;
  const { mu, gamma, attack, defense, wElo, wForm, wH2h, rho } = params.model;

  const hState = params.teamState.get(hid) ?? { elo: 1500, results: [] };
  const aState = params.teamState.get(aid) ?? { elo: 1500, results: [] };

  const attH = attack.get(hid) ?? 0;
  const defH = defense.get(hid) ?? 0;
  const attA = attack.get(aid) ?? 0;
  const defA = defense.get(aid) ?? 0;

  const eloDiff = clamp((hState.elo - aState.elo) / 400, -1.5, 1.5);
  const hSig = computeRollingSignals(hState);
  const aSig = computeRollingSignals(aState);
  const formDiff = clamp(hSig.formSignal - aSig.formSignal, -1.5, 1.5);

  const minId = Math.min(hid, aid);
  const maxId = Math.max(hid, aid);
  const priorH2h = params.h2hHistory.get(`${minId}-${maxId}`) ?? [];
  let h2hDiff = 0;
  let hWins = 0;
  let aWins = 0;
  let h2hDraws = 0;
  if (priorH2h.length > 0) {
    const recentMeetings = priorH2h.slice(-6);
    let sum = 0;
    let wSum = 0;
    for (let i = 0; i < recentMeetings.length; i++) {
      const w = 0.65 + i * 0.15;
      const sign = hid === recentMeetings[i].firstId ? 1 : -1;
      sum += recentMeetings[i].gdFromFirst * sign * w;
      wSum += w;
    }
    h2hDiff = clamp(sum / (wSum * 2), -1, 1);
    for (const r of priorH2h) {
      if (r.winnerTeamId === hid) hWins += 1;
      else if (r.winnerTeamId === aid) aWins += 1;
      else h2hDraws += 1;
    }
  }

  const venueBoost = params.neutralVenue ? 0 : gamma;
  const featShift = wElo * eloDiff + wForm * formDiff + wH2h * h2hDiff;

  // For neutral venue, split half of average venue adjustment cleanly so total league scoring rate stays realistic
  const neutralMuAdjust = params.neutralVenue ? gamma * 0.5 : 0;

  const lambdaHome = clamp(Math.exp(mu + neutralMuAdjust + venueBoost + attH + defA + featShift), 0.25, 4.4);
  const lambdaAway = clamp(Math.exp(mu + neutralMuAdjust + attA + defH - featShift), 0.22, 4.4);

  const attDefEdge = (attH + defA) - (attA + defH);
  const eloEdge = 2 * wElo * eloDiff;
  const formEdge = 2 * wForm * formDiff;
  const h2hEdge = 2 * wH2h * h2hDiff;

  const drivers: FeatureDriver[] = [
    {
      key: 'attack_defense',
      label: 'Poisson Attack vs. Defense Strength',
      homeValue: `${attH >= 0 ? '+' : ''}${round2(attH)} att / ${-defH >= 0 ? '+' : ''}${round2(-defH)} def`,
      awayValue: `${attA >= 0 ? '+' : ''}${round2(attA)} att / ${-defA >= 0 ? '+' : ''}${round2(-defA)} def`,
      netEdgeTeam: Math.abs(attDefEdge) < 0.04 ? 'even' : attDefEdge > 0 ? 'home' : 'away',
      edgeMagnitude: round2(Math.abs(attDefEdge)),
      explanation:
        Math.abs(attDefEdge) < 0.04
          ? 'Both clubs hold closely matched historical scoring and defensive efficiency.'
          : attDefEdge > 0
            ? `${params.homeTeam.shortName} holds a stronger combined scoring & defensive efficiency rating.`
            : `${params.awayTeam.shortName} enters with stronger combined attacking & defensive numbers.`,
    },
    {
      key: 'elo_rating',
      label: 'Dynamic Elo Rating Gap',
      homeValue: `${Math.round(hState.elo)} Elo`,
      awayValue: `${Math.round(aState.elo)} Elo`,
      netEdgeTeam: Math.abs(hState.elo - aState.elo) < 15 ? 'even' : hState.elo > aState.elo ? 'home' : 'away',
      edgeMagnitude: round2(Math.abs(eloEdge)),
      explanation:
        Math.abs(hState.elo - aState.elo) < 15
          ? 'Clubs are separated by less than 15 Elo points across tracked seasons.'
          : `${hState.elo > aState.elo ? params.homeTeam.shortName : params.awayTeam.shortName} carries a +${Math.round(Math.abs(hState.elo - aState.elo))} Elo rating advantage.`,
    },
    {
      key: 'recent_form',
      label: 'Recent 5-Match xG & Form Momentum',
      homeValue: `${hSig.recentPpg.toFixed(2)} PPG · ${hSig.xgForAvg.toFixed(2)} xG`,
      awayValue: `${aSig.recentPpg.toFixed(2)} PPG · ${aSig.xgForAvg.toFixed(2)} xG`,
      netEdgeTeam: Math.abs(formDiff) < 0.08 ? 'even' : formDiff > 0 ? 'home' : 'away',
      edgeMagnitude: round2(Math.abs(formEdge)),
      explanation:
        Math.abs(formDiff) < 0.08
          ? 'Recent 5-match momentum and expected goal creation are balanced.'
          : `${formDiff > 0 ? params.homeTeam.shortName : params.awayTeam.shortName} brings superior 5-match PPG and expected goal momentum.`,
    },
    {
      key: 'home_advantage',
      label: 'Venue & Home Ground Factor',
      homeValue: params.neutralVenue ? 'Neutral' : params.homeTeam.stadium,
      awayValue: params.neutralVenue ? 'Neutral' : 'Travelling',
      netEdgeTeam: params.neutralVenue || venueBoost < 0.03 ? 'even' : 'home',
      edgeMagnitude: round2(venueBoost),
      explanation: params.neutralVenue
        ? 'Neutral venue setting removes home-ground scoring uplift.'
        : `${params.homeTeam.shortName} benefits from historical home-venue scoring lift (+${round2((Math.exp(venueBoost) - 1) * 100)}% goal rate).`,
    },
    {
      key: 'head_to_head',
      label: 'Head-to-Head Historical Signal',
      homeValue: `${hWins}W - ${h2hDraws}D`,
      awayValue: `${aWins}W`,
      netEdgeTeam: Math.abs(h2hDiff) < 0.06 ? 'even' : h2hDiff > 0 ? 'home' : 'away',
      edgeMagnitude: round2(Math.abs(h2hEdge)),
      explanation:
        priorH2h.length === 0
          ? 'No prior completed meetings in the selected training horizon.'
          : `Based on ${priorH2h.length} historical fixture${priorH2h.length === 1 ? '' : 's'} (${hWins} ${params.homeTeam.abbreviation} · ${h2hDraws} draws · ${aWins} ${params.awayTeam.abbreviation}).`,
    },
  ];

  return buildMatchPredictionFromParams({
    homeTeam: params.homeTeam,
    awayTeam: params.awayTeam,
    lambdaHome,
    lambdaAway,
    rho,
    neutralVenue: params.neutralVenue,
    drivers,
    matchId: params.matchId,
    matchweek: params.matchweek,
    matchDate: params.matchDate,
    venue: params.venue,
  });
}

function runWalkForwardBacktest(
  teams: TeamRecord[],
  chronologicalCompleted: MatchRecord[],
  decayHalfLifeDays: number
): BacktestMetrics {
  const n = chronologicalCompleted.length;
  if (n < 12) {
    return {
      sampleSize: 0,
      trainSize: n,
      outcomeAccuracy: 0,
      exactScoreRate: 0,
      withinOneGoalRate: 0,
      meanGoalMae: 0,
      brierScore: 0,
      recentEvaluations: [],
    };
  }

  const teamMap = new Map(teams.map((t) => [t.id, t]));
  const splitIdx = Math.max(8, Math.floor(n * 0.75));
  const initialTrain = chronologicalCompleted.slice(0, splitIdx);
  const testMatches = chronologicalCompleted.slice(splitIdx);

  // Train base parameters strictly on the earliest 75% (no future leakage!)
  const { samples: trainSamples, teamState, h2hHistory } = buildCausalFeatures(
    teams,
    initialTrain,
    decayHalfLifeDays
  );
  const teamIds = teams.map((t) => t.id);
  const baseModel = fitPoissonParameters(teamIds, trainSamples, 150);

  let outcomeHits = 0;
  let exactHits = 0;
  let withinOneGd = 0;
  let maeSum = 0;
  let brierSum = 0;
  const evaluations: BacktestMatchEvaluation[] = [];

  for (const m of testMatches) {
    const homeTeam = teamMap.get(m.homeTeamId);
    const awayTeam = teamMap.get(m.awayTeamId);
    if (!homeTeam || !awayTeam) continue;

    const pred = predictSinglePair({
      homeTeam,
      awayTeam,
      model: baseModel,
      teamState,
      h2hHistory,
      neutralVenue: false,
      matchId: m.id,
      matchweek: m.matchweek,
      matchDate: new Date(m.matchDate).toISOString(),
      venue: m.venue,
    });

    const hs = m.homeScore ?? 0;
    const as = m.awayScore ?? 0;
    const actualOutcome: 'H' | 'D' | 'A' = hs > as ? 'H' : hs === as ? 'D' : 'A';
    const predOutcome: 'H' | 'D' | 'A' =
      pred.favoredOutcome === 'home' ? 'H' : pred.favoredOutcome === 'away' ? 'A' : 'D';

    const outcomeCorrect = predOutcome === actualOutcome;
    const exactScoreHit =
      pred.predictedScoreline.homeGoals === hs && pred.predictedScoreline.awayGoals === as;
    const predGd = pred.predictedScoreline.homeGoals - pred.predictedScoreline.awayGoals;
    const actualGd = hs - as;
    const goalDiffError = Math.abs(predGd - actualGd);

    if (outcomeCorrect) outcomeHits += 1;
    if (exactScoreHit) exactHits += 1;
    if (goalDiffError <= 1) withinOneGd += 1;

    maeSum += (Math.abs(pred.expectedHomeGoals - hs) + Math.abs(pred.expectedAwayGoals - as)) / 2;

    const pH = pred.homeWinProb / 100;
    const pD = pred.drawProb / 100;
    const pA = pred.awayWinProb / 100;
    const oH = actualOutcome === 'H' ? 1 : 0;
    const oD = actualOutcome === 'D' ? 1 : 0;
    const oA = actualOutcome === 'A' ? 1 : 0;
    brierSum += Math.pow(pH - oH, 2) + Math.pow(pD - oD, 2) + Math.pow(pA - oA, 2);

    evaluations.push({
      matchId: m.id,
      matchDate: new Date(m.matchDate).toISOString(),
      matchweek: m.matchweek,
      homeAbbr: homeTeam.abbreviation,
      awayAbbr: awayTeam.abbreviation,
      homeName: homeTeam.shortName,
      awayName: awayTeam.shortName,
      predictedScore: `${pred.predictedScoreline.homeGoals}-${pred.predictedScoreline.awayGoals}`,
      actualScore: `${hs}-${as}`,
      expectedGoals: `${pred.expectedHomeGoals.toFixed(2)} - ${pred.expectedAwayGoals.toFixed(2)}`,
      predictedOutcome: predOutcome,
      actualOutcome,
      outcomeCorrect,
      exactScoreHit,
      goalDiffError,
    });

    // Advance causal Elo/Form/H2H state AFTER evaluating this out-of-sample test fixture
    const hState = teamState.get(m.homeTeamId) ?? { elo: 1500, results: [] };
    const aState = teamState.get(m.awayTeamId) ?? { elo: 1500, results: [] };
    const hXg = m.homeXg != null && !Number.isNaN(Number(m.homeXg)) ? Number(m.homeXg) : hs;
    const aXg = m.awayXg != null && !Number.isNaN(Number(m.awayXg)) ? Number(m.awayXg) : as;

    const expH = 1 / (1 + Math.pow(10, (aState.elo - (hState.elo + 55)) / 400));
    const actH = hs > as ? 1 : hs === as ? 0.5 : 0;
    const k = 24 * (1 + 0.35 * Math.log(1 + Math.abs(hs - as)));
    const delta = k * (actH - expH);
    hState.elo += delta;
    aState.elo -= delta;
    hState.results.push({ points: hs > as ? 3 : hs === as ? 1 : 0, gf: hs, ga: as, xgFor: hXg, xgAgainst: aXg });
    aState.results.push({ points: as > hs ? 3 : as === hs ? 1 : 0, gf: as, ga: hs, xgFor: aXg, xgAgainst: hXg });
    teamState.set(m.homeTeamId, hState);
    teamState.set(m.awayTeamId, aState);

    const minId = Math.min(m.homeTeamId, m.awayTeamId);
    const maxId = Math.max(m.homeTeamId, m.awayTeamId);
    const key = `${minId}-${maxId}`;
    const list = h2hHistory.get(key) ?? [];
    list.push({
      winnerTeamId: hs > as ? m.homeTeamId : as > hs ? m.awayTeamId : null,
      gdFromFirst: m.homeTeamId === minId ? hs - as : as - hs,
      firstId: minId,
    });
    h2hHistory.set(key, list);
  }

  const count = evaluations.length;
  return {
    sampleSize: count,
    trainSize: initialTrain.length,
    outcomeAccuracy: count > 0 ? round2((outcomeHits / count) * 100) : 0,
    exactScoreRate: count > 0 ? round2((exactHits / count) * 100) : 0,
    withinOneGoalRate: count > 0 ? round2((withinOneGd / count) * 100) : 0,
    meanGoalMae: count > 0 ? round2(maeSum / count) : 0,
    brierScore: count > 0 ? round2(brierSum / count) : 0,
    recentEvaluations: evaluations.slice(-8).reverse(),
  };
}

export function trainScorelineModel(
  teams: TeamRecord[],
  matches: MatchRecord[],
  options?: {
    horizon?: TrainingHorizon;
    activeSeasonId?: number;
    decayHalfLifeDays?: number;
  }
): TrainedScorelineModel {
  const horizon: TrainingHorizon = options?.horizon ?? 'all';
  const decayHalfLifeDays = options?.decayHalfLifeDays ?? 260;

  let completed = matches
    .filter(isCompletedMatch)
    .sort((a, b) => parseTimestamp(a.matchDate) - parseTimestamp(b.matchDate));

  if (horizon === 'current_season' && options?.activeSeasonId) {
    const seasonOnly = completed.filter((m) => m.seasonId === options.activeSeasonId);
    if (seasonOnly.length > 0) {
      completed = seasonOnly;
    }
  } else if (horizon === 'recent_3_seasons') {
    const seasonLatest = new Map<number, number>();
    for (const m of completed) {
      const ts = parseTimestamp(m.matchDate);
      if (ts > (seasonLatest.get(m.seasonId) ?? 0)) {
        seasonLatest.set(m.seasonId, ts);
      }
    }
    const recentSeasonIds = new Set(
      Array.from(seasonLatest.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([sid]) => sid)
    );
    const filtered = completed.filter((m) => recentSeasonIds.has(m.seasonId));
    if (filtered.length > 0) {
      completed = filtered;
    }
  }

  const activeTeams = teams.filter((t) => t.active);
  const teamIds = (activeTeams.length > 0 ? activeTeams : teams).map((t) => t.id);
  const teamMap = new Map(teams.map((t) => [t.id, t]));

  const { samples, teamState, h2hHistory, latestMs } = buildCausalFeatures(
    teams,
    completed,
    decayHalfLifeDays
  );

  const fitted = fitPoissonParameters(teamIds, samples, 180);
  const backtest = runWalkForwardBacktest(teams, completed, decayHalfLifeDays);

  const teamStrengths: TeamModelStrength[] = (activeTeams.length > 0 ? activeTeams : teams)
    .map((team) => {
      const st = teamState.get(team.id) ?? { elo: 1500, results: [] };
      const sig = computeRollingSignals(st);
      const att = fitted.attack.get(team.id) ?? 0;
      const def = fitted.defense.get(team.id) ?? 0;
      return {
        team,
        matchesStudied: st.results.length,
        eloRating: Math.round(st.elo),
        attackRating: round2(att),
        defenseRating: round2(-def), // positive = better defensive resistance
        recentFormPpg: sig.recentPpg,
        recentXgForPerGame: sig.xgForAvg,
        recentXgAgainstPerGame: sig.xgAgainstAvg,
        projectedAttackGoals: round2(Math.exp(fitted.mu + fitted.gamma * 0.5 + att)),
        projectedDefenseConceded: round2(Math.exp(fitted.mu + fitted.gamma * 0.5 + def)),
      };
    })
    .sort((a, b) => b.eloRating - a.eloRating);

  return {
    horizon,
    matchesTrained: completed.length,
    epochsRun: fitted.epochsRun,
    baseRateMu: round2(fitted.mu),
    homeAdvantageGamma: round2(fitted.gamma),
    dixonColesRho: fitted.rho,
    eloWeight: round2(fitted.wElo),
    formWeight: round2(fitted.wForm),
    h2hWeight: round2(fitted.wH2h),
    referenceDateIso: new Date(latestMs).toISOString(),
    teamStrengths,
    backtest,
    predictMatchup(homeTeamId, awayTeamId, matchOpts) {
      if (homeTeamId === awayTeamId) return null;
      const homeTeam = teamMap.get(homeTeamId);
      const awayTeam = teamMap.get(awayTeamId);
      if (!homeTeam || !awayTeam) return null;

      return predictSinglePair({
        homeTeam,
        awayTeam,
        model: fitted,
        teamState,
        h2hHistory,
        neutralVenue: Boolean(matchOpts?.neutralVenue),
        matchId: matchOpts?.matchId,
        matchweek: matchOpts?.matchweek,
        matchDate: matchOpts?.matchDate,
        venue: matchOpts?.venue,
      });
    },
  };
}
