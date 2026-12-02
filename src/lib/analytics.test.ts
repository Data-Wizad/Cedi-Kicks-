import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateStandings,
  calculateHeadToHead,
  calculateMatchweekTrends,
  generateAnalyticalInsights,
  parseAndValidateMatchCsv,
  validateMatchPayload,
  type MatchRecord,
  type TeamRecord,
} from './analytics';

const mockTeams: TeamRecord[] = [
  {
    id: 1,
    name: 'Asante Kotoko',
    slug: 'asante-kotoko',
    shortName: 'Kotoko',
    abbreviation: 'KOT',
    logoUrl: '/crests/kot.svg',
    stadium: 'Baba Yara Sports Stadium',
    city: 'Kumasi',
    foundedYear: 1935,
    primaryColor: '#DC2626',
    secondaryColor: '#FFFFFF',
    description: 'Porcupine Warriors',
    active: true,
  },
  {
    id: 2,
    name: 'Hearts of Oak',
    slug: 'hearts-of-oak',
    shortName: 'Hearts',
    abbreviation: 'HEA',
    logoUrl: '/crests/hea.svg',
    stadium: 'Accra Sports Stadium',
    city: 'Accra',
    foundedYear: 1911,
    primaryColor: '#EAB308',
    secondaryColor: '#1D4ED8',
    description: 'Phobia',
    active: true,
  },
  {
    id: 3,
    name: 'Medeama SC',
    slug: 'medeama-sc',
    shortName: 'Medeama',
    abbreviation: 'MED',
    logoUrl: '/crests/med.svg',
    stadium: 'TnA Stadium',
    city: 'Tarkwa',
    foundedYear: 2002,
    primaryColor: '#7E22CE',
    secondaryColor: '#FACC15',
    description: 'Mauve and Yellow',
    active: true,
  },
];

function makeMatch(partial: Partial<MatchRecord> & { id: number; homeTeamId: number; awayTeamId: number }): MatchRecord {
  return {
    seasonId: 1,
    competitionId: 1,
    matchweek: 1,
    matchDate: '2026-10-10T15:00:00.000Z',
    venue: 'Baba Yara Sports Stadium',
    homeScore: 0,
    awayScore: 0,
    homeYellowCards: 1,
    awayYellowCards: 1,
    homeRedCards: 0,
    awayRedCards: 0,
    status: 'completed',
    ...partial,
  };
}

test('Win case: Home 2-0 Away awards 3 points to home and 0 to away', () => {
  const matches = [makeMatch({ id: 1, homeTeamId: 1, awayTeamId: 2, homeScore: 2, awayScore: 0 })];
  const standings = calculateStandings(mockTeams, matches);
  const home = standings.find((s) => s.team.id === 1)!;
  const away = standings.find((s) => s.team.id === 2)!;

  assert.equal(home.points, 3);
  assert.equal(home.wins, 1);
  assert.equal(home.cleanSheets, 1);
  assert.equal(home.goalDifference, 2);
  assert.equal(away.points, 0);
  assert.equal(away.losses, 1);
  assert.equal(away.goalDifference, -2);
  assert.equal(home.position, 1);
});

test('Draw case: Home 1-1 Away awards 1 point to each team', () => {
  const matches = [makeMatch({ id: 2, homeTeamId: 1, awayTeamId: 2, homeScore: 1, awayScore: 1 })];
  const standings = calculateStandings(mockTeams, matches);
  const home = standings.find((s) => s.team.id === 1)!;
  const away = standings.find((s) => s.team.id === 2)!;

  assert.equal(home.points, 1);
  assert.equal(home.draws, 1);
  assert.equal(away.points, 1);
  assert.equal(away.draws, 1);
  assert.equal(home.pointsPerGame, 1);
});

test('Loss case: Home 0-2 Away awards 0 points to home and 3 points to away', () => {
  const matches = [makeMatch({ id: 3, homeTeamId: 1, awayTeamId: 2, homeScore: 0, awayScore: 2 })];
  const standings = calculateStandings(mockTeams, matches);
  const home = standings.find((s) => s.team.id === 1)!;
  const away = standings.find((s) => s.team.id === 2)!;

  assert.equal(home.points, 0);
  assert.equal(home.losses, 1);
  assert.equal(away.points, 3);
  assert.equal(away.wins, 1);
  assert.equal(away.away.points, 3);
  assert.equal(away.position, 1);
});

test('Form streaks, home/away splits, and trends calculate accurately across matchweeks', () => {
  const matches: MatchRecord[] = [
    makeMatch({ id: 10, matchweek: 1, matchDate: '2026-09-12T15:00:00Z', homeTeamId: 1, awayTeamId: 2, homeScore: 2, awayScore: 1 }),
    makeMatch({ id: 11, matchweek: 2, matchDate: '2026-09-19T15:00:00Z', homeTeamId: 2, awayTeamId: 3, homeScore: 1, awayScore: 1 }),
    makeMatch({ id: 12, matchweek: 3, matchDate: '2026-09-26T15:00:00Z', homeTeamId: 3, awayTeamId: 1, homeScore: 0, awayScore: 3 }),
  ];

  const standings = calculateStandings(mockTeams, matches);
  const kotoko = standings.find((s) => s.team.id === 1)!;
  assert.equal(kotoko.position, 1);
  assert.equal(kotoko.points, 6);
  assert.equal(kotoko.form.currentWinningStreak, 2);
  assert.equal(kotoko.form.currentUnbeatenStreak, 2);
  assert.equal(kotoko.home.points, 3);
  assert.equal(kotoko.away.points, 3);

  const trends = calculateMatchweekTrends(mockTeams, matches);
  assert.equal(trends[1].length, 2);
  assert.equal(trends[1][1].points, 6);
  assert.equal(trends[1][1].position, 1);

  const h2h = calculateHeadToHead(mockTeams[0], mockTeams[1], matches);
  assert.equal(h2h.totalMeetings, 1);
  assert.equal(h2h.team1Wins, 1);

  const insights = generateAnalyticalInsights(standings);
  assert.ok(insights.length >= 4);
});

test('CSV validation catches invalid teams, negative scores, and self-matches', () => {
  const csv = [
    'date,home_team,away_team,home_score,away_score,competition',
    '2026-10-10,Asante Kotoko,Hearts of Oak,2,1,Ghana Premier League',
    '2026-10-12,Asante Kotoko,Asante Kotoko,1,0,Ghana Premier League',
    '2026-10-14,Hearts of Oak,Medeama SC,-1,2,Ghana Premier League',
    'invalid-date,Medeama SC,Asante Kotoko,1,1,Ghana Premier League',
  ].join('\n');

  const result = parseAndValidateMatchCsv(csv, mockTeams);
  assert.equal(result.totalRecords, 4);
  assert.equal(result.validCount, 1);
  assert.equal(result.invalidCount, 3);
});

test('Match payload validation rejects self-play and negative values', () => {
  assert.ok(validateMatchPayload({ homeTeamId: 1, awayTeamId: 1, status: 'scheduled' }));
  assert.ok(
    validateMatchPayload({
      homeTeamId: 1,
      awayTeamId: 2,
      homeScore: -1,
      awayScore: 2,
      status: 'completed',
    })
  );
  assert.equal(
    validateMatchPayload({
      homeTeamId: 1,
      awayTeamId: 2,
      homeScore: 2,
      awayScore: 1,
      homeRedCards: 1,
      status: 'completed',
    }),
    null
  );
});
