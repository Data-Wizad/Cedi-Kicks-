import React from 'react';
import { Calendar, Clock, MapPin } from 'lucide-react';
import type { MatchRecord, TeamRecord } from '../lib/analytics';
import { formatKickoffTime, formatShortDate, getCountdownLabel } from '../lib/api';
import { TeamBadge } from './TeamBadge';

interface MatchCardProps {
  match: MatchRecord;
  homeTeam: TeamRecord;
  awayTeam: TeamRecord;
  competitionName?: string;
  onClick?: () => void;
}

export const MatchCard: React.FC<MatchCardProps> = ({
  match,
  homeTeam,
  awayTeam,
  competitionName = 'Ghana Premier League',
  onClick,
}) => {
  const isCompleted = match.status === 'completed';
  const hs = match.homeScore ?? 0;
  const as = match.awayScore ?? 0;

  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 hover:border-emerald-500/60 dark:hover:border-emerald-500/50 transition-colors cursor-pointer"
    >
      <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400 mb-3">
        <span className="truncate">
          {competitionName} · MW {match.matchweek}
        </span>
        <span className="font-mono tabular-nums shrink-0">
          {isCompleted ? formatShortDate(match.matchDate) : getCountdownLabel(match.matchDate)}
        </span>
      </div>

      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <TeamBadge team={homeTeam} size="sm" />
          <span
            className={`text-sm truncate ${
              isCompleted && hs > as
                ? 'font-bold text-slate-900 dark:text-white'
                : 'font-medium text-slate-700 dark:text-slate-200'
            }`}
          >
            {homeTeam.shortName}
          </span>
        </div>

        <div className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 font-mono tabular-nums text-sm font-bold text-slate-900 dark:text-white shrink-0">
          {isCompleted ? `${hs} - ${as}` : 'VS'}
        </div>

        <div className="flex items-center justify-end gap-2.5 min-w-0">
          <span
            className={`text-sm truncate text-right ${
              isCompleted && as > hs
                ? 'font-bold text-slate-900 dark:text-white'
                : 'font-medium text-slate-700 dark:text-slate-200'
            }`}
          >
            {awayTeam.shortName}
          </span>
          <TeamBadge team={awayTeam} size="sm" />
        </div>
      </div>

      <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
        <span className="inline-flex items-center gap-1 truncate">
          <MapPin className="w-3 h-3 shrink-0" aria-hidden="true" />
          {match.venue}
        </span>
        <span className="inline-flex items-center gap-1 font-mono tabular-nums shrink-0">
          {isCompleted ? (
            <>
              <Calendar className="w-3 h-3 shrink-0" aria-hidden="true" />
              Final
            </>
          ) : (
            <>
              <Clock className="w-3 h-3 shrink-0" aria-hidden="true" />
              {formatShortDate(match.matchDate)} · {formatKickoffTime(match.matchDate)}
            </>
          )}
        </span>
      </div>
    </button>
  );
};
