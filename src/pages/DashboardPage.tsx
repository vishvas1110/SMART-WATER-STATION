import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Cpu,
  Droplets,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { AssuranceText, ResolutionText, SeverityText, StationStatusText } from '../components/StatusText';
import type {
  AlertRecord,
  AppPageId,
  DashboardKpis,
  DeviceHardwareStatus,
  Station,
  TransactionRecord,
} from '../types/sws';
import { formatDateTime, formatInr, formatLitres, round2 } from '../utils/waterLogic';

interface DashboardPageProps {
  kpis: DashboardKpis;
  stations: Station[];
  selectedStation?: Station;
  device?: DeviceHardwareStatus;
  transactions: TransactionRecord[];
  alerts: AlertRecord[];
  onNavigate: (page: AppPageId) => void;
  onOpenReceipt: (tx: TransactionRecord) => void;
  darkMode: boolean;
}

export function DashboardPage({
  kpis,
  stations,
  selectedStation,
  device,
  transactions,
  alerts,
  onNavigate,
  onOpenReceipt,
  darkMode,
}: DashboardPageProps) {
  const [chartPeriod, setChartPeriod] = useState<'daily' | 'weekly' | 'monthly'>('daily');

  const consumptionSeries = useMemo(() => {
    const completed = transactions.filter((t) => t.paymentStatus === 'Successful');
    const bucket = new Map<string, { label: string; litres: number; sortKey: number }>();

    completed.forEach((t) => {
      const d = new Date(t.timestamp);
      let key: string;
      let label: string;
      let sortKey: number;
      if (chartPeriod === 'daily') {
        d.setHours(0, 0, 0, 0);
        key = d.toISOString();
        label = d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
        sortKey = d.getTime();
      } else if (chartPeriod === 'weekly') {
        const weekStart = new Date(d);
        weekStart.setDate(d.getDate() - d.getDay());
        weekStart.setHours(0, 0, 0, 0);
        key = weekStart.toISOString();
        label = `Wk ${weekStart.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}`;
        sortKey = weekStart.getTime();
      } else {
        const mStart = new Date(d.getFullYear(), d.getMonth(), 1);
        key = mStart.toISOString();
        label = mStart.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });
        sortKey = mStart.getTime();
      }
      const existing = bucket.get(key);
      if (existing) {
        existing.litres = round2(existing.litres + t.actualLitres);
      } else {
        bucket.set(key, { label, litres: round2(t.actualLitres), sortKey });
      }
    });

    return Array.from(bucket.values())
      .sort((a, b) => a.sortKey - b.sortKey)
      .slice(-12);
  }, [transactions, chartPeriod]);

  const paymentData = useMemo(
    () => [
      { name: 'Successful', value: kpis.successfulPayments, color: '#16a34a' },
      { name: 'Failed', value: kpis.failedPayments, color: '#dc2626' },
    ],
    [kpis]
  );

  const accuracySeries = useMemo(
    () =>
      transactions
        .filter((t) => t.paymentStatus === 'Successful' && t.dispensingStatus === 'Completed')
        .slice(0, 12)
        .reverse()
        .map((t) => ({
          label: new Date(t.timestamp).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }),
          accuracy: Number(t.accuracyPercent.toFixed(1)),
        })),
    [transactions]
  );

  const axisColor = darkMode ? '#94a3b8' : '#475569';
  const gridColor = darkMode ? '#1e293b' : '#e2e8f0';
  const tooltipStyle = {
    backgroundColor: darkMode ? '#0a1628' : '#ffffff',
    borderColor: gridColor,
    fontSize: 12,
  };

  return (
    <div className="space-y-6">
      {/* Header banner */}
      <div className="bg-white dark:bg-[#0d1a2d] border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#0a1f3c] dark:text-white">
            Welcome to Smart Water Station Control
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Station: <strong className="text-slate-900 dark:text-white">{selectedStation?.name ?? 'SWS-001'}</strong> ·{' '}
            Initial seed records are demonstration data persisted locally.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {selectedStation && <StationStatusText status={selectedStation.status} />}
          <button
            type="button"
            onClick={() => onNavigate('get-water')}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#1d4ed8] hover:bg-[#1e40af] dark:bg-sky-500 dark:text-slate-950 text-white cursor-pointer whitespace-nowrap"
          >
            Get Water
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* 8 KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'Total Water Dispensed', value: formatLitres(kpis.totalWaterLitres), sub: `${formatInr(kpis.totalRevenueInr)} revenue`, Icon: Droplets, tone: 'text-sky-700 dark:text-sky-400' },
          { label: 'Total Transactions', value: String(kpis.totalTransactions), sub: 'All stored orders', Icon: Activity, tone: 'text-[#0a1f3c] dark:text-white' },
          { label: 'Successful Payments', value: String(kpis.successfulPayments), sub: 'Verified UPI demo', Icon: CheckCircle2, tone: 'text-emerald-700 dark:text-emerald-400' },
          { label: 'Failed Payments', value: String(kpis.failedPayments), sub: 'Dispensing blocked', Icon: XCircle, tone: 'text-red-700 dark:text-red-400' },
          { label: 'Avg Dispensing Accuracy', value: `${kpis.averageAccuracyPercent.toFixed(1)}%`, sub: 'Dispense Assurance', Icon: ShieldCheck, tone: 'text-emerald-700 dark:text-emerald-400' },
          { label: 'Active Stations', value: `${kpis.activeStations} / ${kpis.totalStations}`, sub: 'Simulated nodes', Icon: Cpu, tone: 'text-[#1d4ed8] dark:text-sky-400' },
          { label: 'Device Health', value: `${kpis.averageDeviceHealthPercent.toFixed(0)}%`, sub: device?.esp32.connected ? 'ESP32 Online' : 'Check device', Icon: Cpu, tone: kpis.averageDeviceHealthPercent >= 80 ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400' },
          { label: 'Quantity Mismatches', value: String(kpis.quantityMismatches), sub: `${kpis.activeCriticalAlerts} critical active`, Icon: AlertTriangle, tone: kpis.quantityMismatches > 0 ? 'text-amber-700 dark:text-amber-400' : 'text-slate-600 dark:text-slate-300' },
        ].map((card) => {
          const Icon = card.Icon;
          return (
            <div
              key={card.label}
              className="bg-white dark:bg-[#0d1a2d] border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400 truncate">{card.label}</span>
                <Icon className="w-4 h-4 text-slate-400 shrink-0" />
              </div>
              <p className={`text-2xl font-bold font-mono tabular-nums mt-2 ${card.tone}`}>{card.value}</p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">{card.sub}</p>
            </div>
          );
        })}
      </div>

      {/* Main charts row */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 bg-white dark:bg-[#0d1a2d] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <h3 className="text-sm font-bold text-[#0a1f3c] dark:text-white">
              Water Consumption ({chartPeriod === 'daily' ? 'Daily' : chartPeriod === 'weekly' ? 'Weekly' : 'Monthly'})
            </h3>
            <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
              {(['daily', 'weekly', 'monthly'] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setChartPeriod(p)}
                  className={`px-3 py-1 text-xs font-medium rounded-md capitalize cursor-pointer transition-colors ${
                    chartPeriod === p
                      ? 'bg-white dark:bg-[#0d1a2d] text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={consumptionSeries}>
                <defs>
                  <linearGradient id="waterFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0ea5e9" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#0ea5e9" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: axisColor }} />
                <YAxis tick={{ fontSize: 11, fill: axisColor }} unit=" L" />
                <Tooltip contentStyle={tooltipStyle} />
                <Area type="monotone" dataKey="litres" name="Water (L)" stroke="#0284c7" strokeWidth={2.5} fill="url(#waterFill)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-4 bg-white dark:bg-[#0d1a2d] border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col">
          <h3 className="text-sm font-bold text-[#0a1f3c] dark:text-white mb-4">Payment Verification Outcomes</h3>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={paymentData} dataKey="value" nameKey="name" innerRadius={52} outerRadius={78} paddingAngle={3}>
                  {paymentData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip contentStyle={tooltipStyle} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-auto grid grid-cols-2 divide-x divide-slate-200 dark:divide-slate-700 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs font-mono tabular-nums">
            <div className="flex items-center justify-between pr-4">
              <span className="text-emerald-700 dark:text-emerald-400">Successful</span>
              <span className="font-bold">{kpis.successfulPayments}</span>
            </div>
            <div className="flex items-center justify-between pl-4">
              <span className="text-red-700 dark:text-red-400">Failed</span>
              <span className="font-bold">{kpis.failedPayments}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Accuracy + Station performance + Live hardware snapshot */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 bg-white dark:bg-[#0d1a2d] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-[#0a1f3c] dark:text-white">Dispensing Accuracy Trend</h3>
            <button
              type="button"
              onClick={() => onNavigate('dispense-assurance')}
              className="text-xs font-medium text-[#1d4ed8] dark:text-sky-400 hover:underline cursor-pointer"
            >
              Details
            </button>
          </div>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={accuracySeries}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: axisColor }} />
                <YAxis domain={[80, 102]} tick={{ fontSize: 11, fill: axisColor }} unit="%" />
                <Tooltip contentStyle={tooltipStyle} />
                <Line type="monotone" dataKey="accuracy" name="Accuracy %" stroke="#16a34a" strokeWidth={2.5} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-6 bg-white dark:bg-[#0d1a2d] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-[#0a1f3c] dark:text-white">Station Performance</h3>
            <button
              type="button"
              onClick={() => onNavigate('stations')}
              className="text-xs font-medium text-[#1d4ed8] dark:text-sky-400 hover:underline cursor-pointer"
            >
              Manage
            </button>
          </div>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stations.map((s) => ({ name: s.stationId, Litres: s.totalWaterDispensedLitres, Accuracy: s.averageAccuracyPct }))}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: axisColor }} />
                <YAxis tick={{ fontSize: 11, fill: axisColor }} />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar dataKey="Litres" name="Water (L)" fill="#1d4ed8" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Accuracy" name="Avg Accuracy (%)" fill="#0ea5e9" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Live device snapshot + recent transactions + recent alerts */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white dark:bg-[#0d1a2d] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#0a1f3c] dark:text-white">Recent Transactions</h3>
            <button
              type="button"
              onClick={() => onNavigate('transactions')}
              className="text-xs font-medium text-[#1d4ed8] dark:text-sky-400 hover:underline cursor-pointer"
            >
              View all
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-900/60 text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="px-4 py-2.5">Order</th>
                  <th className="px-4 py-2.5 text-right">Target / Actual</th>
                  <th className="px-4 py-2.5 text-right">Amount</th>
                  <th className="px-4 py-2.5">Assurance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {transactions.slice(0, 6).map((t) => (
                  <tr
                    key={t.transactionId}
                    onClick={() => onOpenReceipt(t)}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer"
                  >
                    <td className="px-4 py-2.5">
                      <p className="font-mono font-semibold text-slate-900 dark:text-white">{t.orderId}</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">{formatDateTime(t.timestamp)}</p>
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                      {t.requestedLitres.toFixed(2)} L / {t.actualLitres.toFixed(2)} L
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums">{formatInr(t.amountInr)}</td>
                    <td className="px-4 py-2.5">
                      <AssuranceText status={t.assuranceStatus} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white dark:bg-[#0d1a2d] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#0a1f3c] dark:text-white">Recent Alerts &amp; Faults</h3>
            <button
              type="button"
              onClick={() => onNavigate('fault-centre')}
              className="text-xs font-medium text-[#1d4ed8] dark:text-sky-400 hover:underline cursor-pointer"
            >
              Fault centre
            </button>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {alerts.length === 0 ? (
              <p className="p-6 text-xs text-slate-500 text-center">No alerts recorded yet.</p>
            ) : (
              alerts.slice(0, 5).map((a) => (
                <div key={a.alertId} className="px-5 py-3 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-900 dark:text-white truncate">{a.title}</span>
                    <SeverityText severity={a.severity} />
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                    <span>{a.stationId} · {a.component}</span>
                    <ResolutionText status={a.status} />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
