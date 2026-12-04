import React, { useEffect, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiGet, formatShortDate } from '../lib/api';
import type { MatchRecord, PlayerRecord, TeamRecord } from '../lib/analytics';
import { TeamBadge } from './TeamBadge';

interface SearchResults {
  teams: TeamRecord[];
  players: Array<PlayerRecord & { team: TeamRecord | null }>;
  matches: Array<MatchRecord & { homeTeam: TeamRecord | null; awayTeam: TeamRecord | null }>;
  seasons: Array<{ id: number; name: string; slug: string }>;
}

interface SearchModalProps {
  open: boolean;
  onClose: () => void;
  onNavigate: (path: string) => void;
}

export const SearchModal: React.FC<SearchModalProps> = ({ open, onClose, onNavigate }) => {
  const { trackActivity } = useAuth();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResults | null>(null);
  const [loading, setLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 50);
    } else {
      setQuery('');
      setResults(null);
    }
  }, [open]);

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setResults(null);
      return;
    }
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const data = await apiGet<SearchResults>(`/api/search?q=${encodeURIComponent(trimmed)}`);
        setResults(data);
      } catch {
        setResults(null);
      } finally {
        setLoading(false);
      }
    }, 180);
    return () => clearTimeout(timer);
  }, [query]);

  if (!open) return null;

  const go = (path: string) => {
    if (query.trim()) {
      trackActivity('search', 'search', `Searched for "${query.trim().slice(0, 60)}"`);
    }
    onNavigate(path);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/60 p-4 pt-16 sm:pt-24"
      role="dialog"
      aria-modal="true"
      aria-label="Search Cedi Kicks"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 py-3 border-b border-slate-200 dark:border-slate-800">
          <Search className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
          <label htmlFor="global-search-input" className="sr-only">
            Search teams, players, matches, or seasons
          </label>
          <input
            id="global-search-input"
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search Cedi Kicks (teams, players, matches, stadiums)..."
            className="flex-1 bg-transparent text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-96 overflow-y-auto p-3 space-y-4">
          {!query.trim() && (
            <p className="text-xs text-slate-500 dark:text-slate-400 px-2 py-4 text-center">
              Type a club name (e.g., Asante Kotoko), player, stadium, or season.
            </p>
          )}
          {loading && (
            <p className="text-xs text-slate-500 dark:text-slate-400 px-2 py-4 text-center">
              Searching Ghana Premier League database...
            </p>
          )}

          {results && (
            <>
              {results.teams.length > 0 && (
                <div>
                  <h4 className="px-2 pb-1 text-[11px] font-semibold text-slate-400">Teams</h4>
                  <div className="space-y-1">
                    {results.teams.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => go(`/teams/${t.slug}`)}
                        className="w-full flex items-center justify-between gap-3 px-2.5 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-left cursor-pointer"
                      >
                        <div className="flex items-center gap-2.5">
                          <TeamBadge team={t} size="xs" />
                          <span className="text-sm font-medium text-slate-900 dark:text-slate-100">
                            {t.name}
                          </span>
                        </div>
                        <span className="text-xs text-slate-500 dark:text-slate-400">{t.stadium}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {results.players.length > 0 && (
                <div>
                  <h4 className="px-2 pb-1 text-[11px] font-semibold text-slate-400">Players</h4>
                  <div className="space-y-1">
                    {results.players.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => go(`/players/${p.id}`)}
                        className="w-full flex items-center justify-between gap-3 px-2.5 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-left cursor-pointer"
                      >
                        <span className="text-sm font-medium text-slate-900 dark:text-slate-100">
                          #{p.shirtNumber} {p.firstName} {p.lastName}
                        </span>
                        <span className="text-xs text-slate-500 dark:text-slate-400">
                          {p.position} · {p.team?.shortName ?? ''}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {results.matches.length > 0 && (
                <div>
                  <h4 className="px-2 pb-1 text-[11px] font-semibold text-slate-400">Matches</h4>
                  <div className="space-y-1">
                    {results.matches.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => go(`/matches/${m.id}`)}
                        className="w-full flex items-center justify-between gap-3 px-2.5 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-left cursor-pointer"
                      >
                        <span className="text-sm text-slate-900 dark:text-slate-100">
                          {m.homeTeam?.shortName} {m.status === 'completed' ? `${m.homeScore}-${m.awayScore}` : 'vs'} {m.awayTeam?.shortName}
                        </span>
                        <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                          {formatShortDate(m.matchDate)}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {results.teams.length === 0 &&
                results.players.length === 0 &&
                results.matches.length === 0 && (
                  <p className="text-xs text-slate-500 dark:text-slate-400 px-2 py-4 text-center">
                    No matching clubs, players, or fixtures found.
                  </p>
                )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
