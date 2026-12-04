import { relations, sql } from 'drizzle-orm';
import {
  boolean,
  check,
  integer,
  numeric,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name'),
  role: text('role').notNull().default('user'), // 'user' | 'admin'
  passwordHash: text('password_hash'),
  mfaEnabled: boolean('mfa_enabled').notNull().default(false),
  mfaMethod: text('mfa_method').notNull().default('none'), // 'none' | 'totp'
  mfaSecret: text('mfa_secret'),
  mfaPendingSecret: text('mfa_pending_secret'),
  mfaRecoveryHashes: text('mfa_recovery_hashes'),
  lastLoginAt: timestamp('last_login_at'),
  loginCount: integer('login_count').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const userActivityLogs = pgTable('user_activity_logs', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  eventType: text('event_type').notNull(), // 'sign_in' | 'mfa_verified' | 'page_view' | 'export' | 'search' | 'profile_update' | 'mfa_enrolled' | 'mfa_disabled'
  section: text('section').notNull(), // 'dashboard' | 'standings' | 'teams' | 'matches' | 'players' | 'comparison' | 'analytics' | 'admin' | 'auth' | 'profile'
  detail: text('detail').notNull(),
  ipAddress: text('ip_address'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const countries = pgTable('countries', {
  id: serial('id').primaryKey(),
  name: text('name').notNull().unique(),
  code: text('code').notNull().unique(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const competitions = pgTable('competitions', {
  id: serial('id').primaryKey(),
  countryId: integer('country_id')
    .references(() => countries.id)
    .notNull(),
  name: text('name').notNull().unique(),
  shortName: text('short_name').notNull(),
  tier: integer('tier').notNull().default(1),
  active: boolean('active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const seasons = pgTable('seasons', {
  id: serial('id').primaryKey(),
  competitionId: integer('competition_id')
    .references(() => competitions.id)
    .notNull(),
  name: text('name').notNull(),
  slug: text('slug').notNull().unique(),
  startDate: text('start_date').notNull(), // YYYY-MM-DD
  endDate: text('end_date').notNull(), // YYYY-MM-DD
  active: boolean('active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const teams = pgTable('teams', {
  id: serial('id').primaryKey(),
  name: text('name').notNull().unique(),
  slug: text('slug').notNull().unique(),
  shortName: text('short_name').notNull(),
  abbreviation: text('abbreviation').notNull(),
  logoUrl: text('logo_url').notNull(),
  stadium: text('stadium').notNull(),
  city: text('city').notNull(),
  foundedYear: integer('founded_year').notNull(),
  primaryColor: text('primary_color').notNull(),
  secondaryColor: text('secondary_color').notNull(),
  description: text('description').notNull(),
  active: boolean('active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const players = pgTable(
  'players',
  {
    id: serial('id').primaryKey(),
    teamId: integer('team_id')
      .references(() => teams.id)
      .notNull(),
    firstName: text('first_name').notNull(),
    lastName: text('last_name').notNull(),
    position: text('position').notNull(), // 'GK' | 'DEF' | 'MID' | 'FWD'
    shirtNumber: integer('shirt_number').notNull(),
    nationality: text('nationality').notNull().default('Ghana'),
    dateOfBirth: text('date_of_birth').notNull(), // YYYY-MM-DD
    active: boolean('active').notNull().default(true),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    check('players_shirt_number_check', sql`${table.shirtNumber} >= 1 AND ${table.shirtNumber} <= 99`),
    uniqueIndex('players_team_shirt_active_idx')
      .on(table.teamId, table.shirtNumber)
      .where(sql`${table.active} = true`),
  ]
);

export const matches = pgTable(
  'matches',
  {
    id: serial('id').primaryKey(),
    seasonId: integer('season_id')
      .references(() => seasons.id)
      .notNull(),
    competitionId: integer('competition_id')
      .references(() => competitions.id)
      .notNull(),
    matchweek: integer('matchweek').notNull().default(1),
    homeTeamId: integer('home_team_id')
      .references(() => teams.id)
      .notNull(),
    awayTeamId: integer('away_team_id')
      .references(() => teams.id)
      .notNull(),
    matchDate: timestamp('match_date').notNull(),
    venue: text('venue').notNull(),
    referee: text('referee'),
    homeScore: integer('home_score'),
    awayScore: integer('away_score'),
    homeShots: integer('home_shots'),
    awayShots: integer('away_shots'),
    homeShotsOnTarget: integer('home_shots_on_target'),
    awayShotsOnTarget: integer('away_shots_on_target'),
    homePossession: integer('home_possession'),
    homeYellowCards: integer('home_yellow_cards').notNull().default(0),
    awayYellowCards: integer('away_yellow_cards').notNull().default(0),
    homeRedCards: integer('home_red_cards').notNull().default(0),
    awayRedCards: integer('away_red_cards').notNull().default(0),
    homeFouls: integer('home_fouls'),
    awayFouls: integer('away_fouls'),
    homeTackles: integer('home_tackles'),
    awayTackles: integer('away_tackles'),
    homeInterceptions: integer('home_interceptions'),
    awayInterceptions: integer('away_interceptions'),
    homeClearances: integer('home_clearances'),
    awayClearances: integer('away_clearances'),
    homeBigChances: integer('home_big_chances'),
    awayBigChances: integer('away_big_chances'),
    homeXg: numeric('home_xg', { precision: 4, scale: 2 }),
    awayXg: numeric('away_xg', { precision: 4, scale: 2 }),
    status: text('status').notNull().default('scheduled'), // 'scheduled' | 'completed' | 'postponed'
    attendance: integer('attendance'),
    source: text('source').notNull().default('seed_dev'),
    sourceRecordId: text('source_record_id'),
    lastSyncedAt: timestamp('last_synced_at').defaultNow().notNull(),
    syncStatus: text('sync_status').notNull().default('synced'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    check('matches_distinct_teams_check', sql`${table.homeTeamId} <> ${table.awayTeamId}`),
    check('matches_home_score_non_neg', sql`${table.homeScore} IS NULL OR ${table.homeScore} >= 0`),
    check('matches_away_score_non_neg', sql`${table.awayScore} IS NULL OR ${table.awayScore} >= 0`),
    check('matches_cards_non_neg', sql`${table.homeYellowCards} >= 0 AND ${table.awayYellowCards} >= 0 AND ${table.homeRedCards} >= 0 AND ${table.awayRedCards} >= 0`),
    uniqueIndex('matches_unique_fixture_idx').on(
      table.seasonId,
      table.homeTeamId,
      table.awayTeamId,
      table.matchDate
    ),
  ]
);

export const matchEvents = pgTable('match_events', {
  id: serial('id').primaryKey(),
  matchId: integer('match_id')
    .references(() => matches.id, { onDelete: 'cascade' })
    .notNull(),
  teamId: integer('team_id')
    .references(() => teams.id)
    .notNull(),
  playerId: integer('player_id').references(() => players.id),
  assistPlayerId: integer('assist_player_id').references(() => players.id),
  minute: integer('minute').notNull(),
  eventType: text('event_type').notNull(), // 'goal' | 'penalty_goal' | 'own_goal' | 'yellow_card' | 'red_card' | 'substitution'
  detail: text('detail'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const playerMatchStats = pgTable(
  'player_match_stats',
  {
    id: serial('id').primaryKey(),
    matchId: integer('match_id')
      .references(() => matches.id, { onDelete: 'cascade' })
      .notNull(),
    playerId: integer('player_id')
      .references(() => players.id, { onDelete: 'cascade' })
      .notNull(),
    started: boolean('started').notNull().default(true),
    minutes: integer('minutes').notNull().default(0),
    goals: integer('goals').notNull().default(0),
    assists: integer('assists').notNull().default(0),
    shots: integer('shots').notNull().default(0),
    shotsOnTarget: integer('shots_on_target').notNull().default(0),
    yellowCards: integer('yellow_cards').notNull().default(0),
    redCards: integer('red_cards').notNull().default(0),
    saves: integer('saves').notNull().default(0),
    penaltiesSaved: integer('penalties_saved').notNull().default(0),
    goalsConceded: integer('goals_conceded').notNull().default(0),
  },
  (table) => [
    uniqueIndex('player_match_unique_idx').on(table.matchId, table.playerId),
    check('pms_non_negative', sql`${table.minutes} >= 0 AND ${table.goals} >= 0 AND ${table.assists} >= 0 AND ${table.yellowCards} >= 0 AND ${table.redCards} >= 0 AND ${table.redCards} <= 1 AND ${table.saves} >= 0`),
  ]
);

export const auditLogs = pgTable('audit_logs', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id),
  userEmail: text('user_email').notNull(),
  action: text('action').notNull(),
  entityType: text('entity_type').notNull(),
  entityId: text('entity_id'),
  summary: text('summary').notNull(),
  oldValue: text('old_value'),
  newValue: text('new_value'),
  ipAddress: text('ip_address'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const dataSyncLogs = pgTable('data_sync_logs', {
  id: serial('id').primaryKey(),
  provider: text('provider').notNull(),
  status: text('status').notNull(), // 'success' | 'partial' | 'failed'
  recordsProcessed: integer('records_processed').notNull().default(0),
  recordsRejected: integer('records_rejected').notNull().default(0),
  errorMessage: text('error_message'),
  syncedAt: timestamp('synced_at').defaultNow().notNull(),
});

// Relations
export const countriesRelations = relations(countries, ({ many }) => ({
  competitions: many(competitions),
}));

export const competitionsRelations = relations(competitions, ({ one, many }) => ({
  country: one(countries, {
    fields: [competitions.countryId],
    references: [countries.id],
  }),
  seasons: many(seasons),
  matches: many(matches),
}));

export const seasonsRelations = relations(seasons, ({ one, many }) => ({
  competition: one(competitions, {
    fields: [seasons.competitionId],
    references: [competitions.id],
  }),
  matches: many(matches),
}));

export const teamsRelations = relations(teams, ({ many }) => ({
  players: many(players),
  homeMatches: many(matches, { relationName: 'homeTeam' }),
  awayMatches: many(matches, { relationName: 'awayTeam' }),
}));

export const playersRelations = relations(players, ({ one, many }) => ({
  team: one(teams, {
    fields: [players.teamId],
    references: [teams.id],
  }),
  matchStats: many(playerMatchStats),
}));

export const matchesRelations = relations(matches, ({ one, many }) => ({
  season: one(seasons, {
    fields: [matches.seasonId],
    references: [seasons.id],
  }),
  competition: one(competitions, {
    fields: [matches.competitionId],
    references: [competitions.id],
  }),
  homeTeam: one(teams, {
    fields: [matches.homeTeamId],
    references: [teams.id],
    relationName: 'homeTeam',
  }),
  awayTeam: one(teams, {
    fields: [matches.awayTeamId],
    references: [teams.id],
    relationName: 'awayTeam',
  }),
  events: many(matchEvents),
  playerStats: many(playerMatchStats),
}));

export const matchEventsRelations = relations(matchEvents, ({ one }) => ({
  match: one(matches, {
    fields: [matchEvents.matchId],
    references: [matches.id],
  }),
  team: one(teams, {
    fields: [matchEvents.teamId],
    references: [teams.id],
  }),
  player: one(players, {
    fields: [matchEvents.playerId],
    references: [players.id],
  }),
}));

export const playerMatchStatsRelations = relations(playerMatchStats, ({ one }) => ({
  match: one(matches, {
    fields: [playerMatchStats.matchId],
    references: [matches.id],
  }),
  player: one(players, {
    fields: [playerMatchStats.playerId],
    references: [players.id],
  }),
}));
