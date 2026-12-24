import { Printer, X, Droplets, CheckCircle2, AlertTriangle, ShieldAlert } from 'lucide-react';
import type { TransactionRecord } from '../types/sws';
import { formatDateTime, formatInr, formatLitres } from '../utils/waterLogic';
import { AssuranceText, DispensingStatusText, PaymentStatusText } from './StatusText';

interface TransactionDetailModalProps {
  transaction: TransactionRecord | null;
  onClose: () => void;
}

export function TransactionDetailModal({ transaction, onClose }: TransactionDetailModalProps) {
  if (!transaction) return null;

  const isAccurate = transaction.assuranceStatus === 'Accurate';
  const isMinor = transaction.assuranceStatus === 'Minor Mismatch';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="receipt-modal-title"
    >
      <div className="w-full max-w-xl rounded-xl bg-white dark:bg-[#0d1a2d] border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <Droplets className="w-5 h-5 text-sky-600 dark:text-sky-400" />
            <div>
              <h2 id="receipt-modal-title" className="text-base font-semibold text-slate-900 dark:text-white">
                Digital Transaction Receipt
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                {transaction.transactionId}
                {transaction.isDemoData ? ' · Demonstration data' : ''}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 no-print">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Print
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close receipt"
              className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-6 overflow-y-auto space-y-5">
          {/* Dispense Assurance summary band */}
          <div
            className={`rounded-lg p-4 border ${
              isAccurate
                ? 'bg-emerald-50/70 border-emerald-200 dark:bg-emerald-950/30 dark:border-emerald-900'
                : isMinor
                ? 'bg-amber-50/70 border-amber-200 dark:bg-amber-950/30 dark:border-amber-900'
                : 'bg-red-50/70 border-red-200 dark:bg-red-950/30 dark:border-red-900'
            }`}
          >
            <div className="flex items-start gap-3">
              {isAccurate ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              ) : isMinor ? (
                <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              ) : (
                <ShieldAlert className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
              )}
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    Dispense Assurance Verification
                  </p>
                  <AssuranceText status={transaction.assuranceStatus} />
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                  {transaction.notes || `Measured ${formatLitres(transaction.actualLitres)} against ${formatLitres(transaction.requestedLitres)} requested.`}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4 pt-3 border-t border-black/5 dark:border-white/10 font-mono tabular-nums">
              <div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Requested</div>
                <div className="text-sm font-semibold text-slate-900 dark:text-white">
                  {formatLitres(transaction.requestedLitres)}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Actual</div>
                <div className="text-sm font-semibold text-slate-900 dark:text-white">
                  {formatLitres(transaction.actualLitres)}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Difference</div>
                <div className="text-sm font-semibold text-slate-900 dark:text-white">
                  {formatLitres(transaction.differenceLitres)}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Accuracy</div>
                <div className="text-sm font-semibold text-slate-900 dark:text-white">
                  {transaction.accuracyPercent.toFixed(1)}%
                </div>
              </div>
            </div>
          </div>

          {/* Key-value details */}
          <dl className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
            {[
              ['Order ID', <span className="font-mono tabular-nums">{transaction.orderId}</span>],
              ['Date & Time', <span className="tabular-nums">{formatDateTime(transaction.timestamp)}</span>],
              ['Station', `${transaction.stationName} (${transaction.stationId})`],
              ['Amount Paid', <span className="font-mono tabular-nums font-semibold">{formatInr(transaction.amountInr)}</span>],
              ['Payment Reference', <span className="font-mono tabular-nums">{transaction.paymentReference}</span>],
              ['Payment Status', <PaymentStatusText status={transaction.paymentStatus} />],
              ['Dispensing Status', <DispensingStatusText status={transaction.dispensingStatus} />],
              ['Duration', <span className="font-mono tabular-nums">{transaction.durationSeconds.toFixed(1)} s</span>],
            ].map(([label, value]) => (
              <div key={String(label)} className="flex items-center justify-between py-2.5 gap-4">
                <dt className="text-slate-500 dark:text-slate-400">{label}</dt>
                <dd className="text-slate-900 dark:text-slate-100 text-right">{value}</dd>
              </div>
            ))}
          </dl>

          <p className="text-[11px] text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-100 dark:border-slate-800">
            Simulated payment & IoT measurement demonstration receipt. Real UPI transactions are not processed by this prototype.
          </p>
        </div>
      </div>
    </div>
  );
}
