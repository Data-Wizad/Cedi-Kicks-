import React from 'react';
import type { FormEntry } from '../lib/analytics';

interface FormIndicatorProps {
  entries: FormEntry[];
  limit?: number;
  onSelectMatch?: (matchId: number) => void;
}

export const FormIndicator: React.FC<FormIndicatorProps> = ({
  entries,
  limit = 5,
  onSelectMatch,
}) => {
  const shown = entries.slice(-limit);

  if (shown.length === 0) {
    return <span className="text-xs text-slate-400 dark:text-slate-500">No matches</span>;
  }

  return (
    <div className="flex flex-wrap items-center gap-1" aria-label={`Recent ${shown.length} match form`}>
      {shown.map((entry) => {
        const tone =
          entry.result === 'W'
            ? 'bg-emerald-600 text-white border-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300 dark:border-emerald-500/40'
            : entry.result === 'D'
              ? 'bg-amber-500 text-slate-950 border-amber-600 dark:bg-amber-500/20 dark:text-amber-300 dark:border-amber-500/40'
              : 'bg-rose-600 text-white border-rose-700 dark:bg-rose-500/20 dark:text-rose-300 dark:border-rose-500/40';

        const label = `${entry.result === 'W' ? 'Win' : entry.result === 'D' ? 'Draw' : 'Loss'} ${entry.score} (${entry.venue} vs ${entry.opponentName})`;

        return onSelectMatch ? (
          <button
            key={entry.matchId}
            type="button"
            title={label}
            aria-label={label}
            onClick={(e) => {
              e.stopPropagation();
              onSelectMatch(entry.matchId);
            }}
            className={`w-6 h-6 rounded text-[11px] font-mono font-semibold border flex items-center justify-center transition-transform hover:scale-105 cursor-pointer ${tone}`}
          >
            {entry.result}
          </button>
        ) : (
          <span
            key={entry.matchId}
            title={label}
            aria-label={label}
            className={`w-6 h-6 rounded text-[11px] font-mono font-semibold border flex items-center justify-center ${tone}`}
          >
            {entry.result}
          </span>
        );
      })}
    </div>
  );
};
