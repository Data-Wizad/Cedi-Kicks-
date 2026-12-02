# Cedi Kicks — Ghana Premier League Performance Tracker

Cedi Kicks is a full-stack football analytics web application focused initially on five flagship Ghana Premier League clubs (**Asante Kotoko**, **Hearts of Oak**, **Medeama SC**, **Aduana Stars**, and **Bibiani Gold Stars**), with a configurable relational database designed to expand across leagues and competitions.

## Key Features
- **Live Derived Standings & Splits**: Official points, goal difference, PPG, win %, clean sheets, and Home/Away splits computed dynamically from PostgreSQL match records.
- **Club Profiles & Form Engine**: Form indicators (Last 5 / 10 / 15), winning/unbeaten/losing streaks, attacking/defensive/discipline breakdowns, match history, and upcoming fixtures.
- **Comparison & Head-to-Head**: Side-by-side radar charts, home/away comparisons, and historical head-to-head statistics.
- **Analytics & Position Tracker**: Matchweek-by-matchweek League Position Tracker (reversed Y-axis), cumulative points & goal trends, W/D/L distribution, and database-grounded analytical insights.
- **Player & Goalkeeper Statistics**: Top scorers leaderboard, goalkeeper save percentage, clean sheets, and match-by-match player appearance logs.
- **Administrator Suite**: Role-protected Google Sign-In via Firebase Auth, team/player/match/season management, CSV validation & import with error reporting, CSV/Print-PDF exports, audit logs, and system health checks.
- **PWA & Dark Mode**: Installable Progressive Web App with offline caching and persistent Light / Dark / System theme support.

## Architecture
- **Frontend**: React 19, TypeScript, Tailwind CSS v4, Recharts, Lucide React
- **Backend**: Node.js, Express, TypeScript (`server.ts`)
- **Database**: PostgreSQL with Drizzle ORM (`src/db/schema.ts`) and `pg` connection pooling (`src/db/index.ts`)
- **Authentication**: Firebase Authentication (Google Sign-In) with server-side ID token verification (`firebase-admin`)

## Local Development
1. Install dependencies: `npm install`
2. Configure environment variables (`SQL_HOST`, `SQL_USER`, `SQL_PASSWORD`, `SQL_DB_NAME`, `SQL_ADMIN_USER`, `SQL_ADMIN_PASSWORD`, `ADMIN_EMAILS`).
3. Push schema: `npx drizzle-kit push --config=src/db/drizzle.config.ts`
4. Start dev server: `npm run dev` (serves on `http://localhost:3000`)

## Running Tests & Verification
- Unit tests (statistics engine & validation): `npx --yes tsx --test src/lib/analytics.test.ts`
- Type check: `npm run lint`
- Production build: `npm run build`

## Documentation
- [REST API Reference](docs/API.md)
- [Database Schema & Integrity](docs/DATABASE.md)
- [Data Import Guide](docs/DATA_IMPORT.md)
- [Deployment Guide](docs/DEPLOYMENT.md)
