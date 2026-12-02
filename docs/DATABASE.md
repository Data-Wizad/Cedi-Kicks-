# Database Schema & Data Integrity (`src/db/schema.ts`)

Cedi Kicks uses PostgreSQL managed through Drizzle ORM with strict relational foreign keys and SQL `CHECK` constraints.

## Core Tables
- `countries` -> `competitions` -> `seasons`: Extensible hierarchy supporting additional domestic and continental tournaments.
- `teams`: Configurable club metadata (`name`, `slug`, `short_name`, `abbreviation`, `stadium`, `city`, `founded_year`, `primary_color`, `secondary_color`, `active`).
- `players`: Squad members tied to `teams.id` with active shirt-number uniqueness (`players_team_shirt_active_idx`) and valid shirt numbers (`1..99`).
- `matches`: Match records with `CHECK (home_team_id <> away_team_id)`, non-negative score and card checks, unique `(season_id, home_team_id, away_team_id, match_date)` constraint, and data freshness fields (`source`, `source_record_id`, `last_synced_at`, `sync_status`).
- `match_events`: Minute-by-minute goals, assists, and disciplinary cards.
- `player_match_stats`: Per-match player appearance metrics with unique `(match_id, player_id)` constraint.
- `users`, `audit_logs`, `data_sync_logs`: Role-based access control, full administrative change history, and external provider sync telemetry.

## Derived Statistics Rule
Standings, points, goal difference, PPG, win percentage, clean sheets, and form streaks are **never** stored in `teams`. They are derived dynamically from `matches` via `src/lib/analytics.ts`.
