import { and, eq, sql } from 'drizzle-orm';
import { db } from './index.ts';
import {
  competitions,
  countries,
  dataSyncLogs,
  matchEvents,
  matches,
  playerMatchStats,
  players,
  seasons,
  teams,
} from './schema.ts';

let seedPromise: Promise<void> | null = null;

export async function ensureSeedData(): Promise<void> {
  if (!seedPromise) {
    seedPromise = runSeedIfEmpty().catch((err) => {
      seedPromise = null;
      throw err;
    });
  }
  return seedPromise;
}

async function runSeedIfEmpty(): Promise<void> {
  const existingTeams = await db.select({ count: sql<number>`count(*)::int` }).from(teams);
  if ((existingTeams[0]?.count ?? 0) > 0) {
    const legacyMigrations: Array<[string, string, string]> = [
      ['asante-kotoko', '/crests/kot.svg', '/crests/kotoko.svg'],
      ['hearts-of-oak', '/crests/hea.svg', '/crests/hearts-of-oak.png'],
      ['medeama-sc', '/crests/med.svg', '/crests/medeama.avif'],
      ['aduana-stars', '/crests/adu.svg', '/crests/aduana-stars.png'],
      ['bibiani-gold-stars', '/crests/bgs.svg', '/crests/bibiani-gold-stars.png'],
    ];
    for (const [slug, legacyUrl, officialUrl] of legacyMigrations) {
      await db
        .update(teams)
        .set({ logoUrl: officialUrl })
        .where(and(eq(teams.slug, slug), eq(teams.logoUrl, legacyUrl)));
    }

    const histMatches = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(matches)
      .where(sql`season_id IN (2, 5, 6, 7, 8)`);
    if ((histMatches[0]?.count ?? 0) < 100) {
      const { populateAllHistoricalSeasons } = await import('./seedHistorical.ts');
      await populateAllHistoricalSeasons();
    }
    return;
  }

  console.log('Seeding initial Ghana Premier League development dataset...');

  const [ghana] = await db
    .insert(countries)
    .values({ name: 'Ghana', code: 'GHA' })
    .onConflictDoNothing()
    .returning();

  const countryRow =
    ghana ?? (await db.select().from(countries).limit(1))[0];

  const [gpl] = await db
    .insert(competitions)
    .values({
      countryId: countryRow.id,
      name: 'Ghana Premier League',
      shortName: 'GPL',
      tier: 1,
      active: true,
    })
    .onConflictDoNothing()
    .returning();

  const compRow =
    gpl ?? (await db.select().from(competitions).limit(1))[0];

  const [season2627, season2526, season2425, season2324, season2223, season2122] = await Promise.all([
    db.insert(seasons).values({ competitionId: compRow.id, name: '2026/27', slug: '2026-27', startDate: '2026-09-10', endDate: '2027-05-30', active: true }).returning().then(r => r[0]),
    db.insert(seasons).values({ competitionId: compRow.id, name: '2025/26', slug: '2025-26', startDate: '2025-09-12', endDate: '2026-05-24', active: false }).returning().then(r => r[0]),
    db.insert(seasons).values({ competitionId: compRow.id, name: '2024/25', slug: '2024-25', startDate: '2024-09-13', endDate: '2025-05-25', active: false }).returning().then(r => r[0]),
    db.insert(seasons).values({ competitionId: compRow.id, name: '2023/24', slug: '2023-24', startDate: '2023-09-15', endDate: '2024-06-16', active: false }).returning().then(r => r[0]),
    db.insert(seasons).values({ competitionId: compRow.id, name: '2022/23', slug: '2022-23', startDate: '2022-09-10', endDate: '2023-06-11', active: false }).returning().then(r => r[0]),
    db.insert(seasons).values({ competitionId: compRow.id, name: '2021/22', slug: '2021-22', startDate: '2021-10-29', endDate: '2022-06-19', active: false }).returning().then(r => r[0]),
  ]);

  const insertedTeams = await db
    .insert(teams)
    .values([
      {
        name: 'Asante Kotoko',
        slug: 'asante-kotoko',
        shortName: 'Kotoko',
        abbreviation: 'KOT',
        logoUrl: '/crests/kotoko.svg',
        stadium: 'Baba Yara Sports Stadium',
        city: 'Kumasi',
        foundedYear: 1935,
        primaryColor: '#C8102E',
        secondaryColor: '#FFFFFF',
        description:
          'Kumasi-based giants known as the Porcupine Warriors, historically the most decorated club in Ghanaian football.',
        active: true,
      },
      {
        name: 'Hearts of Oak',
        slug: 'hearts-of-oak',
        shortName: 'Hearts',
        abbreviation: 'HEA',
        logoUrl: '/crests/hearts-of-oak.png',
        stadium: 'Accra Sports Stadium',
        city: 'Accra',
        foundedYear: 1911,
        primaryColor: '#D97706',
        secondaryColor: '#1E3A8A',
        description:
          'Founded in 1911 in Accra, the Phobians represent the capital with a rich heritage of continental and domestic silverware.',
        active: true,
      },
      {
        name: 'Medeama SC',
        slug: 'medeama-sc',
        shortName: 'Medeama',
        abbreviation: 'MED',
        logoUrl: '/crests/medeama.avif',
        stadium: 'TnA Stadium',
        city: 'Tarkwa',
        foundedYear: 2002,
        primaryColor: '#6B21A8',
        secondaryColor: '#FACC15',
        description:
          'Tarkwa-based Mauve and Yellow side recognized for disciplined tactical structure and formidable home resilience.',
        active: true,
      },
      {
        name: 'Aduana Stars',
        slug: 'aduana-stars',
        shortName: 'Aduana',
        abbreviation: 'ADU',
        logoUrl: '/crests/aduana-stars.png',
        stadium: 'Nana Agyeman Badu I Park',
        city: 'Dormaa Ahenkro',
        foundedYear: 1985,
        primaryColor: '#15803D',
        secondaryColor: '#EF4444',
        description:
          'Dormaa Ahenkro club dubbed the Ogya Boys, renowned for compact defensive organization and high-tempo home matches.',
        active: true,
      },
      {
        name: 'Bibiani Gold Stars',
        slug: 'bibiani-gold-stars',
        shortName: 'Gold Stars',
        abbreviation: 'BGS',
        logoUrl: '/crests/bibiani-gold-stars.png',
        stadium: "Dun's Park",
        city: 'Bibiani',
        foundedYear: 1998,
        primaryColor: '#B45309',
        secondaryColor: '#111827',
        description:
          'Western North mining town outfit competing with high pressing energy and rapid vertical transitions at Dun’s Park.',
        active: true,
      },
    ])
    .returning();

  const teamBySlug = new Map(insertedTeams.map((t) => [t.slug, t]));
  const kotoko = teamBySlug.get('asante-kotoko')!;
  const hearts = teamBySlug.get('hearts-of-oak')!;
  const medeama = teamBySlug.get('medeama-sc')!;
  const aduana = teamBySlug.get('aduana-stars')!;
  const bgs = teamBySlug.get('bibiani-gold-stars')!;

  const playerSeeds = [
    // Asante Kotoko
    { teamId: kotoko.id, firstName: 'Frederick', lastName: 'Asare', position: 'GK', shirtNumber: 1, nationality: 'Ghana', dateOfBirth: '1999-05-14' },
    { teamId: kotoko.id, firstName: 'Nurudeen', lastName: 'Mohammed', position: 'DEF', shirtNumber: 4, nationality: 'Ghana', dateOfBirth: '2000-02-19' },
    { teamId: kotoko.id, firstName: 'Justice', lastName: 'Blay', position: 'MID', shirtNumber: 6, nationality: 'Ghana', dateOfBirth: '1997-05-09' },
    { teamId: kotoko.id, firstName: 'Baba', lastName: 'Yahaya', position: 'MID', shirtNumber: 10, nationality: 'Ghana', dateOfBirth: '2002-07-11' },
    { teamId: kotoko.id, firstName: 'Albert', lastName: 'Amoah', position: 'FWD', shirtNumber: 9, nationality: 'Ghana', dateOfBirth: '2002-03-22' },
    { teamId: kotoko.id, firstName: 'Kwame', lastName: 'Opoku', position: 'FWD', shirtNumber: 11, nationality: 'Ghana', dateOfBirth: '1999-05-08' },

    // Hearts of Oak
    { teamId: hearts.id, firstName: 'Benjamin', lastName: 'Asare', position: 'GK', shirtNumber: 1, nationality: 'Ghana', dateOfBirth: '1993-07-13' },
    { teamId: hearts.id, firstName: 'Kelvin', lastName: 'Osei Assibey', position: 'DEF', shirtNumber: 5, nationality: 'Ghana', dateOfBirth: '2001-08-04' },
    { teamId: hearts.id, firstName: 'Raphael', lastName: 'Amponsah', position: 'MID', shirtNumber: 8, nationality: 'Ghana', dateOfBirth: '2001-11-18' },
    { teamId: hearts.id, firstName: 'Mawuli', lastName: 'Wayo', position: 'MID', shirtNumber: 7, nationality: 'Ghana', dateOfBirth: '2003-01-25' },
    { teamId: hearts.id, firstName: 'Hamza', lastName: 'Issah', position: 'FWD', shirtNumber: 9, nationality: 'Ghana', dateOfBirth: '2002-09-16' },
    { teamId: hearts.id, firstName: 'Ramos', lastName: 'Kasher', position: 'FWD', shirtNumber: 19, nationality: 'Ghana', dateOfBirth: '2001-04-02' },

    // Medeama SC
    { teamId: medeama.id, firstName: 'Felix', lastName: 'Kyei', position: 'GK', shirtNumber: 16, nationality: 'Ghana', dateOfBirth: '2001-03-11' },
    { teamId: medeama.id, firstName: 'Kamaradini', lastName: 'Mamudu', position: 'DEF', shirtNumber: 2, nationality: 'Ghana', dateOfBirth: '2001-10-12' },
    { teamId: medeama.id, firstName: 'Manuel', lastName: 'Mantey', position: 'MID', shirtNumber: 8, nationality: 'Ghana', dateOfBirth: '2002-06-21' },
    { teamId: medeama.id, firstName: 'Derrick', lastName: 'Fordjour', position: 'MID', shirtNumber: 14, nationality: 'Ghana', dateOfBirth: '2002-02-05' },
    { teamId: medeama.id, firstName: 'Kamar', lastName: 'Sulemana', position: 'FWD', shirtNumber: 9, nationality: 'Ghana', dateOfBirth: '2001-12-03' },

    // Aduana Stars
    { teamId: aduana.id, firstName: 'Prince', lastName: 'Osei', position: 'GK', shirtNumber: 1, nationality: 'Ghana', dateOfBirth: '1998-09-29' },
    { teamId: aduana.id, firstName: 'Alex', lastName: 'Boakye', position: 'DEF', shirtNumber: 3, nationality: 'Ghana', dateOfBirth: '2000-06-15' },
    { teamId: aduana.id, firstName: 'Rich', lastName: 'Sackey', position: 'MID', shirtNumber: 6, nationality: 'Ghana', dateOfBirth: '2000-01-30' },
    { teamId: aduana.id, firstName: 'Kelvin', lastName: 'Obeng', position: 'FWD', shirtNumber: 10, nationality: 'Ghana', dateOfBirth: '2001-05-19' },
    { teamId: aduana.id, firstName: 'Emmanuel', lastName: 'Marfo', position: 'FWD', shirtNumber: 17, nationality: 'Ghana', dateOfBirth: '2002-08-27' },

    // Bibiani Gold Stars
    { teamId: bgs.id, firstName: 'Emmanuel', lastName: 'Kobi', position: 'GK', shirtNumber: 22, nationality: 'Ghana', dateOfBirth: '1999-11-02' },
    { teamId: bgs.id, firstName: 'Vincent', lastName: 'Atingah', position: 'DEF', shirtNumber: 5, nationality: 'Ghana', dateOfBirth: '1993-10-30' },
    { teamId: bgs.id, firstName: 'Foster', lastName: 'Agyei', position: 'MID', shirtNumber: 8, nationality: 'Ghana', dateOfBirth: '2001-07-08' },
    { teamId: bgs.id, firstName: 'Attah', lastName: 'Kumi', position: 'FWD', shirtNumber: 9, nationality: 'Ghana', dateOfBirth: '2002-04-14' },
    { teamId: bgs.id, firstName: 'Samuel', lastName: 'Amofa', position: 'FWD', shirtNumber: 11, nationality: 'Ghana', dateOfBirth: '2003-02-11' },
  ];

  const insertedPlayers = await db.insert(players).values(playerSeeds).returning();
  const playersByTeam = new Map<number, typeof insertedPlayers>();
  for (const p of insertedPlayers) {
    const arr = playersByTeam.get(p.teamId) ?? [];
    arr.push(p);
    playersByTeam.set(p.teamId, arr);
  }

  // Completed 2026/27 matches (Full double round-robin across 5 clubs = 20 fixtures across matchweeks 1-10)
  // Plus 4 upcoming fixtures in Matchweek 11 & 12
  const completedFixtures2627 = [
    { mw: 1, date: '2026-09-12T15:00:00Z', home: kotoko, away: hearts, hs: 2, as: 1, att: 29400, ref: 'Daniel Laryea' },
    { mw: 1, date: '2026-09-13T15:00:00Z', home: medeama, away: aduana, hs: 1, as: 0, att: 9200, ref: 'Adaari Abdul Latif' },
    { mw: 2, date: '2026-09-19T15:00:00Z', home: bgs, away: kotoko, hs: 1, as: 1, att: 6800, ref: 'Julian Nunoo' },
    { mw: 2, date: '2026-09-20T15:00:00Z', home: hearts, away: medeama, hs: 1, as: 1, att: 21500, ref: 'Charles Bulu' },
    { mw: 3, date: '2026-09-26T15:00:00Z', home: aduana, away: bgs, hs: 2, as: 0, att: 7100, ref: 'Maxwell Hanson' },
    { mw: 3, date: '2026-09-27T15:00:00Z', home: kotoko, away: medeama, hs: 2, as: 0, att: 24800, ref: 'Daniel Laryea' },
    { mw: 4, date: '2026-10-03T15:00:00Z', home: hearts, away: aduana, hs: 2, as: 0, att: 19600, ref: 'Selorm Yao Bless' },
    { mw: 4, date: '2026-10-04T15:00:00Z', home: medeama, away: bgs, hs: 2, as: 1, att: 8400, ref: 'Julian Nunoo' },
    { mw: 5, date: '2026-10-10T15:00:00Z', home: aduana, away: kotoko, hs: 0, as: 1, att: 7800, ref: 'Charles Bulu' },
    { mw: 5, date: '2026-10-11T15:00:00Z', home: bgs, away: hearts, hs: 1, as: 2, att: 6900, ref: 'Adaari Abdul Latif' },

    // Return legs (Matchweeks 6-10)
    { mw: 6, date: '2026-10-24T15:00:00Z', home: hearts, away: kotoko, hs: 1, as: 1, att: 31200, ref: 'Daniel Laryea' },
    { mw: 6, date: '2026-10-25T15:00:00Z', home: aduana, away: medeama, hs: 0, as: 0, att: 6700, ref: 'Maxwell Hanson' },
    { mw: 7, date: '2026-10-31T15:00:00Z', home: kotoko, away: bgs, hs: 3, as: 0, att: 23100, ref: 'Selorm Yao Bless' },
    { mw: 7, date: '2026-11-01T15:00:00Z', home: medeama, away: hearts, hs: 2, as: 1, att: 9800, ref: 'Julian Nunoo' },
    { mw: 8, date: '2026-11-07T15:00:00Z', home: bgs, away: aduana, hs: 1, as: 1, att: 6100, ref: 'Charles Bulu' },
    { mw: 8, date: '2026-11-08T15:00:00Z', home: medeama, away: kotoko, hs: 1, as: 2, att: 10200, ref: 'Daniel Laryea' },
    { mw: 9, date: '2026-11-21T15:00:00Z', home: aduana, away: hearts, hs: 1, as: 0, att: 7500, ref: 'Adaari Abdul Latif' },
    { mw: 9, date: '2026-11-22T15:00:00Z', home: bgs, away: medeama, hs: 2, as: 2, att: 6300, ref: 'Maxwell Hanson' },
    { mw: 10, date: '2026-11-28T15:00:00Z', home: kotoko, away: aduana, hs: 2, as: 0, att: 26500, ref: 'Julian Nunoo' },
    { mw: 10, date: '2026-11-29T15:00:00Z', home: hearts, away: bgs, hs: 3, as: 1, att: 22400, ref: 'Selorm Yao Bless' },
  ];

  // Historical 2025/26 sample matches
  const completedFixtures2526 = [
    { mw: 1, date: '2025-10-12T15:00:00Z', home: hearts, away: kotoko, hs: 2, as: 2, att: 28900, ref: 'Daniel Laryea' },
    { mw: 1, date: '2025-10-13T15:00:00Z', home: medeama, away: bgs, hs: 3, as: 1, att: 8900, ref: 'Charles Bulu' },
    { mw: 2, date: '2025-11-02T15:00:00Z', home: kotoko, away: aduana, hs: 1, as: 1, att: 21400, ref: 'Julian Nunoo' },
    { mw: 2, date: '2025-11-03T15:00:00Z', home: aduana, away: hearts, hs: 2, as: 1, att: 7200, ref: 'Adaari Abdul Latif' },
    { mw: 3, date: '2025-11-24T15:00:00Z', home: bgs, away: kotoko, hs: 2, as: 1, att: 6600, ref: 'Maxwell Hanson' },
    { mw: 3, date: '2025-11-25T15:00:00Z', home: hearts, away: medeama, hs: 0, as: 1, att: 19200, ref: 'Selorm Yao Bless' },
  ];

  const insertCompletedMatch = async (
    seasonId: number,
    f: (typeof completedFixtures2627)[number],
    idx: number
  ) => {
    const hShots = 9 + ((f.hs * 3 + idx) % 8);
    const aShots = 7 + ((f.as * 3 + idx) % 7);
    const hSot = Math.max(f.hs, Math.min(hShots, f.hs + 2 + (idx % 3)));
    const aSot = Math.max(f.as, Math.min(aShots, f.as + 1 + (idx % 3)));
    const hPoss = 46 + ((idx * 5) % 15);
    const hYellow = 1 + (idx % 3);
    const aYellow = 1 + ((idx + 1) % 3);
    const hRed = idx % 9 === 0 ? 1 : 0;
    const aRed = idx % 11 === 0 ? 1 : 0;
    const hXg = (f.hs * 0.75 + 0.45).toFixed(2);
    const aXg = (f.as * 0.75 + 0.35).toFixed(2);

    const [m] = await db
      .insert(matches)
      .values({
        seasonId,
        competitionId: compRow.id,
        matchweek: f.mw,
        homeTeamId: f.home.id,
        awayTeamId: f.away.id,
        matchDate: new Date(f.date),
        venue: f.home.stadium,
        referee: f.ref,
        homeScore: f.hs,
        awayScore: f.as,
        homeShots: hShots,
        awayShots: aShots,
        homeShotsOnTarget: hSot,
        awayShotsOnTarget: aSot,
        homePossession: hPoss,
        homeYellowCards: hYellow,
        awayYellowCards: aYellow,
        homeRedCards: hRed,
        awayRedCards: aRed,
        homeFouls: 10 + (idx % 5),
        awayFouls: 11 + ((idx + 2) % 5),
        homeTackles: 14 + (idx % 6),
        awayTackles: 13 + ((idx + 1) % 6),
        homeInterceptions: 8 + (idx % 5),
        awayInterceptions: 9 + (idx % 4),
        homeClearances: 15 + (idx % 7),
        awayClearances: 17 + (idx % 6),
        homeBigChances: Math.max(1, f.hs + (idx % 2)),
        awayBigChances: Math.max(1, f.as + ((idx + 1) % 2)),
        homeXg: hXg,
        awayXg: aXg,
        status: 'completed',
        attendance: f.att,
        source: 'seed_dev',
        sourceRecordId: `seed-${seasonId}-${idx + 1}`,
        syncStatus: 'synced',
      })
      .returning();

    const homeRoster = playersByTeam.get(f.home.id) ?? [];
    const awayRoster = playersByTeam.get(f.away.id) ?? [];

    // Generate consistent player_match_stats & match_events matching exact team score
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
      roster: typeof insertedPlayers,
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
        // Distribute goals realistically with forwards favored
        const scorer = outfield[outfield.length - 1 - (g % Math.min(2, outfield.length))];
        const assister = outfield.length > 1 ? outfield[(g + 1) % outfield.length] : null;
        goalCounts.set(scorer.id, (goalCounts.get(scorer.id) ?? 0) + 1);
        if (assister && assister.id !== scorer.id) {
          assistCounts.set(assister.id, (assistCounts.get(assister.id) ?? 0) + 1);
        }
        const minute = Math.min(89, 14 + g * 23 + ((idx * 7) % 12));
        eventsToInsert.push({
          matchId: m.id,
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
          matchId: m.id,
          teamId,
          playerId: carded.id,
          assistPlayerId: null,
          minute: 28 + y * 21,
          eventType: 'yellow_card',
          detail: 'Tactical foul',
        });
      }

      if (reds > 0 && outfield.length > 0) {
        const redPlayer = outfield[0];
        redMap.set(redPlayer.id, 1);
        eventsToInsert.push({
          matchId: m.id,
          teamId,
          playerId: redPlayer.id,
          assistPlayerId: null,
          minute: 78,
          eventType: 'red_card',
          detail: 'Second caution',
        });
      }

      const rows = roster.map((p, pIdx) => {
        const isGk = p.position === 'GK';
        const g = goalCounts.get(p.id) ?? 0;
        const a = assistCounts.get(p.id) ?? 0;
        const yc = yellowMap.get(p.id) ?? 0;
        const rc = redMap.get(p.id) ?? 0;
        const saves = isGk ? Math.max(1, sotAgainst - goalsConceded + (idx % 2)) : 0;
        return {
          matchId: m.id,
          playerId: p.id,
          started: pIdx < 5,
          minutes: rc > 0 ? 78 : pIdx < 4 ? 90 : 72,
          goals: g,
          assists: a,
          shots: isGk ? 0 : Math.max(g, Math.floor(shotsFor / Math.max(1, outfield.length)) + (pIdx === outfield.length - 1 ? 1 : 0)),
          shotsOnTarget: isGk ? 0 : g + (pIdx % 2),
          yellowCards: yc,
          redCards: rc,
          saves,
          penaltiesSaved: isGk && idx % 10 === 0 ? 1 : 0,
          goalsConceded: isGk ? goalsConceded : 0,
        };
      });

      return rows;
    };

    const homeStats = buildTeamStats(
      homeRoster,
      f.home.id,
      f.hs,
      f.as,
      hYellow,
      hRed,
      hShots,
      aSot
    );
    const awayStats = buildTeamStats(
      awayRoster,
      f.away.id,
      f.as,
      f.hs,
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
  };

  for (let i = 0; i < completedFixtures2627.length; i++) {
    await insertCompletedMatch(season2627.id, completedFixtures2627[i], i);
  }
  for (let i = 0; i < completedFixtures2526.length; i++) {
    await insertCompletedMatch(season2526.id, completedFixtures2526[i], i + 30);
  }
  // Historical seasons 2024/25, 2023/24, 2022/23, 2021/22
  for (let i = 0; i < completedFixtures2526.length; i++) {
    await insertCompletedMatch(season2425.id, completedFixtures2526[i], i + 60);
    await insertCompletedMatch(season2324.id, completedFixtures2526[i], i + 90);
    await insertCompletedMatch(season2223.id, completedFixtures2526[i], i + 120);
    await insertCompletedMatch(season2122.id, completedFixtures2526[i], i + 150);
  }

  // Upcoming fixtures for 2026/27 (December 2026)
  await db.insert(matches).values([
    {
      seasonId: season2627.id,
      competitionId: compRow.id,
      matchweek: 11,
      homeTeamId: kotoko.id,
      awayTeamId: hearts.id,
      matchDate: new Date('2026-12-06T15:00:00Z'),
      venue: kotoko.stadium,
      referee: 'Daniel Laryea',
      status: 'scheduled',
      source: 'seed_dev',
      syncStatus: 'synced',
    },
    {
      seasonId: season2627.id,
      competitionId: compRow.id,
      matchweek: 11,
      homeTeamId: medeama.id,
      awayTeamId: bgs.id,
      matchDate: new Date('2026-12-07T15:00:00Z'),
      venue: medeama.stadium,
      referee: 'Julian Nunoo',
      status: 'scheduled',
      source: 'seed_dev',
      syncStatus: 'synced',
    },
    {
      seasonId: season2627.id,
      competitionId: compRow.id,
      matchweek: 12,
      homeTeamId: aduana.id,
      awayTeamId: kotoko.id,
      matchDate: new Date('2026-12-13T15:00:00Z'),
      venue: aduana.stadium,
      referee: 'Charles Bulu',
      status: 'scheduled',
      source: 'seed_dev',
      syncStatus: 'synced',
    },
    {
      seasonId: season2627.id,
      competitionId: compRow.id,
      matchweek: 12,
      homeTeamId: hearts.id,
      awayTeamId: aduana.id,
      matchDate: new Date('2026-12-14T15:00:00Z'),
      venue: hearts.stadium,
      referee: 'Selorm Yao Bless',
      status: 'scheduled',
      source: 'seed_dev',
      syncStatus: 'synced',
    },
  ]);

  await db.insert(dataSyncLogs).values({
    provider: 'SeedDevelopmentProvider',
    status: 'success',
    recordsProcessed: completedFixtures2627.length + completedFixtures2526.length + 4,
    recordsRejected: 0,
  });

  console.log('Ghana Premier League development dataset seeded successfully.');
}
