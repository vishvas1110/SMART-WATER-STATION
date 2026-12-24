import { useState } from 'react';
import { Download, FileBarChart2, FileText, Printer } from 'lucide-react';
import type { AlertRecord, Station, TimeframeFilter, TransactionRecord } from '../types/sws';
import { computeDashboardKpis, filterTransactionsByRange, formatInr, formatLitres, transactionsToCsv } from '../utils/waterLogic';

interface ReportsPageProps {
  transactions: TransactionRecord[];
  stations: Station[];
  alerts: AlertRecord[];
  onOpenGoogleDocs?: () => void;
}

export function ReportsPage({ transactions, stations, alerts, onOpenGoogleDocs }: ReportsPageProps) {
  const [range, setRange] = useState<TimeframeFilter>('30d');
  const scopedTx = filterTransactionsByRange(transactions, range);
  const failedCount = scopedTx.filter((t) => t.paymentStatus === 'Failed').length;
  const kpis = computeDashboardKpis(scopedTx, stations, alerts, failedCount);

  const downloadFile = (content: string, filename: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCsvExport = () => {
    downloadFile(
      transactionsToCsv(scopedTx),
      `sws-report-${range}.csv`,
      'text/csv;charset=utf-8;'
    );
  };

  const handleJsonExport = () => {
    const report = {
      reportTitle: 'SMART WATER STATION — Operational Summary Report',
      range,
      generatedAt: new Date().toISOString(),
      kpis,
      stations,
      transactionsCount: scopedTx.length,
      transactions: scopedTx,
      alerts,
    };
    downloadFile(JSON.stringify(report, null, 2), `sws-report-${range}.json`, 'application/json');
  };

  const handleMismatchCsv = () => {
    const mm = scopedTx.filter((t) => t.assuranceStatus !== 'Accurate');
    downloadFile(transactionsToCsv(mm), `sws-mismatches-${range}.csv`, 'text/csv;charset=utf-8;');
  };

  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-[#0d1a2d] border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-[#0a1f3c] dark:text-white flex items-center gap-2">
            <FileBarChart2 className="w-5 h-5 text-[#1d4ed8] dark:text-sky-400" />
            Generated Operational Reports
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            All exports are generated dynamically in real time from stored transaction, assurance, and alert records.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg w-fit no-print">
          {([
            ['today', 'Today'],
            ['7d', '7 Days'],
            ['30d', '30 Days'],
            ['90d', '90 Days'],
          ] as const).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setRange(id)}
              className={`px-3 py-1 text-xs font-medium rounded-md cursor-pointer ${
                range === id ? 'bg-white dark:bg-[#0d1a2d] text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Live preview card */}
      <div className="bg-white dark:bg-[#0d1a2d] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
        <div className="flex items-center justify-between gap-4 flex-wrap border-b border-slate-100 dark:border-slate-800 pb-4">
          <div>
            <p className="text-xs font-semibold text-[#1d4ed8] dark:text-sky-400">Live Report Preview ({range})</p>
            <h3 className="text-lg font-bold text-[#0a1f3c] dark:text-white mt-0.5">
              Smart Water Station Performance Summary
            </h3>
          </div>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer no-print"
          >
            <Printer className="w-3.5 h-3.5" />
            Print Report
          </button>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 font-mono tabular-nums">
          <div><p className="text-xs font-sans text-slate-500">Water Dispensed</p><p className="text-xl font-bold mt-1">{formatLitres(kpis.totalWaterLitres)}</p></div>
          <div><p className="text-xs font-sans text-slate-500">Revenue (Demo)</p><p className="text-xl font-bold mt-1">{formatInr(kpis.totalRevenueInr)}</p></div>
          <div><p className="text-xs font-sans text-slate-500">Avg Accuracy</p><p className="text-xl font-bold mt-1">{kpis.averageAccuracyPercent.toFixed(1)}%</p></div>
          <div><p className="text-xs font-sans text-slate-500">Mismatches</p><p className="text-xl font-bold mt-1">{kpis.quantityMismatches}</p></div>
        </div>

        <div className="grid sm:grid-cols-3 gap-4 pt-4 border-t border-slate-100 dark:border-slate-800 no-print">
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-4 flex flex-col gap-3">
            <div>
              <h4 className="text-sm font-bold text-[#0a1f3c] dark:text-white">Full Transactions CSV</h4>
              <p className="text-xs text-slate-500 mt-1">{scopedTx.length} order rows with assurance &amp; payment columns.</p>
            </div>
            <button
              type="button"
              onClick={handleCsvExport}
              className="mt-auto inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-[#0a1f3c] text-white dark:bg-sky-500 dark:text-slate-950 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Download CSV
            </button>
          </div>

          <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-4 flex flex-col gap-3">
            <div>
              <h4 className="text-sm font-bold text-[#0a1f3c] dark:text-white">Mismatch Audit CSV</h4>
              <p className="text-xs text-slate-500 mt-1">Filtered records where Dispense Assurance flagged variance.</p>
            </div>
            <button
              type="button"
              onClick={handleMismatchCsv}
              className="mt-auto inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-amber-600 hover:bg-amber-700 text-white cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Download Mismatches
            </button>
          </div>

          <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-4 flex flex-col gap-3">
            <div>
              <h4 className="text-sm font-bold text-[#0a1f3c] dark:text-white">Complete System JSON</h4>
              <p className="text-xs text-slate-500 mt-1">Stations, KPIs, transactions, and alert history bundle.</p>
            </div>
            <button
              type="button"
              onClick={handleJsonExport}
              className="mt-auto inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Download JSON
            </button>
          </div>
        </div>

        {onOpenGoogleDocs && (
          <div className="rounded-lg border border-sky-200 dark:border-sky-900 bg-sky-50/60 dark:bg-sky-950/30 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 no-print">
            <div>
              <h4 className="text-sm font-bold text-[#0a1f3c] dark:text-white flex items-center gap-2">
                <FileText className="w-4 h-4 text-[#1d4ed8] dark:text-sky-400" />
                Save Report to Google Docs
              </h4>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                Connect your Google account to create, edit, or append live Smart Water Station reports in Google Docs.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenGoogleDocs}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#1d4ed8] hover:bg-[#1e40af] dark:bg-sky-500 dark:text-slate-950 text-white cursor-pointer whitespace-nowrap shrink-0"
            >
              <FileText className="w-3.5 h-3.5" />
              Open Google Docs
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
