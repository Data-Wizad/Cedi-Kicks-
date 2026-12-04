import test from 'node:test';
import assert from 'node:assert/strict';
import type { MatchRecord, TeamRecord } from './analytics';
import { trainScorelineModel } from './mlPredictor';

function makeTeam(id: number, name: string, abbr: string): TeamRecord {
  return {
    id,
    name,
    slug: abbr.toLowerCase(),
    shortName: name,
    abbreviation: abbr,
    logoUrl: `/crests/${abbr.toLowerCase()}.svg`,
    stadium: `${name} Arena`,
    city: 'Accra',
    foundedYear: 1950,
    primaryColor: '#047857',
    secondaryColor: '#FFFFFF',
    description: `${name} club`,
    active: true,
  };
}

function buildSyntheticLeagueHistory(): { teams: TeamRecord[]; matches: MatchRecord[] } {
  const teams = [
    makeTeam(1, 'Powerhouse FC', 'PWR'),
    makeTeam(2, 'Solid City', 'SOL'),
    makeTeam(3, 'Midtable United', 'MID'),
    makeTeam(4, 'Strugglers FC', 'STR'),
  ];

  // Construct 32 deterministic completed matches across 2 seasons where Powerhouse FC consistently dominates Strugglers FC
  const matches: MatchRecord[] = [];
  let id = 1;
  const baseTime = new Date('2025-01-10T15:00:00Z').getTime();

  const patterns: Array<[number, number, number, number, number, number]> = [
    [1, 4, 3, 0, 2.6, 0.4],
    [2, 3, 2, 1, 1.7, 0.9],
    [4, 1, 0, 2, 0.5, 2.1],
    [3, 2, 1, 1, 1.1, 1.2],
    [1, 3, 2, 0, 2.0, 0.6],
    [2, 4, 2, 0, 1.9, 0.5],
    [3, 1, 1, 2, 0.9, 1.8],
    [4, 2, 0, 1, 0.6, 1.5],
    [1, 2, 2, 1, 1.9, 1.0],
    [3, 4, 1, 0, 1.4, 0.6],
    [2, 1, 1, 1, 1.2, 1.3],
    [4, 3, 1, 2, 0.8, 1.6],
  ];

  for (let cycle = 0; cycle < 3; cycle++) {
    const seasonId = cycle < 2 ? 1 : 2;
    for (let i = 0; i < patterns.length; i++) {
      const [h, a, hs, as, hxg, axg] = patterns[i];
      matches.push({
        id: id++,
        seasonId,
        competitionId: 1,
        matchweek: i + 1,
        homeTeamId: h,
        awayTeamId: a,
        matchDate: new Date(baseTime + id * 5 * 24 * 60 * 60 * 1000).toISOString(),
        venue: 'Test Stadium',
        homeScore: hs,
        awayScore: as,
        homeXg: hxg,
        awayXg: axg,
        homeYellowCards: 1,
        awayYellowCards: 1,
        homeRedCards: 0,
        awayRedCards: 0,
        status: 'completed',
      });
    }
  }

  return { teams, matches };
}

test('scoreline probabilities normalize cleanly and 1X2 probabilities sum to 100', () => {
  const { teams, matches } = buildSyntheticLeagueHistory();
  const model = trainScorelineModel(teams, matches, { horizon: 'all' });

  const pred = model.predictMatchup(1, 4);
  assert.ok(pred, 'prediction should be generated for distinct teams');

  assert.equal(pred.homeWinProb + pred.drawProb + pred.awayWinProb, 100);
  assert.ok(pred.expectedHomeGoals > pred.expectedAwayGoals, 'stronger home side must have higher xG');
  assert.ok(pred.homeWinProb > pred.awayWinProb, 'Powerhouse FC must be favored over Strugglers FC');
  assert.equal(pred.heatmapMatrix.length, 5);
  assert.equal(pred.heatmapMatrix[0].length, 5);

  const top = pred.topScorelines[0];
  assert.equal(top.homeGoals, pred.predictedScoreline.homeGoals);
  assert.equal(top.awayGoals, pred.predictedScoreline.awayGoals);
  assert.ok(pred.predictedScoreline.homeGoals >= pred.predictedScoreline.awayGoals);
});

test('model strength rankings reflect historical performance and home advantage boosts home xG', () => {
  const { teams, matches } = buildSyntheticLeagueHistory();
  const model = trainScorelineModel(teams, matches);

  assert.equal(model.teamStrengths[0].team.id, 1, 'Powerhouse FC should hold top Elo rating');
  assert.equal(
    model.teamStrengths[model.teamStrengths.length - 1].team.id,
    4,
    'Strugglers FC should rank lowest in Elo'
  );

  const homeMatch = model.predictMatchup(2, 3, { neutralVenue: false })!;
  const neutralMatch = model.predictMatchup(2, 3, { neutralVenue: true })!;
  assert.ok(
    homeMatch.homeWinProb >= neutralMatch.homeWinProb,
    'home venue should give equal or higher win probability than neutral venue'
  );
});

test('walk-forward backtest runs out-of-sample validation and computes bounded metrics', () => {
  const { teams, matches } = buildSyntheticLeagueHistory();
  const model = trainScorelineModel(teams, matches);

  assert.ok(model.backtest.sampleSize > 0, 'backtest sample size must be positive');
  assert.ok(model.backtest.trainSize >= 8, 'training split must precede test matches');
  assert.ok(model.backtest.outcomeAccuracy >= 0 && model.backtest.outcomeAccuracy <= 100);
  assert.ok(model.backtest.withinOneGoalRate >= model.backtest.exactScoreRate);
  assert.ok(Number.isFinite(model.backtest.meanGoalMae) && model.backtest.meanGoalMae >= 0);
  assert.ok(Number.isFinite(model.backtest.brierScore) && model.backtest.brierScore >= 0);
  assert.ok(model.backtest.recentEvaluations.length > 0);
});

test('horizon filtering and invalid same-team matchup guard work cleanly', () => {
  const { teams, matches } = buildSyntheticLeagueHistory();
  const recentModel = trainScorelineModel(teams, matches, {
    horizon: 'current_season',
    activeSeasonId: 2,
  });

  assert.equal(recentModel.matchesTrained, 12);
  assert.equal(recentModel.predictMatchup(1, 1), null, 'same-team prediction must return null');

  const emptyModel = trainScorelineModel(teams, []);
  const fallbackPred = emptyModel.predictMatchup(1, 2);
  assert.ok(fallbackPred, 'empty history still produces valid prior-based prediction');
  assert.equal(fallbackPred.homeWinProb + fallbackPred.drawProb + fallbackPred.awayWinProb, 100);
});
