# CSV Data Import Guide

Administrators can batch-import historical or new match results from the **Admin Dashboard → CSV Import & Export** tab.

## Required CSV Format
```csv
date,home_team,away_team,home_score,away_score,competition
2026-10-10,Asante Kotoko,Hearts of Oak,2,1,Ghana Premier League
```

## Validation Rules
- `date`: Valid ISO or `YYYY-MM-DD` date string.
- `home_team` / `away_team`: Must match a registered club's name, short name, abbreviation (`KOT`, `HEA`, `MED`, `ADU`, `BGS`), or slug.
- Distinct teams: `home_team` and `away_team` cannot be the same club.
- Scores: Must be non-negative integers (`0` or greater).
- Duplicate prevention: Fixtures matching an existing `(season_id, home_team_id, away_team_id, match_date)` are rejected safely.

Use **Validate CSV (Dry Run)** first to preview `Records detected`, `Valid`, and `Invalid` counts and download a row-level error report before committing records to PostgreSQL.
