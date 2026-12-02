export interface TheSportsDbTableRow {
  strTeam?: string | null;
  intPlayed?: string | number | null;
  intPoints?: string | number | null;
}

export interface TheSportsDbEventRow {
  idEvent?: string | null;
  strHomeTeam?: string | null;
  strAwayTeam?: string | null;
  strStatus?: string | null;
  dateEvent?: string | null;
}

export interface ExternalFeedSummary {
  standingsCount: number;
  eventsCount: number;
  matchedTrackedEvents: number;
  trackedClubsMatched: string[];
}

export function normalizeClubNameForMatch(name: string): string {
  return name
    .toLowerCase()
    .replace(/\b(sc|fc)\b/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function toTheSportsDbSeason(seasonName?: string | null): string {
  if (!seasonName) return '2026-2027';
  const trimmed = seasonName.trim();
  const slashShort = trimmed.match(/^(\d{4})\/(\d{2})$/);
  if (slashShort) {
    const startYear = Number(slashShort[1]);
    const endCentury = Math.floor(startYear / 100) * 100;
    const endYear = endCentury + Number(slashShort[2]);
    return `${startYear}-${endYear}`;
  }
  const slashFull = trimmed.match(/^(\d{4})\/(\d{4})$/);
  if (slashFull) {
    return `${slashFull[1]}-${slashFull[2]}`;
  }
  const dashFull = trimmed.match(/^(\d{4})-(\d{4})$/);
  if (dashFull) {
    return trimmed;
  }
  return '2026-2027';
}

export function summarizeTheSportsDbResponse(params: {
  tablePayload?: { table?: TheSportsDbTableRow[] | null } | null;
  eventsPayload?: { events?: TheSportsDbEventRow[] | null } | null;
  trackedClubNames: string[];
}): ExternalFeedSummary {
  const tableRows = Array.isArray(params.tablePayload?.table) ? params.tablePayload!.table : [];
  const eventRows = Array.isArray(params.eventsPayload?.events) ? params.eventsPayload!.events : [];

  const normalizedTracked = params.trackedClubNames.map((name) => ({
    raw: name,
    norm: normalizeClubNameForMatch(name),
  }));

  const matchedClubSet = new Set<string>();
  const matchesTracked = (candidate?: string | null): boolean => {
    if (!candidate) return false;
    const normCand = normalizeClubNameForMatch(candidate);
    if (!normCand) return false;
    for (const club of normalizedTracked) {
      if (normCand === club.norm || normCand.includes(club.norm) || club.norm.includes(normCand)) {
        matchedClubSet.add(club.raw);
        return true;
      }
    }
    return false;
  };

  for (const row of tableRows) {
    matchesTracked(row.strTeam);
  }

  let matchedTrackedEvents = 0;
  for (const ev of eventRows) {
    const h = matchesTracked(ev.strHomeTeam);
    const a = matchesTracked(ev.strAwayTeam);
    if (h || a) {
      matchedTrackedEvents += 1;
    }
  }

  return {
    standingsCount: tableRows.length,
    eventsCount: eventRows.length,
    matchedTrackedEvents,
    trackedClubsMatched: Array.from(matchedClubSet),
  };
}
