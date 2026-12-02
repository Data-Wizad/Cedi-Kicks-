import { and, desc, eq, gte, lte, or } from 'drizzle-orm';
import { db } from './index.ts';
import {
  auditLogs,
  competitions,
  dataSyncLogs,
  matchEvents,
  matches,
  playerMatchStats,
  players,
  seasons,
  teams,
} from './schema.ts';

export async function listSeasons() {
  try {
    return await db.select().from(seasons).orderBy(desc(seasons.active), desc(seasons.startDate));
  } catch (error) {
    console.error('listSeasons failed:', error);
    throw new Error('Unable to load seasons.', { cause: error });
  }
}

export async function listCompetitions() {
  try {
    return await db.select().from(competitions).orderBy(competitions.id);
  } catch (error) {
    console.error('listCompetitions failed:', error);
    throw new Error('Unable to load competitions.', { cause: error });
  }
}

export async function listTeams(includeInactive = false) {
  try {
    if (includeInactive) {
      return await db.select().from(teams).orderBy(teams.name);
    }
    return await db.select().from(teams).where(eq(teams.active, true)).orderBy(teams.name);
  } catch (error) {
    console.error('listTeams failed:', error);
    throw new Error('Unable to load teams.', { cause: error });
  }
}

export async function getTeamByIdOrSlug(idOrSlug: string) {
  try {
    const asNum = Number(idOrSlug);
    if (Number.isInteger(asNum) && asNum > 0) {
      const rows = await db.select().from(teams).where(eq(teams.id, asNum)).limit(1);
      if (rows[0]) return rows[0];
    }
    const bySlug = await db.select().from(teams).where(eq(teams.slug, idOrSlug)).limit(1);
    return bySlug[0] ?? null;
  } catch (error) {
    console.error('getTeamByIdOrSlug failed:', error);
    throw new Error('Unable to load team details.', { cause: error });
  }
}

export async function listMatches(filters?: {
  seasonId?: number;
  teamId?: number;
  status?: string;
  dateFrom?: string;
  dateTo?: string;
}) {
  try {
    const conditions = [];
    if (filters?.seasonId) conditions.push(eq(matches.seasonId, filters.seasonId));
    if (filters?.teamId) {
      conditions.push(or(eq(matches.homeTeamId, filters.teamId), eq(matches.awayTeamId, filters.teamId)));
    }
    if (filters?.status && filters.status !== 'all') {
      conditions.push(eq(matches.status, filters.status));
    }
    if (filters?.dateFrom) {
      const d = new Date(filters.dateFrom);
      if (!Number.isNaN(d.getTime())) conditions.push(gte(matches.matchDate, d));
    }
    if (filters?.dateTo) {
      const d = new Date(filters.dateTo);
      if (!Number.isNaN(d.getTime())) conditions.push(lte(matches.matchDate, d));
    }

    const query = db
      .select()
      .from(matches)
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(desc(matches.matchDate));

    return await query;
  } catch (error) {
    console.error('listMatches failed:', error);
    throw new Error('Unable to load matches.', { cause: error });
  }
}

export async function getMatchById(matchId: number) {
  try {
    const rows = await db.select().from(matches).where(eq(matches.id, matchId)).limit(1);
    const match = rows[0];
    if (!match) return null;

    const [events, pStats] = await Promise.all([
      db.select().from(matchEvents).where(eq(matchEvents.matchId, matchId)).orderBy(matchEvents.minute),
      db.select().from(playerMatchStats).where(eq(playerMatchStats.matchId, matchId)),
    ]);

    return { match, events, playerStats: pStats };
  } catch (error) {
    console.error('getMatchById failed:', error);
    throw new Error('Unable to load match details.', { cause: error });
  }
}

export async function listPlayers(teamId?: number) {
  try {
    if (teamId) {
      return await db.select().from(players).where(eq(players.teamId, teamId)).orderBy(players.shirtNumber);
    }
    return await db.select().from(players).orderBy(players.teamId, players.shirtNumber);
  } catch (error) {
    console.error('listPlayers failed:', error);
    throw new Error('Unable to load players.', { cause: error });
  }
}

export async function getPlayerById(playerId: number) {
  try {
    const rows = await db.select().from(players).where(eq(players.id, playerId)).limit(1);
    return rows[0] ?? null;
  } catch (error) {
    console.error('getPlayerById failed:', error);
    throw new Error('Unable to load player.', { cause: error });
  }
}

export async function listPlayerMatchStats(filters?: { seasonId?: number; playerId?: number }) {
  try {
    if (filters?.playerId) {
      return await db
        .select()
        .from(playerMatchStats)
        .where(eq(playerMatchStats.playerId, filters.playerId));
    }
    if (filters?.seasonId) {
      const seasonMatches = await db
        .select({ id: matches.id })
        .from(matches)
        .where(eq(matches.seasonId, filters.seasonId));
      const ids = new Set(seasonMatches.map((m) => m.id));
      const allStats = await db.select().from(playerMatchStats);
      return allStats.filter((s) => ids.has(s.matchId));
    }
    return await db.select().from(playerMatchStats);
  } catch (error) {
    console.error('listPlayerMatchStats failed:', error);
    throw new Error('Unable to load player match statistics.', { cause: error });
  }
}

export async function recordAuditLog(entry: {
  userId?: number | null;
  userEmail: string;
  action: string;
  entityType: string;
  entityId?: string | number | null;
  summary: string;
  oldValue?: unknown;
  newValue?: unknown;
  ipAddress?: string | null;
}) {
  try {
    await db.insert(auditLogs).values({
      userId: entry.userId ?? null,
      userEmail: entry.userEmail,
      action: entry.action,
      entityType: entry.entityType,
      entityId: entry.entityId ? String(entry.entityId) : null,
      summary: entry.summary,
      oldValue: entry.oldValue ? JSON.stringify(entry.oldValue) : null,
      newValue: entry.newValue ? JSON.stringify(entry.newValue) : null,
      ipAddress: entry.ipAddress ?? null,
    });
  } catch (error) {
    console.error('Failed to write audit log:', error);
  }
}

export async function listAuditLogs(limit = 50) {
  try {
    return await db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(limit);
  } catch (error) {
    console.error('listAuditLogs failed:', error);
    throw new Error('Unable to load audit logs.', { cause: error });
  }
}

export async function listSyncLogs(limit = 20) {
  try {
    return await db.select().from(dataSyncLogs).orderBy(desc(dataSyncLogs.syncedAt)).limit(limit);
  } catch (error) {
    console.error('listSyncLogs failed:', error);
    throw new Error('Unable to load sync logs.', { cause: error });
  }
}
