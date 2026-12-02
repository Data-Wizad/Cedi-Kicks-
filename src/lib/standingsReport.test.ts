import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateAnalyticalRankings,
  calculateStandings,
  type MatchRecord,
  type TeamRecord,
} from './analytics';
import { buildStandingsPdfFilename, buildStandingsReportData } from './standingsReport';
import { createStandingsPdfBlob } from './pdfExport';

const mockTeams: TeamRecord[] = [
  {
    id: 1,
    name: 'Asante Kotoko',
    slug: 'asante-kotoko',
    shortName: 'Kotoko',
    abbreviation: 'KOT',
    logoUrl: '/crests/kotoko.svg',
    stadium: 'Baba Yara Stadium',
    city: 'Kumasi',
    foundedYear: 1935,
    primaryColor: '#C8102E',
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
    logoUrl: '/crests/hearts-of-oak.png',
    stadium: 'Accra Sports Stadium',
    city: 'Accra',
    foundedYear: 1911,
    primaryColor: '#D4AF37',
    secondaryColor: '#0B3D91',
    description: 'Phobians',
    active: true,
  },
];

const mockMatches: MatchRecord[] = [
  {
    id: 101,
    seasonId: 1,
    competitionId: 1,
    matchweek: 1,
    homeTeamId: 1,
    awayTeamId: 2,
    matchDate: '2026-09-12T15:00:00Z',
    venue: 'Baba Yara Stadium',
    homeScore: 2,
    awayScore: 0,
    homeYellowCards: 1,
    awayYellowCards: 2,
    homeRedCards: 0,
    awayRedCards: 0,
    status: 'completed',
  },
  {
    id: 102,
    seasonId: 1,
    competitionId: 1,
    matchweek: 2,
    homeTeamId: 2,
    awayTeamId: 1,
    matchDate: '2026-09-19T15:00:00Z',
    venue: 'Accra Sports Stadium',
    homeScore: 1,
    awayScore: 1,
    homeYellowCards: 2,
    awayYellowCards: 1,
    homeRedCards: 0,
    awayRedCards: 0,
    status: 'completed',
  },
];

test('buildStandingsPdfFilename formats season and split safely', () => {
  assert.equal(
    buildStandingsPdfFilename('Season 2026/27', 'overall'),
    'cedi-kicks-standings-2026-27-overall.pdf'
  );
  assert.equal(
    buildStandingsPdfFilename('All Seasons', 'away'),
    'cedi-kicks-standings-all-seasons-away.pdf'
  );
});

test('buildStandingsReportData switches metrics cleanly between overall, home, and away splits', () => {
  const standings = calculateStandings(mockTeams, mockMatches);
  const rankings = calculateAnalyticalRankings(standings);

  const overall = buildStandingsReportData({
    standings,
    analyticalRankings: rankings,
    splitMode: 'overall',
    seasonLabel: '2026/27',
    generatedAt: new Date('2026-12-02T12:00:00Z'),
  });

  assert.equal(overall.seasonLabel, 'Season 2026/27');
  assert.equal(overall.splitLabel, 'Overall Standings');
  assert.equal(overall.rows.length, 2);
  assert.equal(overall.rows[0].teamName, 'Asante Kotoko');
  assert.equal(overall.rows[0].pts, 4);
  assert.equal(overall.rows[0].gdLabel, '+2');
  assert.equal(overall.rows[0].form, 'W D');
  assert.equal(overall.rows[1].gdLabel, '-2');
  assert.equal(overall.leaders.length, 8);

  const home = buildStandingsReportData({
    standings,
    analyticalRankings: rankings,
    splitMode: 'home',
    seasonLabel: '2026/27',
  });
  assert.equal(home.splitLabel, 'Home Record');
  assert.equal(home.rows[0].mp, 1);
  assert.equal(home.rows[0].pts, 3);
  assert.equal(home.rows[1].pts, 1);

  const away = buildStandingsReportData({
    standings,
    analyticalRankings: rankings,
    splitMode: 'away',
    seasonLabel: 'All Seasons',
  });
  assert.equal(away.seasonLabel, 'All Seasons');
  assert.equal(away.rows[0].mp, 1);
  assert.equal(away.rows[0].pts, 1);
  assert.equal(away.rows[1].pts, 0);
});

test('createStandingsPdfBlob produces a valid non-empty PDF binary', async () => {
  const standings = calculateStandings(mockTeams, mockMatches);
  const rankings = calculateAnalyticalRankings(standings);
  const report = buildStandingsReportData({
    standings,
    analyticalRankings: rankings,
    splitMode: 'overall',
    seasonLabel: '2026/27',
    generatedAt: new Date('2026-12-02T12:00:00Z'),
  });

  const blob = createStandingsPdfBlob(report);
  assert.equal(blob.type, 'application/pdf');
  assert.ok(blob.size > 1500, `Expected PDF size > 1500 bytes, got ${blob.size}`);
  const header = await blob.slice(0, 5).text();
  assert.equal(header, '%PDF-');
});

