import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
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
import type { Station, TimeframeFilter, TransactionRecord } from '../types/sws';
import { filterTransactionsByRange, formatLitres, round2 } from '../utils/waterLogic';

interface AnalyticsPageProps {
  transactions: TransactionRecord[];
  stations: Station[];
  darkMode: boolean;
}

export function AnalyticsPage({ transactions, stations, darkMode }: AnalyticsPageProps) {
  const [range, setRange] = useState<TimeframeFilter>('30d');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');

  const filtered = useMemo(
    () => filterTransactionsByRange(transactions, range, customStart || undefined, customEnd || undefined),
    [transactions, range, customStart, customEnd]
  );

  const completed = useMemo(
    () => filtered.filter((t) => t.paymentStatus === 'Successful' && t.dispensingStatus === 'Completed'),
    [filtered]
  );

  const summary = useMemo(() => {
    const total = round2(completed.reduce((s, t) => s + t.actualLitres, 0));
    const avgPerTx = completed.length > 0 ? round2(total / completed.length) : 0;
    const avgAccuracy =
      completed.length > 0
        ? round2(completed.reduce((s, t) => s + t.accuracyPercent, 0) / completed.length)
        : 100;
    const mismatchCount = completed.filter((t) => t.assuranceStatus !== 'Accurate').length;
    return { total, avgPerTx, avgAccuracy, mismatchCount, txCount: filtered.length };
  }, [completed, filtered.length]);

  const byDate = useMemo(() => {
    const map = new Map<string, { label: string; litres: number; mismatches: number; accuracySum: number; count: number; sortKey: number }>();
    completed.forEach((t) => {
      const d = new Date(t.timestamp);
      d.setHours(0, 0, 0, 0);
      const key = d.toISOString();
      const label = d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
      const row = map.get(key) ?? { label, litres: 0, mismatches: 0, accuracySum: 0, count: 0, sortKey: d.getTime() };
      row.litres = round2(row.litres + t.actualLitres);
      row.accuracySum += t.accuracyPercent;
      row.count += 1;
      if (t.assuranceStatus !== 'Accurate') row.mismatches += 1;
      map.set(key, row);
    });
    return Array.from(map.values())
      .sort((a, b) => a.sortKey - b.sortKey)
      .map((r) => ({
        label: r.label,
        litres: r.litres,
        mismatches: r.mismatches,
        avgAccuracy: r.count > 0 ? round2(r.accuracySum / r.count) : 100,
      }));
  }, [completed]);

  const byQuantity = useMemo(() => {
    const counts: Record<string, number> = { '250 ml': 0, '500 ml': 0, '1 Litre': 0, '2 Litres': 0 };
    completed.forEach((t) => {
      const key = t.requestedMl === 250 ? '250 ml' : t.requestedMl === 500 ? '500 ml' : t.requestedMl === 1000 ? '1 Litre' : '2 Litres';
      counts[key] += 1;
    });
    return Object.entries(counts).map(([name, count]) => ({ name, count }));
  }, [completed]);

  const byStation = useMemo(() => {
    return stations.map((s) => {
      const stTx = completed.filter((t) => t.stationId === s.stationId);
      return {
        station: s.stationId,
        litres: round2(stTx.reduce((sum, t) => sum + t.actualLitres, 0)),
        orders: stTx.length,
      };
    });
  }, [stations, completed]);

  const axisColor = darkMode ? '#94a3b8' : '#475569';
  const gridColor = darkMode ? '#1e293b' : '#e2e8f0';
  const tooltipStyle = { backgroundColor: darkMode ? '#0a1628' : '#ffffff', borderColor: gridColor, fontSize: 12 };

  return (
    <div className="space-y-6">
      {/* Filter bar */}
      <div className="bg-white dark:bg-[#0d1a2d] border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg w-fit">
          {[
            { id: 'today', label: 'Today' },
            { id: '7d', label: 'Last 7 days' },
            { id: '30d', label: 'Last 30 days' },
            { id: '90d', label: 'Last 90 days' },
            { id: 'custom', label: 'Custom range' },
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setRange(f.id as TimeframeFilter)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                range === f.id
                  ? 'bg-white dark:bg-[#0d1a2d] text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        {range === 'custom' && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <label className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
              From
              <input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
            </label>
            <label className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
              To
              <input
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
            </label>
          </div>
        )}
      </div>

      {/* Summary metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {[
          ['Water Consumed', formatLitres(summary.total)],
          ['Avg per Order', formatLitres(summary.avgPerTx)],
          ['Orders in Range', String(summary.txCount)],
          ['Avg Accuracy', `${summary.avgAccuracy.toFixed(1)}%`],
          ['Mismatches', String(summary.mismatchCount)],
        ].map(([label, val]) => (
          <div key={label} className="bg-white dark:bg-[#0d1a2d] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
            <p className="text-xs text-slate-500 dark:text-slate-400">{label}</p>
            <p className="text-xl font-bold font-mono tabular-nums text-[#0a1f3c] dark:text-white mt-1.5">{val}</p>
          </div>
        ))}
      </div>

      {/* Charts grid */}
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-[#0d1a2d] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <h3 className="text-sm font-bold text-[#0a1f3c] dark:text-white mb-4">Water Usage Over Time (L)</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={byDate}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: axisColor }} />
                <YAxis tick={{ fontSize: 11, fill: axisColor }} unit=" L" />
                <Tooltip contentStyle={tooltipStyle} />
                <Area type="monotone" dataKey="litres" name="Water (L)" stroke="#1d4ed8" fill="#0ea5e9" fillOpacity={0.2} strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white dark:bg-[#0d1a2d] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <h3 className="text-sm font-bold text-[#0a1f3c] dark:text-white mb-4">Transactions by Quantity Preset</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={byQuantity}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: axisColor }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: axisColor }} />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar dataKey="count" name="Orders" fill="#0ea5e9" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white dark:bg-[#0d1a2d] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <h3 className="text-sm font-bold text-[#0a1f3c] dark:text-white mb-4">Station-wise Consumption (L)</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={byStation}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                <XAxis dataKey="station" tick={{ fontSize: 11, fill: axisColor }} />
                <YAxis tick={{ fontSize: 11, fill: axisColor }} unit=" L" />
                <Tooltip contentStyle={tooltipStyle} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="litres" name="Dispensed (L)" fill="#0a1f3c" radius={[4, 4, 0, 0]} />
                <Bar dataKey="orders" name="Orders" fill="#22d3ee" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white dark:bg-[#0d1a2d] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <h3 className="text-sm font-bold text-[#0a1f3c] dark:text-white mb-4">Accuracy &amp; Mismatch Trends</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={byDate}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: axisColor }} />
                <YAxis yAxisId="left" domain={[70, 105]} tick={{ fontSize: 11, fill: axisColor }} unit="%" />
                <YAxis yAxisId="right" orientation="right" allowDecimals={false} tick={{ fontSize: 11, fill: axisColor }} />
                <Tooltip contentStyle={tooltipStyle} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Line yAxisId="left" type="monotone" dataKey="avgAccuracy" name="Avg Accuracy (%)" stroke="#16a34a" strokeWidth={2} />
                <Line yAxisId="right" type="monotone" dataKey="mismatches" name="Mismatches" stroke="#d97706" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
