import React, { useMemo, useState } from 'react';
import { ArrowUpDown, ChevronUp, ChevronDown } from 'lucide-react';
import type { TeamStanding } from '../lib/analytics';
import { TeamBadge } from './TeamBadge';
import { FormIndicator } from './FormIndicator';

export type SortKey =
  | 'position'
  | 'points'
  | 'wins'
  | 'goalsFor'
  | 'goalDifference'
  | 'pointsPerGame'
  | 'cleanSheets'
  | 'winPercentage';

interface StandingsTableProps {
  standings: TeamStanding[];
  selectedTeamId?: number | null;
  onSelectTeam?: (teamSlug: string, teamId: number) => void;
  onSelectMatch?: (matchId: number) => void;
  compact?: boolean;
  splitMode?: 'overall' | 'home' | 'away';
}

export const StandingsTable: React.FC<StandingsTableProps> = ({
  standings,
  selectedTeamId,
  onSelectTeam,
  onSelectMatch,
  compact = false,
  splitMode = 'overall',
}) => {
  const [sortKey, setSortKey] = useState<SortKey>('position');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir(key === 'position' ? 'asc' : 'desc');
    }
  };

  const rows = useMemo(() => {
    const mapped = standings.map((s) => {
      const bucket = splitMode === 'home' ? s.home : splitMode === 'away' ? s.away : null;
      return {
        ...s,
        viewMp: bucket ? bucket.matchesPlayed : s.matchesPlayed,
        viewW: bucket ? bucket.wins : s.wins,
        viewD: bucket ? bucket.draws : s.draws,
        viewL: bucket ? bucket.losses : s.losses,
        viewGf: bucket ? bucket.goalsFor : s.goalsFor,
        viewGa: bucket ? bucket.goalsAgainst : s.goalsAgainst,
        viewGd: bucket ? bucket.goalDifference : s.goalDifference,
        viewPts: bucket ? bucket.points : s.points,
        viewPpg: bucket ? bucket.pointsPerGame : s.pointsPerGame,
        viewWinPct: bucket ? bucket.winPercentage : s.winPercentage,
        viewCs: bucket ? bucket.cleanSheets : s.cleanSheets,
      };
    });

    return mapped.sort((a, b) => {
      const mul = sortDir === 'asc' ? 1 : -1;
      if (sortKey === 'position') return (a.position - b.position) * mul;
      if (sortKey === 'points') return (a.viewPts - b.viewPts) * mul;
      if (sortKey === 'wins') return (a.viewW - b.viewW) * mul;
      if (sortKey === 'goalsFor') return (a.viewGf - b.viewGf) * mul;
      if (sortKey === 'goalDifference') return (a.viewGd - b.viewGd) * mul;
      if (sortKey === 'pointsPerGame') return (a.viewPpg - b.viewPpg) * mul;
      if (sortKey === 'cleanSheets') return (a.viewCs - b.viewCs) * mul;
      if (sortKey === 'winPercentage') return (a.viewWinPct - b.viewWinPct) * mul;
      return 0;
    });
  }, [standings, sortKey, sortDir, splitMode]);

  const SortHeader: React.FC<{ label: string; colKey: SortKey; align?: 'left' | 'right' }> = ({
    label,
    colKey,
    align = 'right',
  }) => {
    const active = sortKey === colKey;
    return (
      <th
        scope="col"
        className={`py-2.5 px-2.5 text-xs font-semibold text-slate-500 dark:text-slate-400 select-none ${
          align === 'right' ? 'text-right' : 'text-left'
        }`}
      >
        <button
          type="button"
          onClick={() => handleSort(colKey)}
          className={`inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-100 transition-colors cursor-pointer ${
            active ? 'text-emerald-700 dark:text-emerald-400' : ''
          }`}
        >
          <span>{label}</span>
          {active ? (
            sortDir === 'asc' ? (
              <ChevronUp className="w-3 h-3" aria-hidden="true" />
            ) : (
              <ChevronDown className="w-3 h-3" aria-hidden="true" />
            )
          ) : (
            <ArrowUpDown className="w-3 h-3 opacity-40" aria-hidden="true" />
          )}
        </button>
      </th>
    );
  };

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50">
              <SortHeader label="Pos" colKey="position" align="left" />
              <th scope="col" className="py-2.5 px-3 text-left text-xs font-semibold text-slate-500 dark:text-slate-400">
                Team
              </th>
              <th scope="col" className="py-2.5 px-2.5 text-right text-xs font-semibold text-slate-500 dark:text-slate-400">
                MP
              </th>
              <SortHeader label="W" colKey="wins" />
              <th scope="col" className="py-2.5 px-2.5 text-right text-xs font-semibold text-slate-500 dark:text-slate-400">
                D
              </th>
              <th scope="col" className="py-2.5 px-2.5 text-right text-xs font-semibold text-slate-500 dark:text-slate-400">
                L
              </th>
              <SortHeader label="GF" colKey="goalsFor" />
              <th scope="col" className="py-2.5 px-2.5 text-right text-xs font-semibold text-slate-500 dark:text-slate-400">
                GA
              </th>
              <SortHeader label="GD" colKey="goalDifference" />
              <SortHeader label="Pts" colKey="points" />
              <SortHeader label="PPG" colKey="pointsPerGame" />
              {!compact && (
                <>
                  <SortHeader label="Win%" colKey="winPercentage" />
                  <SortHeader label="CS" colKey="cleanSheets" />
                  <th scope="col" className="py-2.5 px-3 text-left text-xs font-semibold text-slate-500 dark:text-slate-400">
                    Form
                  </th>
                </>
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {rows.map((row) => {
              const isSelected = selectedTeamId === row.team.id;
              return (
                <tr
                  key={row.team.id}
                  onClick={() => onSelectTeam?.(row.team.slug, row.team.id)}
                  className={`transition-colors ${
                    onSelectTeam ? 'cursor-pointer' : ''
                  } ${
                    isSelected
                      ? 'bg-emerald-50/70 dark:bg-emerald-950/30'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                  }`}
                >
                  <td className="py-2.5 px-2.5 font-mono tabular-nums text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {row.position}
                  </td>
                  <td className="py-2.5 px-3">
                    <div className="flex items-center gap-2.5 min-w-[140px]">
                      <TeamBadge team={row.team} size="xs" />
                      <div className="min-w-0">
                        <div className="font-medium text-slate-900 dark:text-slate-100 truncate">
                          {row.team.name}
                        </div>
                        {!compact && (
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {row.team.city}
                          </div>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="py-2.5 px-2.5 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                    {row.viewMp}
                  </td>
                  <td className="py-2.5 px-2.5 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                    {row.viewW}
                  </td>
                  <td className="py-2.5 px-2.5 text-right font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    {row.viewD}
                  </td>
                  <td className="py-2.5 px-2.5 text-right font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    {row.viewL}
                  </td>
                  <td className="py-2.5 px-2.5 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                    {row.viewGf}
                  </td>
                  <td className="py-2.5 px-2.5 text-right font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    {row.viewGa}
                  </td>
                  <td
                    className={`py-2.5 px-2.5 text-right font-mono tabular-nums font-medium ${
                      row.viewGd > 0
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : row.viewGd < 0
                          ? 'text-rose-600 dark:text-rose-400'
                          : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {row.viewGd > 0 ? `+${row.viewGd}` : row.viewGd}
                  </td>
                  <td className="py-2.5 px-2.5 text-right font-mono tabular-nums font-bold text-slate-900 dark:text-white">
                    {row.viewPts}
                  </td>
                  <td className="py-2.5 px-2.5 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                    {row.viewPpg.toFixed(2)}
                  </td>
                  {!compact && (
                    <>
                      <td className="py-2.5 px-2.5 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">
                        {row.viewWinPct.toFixed(1)}%
                      </td>
                      <td className="py-2.5 px-2.5 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">
                        {row.viewCs}
                      </td>
                      <td className="py-2.5 px-3">
                        <FormIndicator
                          entries={row.form.recent}
                          limit={5}
                          onSelectMatch={onSelectMatch}
                        />
                      </td>
                    </>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
