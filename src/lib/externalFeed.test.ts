import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeClubNameForMatch,
  summarizeTheSportsDbResponse,
  toTheSportsDbSeason,
} from './externalFeed';

test('toTheSportsDbSeason maps short and full season formats accurately', () => {
  assert.equal(toTheSportsDbSeason('2026/27'), '2026-2027');
  assert.equal(toTheSportsDbSeason('2025/2026'), '2025-2026');
  assert.equal(toTheSportsDbSeason('2026-2027'), '2026-2027');
  assert.equal(toTheSportsDbSeason(undefined), '2026-2027');
});

test('normalizeClubNameForMatch strips SC/FC suffixes cleanly', () => {
  assert.equal(normalizeClubNameForMatch('Medeama SC'), 'medeama');
  assert.equal(normalizeClubNameForMatch('Asante Kotoko'), 'asante kotoko');
});

test('summarizeTheSportsDbResponse counts league records and matches tracked clubs', () => {
  const summary = summarizeTheSportsDbResponse({
    tablePayload: {
      table: [
        { strTeam: 'Medeama', intPlayed: '12', intPoints: '27' },
        { strTeam: 'Hearts of Oak', intPlayed: '12', intPoints: '22' },
        { strTeam: 'Bechem United', intPlayed: '12', intPoints: '22' },
      ],
    },
    eventsPayload: {
      events: [
        { idEvent: '1', strHomeTeam: 'Asante Kotoko', strAwayTeam: 'Hearts of Oak' },
        { idEvent: '2', strHomeTeam: 'Bechem United', strAwayTeam: 'Bibiani Gold Stars' },
        { idEvent: '3', strHomeTeam: 'Vision', strAwayTeam: 'Young Apostles' },
      ],
    },
    trackedClubNames: [
      'Asante Kotoko',
      'Hearts of Oak',
      'Medeama SC',
      'Aduana Stars',
      'Bibiani Gold Stars',
    ],
  });

  assert.equal(summary.standingsCount, 3);
  assert.equal(summary.eventsCount, 3);
  assert.equal(summary.matchedTrackedEvents, 2);
  assert.deepEqual(summary.trackedClubsMatched.sort(), [
    'Asante Kotoko',
    'Bibiani Gold Stars',
    'Hearts of Oak',
    'Medeama SC',
  ]);
});
