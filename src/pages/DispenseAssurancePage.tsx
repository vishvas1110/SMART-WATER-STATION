import { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertTriangle, CheckCircle2, ShieldAlert } from 'lucide-react';
import { AssuranceText } from '../components/StatusText';
import type { SystemSettings, TransactionRecord } from '../types/sws';
import { formatDateTime, formatLitres } from '../utils/waterLogic';

interface DispenseAssurancePageProps {
  transactions: TransactionRecord[];
  settings: SystemSettings;
  onOpenReceipt: (tx: TransactionRecord) => void;
  darkMode: boolean;
}

export function DispenseAssurancePage({
  transactions,
  settings,
  onOpenReceipt,
  darkMode,
}: DispenseAssurancePageProps) {
  const eligible = useMemo(
    () => transactions.filter((t) => t.paymentStatus === 'Successful' && t.dispensingStatus === 'Completed'),
    [transactions]
  );

  const stats = useMemo(() => {
    const accurate = eligible.filter((t) => t.assuranceStatus === 'Accurate').length;
    const minor = eligible.filter((t) => t.assuranceStatus === 'Minor Mismatch').length;
    const critical = eligible.filter((t) => t.assuranceStatus === 'Critical Mismatch').length;
    const avgAccuracy =
      eligible.length > 0
        ? eligible.reduce((s, t) => s + t.accuracyPercent, 0) / eligible.length
        : 100;
    const totalVariance = eligible.reduce((s, t) => s + t.differenceLitres, 0);
    return { accurate, minor, critical, avgAccuracy, totalVariance };
  }, [eligible]);

  // Featured example: prefer a real mismatch row if present (like the 2.00 L -> 1.80 L demo seed)
  const featured = useMemo(
    () =>
      eligible.find((t) => t.requestedLitres === 2 && Math.abs(t.actualLitres - 1.8) < 0.01) ??
      eligible.find((t) => t.assuranceStatus !== 'Accurate') ??
      eligible[0],
    [eligible]
  );

  const compareData = useMemo(
    () =>
      eligible
        .slice(0, 10)
        .reverse()
        .map((t) => ({
          label: t.transactionId.slice(-4),
          Requested: t.requestedLitres,
          Actual: t.actualLitres,
        })),
    [eligible]
  );

  const trendData = useMemo(
    () =>
      eligible
        .slice(0, 14)
        .reverse()
        .map((t) => ({
          label: new Date(t.timestamp).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }),
          Accuracy: Number(t.accuracyPercent.toFixed(1)),
          Target: 100,
        })),
    [eligible]
  );

  const gaugeRadius = 56;
  const gaugeCirc = 2 * Math.PI * gaugeRadius;
  const gaugePct = Math.max(0, Math.min(100, stats.avgAccuracy));
  const gaugeOffset = gaugeCirc - (gaugePct / 100) * gaugeCirc;

  const axisColor = darkMode ? '#94a3b8' : '#475569';
  const gridColor = darkMode ? '#1e293b' : '#e2e8f0';

  return (
    <div className="space-y-6">
      {/* Innovation header + featured mismatch spotlight */}
      <div className="bg-[#0a1f3c] text-white rounded-2xl p-6 sm:p-8 border border-slate-800 grid lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-7 space-y-4">
          <p className="text-xs font-semibold text-cyan-300">Main Innovation · Closed-Loop Verification</p>
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
            Dispense Assurance — Every Drop Accounted For
          </h2>
          <p className="text-sm text-slate-300 leading-relaxed max-w-2xl">
            Every dispensing cycle compares the user&apos;s requested quantity against the actual volume measured by the Hall-effect flow sensor. Actual readings are never altered to mask shortfalls.
          </p>
          <p className="font-mono text-xs sm:text-sm text-cyan-200 bg-white/5 border border-white/10 rounded-lg px-4 py-2.5 inline-block">
            Accuracy (%) = (Actual Quantity ÷ Requested Quantity) × 100
          </p>
          <div className="flex flex-wrap gap-6 text-xs text-slate-300 pt-1">
            <span>Accurate: within ±{settings.deviceConfig.tolerancePercent}%</span>
            <span>Minor Mismatch: &gt;{settings.deviceConfig.tolerancePercent}% to {settings.deviceConfig.criticalTolerancePercent}%</span>
            <span>Critical Mismatch: &gt;{settings.deviceConfig.criticalTolerancePercent}%</span>
          </div>
        </div>

        {/* Accuracy gauge SVG */}
        <div className="lg:col-span-5 flex flex-col sm:flex-row lg:flex-col xl:flex-row items-center justify-center gap-6">
          <div className="relative w-36 h-36 shrink-0">
            <svg className="w-full h-full -rotate-90" viewBox="0 0 140 140" role="img" aria-label={`Average dispensing accuracy ${stats.avgAccuracy.toFixed(1)} percent`}>
              <circle cx="70" cy="70" r={gaugeRadius} fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="12" />
              <circle
                cx="70"
                cy="70"
                r={gaugeRadius}
                fill="none"
                stroke={stats.avgAccuracy >= 95 ? '#22d3ee' : stats.avgAccuracy >= 90 ? '#f59e0b' : '#ef4444'}
                strokeWidth="12"
                strokeLinecap="round"
                strokeDasharray={gaugeCirc}
                strokeDashoffset={gaugeOffset}
                className="transition-[stroke-dashoffset] duration-500"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center font-mono tabular-nums">
              <span className="text-2xl font-bold text-white">{stats.avgAccuracy.toFixed(1)}%</span>
              <span className="text-[10px] text-slate-300">Avg Accuracy</span>
            </div>
          </div>

          {featured && (
            <div className="bg-white/5 border border-white/15 rounded-xl p-4 w-full max-w-xs space-y-2">
              <div>
                <p className="text-[11px] font-medium text-amber-300">Highlighted Verification</p>
                <p className="text-[11px] font-mono text-slate-300 break-all">{featured.transactionId}</p>
              </div>
              <div className="grid grid-cols-2 gap-2 font-mono tabular-nums text-xs">
                <div>
                  <span className="text-slate-400">Requested</span>
                  <p className="text-sm font-bold">{formatLitres(featured.requestedLitres)}</p>
                </div>
                <div>
                  <span className="text-slate-400">Actual</span>
                  <p className="text-sm font-bold text-amber-300">{formatLitres(featured.actualLitres)}</p>
                </div>
                <div>
                  <span className="text-slate-400">Difference</span>
                  <p className="text-sm font-bold">{formatLitres(featured.differenceLitres)}</p>
                </div>
                <div>
                  <span className="text-slate-400">Accuracy</span>
                  <p className="text-sm font-bold">{featured.accuracyPercent.toFixed(1)}%</p>
                </div>
              </div>
              <p className="text-[11px] text-slate-300">Result: {featured.assuranceStatus}</p>
            </div>
          )}
        </div>
      </div>

      {/* Mismatch statistics row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-[#0d1a2d] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            Accurate Dispenses
          </div>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#0a1f3c] dark:text-white mt-2">
            {stats.accurate}
          </p>
        </div>
        <div className="bg-white dark:bg-[#0d1a2d] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <AlertTriangle className="w-4 h-4 text-amber-600" />
            Minor Mismatches
          </div>
          <p className="text-2xl font-bold font-mono tabular-nums text-amber-700 dark:text-amber-400 mt-2">
            {stats.minor}
          </p>
        </div>
        <div className="bg-white dark:bg-[#0d1a2d] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <ShieldAlert className="w-4 h-4 text-red-600" />
            Critical Mismatches
          </div>
          <p className="text-2xl font-bold font-mono tabular-nums text-red-700 dark:text-red-400 mt-2">
            {stats.critical}
          </p>
        </div>
        <div className="bg-white dark:bg-[#0d1a2d] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">Cumulative Absolute Variance</div>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#0a1f3c] dark:text-white mt-2">
            {stats.totalVariance.toFixed(2)} L
          </p>
        </div>
      </div>

      {/* Charts */}
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-[#0d1a2d] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <h3 className="text-sm font-bold text-[#0a1f3c] dark:text-white mb-4">
            Requested vs Actual Volume (Last 10 Completed Orders)
          </h3>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={compareData}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: axisColor }} />
                <YAxis tick={{ fontSize: 11, fill: axisColor }} unit=" L" />
                <Tooltip
                  contentStyle={{
                    backgroundColor: darkMode ? '#0a1628' : '#ffffff',
                    borderColor: gridColor,
                    fontSize: 12,
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="Requested" fill="#1d4ed8" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Actual" fill="#0ea5e9" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white dark:bg-[#0d1a2d] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <h3 className="text-sm font-bold text-[#0a1f3c] dark:text-white mb-4">
            Historical Dispensing Accuracy (%)
          </h3>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={trendData}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: axisColor }} />
                <YAxis domain={[70, 105]} tick={{ fontSize: 11, fill: axisColor }} unit="%" />
                <Tooltip
                  contentStyle={{
                    backgroundColor: darkMode ? '#0a1628' : '#ffffff',
                    borderColor: gridColor,
                    fontSize: 12,
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Line type="monotone" dataKey="Accuracy" stroke="#0ea5e9" strokeWidth={2.5} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="Target" stroke="#94a3b8" strokeDasharray="4 4" dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Transaction-level verification table */}
      <div className="bg-white dark:bg-[#0d1a2d] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
          <h3 className="text-sm font-bold text-[#0a1f3c] dark:text-white">
            Transaction-Level Verification Log
          </h3>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Click any row to inspect receipt
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-900/60 text-slate-500 dark:text-slate-400 font-semibold border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="px-4 py-3 whitespace-nowrap">Transaction</th>
                <th className="px-4 py-3 whitespace-nowrap">Date &amp; Time</th>
                <th className="px-4 py-3 text-right whitespace-nowrap">Requested</th>
                <th className="px-4 py-3 text-right whitespace-nowrap">Actual</th>
                <th className="px-4 py-3 text-right whitespace-nowrap">Difference</th>
                <th className="px-4 py-3 text-right whitespace-nowrap">Accuracy</th>
                <th className="px-4 py-3 whitespace-nowrap">Verification</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {eligible.map((t) => (
                <tr
                  key={t.transactionId}
                  onClick={() => onOpenReceipt(t)}
                  className="hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer transition-colors"
                >
                  <td className="px-4 py-3 font-mono font-medium text-[#0a1f3c] dark:text-white whitespace-nowrap">
                    {t.transactionId}
                  </td>
                  <td className="px-4 py-3 text-slate-600 dark:text-slate-300 tabular-nums whitespace-nowrap">
                    {formatDateTime(t.timestamp)}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums">{t.requestedLitres.toFixed(2)} L</td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums">{t.actualLitres.toFixed(2)} L</td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums">{t.differenceLitres.toFixed(2)} L</td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums font-semibold">
                    {t.accuracyPercent.toFixed(1)}%
                  </td>
                  <td className="px-4 py-3">
                    <AssuranceText status={t.assuranceStatus} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
