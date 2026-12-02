import http from 'http';
import express, { NextFunction, Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { eq, sql } from 'drizzle-orm';
import { db } from './src/db/index.ts';
import {
  competitions,
  matches,
  playerMatchStats,
  players,
  seasons,
  teams,
  users,
} from './src/db/schema.ts';
import { ensureSeedData } from './src/db/seed.ts';
import {
  getMatchById,
  getPlayerById,
  getTeamByIdOrSlug,
  listAuditLogs,
  listCompetitions,
  listMatches,
  listPlayerMatchStats,
  listPlayers,
  listSeasons,
  listSyncLogs,
  listTeams,
  recordAuditLog,
} from './src/db/queries.ts';
import { getAllUsers, updateUserRole } from './src/db/users.ts';
import { AuthRequest, optionalAuth, requireAdmin, requireAuth } from './src/middleware/auth.ts';
import {
  calculateAnalyticalRankings,
  calculateHeadToHead,
  calculateMatchweekTrends,
  calculatePlayerAggregates,
  calculateStandings,
  generateAnalyticalInsights,
  validateMatchPayload,
} from './src/lib/analytics.ts';
import {
  CSVProvider,
  ExternalAPIProvider,
  getDataFreshnessSummary,
} from './src/services/dataProvider.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.set('trust proxy', 1);
app.use(express.json({ limit: '2mb' }));

// Security headers (iframe-compatible for AI Studio preview)
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(), camera=()');
  next();
});

// Simple bounded rate limiter for API routes
const rateBuckets = new Map<string, { count: number; resetAt: number }>();
function rateLimit(maxPerMinute: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const key = `${req.ip || 'unknown'}:${req.baseUrl}`;
    const now = Date.now();
    const bucket = rateBuckets.get(key);
    if (!bucket || now > bucket.resetAt) {
      rateBuckets.set(key, { count: 1, resetAt: now + 60_000 });
      return next();
    }
    if (bucket.count >= maxPerMinute) {
      return res.status(429).json({ error: 'Too many requests. Please wait a moment and try again.' });
    }
    bucket.count += 1;
    next();
  };
}

// Ensure initial development data exists lazily on first API call (no top-level startup probe)
app.use('/api', async (_req, _res, next) => {
  try {
    await ensureSeedData();
    next();
  } catch (err) {
    console.error('Seed check error:', err);
    next();
  }
});

// Helper: Resolve seasonId (defaults to active season)
async function resolveSeasonId(rawSeasonId?: string): Promise<number | undefined> {
  if (rawSeasonId === 'all') return undefined;
  const all = await listSeasons();
  if (rawSeasonId) {
    const num = Number(rawSeasonId);
    const found = all.find((s) => s.id === num || s.slug === rawSeasonId);
    if (found) return found.id;
  }
  const active = all.find((s) => s.active) ?? all[0];
  return active?.id;
}

