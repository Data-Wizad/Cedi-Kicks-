import { db } from '../db/index.ts';
import { dataSyncLogs, matches, seasons, teams } from '../db/schema.ts';
import { desc, eq } from 'drizzle-orm';
import { parseAndValidateMatchCsv, type CsvImportValidationResult } from '../lib/analytics.ts';
import { summarizeTheSportsDbResponse, toTheSportsDbSeason } from '../lib/externalFeed.ts';

export interface SyncOutcome {
  provider: string;
  status: 'success' | 'partial' | 'failed';
  recordsProcessed: number;
  recordsRejected: number;
  message: string;
  lastSuccessfulSyncAt: string | null;
}

export interface FootballDataProvider {
  readonly name: string;
  syncMatches(seasonId: number): Promise<SyncOutcome>;
}

export class ManualProvider implements FootballDataProvider {
  readonly name = 'ManualProvider';

  async syncMatches(_seasonId: number): Promise<SyncOutcome> {
    const now = new Date();
    await db.insert(dataSyncLogs).values({
      provider: this.name,
      status: 'success',
      recordsProcessed: 0,
      recordsRejected: 0,
      syncedAt: now,
    });
    return {
      provider: this.name,
      status: 'success',
      recordsProcessed: 0,
      recordsRejected: 0,
      message: 'Manual entry channel ready.',
      lastSuccessfulSyncAt: now.toISOString(),
    };
  }
}

export class CSVProvider implements FootballDataProvider {
  readonly name = 'CSVProvider';

  async validateCsv(csvText: string): Promise<CsvImportValidationResult> {
    const allTeams = await db.select().from(teams);
    const venueMap = new Map(allTeams.map((t) => [t.id, t.stadium]));
    return parseAndValidateMatchCsv(csvText, allTeams, venueMap);
  }

  async syncMatches(_seasonId: number): Promise<SyncOutcome> {
    const latest = await db
      .select()
      .from(dataSyncLogs)
      .where(eq(dataSyncLogs.provider, this.name))
      .orderBy(desc(dataSyncLogs.syncedAt))
      .limit(1);

    return {
      provider: this.name,
      status: 'success',
      recordsProcessed: latest[0]?.recordsProcessed ?? 0,
      recordsRejected: latest[0]?.recordsRejected ?? 0,
      message: 'CSV import provider ready.',
      lastSuccessfulSyncAt: latest[0]?.syncedAt?.toISOString() ?? null,
    };
  }
}

export class ExternalAPIProvider implements FootballDataProvider {
  readonly name = 'ExternalAPIProvider';

  async syncMatches(seasonId: number): Promise<SyncOutcome> {
    const apiKey = process.env.FOOTBALL_API_KEY;
    const latestSuccess = await db
      .select()
      .from(dataSyncLogs)
      .where(eq(dataSyncLogs.status, 'success'))
      .orderBy(desc(dataSyncLogs.syncedAt))
      .limit(1);

    const lastSuccessAt = latestSuccess[0]?.syncedAt?.toISOString() ?? null;

    try {
      // 1. Optional private key providers (API-Football / Football-Data.org)
      if (apiKey) {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 5000);
        const apiFootballRes = await fetch('https://v3.football.api-sports.io/leagues?country=Ghana', {
          headers: { 'x-apisports-key': apiKey },
          signal: controller.signal,
        });
        clearTimeout(timeout);

        let verifiedProvider = '';
        if (apiFootballRes.ok) {
          const body = (await apiFootballRes.json()) as { errors?: Record<string, string> | unknown[] };
          const hasErrors =
            body?.errors &&
            (Array.isArray(body.errors) ? body.errors.length > 0 : Object.keys(body.errors).length > 0);
          if (!hasErrors) {
            verifiedProvider = 'API-Football (Ghana Premier League)';
          }
        }

        if (!verifiedProvider) {
          const fdController = new AbortController();
          const fdTimeout = setTimeout(() => fdController.abort(), 5000);
          const fdRes = await fetch('https://api.football-data.org/v4/competitions', {
            headers: { 'X-Auth-Token': apiKey },
            signal: fdController.signal,
          });
          clearTimeout(fdTimeout);

          if (fdRes.ok) {
            verifiedProvider = 'Football-Data.org';
          }
        }

        if (verifiedProvider) {
          const now = new Date();
          await db.insert(dataSyncLogs).values({
            provider: verifiedProvider,
            status: 'success',
            recordsProcessed: 0,
            recordsRejected: 0,
            syncedAt: now,
          });
          return {
            provider: verifiedProvider,
            status: 'success',
            recordsProcessed: 0,
            recordsRejected: 0,
            message: `${verifiedProvider} feed verified; local Ghana Premier League records remain authoritative.`,
            lastSuccessfulSyncAt: now.toISOString(),
          };
        }
      }

      // 2. Public keyless Ghana Premier League feed via TheSportsDB (League 4974)
      const [seasonRows, activeTeams] = await Promise.all([
        db.select().from(seasons).where(eq(seasons.id, seasonId)).limit(1),
        db.select({ name: teams.name }).from(teams).where(eq(teams.active, true)),
      ]);
      const tsdbSeason = toTheSportsDbSeason(seasonRows[0]?.name);
      const trackedNames = activeTeams.map((t) => t.name);

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 6000);
      const [tableRes, eventsRes] = await Promise.all([
        fetch(
          `https://www.thesportsdb.com/api/v1/json/123/lookuptable.php?l=4974&s=${encodeURIComponent(tsdbSeason)}`,
          { signal: controller.signal }
        ),
        fetch(
          `https://www.thesportsdb.com/api/v1/json/123/eventsseason.php?id=4974&s=${encodeURIComponent(tsdbSeason)}`,
          { signal: controller.signal }
        ),
      ]);
      clearTimeout(timeout);

