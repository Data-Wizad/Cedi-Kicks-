import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeftRight,
  Cpu,
  MapPin,
  SlidersHorizontal,
  Target,
  TrendingUp,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { apiGet, formatKickoffTime, formatShortDate } from '../lib/api';
import type { TeamRecord } from '../lib/analytics';
import type {
  BacktestMetrics,
  MatchPrediction,
  TeamModelStrength,
  TrainingHorizon,
} from '../lib/mlPredictor';
import { TeamBadge } from '../components/TeamBadge';
import { ErrorMessage, LoadingSkeleton } from '../components/FeedbackStates';

interface PredictionsViewProps {
  seasonId: string;
  onNavigate: (path: string) => void;
}

interface PredictionsPayload {
  model: {
    horizon: TrainingHorizon;
    matchesTrained: number;
    epochsRun: number;
    baseRateMu: number;
    homeAdvantageGamma: number;
    dixonColesRho: number;
    eloWeight: number;
    formWeight: number;
    h2hWeight: number;
    referenceDateIso: string;
  };
  teams: TeamRecord[];
  teamStrengths: TeamModelStrength[];
  backtest: BacktestMetrics;
  upcomingPredictions: MatchPrediction[];
  selectedPrediction: MatchPrediction | null;
}

export const PredictionsView: React.FC<PredictionsViewProps> = ({ seasonId, onNavigate }) => {
  const [horizon, setHorizon] = useState<TrainingHorizon>('all');
  const [homeTeamId, setHomeTeamId] = useState<string>('');
  const [awayTeamId, setAwayTeamId] = useState<string>('');
  const [neutralVenue, setNeutralVenue] = useState<boolean>(false);
  const [data, setData] = useState<PredictionsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadPredictions = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        seasonId,
        horizon,
      });
      if (homeTeamId) params.set('homeTeamId', homeTeamId);
      if (awayTeamId) params.set('awayTeamId', awayTeamId);
      if (neutralVenue) params.set('neutralVenue', 'true');

      const res = await apiGet<PredictionsPayload>(`/api/predictions?${params.toString()}`);
      setData(res);
      if (!homeTeamId && res.selectedPrediction) {
        setHomeTeamId(String(res.selectedPrediction.homeTeam.id));
      }
      if (!awayTeamId && res.selectedPrediction) {
        setAwayTeamId(String(res.selectedPrediction.awayTeam.id));
      }
    } catch (err: any) {
      setError(err.message || 'Unable to compute machine learning scoreline predictions.');
    } finally {
      setLoading(false);
    }
  }, [seasonId, horizon, homeTeamId, awayTeamId, neutralVenue]);

  useEffect(() => {
    loadPredictions();
  }, [loadPredictions]);

  if (loading && !data) {
    return <LoadingSkeleton label="Training Dixon-Coles ML scoreline model on historical matches" />;
  }

  if (error || !data) {
    return <ErrorMessage message={error || 'Prediction model unavailable.'} onRetry={loadPredictions} />;
  }

  const { model, teams, teamStrengths, backtest, upcomingPredictions, selectedPrediction } = data;
  const homeAdvantagePct = Math.round((Math.exp(model.homeAdvantageGamma) - 1) * 100);

  const handleInspectFixture = (pred: MatchPrediction) => {
    setHomeTeamId(String(pred.homeTeam.id));
    setAwayTeamId(String(pred.awayTeam.id));
    setNeutralVenue(false);
    const el = document.getElementById('scoreline-simulator');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleSwapTeams = () => {
    if (!selectedPrediction) return;
    const prevHome = String(selectedPrediction.homeTeam.id);
    const prevAway = String(selectedPrediction.awayTeam.id);
    setHomeTeamId(prevAway);
    setAwayTeamId(prevHome);
  };

  const handleHomeChange = (nextHome: string) => {
    setHomeTeamId(nextHome);
    if (nextHome === awayTeamId) {
      const alt = teams.find((t) => String(t.id) !== nextHome);
      if (alt) setAwayTeamId(String(alt.id));
    }
  };

  const handleAwayChange = (nextAway: string) => {
    setAwayTeamId(nextAway);
    if (nextAway === homeTeamId) {
      const alt = teams.find((t) => String(t.id) !== nextAway);
      if (alt) setHomeTeamId(String(alt.id));
    }
  };

  const strengthChartData = teamStrengths.map((s) => ({
    club: s.team.abbreviation,
    ProjectedAttack: s.projectedAttackGoals,
    ProjectedConceded: s.projectedDefenseConceded,
  }));

  const maxHeatProb = selectedPrediction
    ? Math.max(...selectedPrediction.heatmapMatrix.flat(), 1)
    : 10;

  return (
    <div className="space-y-8">
      {/* Header & Training Horizon Controls */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
            Time-Decayed Dixon-Coles Bivariate Poisson · Causal Elo &amp; xG Regression
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white mt-1 text-balance">
            ML Match Scoreline Predictor
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-2xl">
            Studies historical scores, expected goals (xG), home-venue advantage, dynamic Elo ratings, and head-to-head trends to forecast future scorelines.
          </p>
        </div>

        <div
          role="group"
          aria-label="Model training data horizon"
          className="grid grid-cols-3 sm:inline-flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg w-full sm:w-auto max-w-full"
        >
          {(
            [
              { id: 'all', mobileLabel: 'All (21–27)', label: 'All History (2021–27)' },
              { id: 'recent_3_seasons', mobileLabel: 'Recent 3', label: 'Recent 3 Seasons' },
              { id: 'current_season', mobileLabel: 'Current', label: 'Current Season' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setHorizon(opt.id)}
              className={`px-2 sm:px-3 py-1.5 rounded-md text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap text-center cursor-pointer ${
                horizon === opt.id
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <span className="sm:hidden">{opt.mobileLabel}</span>
              <span className="hidden sm:inline">{opt.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* 4-Column Training & Out-of-Sample Backtest KPI Strip */}
      <section aria-label="Model validation metrics" className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Historical Matches Studied
          </div>
          <div className="mt-1.5 font-display text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
            {model.matchesTrained}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            {model.epochsRun} optimizer epochs · ρ = {model.dixonColesRho.toFixed(2)}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Backtest 1X2 Accuracy
          </div>
          <div className="mt-1.5 font-display text-2xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
            {backtest.sampleSize > 0 ? `${backtest.outcomeAccuracy.toFixed(1)}%` : '—'}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            {backtest.sampleSize > 0
              ? `Out-of-sample on ${backtest.sampleSize} held-out games`
              : 'Requires 12+ completed matches'}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Within ±1 Goal Margin
          </div>
          <div className="mt-1.5 font-display text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
            {backtest.sampleSize > 0 ? `${backtest.withinOneGoalRate.toFixed(1)}%` : '—'}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            Goal MAE {backtest.meanGoalMae.toFixed(2)} · Brier {backtest.brierScore.toFixed(2)}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Learned Home Ground Lift
          </div>
          <div className="mt-1.5 font-display text-2xl font-bold font-mono tabular-nums text-amber-700 dark:text-amber-400">
            {homeAdvantagePct >= 0 ? `+${homeAdvantagePct}%` : `${homeAdvantagePct}%`}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            Elo weight {model.eloWeight.toFixed(2)} · Form {model.formWeight.toFixed(2)}
          </div>
        </div>
      </section>

      {/* Upcoming Scheduled Fixtures Forecasts */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Target className="w-4 h-4 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
              Next Scheduled Fixtures: Predicted Scorelines
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Probabilistic forecasts derived from each club’s historical scoring, xG, Elo trajectory, and venue record.
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
            {upcomingPredictions.length} upcoming fixture{upcomingPredictions.length === 1 ? '' : 's'}
          </span>
        </div>

        {upcomingPredictions.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 text-sm text-slate-600 dark:text-slate-400">
            No scheduled upcoming fixtures found for this season filter. Use the Matchup Scoreline Simulator below to forecast any pairing between tracked Ghana Premier League clubs.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {upcomingPredictions.map((pred) => {
              const isSelected =
                selectedPrediction &&
                selectedPrediction.homeTeam.id === pred.homeTeam.id &&
                selectedPrediction.awayTeam.id === pred.awayTeam.id &&
                !selectedPrediction.neutralVenue;

              return (
                <article
                  key={pred.matchId ?? `${pred.homeTeam.id}-${pred.awayTeam.id}`}
                  className={`bg-white dark:bg-slate-900 border rounded-xl p-5 space-y-4 transition-colors ${
                    isSelected
                      ? 'border-emerald-600 dark:border-emerald-500'
                      : 'border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span>
                      Matchweek {pred.matchweek ?? '—'} · {pred.venue}
                    </span>
                    <span className="font-mono tabular-nums">
                      {pred.matchDate ? `${formatShortDate(pred.matchDate)} · ${formatKickoffTime(pred.matchDate)}` : 'Upcoming'}
                    </span>
                  </div>

                  <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <TeamBadge team={pred.homeTeam} size="sm" />
                      <div className="min-w-0">
                        <div className="font-semibold text-sm text-slate-900 dark:text-white truncate">
                          {pred.homeTeam.shortName}
                        </div>
                        <div className="text-[11px] font-mono tabular-nums text-slate-500">
                          xG {pred.expectedHomeGoals.toFixed(2)}
                        </div>
                      </div>
                    </div>

                    <div className="px-4 py-2 rounded-lg bg-slate-900 dark:bg-slate-950 text-white text-center shrink-0">
                      <div className="text-[10px] text-amber-300 font-medium">Predicted</div>
                      <div className="font-display text-2xl font-bold font-mono tabular-nums leading-tight">
                        {pred.predictedScoreline.homeGoals} - {pred.predictedScoreline.awayGoals}
                      </div>
                      <div className="text-[10px] font-mono tabular-nums text-slate-300">
                        {pred.predictedScoreline.probability.toFixed(1)}% prob
                      </div>
                    </div>

                    <div className="flex items-center justify-end gap-2.5 min-w-0 text-right">
                      <div className="min-w-0">
                        <div className="font-semibold text-sm text-slate-900 dark:text-white truncate">
                          {pred.awayTeam.shortName}
                        </div>
                        <div className="text-[11px] font-mono tabular-nums text-slate-500">
                          xG {pred.expectedAwayGoals.toFixed(2)}
                        </div>
                      </div>
                      <TeamBadge team={pred.awayTeam} size="sm" />
                    </div>
                  </div>

                  {/* 1X2 Outcome Probability Bar */}
                  <div className="space-y-1.5">
                    <div className="h-2.5 rounded-full overflow-hidden flex bg-slate-100 dark:bg-slate-800">
                      <div
                        style={{ width: `${pred.homeWinProb}%` }}
                        className="bg-emerald-600"
                        title={`${pred.homeTeam.shortName} Win ${pred.homeWinProb}%`}
                      />
                      <div
                        style={{ width: `${pred.drawProb}%` }}
                        className="bg-amber-400"
                        title={`Draw ${pred.drawProb}%`}
                      />
                      <div
                        style={{ width: `${pred.awayWinProb}%` }}
                        className="bg-slate-600"
                        title={`${pred.awayTeam.shortName} Win ${pred.awayWinProb}%`}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-600 dark:text-slate-300">
                      <span>
                        {pred.homeTeam.abbreviation} {pred.homeWinProb}%
                      </span>
                      <span>Draw {pred.drawProb}%</span>
                      <span>
                        {pred.awayTeam.abbreviation} {pred.awayWinProb}%
                      </span>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                      Over 2.5: {pred.over25Prob.toFixed(0)}% · BTTS: {pred.bttsProb.toFixed(0)}% · {pred.confidenceLabel}
                    </span>

                    <div className="flex items-center gap-3">
                      {pred.matchId && (
                        <button
                          type="button"
                          onClick={() => onNavigate(`/matches/${pred.matchId}`)}
                          className="text-xs font-medium text-slate-600 dark:text-slate-300 hover:underline cursor-pointer whitespace-nowrap"
                        >
                          Fixture Details
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleInspectFixture(pred)}
                        className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-700 text-white hover:bg-emerald-800 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        Inspect Scoreline Matrix
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Interactive Matchup Scoreline Simulator & Joint Probability Matrix */}
      {selectedPrediction && (
        <section
          id="scoreline-simulator"
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-6"
        >
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
                Custom Matchup Scoreline Simulator
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Pick any home and away pairing or switch venue conditions to inspect exact scoreline probabilities.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
              <label htmlFor="ml-home-select" className="sr-only">
                Home Club
              </label>
              <select
                id="ml-home-select"
                value={homeTeamId || String(selectedPrediction.homeTeam.id)}
                onChange={(e) => handleHomeChange(e.target.value)}
                className="h-9 px-3 rounded-lg text-xs font-medium bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white cursor-pointer w-full sm:w-auto max-w-full"
              >
                {teams.map((t) => (
                  <option key={t.id} value={String(t.id)}>
                    Home: {t.name}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={handleSwapTeams}
                aria-label="Swap home and away clubs"
                className="h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer inline-flex items-center gap-1 text-xs font-medium whitespace-nowrap"
              >
                <ArrowLeftRight className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Swap</span>
              </button>

              <label htmlFor="ml-away-select" className="sr-only">
                Away Club
              </label>
              <select
                id="ml-away-select"
                value={awayTeamId || String(selectedPrediction.awayTeam.id)}
                onChange={(e) => handleAwayChange(e.target.value)}
                className="h-9 px-3 rounded-lg text-xs font-medium bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white cursor-pointer w-full sm:w-auto max-w-full"
              >
                {teams.map((t) => (
                  <option key={t.id} value={String(t.id)}>
                    Away: {t.name}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => setNeutralVenue((v) => !v)}
                aria-pressed={neutralVenue}
                className={`h-9 px-3 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap cursor-pointer inline-flex items-center gap-1.5 ${
                  neutralVenue
                    ? 'bg-amber-50 border-amber-300 text-amber-900 dark:bg-amber-950/50 dark:border-amber-700 dark:text-amber-300'
                    : 'bg-slate-50 border-slate-200 text-slate-700 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-300'
                }`}
              >
                <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{neutralVenue ? 'Neutral Venue On' : 'Home Advantage On'}</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left: Main Forecast Scoreline + 5x5 Scoreline Probability Heatmap */}
            <div className="lg:col-span-6 space-y-6">
              <div className="rounded-xl bg-slate-900 dark:bg-slate-950 text-white p-6 space-y-5">
                <div className="flex items-center justify-between text-xs text-slate-300">
                  <span>{selectedPrediction.venue}</span>
                  <span className="font-mono tabular-nums text-amber-300">
                    {selectedPrediction.confidenceLabel}
                  </span>
                </div>

                <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-4 text-center">
                  <div className="flex flex-col items-center gap-2">
                    <TeamBadge team={selectedPrediction.homeTeam} size="md" />
                    <span className="font-display font-bold text-sm sm:text-base">
                      {selectedPrediction.homeTeam.shortName}
                    </span>
                    <span className="text-xs font-mono tabular-nums text-emerald-300">
                      Expected: {selectedPrediction.expectedHomeGoals.toFixed(2)} goals
                    </span>
                  </div>

                  <div>
                    <div className="text-[11px] text-slate-400 mb-1">Most Likely Score</div>
                    <div
                      data-testid="simulator-predicted-score"
                      className="font-display text-4xl sm:text-5xl font-bold font-mono tabular-nums tracking-tight"
                    >
                      {selectedPrediction.predictedScoreline.homeGoals} - {selectedPrediction.predictedScoreline.awayGoals}
                    </div>
                    <div className="text-xs font-mono tabular-nums text-amber-300 mt-1">
                      {selectedPrediction.predictedScoreline.probability.toFixed(1)}% exact likelihood
                    </div>
                  </div>

                  <div className="flex flex-col items-center gap-2">
                    <TeamBadge team={selectedPrediction.awayTeam} size="md" />
                    <span className="font-display font-bold text-sm sm:text-base">
                      {selectedPrediction.awayTeam.shortName}
                    </span>
                    <span className="text-xs font-mono tabular-nums text-amber-300">
                      Expected: {selectedPrediction.expectedAwayGoals.toFixed(2)} goals
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-5 gap-2 pt-4 border-t border-white/10 text-center text-xs font-mono tabular-nums">
                  <div>
                    <div className="font-bold text-emerald-400">{selectedPrediction.homeWinProb}%</div>
                    <div className="text-[11px] text-slate-400">{selectedPrediction.homeTeam.abbreviation} Win</div>
                  </div>
                  <div>
                    <div className="font-bold text-amber-300">{selectedPrediction.drawProb}%</div>
                    <div className="text-[11px] text-slate-400">Draw</div>
                  </div>
                  <div>
                    <div className="font-bold text-slate-200">{selectedPrediction.awayWinProb}%</div>
                    <div className="text-[11px] text-slate-400">{selectedPrediction.awayTeam.abbreviation} Win</div>
                  </div>
                  <div>
                    <div className="font-bold text-white">{selectedPrediction.over25Prob.toFixed(0)}%</div>
                    <div className="text-[11px] text-slate-400">Over 2.5</div>
                  </div>
                  <div>
                    <div className="font-bold text-white">{selectedPrediction.bttsProb.toFixed(0)}%</div>
                    <div className="text-[11px] text-slate-400">BTTS</div>
                  </div>
                </div>
              </div>

              {/* 5x5 Scoreline Joint Probability Matrix */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                    Bivariate Poisson Scoreline Matrix (0–4 Goals)
                  </h3>
                  <span className="text-[11px] text-slate-500">
                    Rows: {selectedPrediction.homeTeam.abbreviation} · Cols: {selectedPrediction.awayTeam.abbreviation}
                  </span>
                </div>

                <div className="overflow-x-auto">
                  <table
                    aria-label="Scoreline probability heatmap"
                    className="w-full text-xs border-collapse font-mono tabular-nums"
                  >
                    <thead>
                      <tr className="text-slate-500 dark:text-slate-400">
                        <th className="py-1.5 px-2 text-left font-medium">
                          {selectedPrediction.homeTeam.abbreviation} \ {selectedPrediction.awayTeam.abbreviation}
                        </th>
                        {[0, 1, 2, 3, 4].map((ag) => (
                          <th key={ag} className="py-1.5 px-2 text-center font-semibold">
                            {ag}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {selectedPrediction.heatmapMatrix.map((row, hg) => (
                        <tr key={hg} className="border-t border-slate-100 dark:border-slate-800">
                          <th className="py-2 px-2 text-left font-semibold text-slate-600 dark:text-slate-300">
                            {hg}
                          </th>
                          {row.map((prob, ag) => {
                            const isTop =
                              hg === selectedPrediction.predictedScoreline.homeGoals &&
                              ag === selectedPrediction.predictedScoreline.awayGoals;
                            const intensity = Math.min(1, prob / maxHeatProb);
                            return (
                              <td key={ag} className="p-1">
                                <div
                                  className={`py-2 px-1.5 rounded-md text-center transition-colors ${
                                    isTop
                                      ? 'bg-emerald-700 text-white font-bold ring-2 ring-emerald-500/40'
                                      : intensity > 0.65
                                        ? 'bg-emerald-100 text-emerald-950 dark:bg-emerald-950/70 dark:text-emerald-200 font-semibold'
                                        : intensity > 0.35
                                          ? 'bg-emerald-50 text-slate-800 dark:bg-emerald-950/35 dark:text-slate-200'
                                          : 'bg-slate-50 text-slate-500 dark:bg-slate-800/40 dark:text-slate-400'
                                  }`}
                                >
                                  {prob.toFixed(1)}%
                                </div>
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            {/* Right: Top 6 Exact Scorelines + Feature Drivers Explanation */}
            <div className="lg:col-span-6 space-y-6">
              <div className="space-y-3">
                <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                  Top 6 Ranked Exact Scorelines
                </h3>
                <div className="space-y-2.5">
                  {selectedPrediction.topScorelines.map((sc, idx) => {
                    const barPct = Math.min(
                      100,
                      (sc.probability / Math.max(1, selectedPrediction.topScorelines[0].probability)) * 100
                    );
                    return (
                      <div key={`${sc.homeGoals}-${sc.awayGoals}`} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                            #{idx + 1} · {selectedPrediction.homeTeam.abbreviation} {sc.homeGoals} - {sc.awayGoals}{' '}
                            {selectedPrediction.awayTeam.abbreviation}
                          </span>
                          <span className="font-mono tabular-nums font-bold text-emerald-700 dark:text-emerald-400">
                            {sc.probability.toFixed(1)}%
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                          <div
                            style={{ width: `${barPct}%` }}
                            className={idx === 0 ? 'h-full bg-emerald-600' : 'h-full bg-slate-400 dark:bg-slate-600'}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-3 pt-4 border-t border-slate-100 dark:border-slate-800">
                <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Cpu className="w-4 h-4 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
                  Feature Attribution: Why the Model Predicts This Scoreline
                </h3>
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {selectedPrediction.featureDrivers.map((drv) => (
                    <div key={drv.key} className="py-3 first:pt-0 last:pb-0 space-y-1">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-slate-900 dark:text-white">{drv.label}</span>
                        <span className="font-mono tabular-nums text-slate-600 dark:text-slate-300">
                          {selectedPrediction.homeTeam.abbreviation}: {drv.homeValue} ·{' '}
                          {selectedPrediction.awayTeam.abbreviation}: {drv.awayValue}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                        {drv.explanation}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Learned Club Strengths + Walk-Forward Out-of-Sample Backtest Table */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Learned Attack vs Defense Strengths */}
        <section className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
              Learned Club Strength &amp; Elo Power Index
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Estimated neutral-venue goal creation vs. goals conceded per match from L2-regularized Poisson parameters.
            </p>
          </div>

          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={strengthChartData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
                <XAxis dataKey="club" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar
                  dataKey="ProjectedAttack"
                  name="Expected Goals For"
                  fill="#047857"
                  radius={[4, 4, 0, 0]}
                  isAnimationActive={false}
                />
                <Bar
                  dataKey="ProjectedConceded"
                  name="Expected Goals Conceded"
                  fill="#D97706"
                  radius={[4, 4, 0, 0]}
                  isAnimationActive={false}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="overflow-x-auto pt-2">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                  <th className="py-2 pr-3 text-left font-semibold">Club</th>
                  <th className="py-2 px-2 text-right font-semibold">Elo</th>
                  <th className="py-2 px-2 text-right font-semibold">Attack</th>
                  <th className="py-2 px-2 text-right font-semibold">Defense</th>
                  <th className="py-2 pl-2 text-right font-semibold">5M PPG</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono tabular-nums">
                {teamStrengths.map((st) => (
                  <tr key={st.team.id}>
                    <td className="py-2 pr-3 font-sans font-medium text-slate-900 dark:text-white">
                      {st.team.shortName}
                    </td>
                    <td className="py-2 px-2 text-right font-semibold">{st.eloRating}</td>
                    <td className="py-2 px-2 text-right text-emerald-700 dark:text-emerald-400">
                      {st.attackRating >= 0 ? `+${st.attackRating.toFixed(2)}` : st.attackRating.toFixed(2)}
                    </td>
                    <td className="py-2 px-2 text-right text-amber-700 dark:text-amber-400">
                      {st.defenseRating >= 0 ? `+${st.defenseRating.toFixed(2)}` : st.defenseRating.toFixed(2)}
                    </td>
                    <td className="py-2 pl-2 text-right">{st.recentFormPpg.toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Walk-Forward Historical Backtest Results */}
        <section className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Walk-Forward Backtest Verification
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Trained strictly on the earliest {backtest.trainSize} matches and tested blindly on the newest{' '}
              {backtest.sampleSize} completed matches.
            </p>
          </div>

          {backtest.recentEvaluations.length === 0 ? (
            <div className="p-6 text-xs text-slate-500 dark:text-slate-400">
              Select “All History” or “Recent 3 Seasons” to run out-of-sample walk-forward verification across at least 12 completed fixtures.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 text-slate-500">
                    <th className="py-2.5 px-4 text-left font-semibold">Fixture</th>
                    <th className="py-2.5 px-2 text-center font-semibold">Model Pred</th>
                    <th className="py-2.5 px-2 text-center font-semibold">Actual</th>
                    <th className="py-2.5 px-3 text-right font-semibold">Expected xG</th>
                    <th className="py-2.5 px-4 text-right font-semibold">Check</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono tabular-nums">
                  {backtest.recentEvaluations.map((ev) => (
                    <tr key={ev.matchId} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="py-2.5 px-4 font-sans font-medium text-slate-900 dark:text-slate-100">
                        {ev.homeName} vs {ev.awayName}
                      </td>
                      <td className="py-2.5 px-2 text-center font-bold text-slate-900 dark:text-white">
                        {ev.predictedScore}
                      </td>
                      <td className="py-2.5 px-2 text-center font-semibold text-slate-700 dark:text-slate-300">
                        {ev.actualScore}
                      </td>
                      <td className="py-2.5 px-3 text-right text-slate-500">
                        {ev.expectedGoals}
                      </td>
                      <td className="py-2.5 px-4 text-right font-sans">
                        {ev.exactScoreHit ? (
                          <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                            Exact Hit
                          </span>
                        ) : ev.outcomeCorrect ? (
                          <span className="font-medium text-emerald-700 dark:text-emerald-400">
                            1X2 Correct
                          </span>
                        ) : ev.goalDiffError <= 1 ? (
                          <span className="text-amber-700 dark:text-amber-400">±1 GD Close</span>
                        ) : (
                          <span className="text-slate-500">Miss</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
