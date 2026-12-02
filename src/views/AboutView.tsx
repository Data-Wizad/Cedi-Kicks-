import React from 'react';
import { Database, Layers, ShieldCheck, TrendingUp } from 'lucide-react';

interface AboutViewProps {
  onNavigate: (path: string) => void;
}

export const AboutView: React.FC<AboutViewProps> = ({ onNavigate }) => {
  return (
    <div className="space-y-8 max-w-4xl">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
          About Cedi Kicks
        </h1>
        <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 mt-2 leading-relaxed">
          Cedi Kicks is a centralized football statistics and performance intelligence platform focused initially on five flagship Ghana Premier League clubs: Asante Kotoko, Hearts of Oak, Medeama SC, Aduana Stars, and Bibiani Gold Stars.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-2">
          <Database className="w-5 h-5 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
            Single-Source Derived Statistics
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            Standings, goal differences, points per game, clean sheets, home/away splits, and unbeaten streaks are never stored manually. They are computed dynamically from verified match records in PostgreSQL.
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-2">
          <ShieldCheck className="w-5 h-5 text-amber-600" aria-hidden="true" />
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
            Data Trust & Transparency
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            Every dataset records its ingestion source, sync status, and update timestamp. Seeded development fixtures are clearly identified, and unavailable metrics display “Data unavailable” instead of estimates.
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-2">
          <Layers className="w-5 h-5 text-sky-600" aria-hidden="true" />
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
            Extensible Multi-Competition Design
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            The relational schema separates countries, competitions, seasons, clubs, players, and match statistics—allowing administrators to expand to all Ghana Premier League teams, Division One, Women’s Premier League, or CAF competitions without schema rewrites.
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-2">
          <TrendingUp className="w-5 h-5 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
            Official vs Analytical Rankings
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            Official league positions strictly follow Points, Goal Difference, and Goals For. Analytical category leaders (Best Attack, Best Defence, Peak Form, Home/Away Strength) are presented alongside without altering the official table.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => onNavigate('/standings')}
          className="px-4 py-2 rounded-lg text-xs font-semibold bg-emerald-700 text-white hover:bg-emerald-800 cursor-pointer"
        >
          View Official Standings
        </button>
        <button
          type="button"
          onClick={() => onNavigate('/analytics')}
          className="px-4 py-2 rounded-lg text-xs font-semibold border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
        >
          Explore Analytics
        </button>
      </div>
    </div>
  );
};
