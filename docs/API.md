# Cedi Kicks REST API Reference

## Public Endpoints
- `GET /api/health` — Operational health check and data freshness timestamp.
- `GET /api/me` — Returns authenticated user profile and role (if Bearer token provided).
- `GET /api/seasons` — Lists competition seasons and active season status.
- `GET /api/standings?seasonId=&formLimit=&dateFrom=&dateTo=` — Computes official standings, analytical rankings, and database-grounded insights.
- `GET /api/teams?seasonId=` — Returns configured clubs and seasonal standings summaries.
- `GET /api/teams/:idOrSlug?seasonId=` — Full club profile, standing, matches, players, and matchweek trends.
- `GET /api/teams/:id/matches`, `GET /api/teams/:id/players`, `GET /api/teams/:id/statistics` — Granular team resources.
- `GET /api/matches?seasonId=&teamId=&status=&dateFrom=&dateTo=` — Filterable match results and upcoming fixtures.
- `GET /api/matches/:id` — Match scoreboard, timeline events, team statistics, and player match stats.
- `GET /api/players?seasonId=&teamId=&position=` — Aggregated player stats, top scorers leaderboard, and goalkeeper metrics.
- `GET /api/players/:id?seasonId=` — Individual player profile and match appearance log.
- `GET /api/analytics/overview?seasonId=&dateFrom=&dateTo=` — Matchweek trends, league position tracker series, and insights.
- `GET /api/analytics/team/:id?seasonId=` — Team-specific analytics and trend series.
- `GET /api/comparison?team1=&team2=&seasonId=` — Side-by-side comparison and head-to-head record.
- `GET /api/head-to-head?team1=&team2=` — Historical head-to-head summary across all seasons.
- `GET /api/search?q=` — Global search across clubs, players, matches, and seasons.
- `GET /api/export/standings.csv`, `GET /api/export/matches.csv`, `GET /api/export/players.csv` — CSV exports.

## Administrator Endpoints (`Authorization: Bearer <Firebase ID Token>` + `role = 'admin'`)
- `POST /api/admin/teams`, `PUT /api/admin/teams/:id`
- `POST /api/admin/players`, `PUT /api/admin/players/:id`
- `POST /api/admin/matches`, `PUT /api/admin/matches/:id`, `DELETE /api/admin/matches/:id`
- `POST /api/admin/matches/:id/player-stats`
- `POST /api/admin/seasons`
- `POST /api/admin/import/csv` (supports `dryRun: true` validation and transactional import)
- `POST /api/admin/sync/external`
- `GET /api/admin/audit-logs`
- `GET /api/admin/users`, `PATCH /api/admin/users/:id/role`
- `GET /api/admin/system-health`