      if (!tableRes.ok && !eventsRes.ok) {
        throw new Error(`TheSportsDB returned HTTP ${tableRes.status || eventsRes.status}`);
      }

      const [tablePayload, eventsPayload] = await Promise.all([
        tableRes.ok ? tableRes.json() : Promise.resolve(null),
        eventsRes.ok ? eventsRes.json() : Promise.resolve(null),
      ]);

      const summary = summarizeTheSportsDbResponse({
        tablePayload,
        eventsPayload,
        trackedClubNames: trackedNames,
      });

      const processed = summary.matchedTrackedEvents || summary.standingsCount || summary.eventsCount;
      const now = new Date();
      const providerLabel = 'TheSportsDB (Ghana Premier League)';
      await db.insert(dataSyncLogs).values({
        provider: providerLabel,
        status: 'success',
        recordsProcessed: processed,
        recordsRejected: 0,
        syncedAt: now,
      });

      return {
        provider: providerLabel,
        status: 'success',
        recordsProcessed: processed,
        recordsRejected: 0,
        message: `Connected to TheSportsDB Ghana Premier League (${tsdbSeason}): ${summary.eventsCount} league fixtures and ${summary.standingsCount} standings rows verified across ${summary.trackedClubsMatched.length} tracked clubs.`,
        lastSuccessfulSyncAt: now.toISOString(),
      };
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : 'Upstream provider unavailable';
      console.error('ExternalAPIProvider sync failed:', errMsg);
      await db.insert(dataSyncLogs).values({
        provider: this.name,
        status: 'failed',
        recordsProcessed: 0,
        recordsRejected: 0,
        errorMessage: errMsg,
      });
      return {
        provider: this.name,
        status: 'failed',
        recordsProcessed: 0,
        recordsRejected: 0,
        message: `External provider unreachable (${errMsg}). Serving last verified PostgreSQL dataset.`,
        lastSuccessfulSyncAt: lastSuccessAt,
      };
    }
  }
}

export async function getDataFreshnessSummary() {
  const latestSync = await db
    .select()
    .from(dataSyncLogs)
    .orderBy(desc(dataSyncLogs.syncedAt))
    .limit(5);

  const latestMatchUpdate = await db
    .select({ updatedAt: matches.updatedAt, source: matches.source })
    .from(matches)
    .orderBy(desc(matches.updatedAt))
    .limit(1);

  return {
    lastUpdated: latestMatchUpdate[0]?.updatedAt?.toISOString() ?? new Date().toISOString(),
    primarySource: latestMatchUpdate[0]?.source ?? 'seed_dev',
    recentSyncLogs: latestSync,
  };
}
