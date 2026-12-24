import { useMemo, useState } from 'react';
import { ArrowUpDown, Download, Search } from 'lucide-react';
import { AssuranceText, DispensingStatusText, PaymentStatusText } from '../components/StatusText';
import type { TransactionRecord } from '../types/sws';
import { formatDateTime, formatInr, transactionsToCsv } from '../utils/waterLogic';

interface TransactionsPageProps {
  transactions: TransactionRecord[];
  globalSearch: string;
  onOpenReceipt: (tx: TransactionRecord) => void;
}

type SortKey = 'timestamp' | 'requestedLitres' | 'actualLitres' | 'accuracyPercent' | 'amountInr';

export function TransactionsPage({ transactions, globalSearch, onOpenReceipt }: TransactionsPageProps) {
  const [query, setQuery] = useState(globalSearch);
  const [statusFilter, setStatusFilter] = useState<'all' | 'Accurate' | 'Mismatch' | 'Failed'>('all');
  const [sortKey, setSortKey] = useState<SortKey>('timestamp');
  const [sortAsc, setSortAsc] = useState(false);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) setSortAsc((v) => !v);
    else {
      setSortKey(key);
      setSortAsc(false);
    }
  };

  const rows = useMemo(() => {
    const q = (query || '').trim().toLowerCase();
    const list = transactions.filter((t) => {
      if (statusFilter === 'Accurate' && t.assuranceStatus !== 'Accurate') return false;
      if (statusFilter === 'Mismatch' && !(t.assuranceStatus === 'Minor Mismatch' || t.assuranceStatus === 'Critical Mismatch')) return false;
      if (statusFilter === 'Failed' && t.paymentStatus !== 'Failed') return false;
      if (!q) return true;
      return (
        t.transactionId.toLowerCase().includes(q) ||
        t.orderId.toLowerCase().includes(q) ||
        t.stationId.toLowerCase().includes(q) ||
        t.paymentReference.toLowerCase().includes(q)
      );
    });

    list.sort((a, b) => {
      const mul = sortAsc ? 1 : -1;
      if (sortKey === 'timestamp') {
        return (new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()) * mul;
      }
      return (a[sortKey] - b[sortKey]) * mul;
    });
    return list;
  }, [transactions, query, statusFilter, sortKey, sortAsc]);

  const handleExportCsv = () => {
    const csv = transactionsToCsv(rows);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'smart-water-station-transactions.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      {/* Controls bar */}
      <div className="bg-white dark:bg-[#0d1a2d] border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search Tx ID, Order ID, station..."
              className="pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 w-60"
            />
          </div>
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
            {(['all', 'Accurate', 'Mismatch', 'Failed'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setStatusFilter(f)}
                className={`px-3 py-1 text-xs font-medium rounded-md capitalize cursor-pointer ${
                  statusFilter === f
                    ? 'bg-white dark:bg-[#0d1a2d] text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {f}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#0a1f3c] text-white dark:bg-sky-500 dark:text-slate-950 hover:opacity-90 cursor-pointer whitespace-nowrap w-fit"
        >
          <Download className="w-3.5 h-3.5" />
          Export CSV ({rows.length})
        </button>
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-[#0d1a2d] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-900/60 text-slate-500 dark:text-slate-400 font-semibold border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="px-4 py-3 whitespace-nowrap">Transaction ID</th>
                <th className="px-4 py-3 whitespace-nowrap">Order ID</th>
                <th className="px-4 py-3 whitespace-nowrap">
                  <button type="button" onClick={() => toggleSort('timestamp')} className="inline-flex items-center gap-1 cursor-pointer">
                    Date &amp; Time <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="px-4 py-3 whitespace-nowrap">Station</th>
                <th className="px-4 py-3 text-right whitespace-nowrap">
                  <button type="button" onClick={() => toggleSort('requestedLitres')} className="inline-flex items-center gap-1 cursor-pointer">
                    Req (L) <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="px-4 py-3 text-right whitespace-nowrap">
                  <button type="button" onClick={() => toggleSort('actualLitres')} className="inline-flex items-center gap-1 cursor-pointer">
                    Actual (L) <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="px-4 py-3 text-right whitespace-nowrap">Diff (L)</th>
                <th className="px-4 py-3 text-right whitespace-nowrap">
                  <button type="button" onClick={() => toggleSort('accuracyPercent')} className="inline-flex items-center gap-1 cursor-pointer">
                    Accuracy <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="px-4 py-3 text-right whitespace-nowrap">
                  <button type="button" onClick={() => toggleSort('amountInr')} className="inline-flex items-center gap-1 cursor-pointer">
                    Amount <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="px-4 py-3 whitespace-nowrap">Payment</th>
                <th className="px-4 py-3 whitespace-nowrap">Dispensing</th>
                <th className="px-4 py-3 whitespace-nowrap">Assurance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={12} className="px-4 py-10 text-center text-slate-500 dark:text-slate-400">
                    No matching transactions found.
                  </td>
                </tr>
              ) : (
                rows.map((t) => (
                  <tr
                    key={t.transactionId}
                    onClick={() => onOpenReceipt(t)}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer transition-colors"
                  >
                    <td className="px-4 py-3 font-mono font-semibold text-[#0a1f3c] dark:text-white whitespace-nowrap">
                      {t.transactionId}
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {t.orderId}
                    </td>
                    <td className="px-4 py-3 tabular-nums text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {formatDateTime(t.timestamp)}
                    </td>
                    <td className="px-4 py-3 font-mono whitespace-nowrap">{t.stationId}</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">{t.requestedLitres.toFixed(2)}</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">{t.actualLitres.toFixed(2)}</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">{t.differenceLitres.toFixed(2)}</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums font-semibold">
                      {t.accuracyPercent.toFixed(1)}%
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">{formatInr(t.amountInr)}</td>
                    <td className="px-4 py-3"><PaymentStatusText status={t.paymentStatus} /></td>
                    <td className="px-4 py-3"><DispensingStatusText status={t.dispensingStatus} /></td>
                    <td className="px-4 py-3"><AssuranceText status={t.assuranceStatus} /></td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
