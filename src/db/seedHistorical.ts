import { eq, inArray, sql } from 'drizzle-orm';
import { db } from './index.ts';
import {
  competitions,
  matchEvents,
  matches,
  playerMatchStats,
  players,
  seasons,
  teams,
} from './schema.ts';

interface SeasonSpec {
  seasonId: number;
  seasonName: string;
  yearBase: number; // e.g. 2023 for 2023/24
  // 20 fixture scorelines (hs, as, attendance, referee)
  scores: Array<{
    hs: number;
    as: number;
    att: number;
    ref: string;
  }>;
}

// Fixed 20-fixture pairing schedule (MW 1-10)
const FIXTURE_PAIRINGS = [
  // MW 1 (Team 5 bye)
  { mw: 1, homeId: 1, awayId: 2, monthOffset: 0, day: 15 },
  { mw: 1, homeId: 3, awayId: 4, monthOffset: 0, day: 16 },
  // MW 2 (Team 4 bye)
  { mw: 2, homeId: 5, awayId: 1, monthOffset: 0, day: 22 },
  { mw: 2, homeId: 2, awayId: 3, monthOffset: 0, day: 23 },
  // MW 3 (Team 2 bye)
  { mw: 3, homeId: 4, awayId: 5, monthOffset: 1, day: 6 },
  { mw: 3, homeId: 1, awayId: 3, monthOffset: 1, day: 7 },
  // MW 4 (Team 1 bye)
  { mw: 4, homeId: 2, awayId: 4, monthOffset: 1, day: 20 },
  { mw: 4, homeId: 3, awayId: 5, monthOffset: 1, day: 21 },
  // MW 5 (Team 3 bye)
  { mw: 5, homeId: 4, awayId: 1, monthOffset: 2, day: 10 },
  { mw: 5, homeId: 5, awayId: 2, monthOffset: 2, day: 11 },
  // MW 6 (Return legs: Team 5 bye)
  { mw: 6, homeId: 2, awayId: 1, monthOffset: 3, day: 14 },
  { mw: 6, homeId: 4, awayId: 3, monthOffset: 3, day: 15 },
  // MW 7 (Team 4 bye)
  { mw: 7, homeId: 1, awayId: 5, monthOffset: 4, day: 5 },
  { mw: 7, homeId: 3, awayId: 2, monthOffset: 4, day: 6 },
  // MW 8 (Team 2 bye)
  { mw: 8, homeId: 5, awayId: 4, monthOffset: 5, day: 3 },
  { mw: 8, homeId: 3, awayId: 1, monthOffset: 5, day: 4 },
  // MW 9 (Team 1 bye)
  { mw: 9, homeId: 4, awayId: 2, monthOffset: 6, day: 8 },
  { mw: 9, homeId: 5, awayId: 3, monthOffset: 6, day: 9 },
  // MW 10 (Team 3 bye)
  { mw: 10, homeId: 1, awayId: 4, monthOffset: 7, day: 1 },
  { mw: 10, homeId: 2, awayId: 5, monthOffset: 7, day: 2 },
];

