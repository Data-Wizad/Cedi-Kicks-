import React, { useEffect, useState } from 'react';
import { Check, Download, Printer, X } from 'lucide-react';
import type { TeamStanding } from '../lib/analytics';
import type { AnalyticalRankingsData, StandingsReportData } from '../lib/standingsReport';
import { downloadStandingsPdf } from '../lib/pdfExport';
import { TeamBadge } from './TeamBadge';

interface StandingsPrintModalProps {
  open: boolean;
  onClose: () => void;
  report: StandingsReportData;
  standings: TeamStanding[];
  analyticalRankings: AnalyticalRankingsData | null;
}

export const StandingsPrintModal: React.FC<StandingsPrintModalProps> = ({
  open,
  onClose,
  report,
  standings,
  analyticalRankings,
}) => {
  const [downloaded, setDownloaded] = useState(false);
  const [printInfo, setPrintInfo] = useState<string | null>(null);
  const [pdfError, setPdfError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setDownloaded(false);
      setPrintInfo(null);
      setPdfError(null);
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const teamById = new Map(standings.map((s) => [s.team.id, s.team]));

  const leaderTeams = analyticalRankings
    ? [
        analyticalRankings.bestAttack.team,
        analyticalRankings.bestDefence.team,
        analyticalRankings.bestForm.team,
        analyticalRankings.bestHome.team,
        analyticalRankings.bestAway.team,
        analyticalRankings.highestPpg.team,
        analyticalRankings.mostCleanSheets.team,
        analyticalRankings.longestUnbeaten.team,
      ]
    : [];

  const handleDownloadPdf = (customMessage?: string) => {
    setPdfError(null);
    try {
      downloadStandingsPdf(report);
      setDownloaded(true);
      if (customMessage) {
        setPrintInfo(customMessage);
      }
      window.setTimeout(() => setDownloaded(false), 4000);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to generate PDF.';
      setPdfError(msg);
    }
  };

  const handlePrint = () => {
    setPrintInfo(null);
    setPdfError(null);

    const inIframe = (() => {
      try {
        return window.self !== window.top;
      } catch {
        return true;
      }
    })();

    const frameAllowsModals = (() => {
      try {
        const sandbox = window.frameElement?.getAttribute('sandbox');
        return sandbox ? sandbox.split(/\s+/).includes('allow-modals') : false;
      } catch {
        return false;
      }
    })();

    if (inIframe && !frameAllowsModals) {
      handleDownloadPdf(
        `Saved print-ready PDF (${report.filename}) — open the downloaded file to print.`
      );
      return;
    }

    try {
      window.print();
    } catch {
      handleDownloadPdf(
        `Saved print-ready PDF (${report.filename}) — open the downloaded file to print.`
      );
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="standings-print-modal-title"
      className="print-modal-backdrop fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-start justify-center p-4 sm:p-6 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="print-modal-dialog w-full max-w-5xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Toolbar (hidden during native print) */}
        <div className="no-print px-5 py-3.5 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2
              id="standings-print-modal-title"
              className="font-display text-base font-bold text-slate-900 dark:text-white"
            >
              Print &amp; PDF Report Preview
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {report.seasonLabel} · {report.splitLabel}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleDownloadPdf()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-emerald-700 text-white hover:bg-emerald-800 transition-colors cursor-pointer"
            >
              {downloaded ? (
                <>
                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  PDF Downloaded
                </>
              ) : (
                <>
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  Download PDF
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" aria-hidden="true" />
              Print Sheet
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close print preview"
              className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {pdfError && (
          <div className="no-print px-5 py-2.5 bg-rose-50 dark:bg-rose-950/50 border-b border-rose-200 dark:border-rose-800/70 text-xs text-rose-900 dark:text-rose-200">
            {pdfError}
          </div>
        )}

        {printInfo && !pdfError && (
          <div
            role="status"
            className="no-print px-5 py-2.5 bg-emerald-50 dark:bg-emerald-950/50 border-b border-emerald-200 dark:border-emerald-800/70 text-xs text-emerald-900 dark:text-emerald-200 flex items-center justify-between gap-2"
          >
            <span>{printInfo}</span>
            <button
              type="button"
              onClick={() => setPrintInfo(null)}
              className="text-[11px] underline cursor-pointer shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Printable White Paper Sheet */}
        <div className="p-4 sm:p-6 overflow-x-auto">
          <div
            id="standings-print-sheet"
            className="bg-white text-slate-900 border border-slate-200 rounded-xl shadow-xs p-6 sm:p-8 space-y-6"
          >
            {/* Paper Header */}
            <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b-2 border-emerald-800">
              <div className="flex items-center gap-3">
                <img src="/icon.svg" alt="" className="w-9 h-9 rounded-lg shrink-0" />
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-800">
                    Cedi Kicks · Ghana Premier League
                  </div>
                  <h3 className="font-display text-xl font-bold text-slate-900">
                    {report.title}
                  </h3>
                </div>
              </div>

              <div className="text-left sm:text-right text-xs text-slate-600 space-y-0.5">
                <div className="font-semibold text-slate-900">
                  {report.seasonLabel} · {report.splitLabel}
                </div>
                <div>Generated {report.generatedDateLabel}</div>
              </div>
            </div>

            {/* Standings Table */}
            <div>
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-300 bg-slate-100 text-slate-700">
                    <th scope="col" className="py-2 px-2 text-left font-semibold">Pos</th>
                    <th scope="col" className="py-2 px-2.5 text-left font-semibold">Club</th>
                    <th scope="col" className="py-2 px-2 text-right font-semibold">MP</th>
                    <th scope="col" className="py-2 px-2 text-right font-semibold">W</th>
                    <th scope="col" className="py-2 px-2 text-right font-semibold">D</th>
                    <th scope="col" className="py-2 px-2 text-right font-semibold">L</th>
                    <th scope="col" className="py-2 px-2 text-right font-semibold">GF</th>
                    <th scope="col" className="py-2 px-2 text-right font-semibold">GA</th>
                    <th scope="col" className="py-2 px-2 text-right font-semibold">GD</th>
                    <th scope="col" className="py-2 px-2 text-right font-semibold">Pts</th>
                    <th scope="col" className="py-2 px-2 text-right font-semibold">PPG</th>
                    <th scope="col" className="py-2 px-2 text-right font-semibold">Win%</th>
                    <th scope="col" className="py-2 px-2 text-right font-semibold">CS</th>
                    <th scope="col" className="py-2 px-2 text-left font-semibold">Form</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {report.rows.map((row, idx) => {
                    const standingTeam = standings[idx]?.team ?? teamById.get(idx + 1);
                    return (
                      <tr key={`${row.position}-${row.teamName}`}>
                        <td className="py-2 px-2 font-mono tabular-nums font-semibold text-slate-700">
                          {row.position}
                        </td>
                        <td className="py-2 px-2.5">
                          <div className="flex items-center gap-2">
                            {standingTeam && <TeamBadge team={standingTeam} size="xs" />}
                            <div>
                              <div className="font-semibold text-slate-900">{row.teamName}</div>
                              <div className="text-[10px] text-slate-500">{row.city}</div>
                            </div>
                          </div>
                        </td>
                        <td className="py-2 px-2 text-right font-mono tabular-nums">{row.mp}</td>
                        <td className="py-2 px-2 text-right font-mono tabular-nums">{row.w}</td>
                        <td className="py-2 px-2 text-right font-mono tabular-nums text-slate-600">{row.d}</td>
                        <td className="py-2 px-2 text-right font-mono tabular-nums text-slate-600">{row.l}</td>
                        <td className="py-2 px-2 text-right font-mono tabular-nums">{row.gf}</td>
                        <td className="py-2 px-2 text-right font-mono tabular-nums text-slate-600">{row.ga}</td>
                        <td
                          className={`py-2 px-2 text-right font-mono tabular-nums font-medium ${
                            row.gd > 0
                              ? 'text-emerald-700'
                              : row.gd < 0
                                ? 'text-rose-600'
                                : 'text-slate-500'
                          }`}
                        >
                          {row.gdLabel}
                        </td>
                        <td className="py-2 px-2 text-right font-mono tabular-nums font-bold text-slate-900">
                          {row.pts}
                        </td>
                        <td className="py-2 px-2 text-right font-mono tabular-nums">{row.ppg}</td>
                        <td className="py-2 px-2 text-right font-mono tabular-nums">{row.winPct}</td>
                        <td className="py-2 px-2 text-right font-mono tabular-nums">{row.cs}</td>
                        <td className="py-2 px-2 font-mono text-[11px] tracking-wider text-slate-700 whitespace-nowrap">
                          {row.form}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Analytical Category Leaders */}
            {report.leaders.length > 0 && (
              <div className="space-y-2.5 pt-2">
                <h4 className="font-display text-sm font-bold text-slate-900">
                  Analytical Category Leaders
                </h4>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {report.leaders.map((leader, idx) => {
                    const team = leaderTeams[idx];
                    return (
                      <div
                        key={leader.category}
                        className="border border-slate-200 rounded-lg p-3 bg-slate-50/70 flex items-center gap-2.5"
                      >
                        {team && <TeamBadge team={team} size="xs" />}
                        <div className="min-w-0">
                          <div className="text-[10px] font-medium text-slate-500 truncate">
                            {leader.category}
                          </div>
                          <div className="text-xs font-semibold text-slate-900 truncate">
                            {leader.teamName}
                          </div>
                          <div className="text-[11px] font-mono tabular-nums text-emerald-700">
                            {leader.stat}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="pt-3 border-t border-slate-200 text-[11px] text-slate-500 flex flex-wrap items-center justify-between gap-2">
              <span>{report.methodologyNote}</span>
              <span>{report.filename}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
