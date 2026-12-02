import React from 'react';
import { LucideIcon } from 'lucide-react';

interface StatCardProps {
  label: string;
  value: string | number;
  subtext?: string;
  icon?: LucideIcon;
  accent?: 'neutral' | 'emerald' | 'gold' | 'rose';
}

export const StatCard: React.FC<StatCardProps> = ({
  label,
  value,
  subtext,
  icon: Icon,
  accent = 'neutral',
}) => {
  const valueTone =
    accent === 'emerald'
      ? 'text-emerald-700 dark:text-emerald-400'
      : accent === 'gold'
        ? 'text-amber-700 dark:text-amber-400'
        : accent === 'rose'
          ? 'text-rose-700 dark:text-rose-400'
          : 'text-slate-900 dark:text-slate-100';

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col justify-between gap-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-slate-500 dark:text-slate-400 truncate">
          {label}
        </span>
        {Icon && (
          <Icon className="w-4 h-4 text-slate-400 dark:text-slate-500 shrink-0" aria-hidden="true" />
        )}
      </div>
      <div className={`text-2xl font-display font-bold font-mono tabular-nums tracking-tight ${valueTone}`}>
        {value}
      </div>
      {subtext && (
        <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{subtext}</p>
      )}
    </div>
  );
};