const HISTORICAL_SEASONS: SeasonSpec[] = [
  // -------------------------------------------------------------
  // Season 2021/22 (id=8)
  // Historical story: Asante Kotoko champions!
  // Kotoko tops table (19 pts), Aduana 2nd (15 pts), Medeama 3rd (13 pts)
  // -------------------------------------------------------------
  {
    seasonId: 8,
    seasonName: '2021/22',
    yearBase: 2021,
    scores: [
      { hs: 2, as: 0, att: 28900, ref: 'Daniel Laryea' },      // 1 vs 2 (Kotoko 2-0 Hearts)
      { hs: 2, as: 1, att: 8400, ref: 'Julian Nunoo' },        // 3 vs 4 (Medeama 2-1 Aduana)
      { hs: 0, as: 1, att: 6500, ref: 'Maxwell Hanson' },      // 5 vs 1 (Bibiani 0-1 Kotoko)
      { hs: 1, as: 1, att: 18200, ref: 'Selorm Yao Bless' },   // 2 vs 3 (Hearts 1-1 Medeama)
      { hs: 2, as: 0, att: 7200, ref: 'Charles Bulu' },        // 4 vs 5 (Aduana 2-0 Bibiani)
      { hs: 2, as: 0, att: 24500, ref: 'Adaari Abdul Latif' }, // 1 vs 3 (Kotoko 2-0 Medeama)
      { hs: 1, as: 1, att: 19800, ref: 'Daniel Laryea' },      // 2 vs 4 (Hearts 1-1 Aduana)
      { hs: 2, as: 1, att: 7800, ref: 'Julian Nunoo' },        // 3 vs 5 (Medeama 2-1 Bibiani)
      { hs: 1, as: 1, att: 8100, ref: 'Charles Bulu' },        // 4 vs 1 (Aduana 1-1 Kotoko)
      { hs: 1, as: 0, att: 6900, ref: 'Maxwell Hanson' },      // 5 vs 2 (Bibiani 1-0 Hearts)
      // Return legs
      { hs: 0, as: 1, att: 32000, ref: 'Daniel Laryea' },      // 2 vs 1 (Hearts 0-1 Kotoko)
      { hs: 2, as: 0, att: 7500, ref: 'Selorm Yao Bless' },    // 4 vs 3 (Aduana 2-0 Medeama)
      { hs: 3, as: 0, att: 26000, ref: 'Adaari Abdul Latif' }, // 1 vs 5 (Kotoko 3-0 Bibiani)
      { hs: 2, as: 1, att: 8900, ref: 'Julian Nunoo' },        // 3 vs 2 (Medeama 2-1 Hearts)
      { hs: 1, as: 1, att: 6200, ref: 'Charles Bulu' },        // 5 vs 4 (Bibiani 1-1 Aduana)
      { hs: 1, as: 2, att: 9400, ref: 'Daniel Laryea' },       // 3 vs 1 (Medeama 1-2 Kotoko)
      { hs: 2, as: 0, att: 7600, ref: 'Maxwell Hanson' },      // 4 vs 2 (Aduana 2-0 Hearts)
      { hs: 1, as: 1, att: 6400, ref: 'Selorm Yao Bless' },    // 5 vs 3 (Bibiani 1-1 Medeama)
      { hs: 1, as: 2, att: 27100, ref: 'Daniel Laryea' },      // 1 vs 4 (Kotoko 1-2 Aduana)
      { hs: 2, as: 1, att: 21500, ref: 'Julian Nunoo' },       // 2 vs 5 (Hearts 2-1 Bibiani)
    ],
  },

  // -------------------------------------------------------------
  // Season 2022/23 (id=7)
  // Historical story: Medeama SC historic first league championship!
  // Medeama champions (18 pts), Aduana 2nd (16 pts), Kotoko 3rd (13 pts)
  // -------------------------------------------------------------
  {
    seasonId: 7,
    seasonName: '2022/23',
    yearBase: 2022,
    scores: [
      { hs: 1, as: 1, att: 29800, ref: 'Daniel Laryea' },      // 1 vs 2 (Kotoko 1-1 Hearts)
      { hs: 2, as: 0, att: 9100, ref: 'Adaari Abdul Latif' },  // 3 vs 4 (Medeama 2-0 Aduana)
      { hs: 1, as: 1, att: 6800, ref: 'Julian Nunoo' },        // 5 vs 1 (Bibiani 1-1 Kotoko)
      { hs: 0, as: 1, att: 20400, ref: 'Charles Bulu' },       // 2 vs 3 (Hearts 0-1 Medeama)
      { hs: 2, as: 1, att: 7300, ref: 'Maxwell Hanson' },      // 4 vs 5 (Aduana 2-1 Bibiani)
      { hs: 1, as: 2, att: 25100, ref: 'Daniel Laryea' },      // 1 vs 3 (Kotoko 1-2 Medeama)
      { hs: 1, as: 0, att: 18900, ref: 'Selorm Yao Bless' },   // 2 vs 4 (Hearts 1-0 Aduana)
      { hs: 2, as: 0, att: 8800, ref: 'Julian Nunoo' },        // 3 vs 5 (Medeama 2-0 Bibiani)
      { hs: 1, as: 0, att: 7900, ref: 'Charles Bulu' },        // 4 vs 1 (Aduana 1-0 Kotoko)
      { hs: 2, as: 1, att: 6700, ref: 'Adaari Abdul Latif' },  // 5 vs 2 (Bibiani 2-1 Hearts)
      // Return legs
      { hs: 1, as: 2, att: 30500, ref: 'Daniel Laryea' },      // 2 vs 1 (Hearts 1-2 Kotoko)
      { hs: 1, as: 1, att: 7800, ref: 'Maxwell Hanson' },      // 4 vs 3 (Aduana 1-1 Medeama)
      { hs: 2, as: 1, att: 23400, ref: 'Selorm Yao Bless' },   // 1 vs 5 (Kotoko 2-1 Bibiani)
      { hs: 3, as: 1, att: 9600, ref: 'Julian Nunoo' },        // 3 vs 2 (Medeama 3-1 Hearts)
      { hs: 0, as: 1, att: 6100, ref: 'Charles Bulu' },        // 5 vs 4 (Bibiani 0-1 Aduana)
      { hs: 1, as: 1, att: 10100, ref: 'Daniel Laryea' },      // 3 vs 1 (Medeama 1-1 Kotoko)
      { hs: 3, as: 0, att: 7400, ref: 'Adaari Abdul Latif' },  // 4 vs 2 (Aduana 3-0 Hearts)
      { hs: 1, as: 0, att: 6300, ref: 'Maxwell Hanson' },      // 5 vs 3 (Bibiani 1-0 Medeama)
      { hs: 2, as: 1, att: 26800, ref: 'Julian Nunoo' },       // 1 vs 4 (Kotoko 2-1 Aduana)
      { hs: 1, as: 1, att: 19500, ref: 'Selorm Yao Bless' },   // 2 vs 5 (Hearts 1-1 Bibiani)
    ],
  },

  // -------------------------------------------------------------
  // Season 2023/24 (id=6)
  // Historical story: Aduana Stars / Kotoko / Medeama title fight!
  // Aduana champions (17 pts), Kotoko 2nd (15 pts), Medeama 3rd (14 pts), Bibiani 4th (12 pts), Hearts 5th (8 pts)
  // -------------------------------------------------------------
  {
    seasonId: 6,
    seasonName: '2023/24',
    yearBase: 2023,
    scores: [
      { hs: 2, as: 1, att: 31000, ref: 'Daniel Laryea' },      // 1 vs 2 (Kotoko 2-1 Hearts)
      { hs: 1, as: 1, att: 8900, ref: 'Adaari Abdul Latif' },  // 3 vs 4 (Medeama 1-1 Aduana)
      { hs: 0, as: 2, att: 7100, ref: 'Julian Nunoo' },        // 5 vs 1 (Bibiani 0-2 Kotoko)
      { hs: 1, as: 0, att: 21200, ref: 'Charles Bulu' },       // 2 vs 3 (Hearts 1-0 Medeama)
      { hs: 3, as: 1, att: 7600, ref: 'Maxwell Hanson' },      // 4 vs 5 (Aduana 3-1 Bibiani)
      { hs: 0, as: 1, att: 25400, ref: 'Daniel Laryea' },      // 1 vs 3 (Kotoko 0-1 Medeama)
      { hs: 1, as: 2, att: 19800, ref: 'Selorm Yao Bless' },   // 2 vs 4 (Hearts 1-2 Aduana)
      { hs: 2, as: 1, att: 8600, ref: 'Julian Nunoo' },        // 3 vs 5 (Medeama 2-1 Bibiani)
      { hs: 1, as: 0, att: 8200, ref: 'Charles Bulu' },        // 4 vs 1 (Aduana 1-0 Kotoko)
      { hs: 2, as: 0, att: 6800, ref: 'Adaari Abdul Latif' },  // 5 vs 2 (Bibiani 2-0 Hearts)
      // Return legs
      { hs: 1, as: 1, att: 29500, ref: 'Daniel Laryea' },      // 2 vs 1 (Hearts 1-1 Kotoko)
      { hs: 2, as: 1, att: 7700, ref: 'Maxwell Hanson' },      // 4 vs 3 (Aduana 2-1 Medeama)
      { hs: 3, as: 1, att: 24200, ref: 'Selorm Yao Bless' },   // 1 vs 5 (Kotoko 3-1 Bibiani)
      { hs: 2, as: 0, att: 9200, ref: 'Julian Nunoo' },        // 3 vs 2 (Medeama 2-0 Hearts)
      { hs: 2, as: 1, att: 6700, ref: 'Charles Bulu' },        // 5 vs 4 (Bibiani 2-1 Aduana)
      { hs: 1, as: 2, att: 10400, ref: 'Daniel Laryea' },      // 3 vs 1 (Medeama 1-2 Kotoko)
      { hs: 2, as: 0, att: 7900, ref: 'Adaari Abdul Latif' },  // 4 vs 2 (Aduana 2-0 Hearts)
      { hs: 1, as: 1, att: 6500, ref: 'Maxwell Hanson' },      // 5 vs 3 (Bibiani 1-1 Medeama)
      { hs: 1, as: 1, att: 28300, ref: 'Julian Nunoo' },       // 1 vs 4 (Kotoko 1-1 Aduana)
      { hs: 1, as: 1, att: 20600, ref: 'Selorm Yao Bless' },   // 2 vs 5 (Hearts 1-1 Bibiani)
    ],
  },

  // -------------------------------------------------------------
  // Season 2024/25 (id=5)
  // Historical story: Kotoko champions edge Medeama!
  // Kotoko (18 pts), Medeama (16 pts), Hearts (13 pts), Aduana (11 pts), Bibiani (9 pts)
  // -------------------------------------------------------------
  {
    seasonId: 5,
    seasonName: '2024/25',
    yearBase: 2024,
    scores: [
      { hs: 2, as: 1, att: 30200, ref: 'Daniel Laryea' },      // 1 vs 2 (Kotoko 2-1 Hearts)
      { hs: 2, as: 1, att: 9400, ref: 'Adaari Abdul Latif' },  // 3 vs 4 (Medeama 2-1 Aduana)
      { hs: 1, as: 2, att: 6900, ref: 'Julian Nunoo' },        // 5 vs 1 (Bibiani 1-2 Kotoko)
      { hs: 2, as: 2, att: 22100, ref: 'Charles Bulu' },       // 2 vs 3 (Hearts 2-2 Medeama)
      { hs: 2, as: 0, att: 7400, ref: 'Maxwell Hanson' },      // 4 vs 5 (Aduana 2-0 Bibiani)
      { hs: 2, as: 1, att: 26200, ref: 'Daniel Laryea' },      // 1 vs 3 (Kotoko 2-1 Medeama)
      { hs: 1, as: 0, att: 20100, ref: 'Selorm Yao Bless' },   // 2 vs 4 (Hearts 1-0 Aduana)
      { hs: 3, as: 1, att: 8900, ref: 'Julian Nunoo' },        // 3 vs 5 (Medeama 3-1 Bibiani)
      { hs: 1, as: 1, att: 8000, ref: 'Charles Bulu' },        // 4 vs 1 (Aduana 1-1 Kotoko)
      { hs: 2, as: 1, att: 6600, ref: 'Adaari Abdul Latif' },  // 5 vs 2 (Bibiani 2-1 Hearts)
      // Return legs
      { hs: 1, as: 2, att: 31500, ref: 'Daniel Laryea' },      // 2 vs 1 (Hearts 1-2 Kotoko)
      { hs: 1, as: 1, att: 7500, ref: 'Maxwell Hanson' },      // 4 vs 3 (Aduana 1-1 Medeama)
      { hs: 2, as: 0, att: 25000, ref: 'Selorm Yao Bless' },   // 1 vs 5 (Kotoko 2-0 Bibiani)
      { hs: 2, as: 1, att: 9800, ref: 'Julian Nunoo' },        // 3 vs 2 (Medeama 2-1 Hearts)
      { hs: 1, as: 1, att: 6300, ref: 'Charles Bulu' },        // 5 vs 4 (Bibiani 1-1 Aduana)
      { hs: 1, as: 1, att: 10600, ref: 'Daniel Laryea' },      // 3 vs 1 (Medeama 1-1 Kotoko)
      { hs: 1, as: 2, att: 7700, ref: 'Adaari Abdul Latif' },  // 4 vs 2 (Aduana 1-2 Hearts)
      { hs: 1, as: 2, att: 6500, ref: 'Maxwell Hanson' },      // 5 vs 3 (Bibiani 1-2 Medeama)
      { hs: 2, as: 0, att: 27800, ref: 'Julian Nunoo' },       // 1 vs 4 (Kotoko 2-0 Aduana)
      { hs: 3, as: 1, att: 21900, ref: 'Selorm Yao Bless' },   // 2 vs 5 (Hearts 3-1 Bibiani)
    ],
  },

  // -------------------------------------------------------------
  // Season 2025/26 (id=2)
  // Historical story: Full 20 matches campaign! Medeama SC champions!
  // Medeama (17 pts), Hearts (15 pts), Kotoko (14 pts), Aduana (12 pts), Bibiani (10 pts)
  // -------------------------------------------------------------
  {
    seasonId: 2,
    seasonName: '2025/26',
    yearBase: 2025,
    scores: [
      { hs: 2, as: 2, att: 28900, ref: 'Daniel Laryea' },      // 1 vs 2 (Kotoko 2-2 Hearts)
      { hs: 3, as: 1, att: 8900, ref: 'Charles Bulu' },        // 3 vs 4 (Medeama 3-1 Aduana)
      { hs: 2, as: 1, att: 6600, ref: 'Maxwell Hanson' },      // 5 vs 1 (Bibiani 2-1 Kotoko)
      { hs: 0, as: 1, att: 19200, ref: 'Selorm Yao Bless' },   // 2 vs 3 (Hearts 0-1 Medeama)
      { hs: 2, as: 1, att: 7200, ref: 'Adaari Abdul Latif' },  // 4 vs 5 (Aduana 2-1 Bibiani)
      { hs: 1, as: 1, att: 24900, ref: 'Julian Nunoo' },       // 1 vs 3 (Kotoko 1-1 Medeama)
      { hs: 2, as: 1, att: 21400, ref: 'Daniel Laryea' },      // 2 vs 4 (Hearts 2-1 Aduana)
      { hs: 2, as: 0, att: 9100, ref: 'Charles Bulu' },        // 3 vs 5 (Medeama 2-0 Bibiani)
      { hs: 1, as: 1, att: 7800, ref: 'Julian Nunoo' },        // 4 vs 1 (Aduana 1-1 Kotoko)
      { hs: 1, as: 2, att: 6700, ref: 'Selorm Yao Bless' },    // 5 vs 2 (Bibiani 1-2 Hearts)
      // Return legs
      { hs: 1, as: 1, att: 30800, ref: 'Daniel Laryea' },      // 2 vs 1 (Hearts 1-1 Kotoko)
      { hs: 1, as: 1, att: 7600, ref: 'Adaari Abdul Latif' },  // 4 vs 3 (Aduana 1-1 Medeama)
      { hs: 3, as: 1, att: 25400, ref: 'Julian Nunoo' },       // 1 vs 5 (Kotoko 3-1 Bibiani)
      { hs: 2, as: 1, att: 9700, ref: 'Charles Bulu' },        // 3 vs 2 (Medeama 2-1 Hearts)
      { hs: 2, as: 1, att: 6400, ref: 'Maxwell Hanson' },      // 5 vs 4 (Bibiani 2-1 Aduana)
      { hs: 2, as: 2, att: 10100, ref: 'Daniel Laryea' },      // 3 vs 1 (Medeama 2-2 Kotoko)
      { hs: 1, as: 2, att: 7500, ref: 'Selorm Yao Bless' },    // 4 vs 2 (Aduana 1-2 Hearts)
      { hs: 1, as: 2, att: 6600, ref: 'Adaari Abdul Latif' },  // 5 vs 3 (Bibiani 1-2 Medeama)
      { hs: 2, as: 1, att: 27500, ref: 'Julian Nunoo' },       // 1 vs 4 (Kotoko 2-1 Aduana)
      { hs: 2, as: 1, att: 22800, ref: 'Daniel Laryea' },      // 2 vs 5 (Hearts 2-1 Bibiani)
    ],
  },
];

