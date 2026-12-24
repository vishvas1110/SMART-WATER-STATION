import { useMemo, useState } from 'react';
import { CreditCard, ShieldCheck } from 'lucide-react';
import { PaymentStatusText } from '../components/StatusText';
import type { PaymentRecord, PaymentStatus } from '../types/sws';
import { formatDateTime, formatInr } from '../utils/waterLogic';

interface PaymentsPageProps {
  payments: PaymentRecord[];
}

export function PaymentsPage({ payments }: PaymentsPageProps) {
  const [filter, setFilter] = useState<'all' | PaymentStatus>('all');

  const filtered = useMemo(
    () => (filter === 'all' ? payments : payments.filter((p) => p.status === filter)),
    [payments, filter]
  );

  const stats = useMemo(() => {
    const successful = payments.filter((p) => p.status === 'Successful');
    const revenue = successful.reduce((s, p) => s + p.amountInr, 0);
    const failed = payments.filter((p) => p.status === 'Failed').length;
    const pending = payments.filter((p) => p.status === 'Pending' || p.status === 'Initiated').length;
    const cancelled = payments.filter((p) => p.status === 'Cancelled').length;
    return { total: payments.length, successful: successful.length, revenue, failed, pending, cancelled };
  }, [payments]);

  return (
    <div className="space-y-6">
      <div className="bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 rounded-xl p-4 flex items-start gap-3 text-xs text-amber-900 dark:text-amber-200">
        <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
        <div>
          <p className="font-semibold">Simulated Payment Architecture (Sandbox-Ready)</p>
          <p className="mt-1">
            No real UPI payments are processed by this prototype. Server-side verification enforces idempotency keys, rejects failed payments, and locks each payment reference to at most one dispensing session to prevent duplicates.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {[
          ['Total Revenue (Demo)', formatInr(stats.revenue)],
          ['Successful', String(stats.successful)],
          ['Failed', String(stats.failed)],
          ['Pending', String(stats.pending)],
          ['Cancelled', String(stats.cancelled)],
        ].map(([label, val]) => (
          <div key={label} className="bg-white dark:bg-[#0d1a2d] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
            <p className="text-xs text-slate-500 dark:text-slate-400">{label}</p>
            <p className="text-xl font-bold font-mono tabular-nums text-[#0a1f3c] dark:text-white mt-1.5">{val}</p>
          </div>
        ))}
      </div>

      <div className="bg-white dark:bg-[#0d1a2d] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <CreditCard className="w-4 h-4 text-[#1d4ed8] dark:text-sky-400" />
            <h3 className="text-sm font-bold text-[#0a1f3c] dark:text-white">Payment Verification Ledger</h3>
          </div>
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
            {(['all', 'Successful', 'Failed', 'Pending', 'Cancelled'] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setFilter(s)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer ${
                  filter === s
                    ? 'bg-white dark:bg-[#0d1a2d] text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {s === 'all' ? 'All' : s}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-900/60 text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="px-4 py-3">Payment ID</th>
                <th className="px-4 py-3">Order ID</th>
                <th className="px-4 py-3">Reference</th>
                <th className="px-4 py-3">Method</th>
                <th className="px-4 py-3 text-right">Amount</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Dispense Lock</th>
                <th className="px-4 py-3">Created</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.map((p) => (
                <tr key={p.paymentId} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="px-4 py-3 font-mono font-semibold text-[#0a1f3c] dark:text-white whitespace-nowrap">{p.paymentId}</td>
                  <td className="px-4 py-3 font-mono text-slate-600 dark:text-slate-300 whitespace-nowrap">{p.orderId}</td>
                  <td className="px-4 py-3 font-mono text-slate-600 dark:text-slate-300 whitespace-nowrap">{p.reference}</td>
                  <td className="px-4 py-3 whitespace-nowrap">{p.method}</td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums font-semibold">{formatInr(p.amountInr)}</td>
                  <td className="px-4 py-3"><PaymentStatusText status={p.status} /></td>
                  <td className="px-4 py-3 font-mono text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
                    {p.consumedBySessionId ? `Used (${p.consumedBySessionId})` : p.status === 'Successful' ? 'Ready' : 'Blocked'}
                  </td>
                  <td className="px-4 py-3 tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">{formatDateTime(p.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