function escapeCsvCell(val: unknown): string {
  const str = String(val ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

// -------------------- PUBLIC API ROUTES --------------------

app.get('/api/health', async (_req, res) => {
  try {
    await db.execute(sql`SELECT 1`);
    const freshness = await getDataFreshnessSummary();
    res.json({
      status: 'operational',
      database: 'operational',
      api: 'operational',
      lastUpdated: freshness.lastUpdated,
    });
  } catch {
    res.status(503).json({
      status: 'degraded',
      database: 'unavailable',
      api: 'operational',
    });
  }
});

app.get('/api/me', optionalAuth, (req: AuthRequest, res) => {
  if (!req.dbUser) {
    return res.json({ authenticated: false, user: null });
  }
  res.json({ authenticated: true, user: req.dbUser });
});

app.get('/api/seasons', async (_req, res) => {
  try {
    const [allSeasons, allComps] = await Promise.all([listSeasons(), listCompetitions()]);
    res.json({ seasons: allSeasons, competitions: allComps });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Unable to load seasons.' });
  }
});

app.get('/api/standings', async (req, res) => {
  try {
    const seasonId = await resolveSeasonId(req.query.seasonId as string | undefined);
    const formLimit = Math.min(15, Math.max(1, Number(req.query.formLimit) || 15));
    const dateFrom = req.query.dateFrom as string | undefined;
    const dateTo = req.query.dateTo as string | undefined;
    const includeInactive = req.query.includeInactive === 'true';

    const [allTeams, seasonMatches, freshness] = await Promise.all([
      listTeams(true),
      listMatches({ seasonId, dateFrom, dateTo }),
      getDataFreshnessSummary(),
    ]);

    const standings = calculateStandings(allTeams, seasonMatches, {
      formLimit,
      includeInactive,
    });
    const analyticalRankings = calculateAnalyticalRankings(standings);
    const insights = generateAnalyticalInsights(standings);

    res.json({
      seasonId,
      standings,
      analyticalRankings,
      insights,
      freshness,
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Unable to load standings.' });
  }
});

app.get('/api/teams', async (req, res) => {
  try {
    const seasonId = await resolveSeasonId(req.query.seasonId as string | undefined);
    const includeInactive = req.query.includeInactive === 'true';
    const [allTeams, seasonMatches] = await Promise.all([
      listTeams(includeInactive),
      listMatches({ seasonId }),
    ]);
    const standings = calculateStandings(allTeams, seasonMatches, { includeInactive });
    res.json({ teams: allTeams, standings, seasonId });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Unable to load teams.' });
  }
});

app.get('/api/teams/:idOrSlug', async (req, res) => {
  try {
    const team = await getTeamByIdOrSlug(req.params.idOrSlug);
    if (!team) {
      return res.status(404).json({ error: 'Team not found.' });
    }
    const seasonId = await resolveSeasonId(req.query.seasonId as string | undefined);
    const [allTeams, seasonMatches, teamPlayers, pStats] = await Promise.all([
      listTeams(true),
      listMatches({ seasonId }),
      listPlayers(team.id),
      listPlayerMatchStats({ seasonId }),
    ]);

    const standings = calculateStandings(allTeams, seasonMatches, { includeInactive: true });
    const teamStanding = standings.find((s) => s.team.id === team.id) ?? null;
    const teamMatches = seasonMatches.filter(
      (m) => m.homeTeamId === team.id || m.awayTeamId === team.id
    );
    const trends = calculateMatchweekTrends(allTeams, seasonMatches)[team.id] ?? [];
    const playerAggs = calculatePlayerAggregates(teamPlayers, allTeams, pStats, seasonMatches);

    res.json({
      team,
      standing: teamStanding,
      matches: teamMatches,
      allTeams,
      players: playerAggs,
      trends,
      seasonId,
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Unable to load team profile.' });
  }
});

app.get('/api/teams/:id/matches', async (req, res) => {
  try {
    const team = await getTeamByIdOrSlug(req.params.id);
    if (!team) return res.status(404).json({ error: 'Team not found.' });
    const seasonId = await resolveSeasonId(req.query.seasonId as string | undefined);
    const data = await listMatches({ seasonId, teamId: team.id });
    res.json({ matches: data });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Unable to load team matches.' });
  }
});

app.get('/api/teams/:id/players', async (req, res) => {
  try {
    const team = await getTeamByIdOrSlug(req.params.id);
    if (!team) return res.status(404).json({ error: 'Team not found.' });
    const seasonId = await resolveSeasonId(req.query.seasonId as string | undefined);
    const [teamPlayers, allTeams, pStats, seasonMatches] = await Promise.all([
      listPlayers(team.id),
      listTeams(true),
      listPlayerMatchStats({ seasonId }),
      listMatches({ seasonId }),
    ]);
    const playersWithStats = calculatePlayerAggregates(teamPlayers, allTeams, pStats, seasonMatches);
    res.json({ players: playersWithStats });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Unable to load team players.' });
  }
});

app.get('/api/teams/:id/statistics', async (req, res) => {
  try {
    const team = await getTeamByIdOrSlug(req.params.id);
    if (!team) return res.status(404).json({ error: 'Team not found.' });
    const seasonId = await resolveSeasonId(req.query.seasonId as string | undefined);
    const [allTeams, seasonMatches] = await Promise.all([
      listTeams(true),
      listMatches({ seasonId }),
    ]);
    const standings = calculateStandings(allTeams, seasonMatches, { includeInactive: true });
    const stat = standings.find((s) => s.team.id === team.id);
    res.json({ statistics: stat ?? null, seasonId });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Unable to load team statistics.' });
  }
});

app.get('/api/matches', async (req, res) => {
  try {
    const seasonId = await resolveSeasonId(req.query.seasonId as string | undefined);
    const teamId = req.query.teamId ? Number(req.query.teamId) : undefined;
    const status = req.query.status as string | undefined;
    const dateFrom = req.query.dateFrom as string | undefined;
    const dateTo = req.query.dateTo as string | undefined;

    const [matchRows, allTeams, allComps, allSeasons] = await Promise.all([
      listMatches({ seasonId, teamId, status, dateFrom, dateTo }),
      listTeams(true),
      listCompetitions(),
      listSeasons(),
    ]);

    res.json({
      matches: matchRows,
      teams: allTeams,
      competitions: allComps,
      seasons: allSeasons,
      seasonId,
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Unable to load matches.' });
  }
});

app.get('/api/matches/:id', async (req, res) => {
  try {
    const matchId = Number(req.params.id);
    if (!Number.isInteger(matchId) || matchId <= 0) {
      return res.status(400).json({ error: 'Invalid match ID.' });
    }
    const detail = await getMatchById(matchId);
    if (!detail) {
      return res.status(404).json({ error: 'Match not found.' });
    }
    const [allTeams, allPlayers, allComps, allSeasons] = await Promise.all([
      listTeams(true),
      listPlayers(),
      listCompetitions(),
      listSeasons(),
    ]);
    res.json({
      ...detail,
      teams: allTeams,
      players: allPlayers,
      competitions: allComps,
      seasons: allSeasons,
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Unable to load match details.' });
  }
});

app.get('/api/players', async (req, res) => {
  try {
    const seasonId = await resolveSeasonId(req.query.seasonId as string | undefined);
    const teamId = req.query.teamId ? Number(req.query.teamId) : undefined;
    const position = req.query.position as string | undefined;

    const [allPlayers, allTeams, pStats, seasonMatches] = await Promise.all([
      listPlayers(teamId),
      listTeams(true),
      listPlayerMatchStats({ seasonId }),
      listMatches({ seasonId }),
    ]);

    let aggregated = calculatePlayerAggregates(allPlayers, allTeams, pStats, seasonMatches);
    if (position && position !== 'ALL') {
      aggregated = aggregated.filter((p) => p.player.position === position);
    }

    const topScorers = [...aggregated]
      .filter((p) => p.goals > 0 || p.assists > 0)
      .sort((a, b) => b.goals - a.goals || b.assists - a.assists || a.minutes - b.minutes);

    const goalkeepers = [...aggregated]
      .filter((p) => p.player.position === 'GK')
      .sort((a, b) => b.cleanSheets - a.cleanSheets || b.saves - a.saves);

    res.json({
      players: aggregated,
      topScorers,
      goalkeepers,
      teams: allTeams,
      seasonId,
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Unable to load players.' });
  }
});

app.get('/api/players/:id', async (req, res) => {
  try {
    const playerId = Number(req.params.id);
    if (!Number.isInteger(playerId) || playerId <= 0) {
      return res.status(400).json({ error: 'Invalid player ID.' });
    }
    const player = await getPlayerById(playerId);
    if (!player) return res.status(404).json({ error: 'Player not found.' });

    const seasonId = await resolveSeasonId(req.query.seasonId as string | undefined);
    const [allTeams, pStats, seasonMatches] = await Promise.all([
      listTeams(true),
      listPlayerMatchStats({ seasonId, playerId }),
      listMatches({ seasonId }),
    ]);

    const agg = calculatePlayerAggregates([player], allTeams, pStats, seasonMatches)[0];
    const matchLog = pStats
      .map((st) => {
        const m = seasonMatches.find((x) => x.id === st.matchId);
        if (!m) return null;
        return { ...st, match: m };
      })
      .filter(Boolean);

    res.json({ player: agg, matchLog, teams: allTeams, seasonId });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Unable to load player profile.' });
  }
});

app.get('/api/analytics/overview', async (req, res) => {
  try {
    const seasonId = await resolveSeasonId(req.query.seasonId as string | undefined);
    const dateFrom = req.query.dateFrom as string | undefined;
    const dateTo = req.query.dateTo as string | undefined;

    const [allTeams, seasonMatches] = await Promise.all([
      listTeams(false),
      listMatches({ seasonId, dateFrom, dateTo }),
    ]);

    const standings = calculateStandings(allTeams, seasonMatches);
    const trends = calculateMatchweekTrends(allTeams, seasonMatches);
    const analyticalRankings = calculateAnalyticalRankings(standings);
    const insights = generateAnalyticalInsights(standings);

    res.json({
      seasonId,
      standings,
      trends,
      analyticalRankings,
      insights,
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Unable to load analytics overview.' });
  }
});

app.get('/api/analytics/team/:id', async (req, res) => {
  try {
    const team = await getTeamByIdOrSlug(req.params.id);
    if (!team) return res.status(404).json({ error: 'Team not found.' });
    const seasonId = await resolveSeasonId(req.query.seasonId as string | undefined);

    const [allTeams, seasonMatches] = await Promise.all([
      listTeams(true),
      listMatches({ seasonId }),
    ]);

    const standings = calculateStandings(allTeams, seasonMatches, { includeInactive: true });
    const teamStanding = standings.find((s) => s.team.id === team.id) ?? null;
    const trends = calculateMatchweekTrends(allTeams, seasonMatches)[team.id] ?? [];

    res.json({
      team,
      statistics: teamStanding,
      trends,
      seasonId,
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Unable to load team analytics.' });
  }
});

app.get('/api/comparison', async (req, res) => {
  try {
    const seasonId = await resolveSeasonId(req.query.seasonId as string | undefined);
    const allTeams = await listTeams(false);
    const t1Id = Number(req.query.team1) || allTeams[0]?.id;
    const t2Id = Number(req.query.team2) || allTeams[1]?.id;

    const team1 = allTeams.find((t) => t.id === t1Id) ?? allTeams[0];
    const team2 = allTeams.find((t) => t.id === t2Id) ?? allTeams[1];
    if (!team1 || !team2) {
      return res.status(400).json({ error: 'Two valid teams are required for comparison.' });
    }

    const [seasonMatches, allMatches] = await Promise.all([
      listMatches({ seasonId }),
      listMatches({}),
    ]);

    const standings = calculateStandings(allTeams, seasonMatches);
    const stats1 = standings.find((s) => s.team.id === team1.id) ?? null;
    const stats2 = standings.find((s) => s.team.id === team2.id) ?? null;
    const headToHead = calculateHeadToHead(team1, team2, allMatches);
    const trends = calculateMatchweekTrends(allTeams, seasonMatches);

    res.json({
      seasonId,
      team1: stats1,
      team2: stats2,
      headToHead,
      trends: {
        team1: trends[team1.id] ?? [],
        team2: trends[team2.id] ?? [],
      },
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Unable to compute team comparison.' });
  }
});

app.get('/api/head-to-head', async (req, res) => {
  try {
    const allTeams = await listTeams(true);
    const team1 = allTeams.find((t) => t.id === Number(req.query.team1));
    const team2 = allTeams.find((t) => t.id === Number(req.query.team2));
    if (!team1 || !team2) {
      return res.status(400).json({ error: 'Valid team1 and team2 IDs are required.' });
    }
    const allMatches = await listMatches({});
    res.json(calculateHeadToHead(team1, team2, allMatches));
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Unable to compute head-to-head.' });
  }
});

app.get('/api/search', async (req, res) => {
  try {
    const q = String(req.query.q || '').trim().toLowerCase();
    if (!q) {
      return res.json({ teams: [], players: [], matches: [], seasons: [] });
    }

    const [allTeams, allPlayers, allMatches, allSeasons] = await Promise.all([
      listTeams(true),
      listPlayers(),
      listMatches({}),
      listSeasons(),
    ]);

    const teamMap = new Map(allTeams.map((t) => [t.id, t]));

    const matchedTeams = allTeams.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        t.shortName.toLowerCase().includes(q) ||
        t.city.toLowerCase().includes(q) ||
        t.stadium.toLowerCase().includes(q) ||
        t.abbreviation.toLowerCase().includes(q)
    );

    const matchedPlayers = allPlayers
      .filter(
        (p) =>
          `${p.firstName} ${p.lastName}`.toLowerCase().includes(q) ||
          p.position.toLowerCase().includes(q)
      )
      .slice(0, 10)
      .map((p) => ({ ...p, team: teamMap.get(p.teamId) ?? null }));

    const matchedMatches = allMatches
      .filter((m) => {
        const h = teamMap.get(m.homeTeamId)?.name.toLowerCase() ?? '';
        const a = teamMap.get(m.awayTeamId)?.name.toLowerCase() ?? '';
        return h.includes(q) || a.includes(q) || m.venue.toLowerCase().includes(q);
      })
      .slice(0, 8)
      .map((m) => ({
        ...m,
        homeTeam: teamMap.get(m.homeTeamId) ?? null,
        awayTeam: teamMap.get(m.awayTeamId) ?? null,
      }));

    const matchedSeasons = allSeasons.filter((s) => s.name.toLowerCase().includes(q));

    res.json({
      teams: matchedTeams,
      players: matchedPlayers,
      matches: matchedMatches,
      seasons: matchedSeasons,
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Search failed.' });
  }
});

// CSV Exports (Public read-only statistical exports)
app.get('/api/export/standings.csv', async (req, res) => {
  try {
    const seasonId = await resolveSeasonId(req.query.seasonId as string | undefined);
    const [allTeams, seasonMatches] = await Promise.all([
      listTeams(false),
      listMatches({ seasonId }),
    ]);
    const standings = calculateStandings(allTeams, seasonMatches);
    const header = 'Pos,Team,MP,W,D,L,GF,GA,GD,Pts,PPG,WinPct,CleanSheets';
    const rows = standings.map((s) =>
      [
        s.position,
        escapeCsvCell(s.team.name),
        s.matchesPlayed,
        s.wins,
        s.draws,
        s.losses,
        s.goalsFor,
        s.goalsAgainst,
        s.goalDifference,
        s.points,
        s.pointsPerGame,
        s.winPercentage,
        s.cleanSheets,
      ].join(',')
    );
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="cedi-kicks-standings.csv"');
    res.send([header, ...rows].join('\n'));
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'CSV export failed.' });
  }
});

app.get('/api/export/matches.csv', async (req, res) => {
  try {
    const seasonId = await resolveSeasonId(req.query.seasonId as string | undefined);
    const [allTeams, seasonMatches] = await Promise.all([
      listTeams(true),
      listMatches({ seasonId }),
    ]);
    const teamMap = new Map(allTeams.map((t) => [t.id, t]));
    const header = 'Date,Matchweek,HomeTeam,AwayTeam,HomeScore,AwayScore,Status,Venue,Attendance';
    const rows = seasonMatches.map((m) =>
      [
        new Date(m.matchDate).toISOString().slice(0, 10),
        m.matchweek,
        escapeCsvCell(teamMap.get(m.homeTeamId)?.name ?? m.homeTeamId),
        escapeCsvCell(teamMap.get(m.awayTeamId)?.name ?? m.awayTeamId),
        m.homeScore ?? '',
        m.awayScore ?? '',
        m.status,
        escapeCsvCell(m.venue),
        m.attendance ?? '',
      ].join(',')
    );
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="cedi-kicks-matches.csv"');
    res.send([header, ...rows].join('\n'));
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'CSV export failed.' });
  }
});

app.get('/api/export/players.csv', async (req, res) => {
  try {
    const seasonId = await resolveSeasonId(req.query.seasonId as string | undefined);
    const [allPlayers, allTeams, pStats, seasonMatches] = await Promise.all([
      listPlayers(),
      listTeams(true),
      listPlayerMatchStats({ seasonId }),
      listMatches({ seasonId }),
    ]);
    const agg = calculatePlayerAggregates(allPlayers, allTeams, pStats, seasonMatches);
    const header = 'Player,Team,Position,Shirt,Apps,Minutes,Goals,Assists,YellowCards,RedCards,Saves,CleanSheets';
    const rows = agg.map((a) =>
      [
        escapeCsvCell(`${a.player.firstName} ${a.player.lastName}`),
        escapeCsvCell(a.team?.name ?? ''),
        a.player.position,
        a.player.shirtNumber,
        a.appearances,
        a.minutes,
        a.goals,
        a.assists,
        a.yellowCards,
        a.redCards,
        a.saves,
        a.cleanSheets,
      ].join(',')
    );
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="cedi-kicks-players.csv"');
    res.send([header, ...rows].join('\n'));
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'CSV export failed.' });
  }
});

// -------------------- ADMIN API ROUTES (PROTECTED) --------------------

app.use('/api/admin', rateLimit(120), requireAuth, requireAdmin);

app.post('/api/admin/teams', async (req: AuthRequest, res) => {
  try {
    const {
      name,
      shortName,
      abbreviation,
      stadium,
      city,
      foundedYear,
      primaryColor,
      secondaryColor,
      description,
      logoUrl,
      active,
    } = req.body;

    if (!name || !shortName || !abbreviation || !stadium || !city) {
      return res.status(400).json({ error: 'Name, short name, abbreviation, stadium, and city are required.' });
    }
    const year = Number(foundedYear);
    if (!Number.isInteger(year) || year < 1850 || year > 2030) {
      return res.status(400).json({ error: 'Founded year must be a valid year.' });
    }

    const slug = slugify(name);
    const [created] = await db
      .insert(teams)
      .values({
        name: String(name).trim(),
        slug,
        shortName: String(shortName).trim(),
        abbreviation: String(abbreviation).trim().toUpperCase().slice(0, 4),
        logoUrl: logoUrl || `/crests/${slug}.svg`,
        stadium: String(stadium).trim(),
        city: String(city).trim(),
        foundedYear: year,
        primaryColor: primaryColor || '#047857',
        secondaryColor: secondaryColor || '#FFFFFF',
        description: description || `${name} football club.`,
        active: active !== false,
      })
      .returning();

    await recordAuditLog({
      userId: req.dbUser!.id,
      userEmail: req.dbUser!.email,
      action: 'CREATE_TEAM',
      entityType: 'team',
      entityId: created.id,
      summary: `Created team ${created.name}`,
      newValue: created,
      ipAddress: req.ip,
    });

    res.status(201).json({ team: created });
  } catch (err: any) {
    console.error('Create team error:', err);
    res.status(400).json({ error: err.message?.includes('unique') ? 'A team with that name already exists.' : 'Failed to create team.' });
  }
});

app.put('/api/admin/teams/:id', async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const existing = await db.select().from(teams).where(eq(teams.id, id)).limit(1);
    if (!existing[0]) return res.status(404).json({ error: 'Team not found.' });

    const body = req.body;
    const [updated] = await db
      .update(teams)
      .set({
        name: body.name ?? existing[0].name,
        shortName: body.shortName ?? existing[0].shortName,
        abbreviation: body.abbreviation ? String(body.abbreviation).toUpperCase().slice(0, 4) : existing[0].abbreviation,
        stadium: body.stadium ?? existing[0].stadium,
        city: body.city ?? existing[0].city,
        foundedYear: body.foundedYear ? Number(body.foundedYear) : existing[0].foundedYear,
        primaryColor: body.primaryColor ?? existing[0].primaryColor,
        secondaryColor: body.secondaryColor ?? existing[0].secondaryColor,
        description: body.description ?? existing[0].description,
        active: typeof body.active === 'boolean' ? body.active : existing[0].active,
        updatedAt: new Date(),
      })
      .where(eq(teams.id, id))
      .returning();

    await recordAuditLog({
      userId: req.dbUser!.id,
      userEmail: req.dbUser!.email,
      action: 'UPDATE_TEAM',
      entityType: 'team',
      entityId: id,
      summary: `Updated team ${updated.name}`,
      oldValue: existing[0],
      newValue: updated,
      ipAddress: req.ip,
    });

    res.json({ team: updated });
  } catch (err: any) {
    console.error('Update team error:', err);
    res.status(400).json({ error: 'Failed to update team.' });
  }
});

app.post('/api/admin/players', async (req: AuthRequest, res) => {
  try {
    const { teamId, firstName, lastName, position, shirtNumber, nationality, dateOfBirth } = req.body;
    const num = Number(shirtNumber);
    if (!teamId || !firstName || !lastName || !['GK', 'DEF', 'MID', 'FWD'].includes(position)) {
      return res.status(400).json({ error: 'Valid team, name, and position (GK/DEF/MID/FWD) are required.' });
    }
    if (!Number.isInteger(num) || num < 1 || num > 99) {
      return res.status(400).json({ error: 'Shirt number must be between 1 and 99.' });
    }

    const [created] = await db
      .insert(players)
      .values({
        teamId: Number(teamId),
        firstName: String(firstName).trim(),
        lastName: String(lastName).trim(),
        position,
        shirtNumber: num,
        nationality: nationality || 'Ghana',
        dateOfBirth: dateOfBirth || '2000-01-01',
        active: true,
      })
      .returning();

    await recordAuditLog({
      userId: req.dbUser!.id,
      userEmail: req.dbUser!.email,
      action: 'CREATE_PLAYER',
      entityType: 'player',
      entityId: created.id,
      summary: `Added player ${created.firstName} ${created.lastName} (#${created.shirtNumber})`,
      newValue: created,
      ipAddress: req.ip,
    });

    res.status(201).json({ player: created });
  } catch (err: any) {
    console.error('Create player error:', err);
    res.status(400).json({ error: 'Shirt number may already be assigned to an active player on this team.' });
  }
});

app.put('/api/admin/players/:id', async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const existing = await db.select().from(players).where(eq(players.id, id)).limit(1);
    if (!existing[0]) return res.status(404).json({ error: 'Player not found.' });

    const body = req.body;
    const [updated] = await db
      .update(players)
      .set({
        teamId: body.teamId ? Number(body.teamId) : existing[0].teamId,
        firstName: body.firstName ?? existing[0].firstName,
        lastName: body.lastName ?? existing[0].lastName,
        position: body.position ?? existing[0].position,
        shirtNumber: body.shirtNumber ? Number(body.shirtNumber) : existing[0].shirtNumber,
        nationality: body.nationality ?? existing[0].nationality,
        dateOfBirth: body.dateOfBirth ?? existing[0].dateOfBirth,
        active: typeof body.active === 'boolean' ? body.active : existing[0].active,
        updatedAt: new Date(),
      })
      .where(eq(players.id, id))
      .returning();

    await recordAuditLog({
      userId: req.dbUser!.id,
      userEmail: req.dbUser!.email,
      action: 'UPDATE_PLAYER',
      entityType: 'player',
      entityId: id,
      summary: `Updated player ${updated.firstName} ${updated.lastName}`,
      oldValue: existing[0],
      newValue: updated,
      ipAddress: req.ip,
    });

    res.json({ player: updated });
  } catch (err: any) {
    console.error('Update player error:', err);
    res.status(400).json({ error: 'Failed to update player.' });
  }
});

app.post('/api/admin/matches', async (req: AuthRequest, res) => {
  try {
    const body = req.body;
    const seasonId = Number(body.seasonId);
    const homeTeamId = Number(body.homeTeamId);
    const awayTeamId = Number(body.awayTeamId);
    const status = body.status || 'completed';
    const homeScore = body.homeScore !== undefined && body.homeScore !== '' && body.homeScore !== null ? Number(body.homeScore) : null;
    const awayScore = body.awayScore !== undefined && body.awayScore !== '' && body.awayScore !== null ? Number(body.awayScore) : null;

    const validationError = validateMatchPayload({
      homeTeamId,
      awayTeamId,
      homeScore,
      awayScore,
      homeYellowCards: Number(body.homeYellowCards ?? 0),
      awayYellowCards: Number(body.awayYellowCards ?? 0),
      homeRedCards: Number(body.homeRedCards ?? 0),
      awayRedCards: Number(body.awayRedCards ?? 0),
      status,
    });
    if (validationError) {
      return res.status(400).json({ error: validationError });
    }

    const seasonRow = await db.select().from(seasons).where(eq(seasons.id, seasonId)).limit(1);
    if (!seasonRow[0]) {
      return res.status(400).json({ error: 'Season must exist before a match can be created.' });
    }

    const homeTeam = await db.select().from(teams).where(eq(teams.id, homeTeamId)).limit(1);
    if (!homeTeam[0]) return res.status(400).json({ error: 'Invalid home team.' });

    const parsedDate = new Date(body.matchDate);
    if (Number.isNaN(parsedDate.getTime())) {
      return res.status(400).json({ error: 'Valid match date is required.' });
    }

    const [created] = await db
      .insert(matches)
      .values({
        seasonId,
        competitionId: seasonRow[0].competitionId,
        matchweek: Math.max(1, Number(body.matchweek) || 1),
        homeTeamId,
        awayTeamId,
        matchDate: parsedDate,
        venue: body.venue || homeTeam[0].stadium,
        referee: body.referee || null,
        homeScore: status === 'completed' ? homeScore : null,
        awayScore: status === 'completed' ? awayScore : null,
        homeYellowCards: Number(body.homeYellowCards ?? 0),
        awayYellowCards: Number(body.awayYellowCards ?? 0),
        homeRedCards: Number(body.homeRedCards ?? 0),
        awayRedCards: Number(body.awayRedCards ?? 0),
        attendance: body.attendance ? Number(body.attendance) : null,
        status,
        source: 'manual_admin',
        syncStatus: 'synced',
      })
      .returning();

    await recordAuditLog({
      userId: req.dbUser!.id,
      userEmail: req.dbUser!.email,
      action: 'CREATE_MATCH',
      entityType: 'match',
      entityId: created.id,
      summary: `Created match #${created.id} (${status}${status === 'completed' ? ` ${homeScore}-${awayScore}` : ''})`,
      newValue: created,
      ipAddress: req.ip,
    });

    res.status(201).json({ match: created });
  } catch (err: any) {
    console.error('Create match error:', err);
    res.status(400).json({ error: err.message?.includes('unique') ? 'Duplicate match already exists for this date and season.' : 'Failed to create match.' });
  }
});

app.put('/api/admin/matches/:id', async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const existing = await db.select().from(matches).where(eq(matches.id, id)).limit(1);
    if (!existing[0]) return res.status(404).json({ error: 'Match not found.' });

    const body = req.body;
    const status = body.status ?? existing[0].status;
    const homeTeamId = body.homeTeamId ? Number(body.homeTeamId) : existing[0].homeTeamId;
    const awayTeamId = body.awayTeamId ? Number(body.awayTeamId) : existing[0].awayTeamId;
    const homeScore = body.homeScore !== undefined ? (body.homeScore === null || body.homeScore === '' ? null : Number(body.homeScore)) : existing[0].homeScore;
    const awayScore = body.awayScore !== undefined ? (body.awayScore === null || body.awayScore === '' ? null : Number(body.awayScore)) : existing[0].awayScore;

    const validationError = validateMatchPayload({
      homeTeamId,
      awayTeamId,
      homeScore,
      awayScore,
      homeYellowCards: body.homeYellowCards !== undefined ? Number(body.homeYellowCards) : existing[0].homeYellowCards,
      awayYellowCards: body.awayYellowCards !== undefined ? Number(body.awayYellowCards) : existing[0].awayYellowCards,
      homeRedCards: body.homeRedCards !== undefined ? Number(body.homeRedCards) : existing[0].homeRedCards,
      awayRedCards: body.awayRedCards !== undefined ? Number(body.awayRedCards) : existing[0].awayRedCards,
      status,
    });
    if (validationError) return res.status(400).json({ error: validationError });

    const [updated] = await db
      .update(matches)
      .set({
        homeTeamId,
        awayTeamId,
        matchweek: body.matchweek ? Number(body.matchweek) : existing[0].matchweek,
        matchDate: body.matchDate ? new Date(body.matchDate) : existing[0].matchDate,
        venue: body.venue ?? existing[0].venue,
        referee: body.referee !== undefined ? body.referee : existing[0].referee,
        homeScore: status === 'completed' ? homeScore : null,
        awayScore: status === 'completed' ? awayScore : null,
        homeYellowCards: body.homeYellowCards !== undefined ? Number(body.homeYellowCards) : existing[0].homeYellowCards,
        awayYellowCards: body.awayYellowCards !== undefined ? Number(body.awayYellowCards) : existing[0].awayYellowCards,
        homeRedCards: body.homeRedCards !== undefined ? Number(body.homeRedCards) : existing[0].homeRedCards,
        awayRedCards: body.awayRedCards !== undefined ? Number(body.awayRedCards) : existing[0].awayRedCards,
        attendance: body.attendance !== undefined ? (body.attendance ? Number(body.attendance) : null) : existing[0].attendance,
        status,
        source: 'manual_admin',
        updatedAt: new Date(),
      })
      .where(eq(matches.id, id))
      .returning();

    await recordAuditLog({
      userId: req.dbUser!.id,
      userEmail: req.dbUser!.email,
      action: 'UPDATE_MATCH',
      entityType: 'match',
      entityId: id,
      summary: `Updated match #${id} score to ${updated.homeScore ?? '-'}-${updated.awayScore ?? '-'} (${updated.status})`,
      oldValue: { homeScore: existing[0].homeScore, awayScore: existing[0].awayScore, status: existing[0].status },
      newValue: { homeScore: updated.homeScore, awayScore: updated.awayScore, status: updated.status },
      ipAddress: req.ip,
    });

    res.json({ match: updated });
  } catch (err: any) {
    console.error('Update match error:', err);
    res.status(400).json({ error: 'Failed to update match.' });
  }
});

app.delete('/api/admin/matches/:id', async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const existing = await db.select().from(matches).where(eq(matches.id, id)).limit(1);
    if (!existing[0]) return res.status(404).json({ error: 'Match not found.' });

    await db.delete(matches).where(eq(matches.id, id));
    await recordAuditLog({
      userId: req.dbUser!.id,
      userEmail: req.dbUser!.email,
      action: 'DELETE_MATCH',
      entityType: 'match',
      entityId: id,
      summary: `Deleted match #${id}`,
      oldValue: existing[0],
      ipAddress: req.ip,
    });
    res.json({ deleted: true });
  } catch (err: any) {
    console.error('Delete match error:', err);
    res.status(500).json({ error: 'Failed to delete match.' });
  }
});

app.post('/api/admin/matches/:id/player-stats', async (req: AuthRequest, res) => {
  try {
    const matchId = Number(req.params.id);
    const { playerId, started, minutes, goals, assists, shots, shotsOnTarget, yellowCards, redCards, saves } = req.body;
    if (!playerId || minutes < 0 || goals < 0 || assists < 0 || redCards < 0 || redCards > 1) {
      return res.status(400).json({ error: 'Invalid player match statistics payload.' });
    }

    const [saved] = await db
      .insert(playerMatchStats)
      .values({
        matchId,
        playerId: Number(playerId),
        started: Boolean(started),
        minutes: Number(minutes),
        goals: Number(goals),
        assists: Number(assists),
        shots: Number(shots || 0),
        shotsOnTarget: Number(shotsOnTarget || 0),
        yellowCards: Number(yellowCards || 0),
        redCards: Number(redCards || 0),
        saves: Number(saves || 0),
      })
      .onConflictDoUpdate({
        target: [playerMatchStats.matchId, playerMatchStats.playerId],
        set: {
          started: Boolean(started),
          minutes: Number(minutes),
          goals: Number(goals),
          assists: Number(assists),
          shots: Number(shots || 0),
          shotsOnTarget: Number(shotsOnTarget || 0),
          yellowCards: Number(yellowCards || 0),
          redCards: Number(redCards || 0),
          saves: Number(saves || 0),
        },
      })
      .returning();

    await recordAuditLog({
      userId: req.dbUser!.id,
      userEmail: req.dbUser!.email,
      action: 'UPSERT_PLAYER_STATS',
      entityType: 'player_match_stats',
      entityId: saved.id,
      summary: `Updated match #${matchId} stats for player #${playerId}`,
      newValue: saved,
      ipAddress: req.ip,
    });

    res.json({ stat: saved });
  } catch (err: any) {
    console.error('Upsert player stats error:', err);
    res.status(400).json({ error: 'Failed to save player match statistics.' });
  }
});

app.post('/api/admin/seasons', async (req: AuthRequest, res) => {
  try {
    const { name, startDate, endDate, active } = req.body;
    if (!name || !startDate || !endDate) {
      return res.status(400).json({ error: 'Season name, start date, and end date are required.' });
    }
    const comp = (await db.select().from(competitions).limit(1))[0];
    if (!comp) return res.status(400).json({ error: 'No base competition exists.' });

    if (active) {
      await db.update(seasons).set({ active: false });
    }

    const [created] = await db
      .insert(seasons)
      .values({
        competitionId: comp.id,
        name: String(name).trim(),
        slug: slugify(name),
        startDate,
        endDate,
        active: Boolean(active),
      })
      .returning();

    await recordAuditLog({
      userId: req.dbUser!.id,
      userEmail: req.dbUser!.email,
      action: 'CREATE_SEASON',
      entityType: 'season',
      entityId: created.id,
      summary: `Created season ${created.name}`,
      newValue: created,
      ipAddress: req.ip,
    });

    res.status(201).json({ season: created });
  } catch (err: any) {
    console.error('Create season error:', err);
    res.status(400).json({ error: 'Failed to create season.' });
  }
});

app.post('/api/admin/import/csv', async (req: AuthRequest, res) => {
  try {
    const { csvText, seasonId, dryRun } = req.body;
    if (!csvText || typeof csvText !== 'string') {
      return res.status(400).json({ error: 'CSV text content is required.' });
    }
    const resolvedSeasonId = await resolveSeasonId(seasonId ? String(seasonId) : undefined);
    if (!resolvedSeasonId) return res.status(400).json({ error: 'Valid season ID is required.' });

    const seasonRow = await db.select().from(seasons).where(eq(seasons.id, resolvedSeasonId)).limit(1);
    if (!seasonRow[0]) return res.status(400).json({ error: 'Season not found.' });

    const provider = new CSVProvider();
    const validation = await provider.validateCsv(csvText);

    if (dryRun) {
      return res.json(validation);
    }

    let insertedCount = 0;
    const duplicateErrors: typeof validation.errors = [...validation.errors];

    for (const row of validation.validRows) {
      try {
        await db.insert(matches).values({
          seasonId: resolvedSeasonId,
          competitionId: seasonRow[0].competitionId,
          matchweek: row.matchweek,
          homeTeamId: row.homeTeamId,
          awayTeamId: row.awayTeamId,
          matchDate: new Date(row.date),
          venue: row.venue,
          homeScore: row.homeScore,
          awayScore: row.awayScore,
          status: 'completed',
          source: 'csv_import',
          syncStatus: 'synced',
        });
        insertedCount += 1;
      } catch {
        duplicateErrors.push({
          rowNumber: row.rowNumber,
          raw: `${row.date} (${row.homeTeamId} vs ${row.awayTeamId})`,
          reason: 'Duplicate fixture already exists in database.',
        });
      }
    }

    await recordAuditLog({
      userId: req.dbUser!.id,
      userEmail: req.dbUser!.email,
      action: 'CSV_IMPORT',
      entityType: 'match',
      summary: `CSV Import: ${insertedCount} imported, ${duplicateErrors.length} rejected`,
      newValue: { insertedCount, rejectedCount: duplicateErrors.length },
      ipAddress: req.ip,
    });

    res.json({
      totalRecords: validation.totalRecords,
      validCount: insertedCount,
      invalidCount: duplicateErrors.length,
      errors: duplicateErrors,
    });
  } catch (err: any) {
    console.error('CSV import error:', err);
    res.status(500).json({ error: 'CSV import failed.' });
  }
});

app.post('/api/admin/sync/external', async (req: AuthRequest, res) => {
  try {
    const seasonId = await resolveSeasonId(req.body?.seasonId ? String(req.body.seasonId) : undefined);
    const provider = new ExternalAPIProvider();
    const outcome = await provider.syncMatches(seasonId || 1);
    await recordAuditLog({
      userId: req.dbUser!.id,
      userEmail: req.dbUser!.email,
      action: 'EXTERNAL_SYNC',
      entityType: 'system',
      summary: `External sync (${outcome.status}): ${outcome.message}`,
      ipAddress: req.ip,
    });
    res.json(outcome);
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'External sync failed.' });
  }
});

app.get('/api/admin/audit-logs', async (_req, res) => {
  try {
    const logs = await listAuditLogs(100);
    res.json({ logs });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to load audit logs.' });
  }
});

app.get('/api/admin/users', async (_req, res) => {
  try {
    const allUsers = await getAllUsers();
    res.json({ users: allUsers });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to load users.' });
  }
});

app.patch('/api/admin/users/:id/role', async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const role = req.body.role;
    if (role !== 'admin' && role !== 'user') {
      return res.status(400).json({ error: 'Role must be admin or user.' });
    }
    if (req.dbUser!.id === id && role !== 'admin') {
      return res.status(400).json({ error: 'You cannot revoke your own administrator role.' });
    }
    const updated = await updateUserRole(id, role);
    if (!updated) return res.status(404).json({ error: 'User not found.' });

    await recordAuditLog({
      userId: req.dbUser!.id,
      userEmail: req.dbUser!.email,
      action: 'UPDATE_USER_ROLE',
      entityType: 'user',
      entityId: id,
      summary: `Changed ${updated.email} role to ${role}`,
      ipAddress: req.ip,
    });

    res.json({ user: updated });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to update user role.' });
  }
});

app.get('/api/admin/system-health', async (_req, res) => {
  try {
    await db.execute(sql`SELECT 1`);
    const [teamCount, playerCount, matchCount, seasonCount, userCount, syncLogs] = await Promise.all([
      db.select({ count: sql<number>`count(*)::int` }).from(teams),
      db.select({ count: sql<number>`count(*)::int` }).from(players),
      db.select({ count: sql<number>`count(*)::int` }).from(matches),
      db.select({ count: sql<number>`count(*)::int` }).from(seasons),
      db.select({ count: sql<number>`count(*)::int` }).from(users),
      listSyncLogs(10),
    ]);

    res.json({
      database: 'Operational',
      api: 'Operational',
      dataProvider: process.env.FOOTBALL_API_KEY
        ? 'API-Football / Football-Data.org'
        : 'TheSportsDB Public GPL + PostgreSQL',
      authentication: 'Operational',
      lastSync: syncLogs[0]?.status === 'failed' ? 'Fallback Active' : 'Successful',
      counts: {
        teams: teamCount[0]?.count ?? 0,
        players: playerCount[0]?.count ?? 0,
        matches: matchCount[0]?.count ?? 0,
        seasons: seasonCount[0]?.count ?? 0,
        users: userCount[0]?.count ?? 0,
      },
      syncLogs,
    });
  } catch (err: any) {
    res.status(500).json({
      database: 'Degraded',
      api: 'Operational',
      error: err.message || 'Health check failed.',
    });
  }
});

// -------------------- VITE / STATIC SPA HOSTING --------------------

async function startServer() {
  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR === 'true' ? false : { server: httpServer },
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Cedi Kicks server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