export async function populateAllHistoricalSeasons(): Promise<void> {
  console.log('Beginning population of all historical seasons (2021/22 - 2025/26)...');

  const [allTeams, allPlayers, compList] = await Promise.all([
    db.select().from(teams),
    db.select().from(players),
    db.select().from(competitions).limit(1),
  ]);

  const compId = compList[0]?.id ?? 1;
  const teamMap = new Map(allTeams.map((t) => [t.id, t]));
  const playersByTeam = new Map<number, typeof allPlayers>();
  for (const p of allPlayers) {
    const list = playersByTeam.get(p.teamId) ?? [];
    list.push(p);
    playersByTeam.set(p.teamId, list);
  }

  const seasonIds = HISTORICAL_SEASONS.map((s) => s.seasonId);

  // 1. Clear any existing matches for these seasons to prevent duplicates
  const existingMatches = await db
    .select({ id: matches.id })
    .from(matches)
    .where(inArray(matches.seasonId, seasonIds));

  if (existingMatches.length > 0) {
    const ids = existingMatches.map((m) => m.id);
    await db.delete(playerMatchStats).where(inArray(playerMatchStats.matchId, ids));
    await db.delete(matchEvents).where(inArray(matchEvents.matchId, ids));
    await db.delete(matches).where(inArray(matches.id, ids));
    console.log(`Cleared ${ids.length} existing match records for seasons:`, seasonIds);
  }

  // 2. Iterate each historical season
  for (const spec of HISTORICAL_SEASONS) {
    console.log(`Populating Season ${spec.seasonName} (id=${spec.seasonId})...`);

    for (let i = 0; i < FIXTURE_PAIRINGS.length; i++) {
      const pairing = FIXTURE_PAIRINGS[i];
      const score = spec.scores[i];
      const homeTeam = teamMap.get(pairing.homeId)!;
      const awayTeam = teamMap.get(pairing.awayId)!;

      // Construct a valid ISO date for the match
      const startYear = spec.yearBase + (pairing.monthOffset >= 3 ? 1 : 0);
      const calendarMonth = ((9 + pairing.monthOffset - 1) % 12) + 1;
      const monthStr = String(calendarMonth).padStart(2, '0');
      const dayStr = String(pairing.day).padStart(2, '0');
      const matchDate = new Date(`${startYear}-${monthStr}-${dayStr}T15:00:00Z`);

      const hShots = 10 + ((score.hs * 3 + i) % 7);
      const aShots = 8 + ((score.as * 3 + i) % 6);
      const hSot = Math.max(score.hs, Math.min(hShots, score.hs + 2 + (i % 3)));
      const aSot = Math.max(score.as, Math.min(aShots, score.as + 1 + (i % 3)));
      const hPoss = 47 + ((i * 4) % 15);
      const hYellow = 1 + (i % 3);
      const aYellow = 1 + ((i + 1) % 3);
      const hRed = i === 4 ? 1 : 0;
      const aRed = i === 13 ? 1 : 0;
      const hXg = (score.hs * 0.72 + 0.45).toFixed(2);
      const aXg = (score.as * 0.72 + 0.35).toFixed(2);

      const [createdMatch] = await db
        .insert(matches)
        .values({
          seasonId: spec.seasonId,
          competitionId: compId,
          matchweek: pairing.mw,
          homeTeamId: pairing.homeId,
          awayTeamId: pairing.awayId,
          matchDate,
          venue: homeTeam.stadium,
          referee: score.ref,
          homeScore: score.hs,
          awayScore: score.as,
          homeShots: hShots,
          awayShots: aShots,
          homeShotsOnTarget: hSot,
          awayShotsOnTarget: aSot,
          homePossession: hPoss,
          homeYellowCards: hYellow,
          awayYellowCards: aYellow,
          homeRedCards: hRed,
          awayRedCards: aRed,
          homeFouls: 11 + (i % 4),
          awayFouls: 12 + ((i + 1) % 4),
          homeTackles: 14 + (i % 5),
          awayTackles: 13 + ((i + 2) % 5),
          homeInterceptions: 8 + (i % 4),
          awayInterceptions: 9 + (i % 4),
          homeClearances: 16 + (i % 6),
          awayClearances: 17 + (i % 6),
          homeBigChances: Math.max(1, score.hs + (i % 2)),
          awayBigChances: Math.max(1, score.as + ((i + 1) % 2)),
          homeXg: hXg,
          awayXg: aXg,
          status: 'completed',
          attendance: score.att,
          source: 'seed_dev',
          sourceRecordId: `hist-${spec.seasonId}-${i + 1}`,
          syncStatus: 'synced',
        })
        .returning();

      const homeRoster = playersByTeam.get(pairing.homeId) ?? [];
      const awayRoster = playersByTeam.get(pairing.awayId) ?? [];

      const eventsToInsert: Array<{
        matchId: number;
        teamId: number;
        playerId: number | null;
        assistPlayerId: number | null;
        minute: number;
        eventType: string;
        detail: string;
      }> = [];

      const buildTeamStats = (
        roster: typeof allPlayers,
        teamId: number,
        goalsScored: number,
        goalsConceded: number,
        yellows: number,
        reds: number,
        shotsFor: number,
        sotAgainst: number
      ) => {
        const gk = roster.find((p) => p.position === 'GK');
        const outfield = roster.filter((p) => p.position !== 'GK');
        const goalCounts = new Map<number, number>();
        const assistCounts = new Map<number, number>();
        const yellowMap = new Map<number, number>();
        const redMap = new Map<number, number>();

        for (let g = 0; g < goalsScored; g++) {
          if (outfield.length === 0) continue;
          // Forwards get most goals, midfielders get some
          const scorer = outfield[outfield.length - 1 - (g % Math.min(2, outfield.length))];
          const assister = outfield.length > 1 ? outfield[(g + 1) % outfield.length] : null;
          goalCounts.set(scorer.id, (goalCounts.get(scorer.id) ?? 0) + 1);
          if (assister && assister.id !== scorer.id) {
            assistCounts.set(assister.id, (assistCounts.get(assister.id) ?? 0) + 1);
          }
          const minute = Math.min(88, 12 + g * 26 + ((i * 7) % 13));
          eventsToInsert.push({
            matchId: createdMatch.id,
            teamId,
            playerId: scorer.id,
            assistPlayerId: assister && assister.id !== scorer.id ? assister.id : null,
            minute,
            eventType: 'goal',
            detail: 'Open play finish',
          });
        }

        for (let y = 0; y < yellows; y++) {
          if (outfield.length === 0) continue;
          const carded = outfield[y % outfield.length];
          yellowMap.set(carded.id, (yellowMap.get(carded.id) ?? 0) + 1);
          eventsToInsert.push({
            matchId: createdMatch.id,
            teamId,
            playerId: carded.id,
            assistPlayerId: null,
            minute: 27 + y * 24,
            eventType: 'yellow_card',
            detail: 'Tactical foul',
          });
        }

        if (reds > 0 && outfield.length > 0) {
          const redPlayer = outfield[0];
          redMap.set(redPlayer.id, 1);
          eventsToInsert.push({
            matchId: createdMatch.id,
            teamId,
            playerId: redPlayer.id,
            assistPlayerId: null,
            minute: 76,
            eventType: 'red_card',
            detail: 'Professional foul',
          });
        }

        return roster.map((p, pIdx) => {
          const isGk = p.position === 'GK';
          const g = goalCounts.get(p.id) ?? 0;
          const a = assistCounts.get(p.id) ?? 0;
          const yc = yellowMap.get(p.id) ?? 0;
          const rc = redMap.get(p.id) ?? 0;
          const saves = isGk ? Math.max(1, sotAgainst - goalsConceded + (i % 2)) : 0;
          return {
            matchId: createdMatch.id,
            playerId: p.id,
            started: pIdx < 5,
            minutes: rc > 0 ? 76 : pIdx < 4 ? 90 : 70,
            goals: g,
            assists: a,
            shots: isGk ? 0 : Math.max(g, Math.floor(shotsFor / Math.max(1, outfield.length)) + (pIdx === outfield.length - 1 ? 1 : 0)),
            shotsOnTarget: isGk ? 0 : g + (pIdx % 2),
            yellowCards: yc,
            redCards: rc,
            saves,
            penaltiesSaved: isGk && i % 8 === 0 ? 1 : 0,
            goalsConceded: isGk ? goalsConceded : 0,
          };
        });
      };

      const homeStats = buildTeamStats(
        homeRoster,
        pairing.homeId,
        score.hs,
        score.as,
        hYellow,
        hRed,
        hShots,
        aSot
      );
      const awayStats = buildTeamStats(
        awayRoster,
        pairing.awayId,
        score.as,
        score.hs,
        aYellow,
        aRed,
        aShots,
        hSot
      );

      if (homeStats.length + awayStats.length > 0) {
        await db.insert(playerMatchStats).values([...homeStats, ...awayStats]);
      }
      if (eventsToInsert.length > 0) {
        eventsToInsert.sort((a, b) => a.minute - b.minute);
        await db.insert(matchEvents).values(eventsToInsert);
      }
    }
    console.log(`Season ${spec.seasonName} successfully populated with 20 matches, player stats, and events.`);
  }

  console.log('All historical seasons (2021/22 - 2025/26) successfully populated!');
}

// Auto-run if executed directly via CLI
if (process.argv[1] && process.argv[1].endsWith('seedHistorical.ts')) {
  populateAllHistoricalSeasons()
    .then(() => {
      console.log('Done!');
      process.exit(0);
    })
    .catch((err) => {
      console.error('Failed to populate historical seasons:', err);
      process.exit(1);
    });
}
