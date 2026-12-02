# Deployment Guide

## Environment Variables
Configure the following server environment variables in your hosting environment:
- `SQL_HOST` — PostgreSQL host or Cloud SQL Unix socket path
- `SQL_DB_NAME` — PostgreSQL database name
- `SQL_USER` — Application read/write database user
- `SQL_PASSWORD` — Application database password
- `SQL_ADMIN_USER` / `SQL_ADMIN_PASSWORD` — Used for Drizzle schema pushes
- `ADMIN_EMAILS` — Comma-separated Google account emails granted initial `admin` role
- `FOOTBALL_API_KEY` — Optional external football-data provider API key

## Build & Start
```bash
npm install
npm run build
npm start
```

## Docker Deployment
```bash
docker compose up --build
```
