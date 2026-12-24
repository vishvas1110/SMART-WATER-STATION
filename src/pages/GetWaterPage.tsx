import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Droplets,
  Lock,
  OctagonAlert,
  QrCode,
  Receipt,
  RotateCcw,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { WaterTankVisual } from '../components/WaterTankVisual';
import { AssuranceText, PaymentStatusText, StationStatusText } from '../components/StatusText';
import type {
  DeviceHardwareStatus,
  DispensingSession,
  PaymentRecord,
  QuantityOptionMl,
  Station,
  SystemSettings,
  TransactionRecord,
} from '../types/sws';
import { QUANTITY_OPTIONS, formatInr, formatLitres } from '../utils/waterLogic';
import { api } from '../services/api';

type FlowStep = 'select' | 'confirm' | 'payment' | 'dispense' | 'receipt';

interface GetWaterPageProps {
  stations: Station[];
  selectedStationId: string;
  onSelectStation: (stationId: string) => void;
  device?: DeviceHardwareStatus;
  settings: SystemSettings;
  activeSession?: DispensingSession | null;
  onRefresh: () => Promise<void>;
  onOpenReceipt: (tx: TransactionRecord) => void;
  transactions: TransactionRecord[];
}

export function GetWaterPage({
  stations,
  selectedStationId,
  onSelectStation,
  device,
  settings,
  activeSession,
  onRefresh,
  onOpenReceipt,
  transactions,
}: GetWaterPageProps) {
  const [step, setStep] = useState<FlowStep>('select');
  const [selectedMl, setSelectedMl] = useState<QuantityOptionMl | null>(1000);
  const [paymentMethod, setPaymentMethod] = useState<'UPI Demo (QR)' | 'UPI Demo (ID)'>('UPI Demo (QR)');
  const [payment, setPayment] = useState<PaymentRecord | null>(null);
  const [session, setSession] = useState<DispensingSession | null>(activeSession ?? null);
  const [simulateMismatch, setSimulateMismatch] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const station = stations.find((s) => s.stationId === selectedStationId) ?? stations[0];
  const criticalFaults = device?.activeFaults.length ?? 0;
  const stationAvailable = Boolean(
    station && station.active && station.status !== 'offline' && station.status !== 'maintenance' && !device?.emergencyStopLatched && criticalFaults === 0
  );

  // Sync live session from server while dispensing
  useEffect(() => {
    if (activeSession && activeSession.stationId === selectedStationId && activeSession.status === 'Dispensing') {
      setSession(activeSession);
      if (step !== 'dispense') setStep('dispense');
    }
  }, [activeSession, selectedStationId, step]);

  useEffect(() => {
    if (!session || session.status !== 'Dispensing') return;
    const timer = setInterval(async () => {
      try {
        const live = await api.getActiveSession(selectedStationId);
        if (live) {
          setSession(live);
          if (live.status !== 'Dispensing') {
            await onRefresh();
            if (live.status === 'Completed' || live.status === 'Interrupted' || live.status === 'EmergencyStopped') {
              setStep('receipt');
            }
          }
        }
      } catch {
        // transient poll error ignored
      }
    }, 300);
    return () => clearInterval(timer);
  }, [session?.status, selectedStationId, onRefresh]);

  const currentPrice = selectedMl ? settings.pricingInr[selectedMl] : 0;

  const handleInitiatePayment = async () => {
    if (!station || !selectedMl) return;
    setErrorMsg(null);
    setBusy(true);
    try {
      const p = await api.initiatePayment({
        stationId: station.stationId,
        quantityMl: selectedMl,
        method: paymentMethod,
      });
      setPayment(p);
      setStep('payment');
      await onRefresh();
    } catch (err) {
      setErrorMsg((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyPayment = async (outcome: 'success' | 'failed') => {
    if (!payment) return;
    setErrorMsg(null);
    setBusy(true);
    try {
      const res = await api.verifyPayment(
        payment.paymentId,
        outcome,
        outcome === 'failed' ? 'Simulated UPI payment declined by user test control.' : undefined
      );
      setPayment(res.payment);
      await onRefresh();
      if (outcome === 'success') {
        setStep('dispense');
      } else {
        setErrorMsg('Payment verification failed. Dispensing authorization is strictly locked.');
      }
    } catch (err) {
      setErrorMsg((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const handleCancelPayment = async () => {
    if (!payment) return;
    setBusy(true);
    try {
      const updated = await api.cancelPayment(payment.paymentId);
      setPayment(updated);
      await onRefresh();
    } catch (err) {
      setErrorMsg((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const handleStartDispensing = async () => {
    if (!station || !payment) {
      setErrorMsg('Verified payment is required before starting automated dispensing.');
      return;
    }
    if (payment.status !== 'Successful') {
      setErrorMsg(`Cannot dispense while payment status is "${payment.status}".`);
      return;
    }
    setErrorMsg(null);
    setBusy(true);
    try {
      const mismatchLitres =
        simulateMismatch && selectedMl
          ? Number(((selectedMl / 1000) * 0.1).toFixed(2)) // 10% shortfall -> 90% accuracy (matches 2.00L -> 1.80L example!)
          : 0;
      const ses = await api.startDispensing({
        stationId: station.stationId,
        paymentId: payment.paymentId,
        simulatedMismatchLitres: mismatchLitres,
      });
      setSession(ses);
      await onRefresh();
    } catch (err) {
      setErrorMsg((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const handleStopDispensing = async () => {
    if (!station) return;
    setBusy(true);
    try {
      const ses = await api.stopDispensing(station.stationId);
      setSession(ses);
      await onRefresh();
      setStep('receipt');
    } catch (err) {
      setErrorMsg((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const handleEmergencyStop = async () => {
    if (!station) return;
    setBusy(true);
    try {
      const res = await api.emergencyStop(station.stationId, 'Emergency Stop activated during Get Water workflow.');
      if (res.session) setSession(res.session);
      await onRefresh();
      if (res.session) setStep('receipt');
    } catch (err) {
      setErrorMsg((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const handleNewOrder = () => {
    setPayment(null);
    setSession(null);
    setErrorMsg(null);
    setStep('select');
  };

  const completedTx = session?.transactionId
    ? transactions.find((t) => t.transactionId === session.transactionId)
    : undefined;

  const steps: Array<{ id: FlowStep; label: string }> = [
    { id: 'select', label: '1. Select' },
    { id: 'confirm', label: '2. Confirm' },
    { id: 'payment', label: '3. Pay' },
    { id: 'dispense', label: '4. Dispense' },
    { id: 'receipt', label: '5. Receipt' },
  ];

  return (
    <div className="space-y-6">
      {/* Progress stepper */}
      <div className="bg-white dark:bg-[#0d1a2d] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 flex-wrap">
            {steps.map((st, idx) => {
              const currentIdx = steps.findIndex((x) => x.id === step);
              const done = idx < currentIdx;
              const active = idx === currentIdx;
              return (
                <div key={st.id} className="flex items-center gap-2">
                  <span
                    className={`text-xs font-semibold whitespace-nowrap ${
                      active
                        ? 'text-[#1d4ed8] dark:text-sky-400'
                        : done
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-slate-400 dark:text-slate-500'
                    }`}
                  >
                    {st.label}
                  </span>
                  {idx < steps.length - 1 && <span className="text-slate-300 dark:text-slate-700">/</span>}
                </div>
              );
            })}
          </div>
          {station && (
            <div className="flex items-center gap-3 text-xs text-slate-600 dark:text-slate-300">
              <span className="font-medium">{station.name} ({station.stationId})</span>
              <StationStatusText status={station.status} />
            </div>
          )}
        </div>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 p-4 flex items-start gap-3 text-sm text-red-800 dark:text-red-300"
        >
          <XCircle className="w-5 h-5 shrink-0 mt-0.5" />
          <p>{errorMsg}</p>
        </div>
      )}

      {!stationAvailable && (
        <div className="rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 p-4 flex items-start gap-3 text-sm text-amber-900 dark:text-amber-200">
          <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">Station dispensing is currently locked for safety.</p>
            <p className="text-xs mt-1">
              {device?.emergencyStopLatched
                ? 'Emergency Stop is latched. Clear any unresolved critical faults and perform a Safe Reset in Smart Dispensing or Fault & Alert Centre.'
                : 'Station is offline, in maintenance, or has unresolved critical fault(s). Resolve them before starting a new dispensing cycle.'}
            </p>
          </div>
        </div>
      )}

      {/* Main split layout */}
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-6">
          {/* STEP 1: SELECT QUANTITY */}
          {step === 'select' && (
            <section className="bg-white dark:bg-[#0d1a2d] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-xl font-bold text-[#0a1f3c] dark:text-white">Select Water Quantity</h2>
                  <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                    Choose a preset dispensing volume. Pricing is configured by the station administrator.
                  </p>
                </div>
                <select
                  value={selectedStationId}
                  onChange={(e) => onSelectStation(e.target.value)}
                  aria-label="Choose dispensing station"
                  className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                >
                  {stations.map((s) => (
                    <option key={s.stationId} value={s.stationId}>
                      {s.name} — {s.location}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                {QUANTITY_OPTIONS.map((opt) => {
                  const selected = selectedMl === opt.ml;
                  const price = settings.pricingInr[opt.ml];
                  return (
                    <button
                      key={opt.ml}
                      type="button"
                      onClick={() => setSelectedMl(opt.ml)}
                      className={`text-left rounded-xl p-5 border-2 transition-all cursor-pointer ${
                        selected
                          ? 'border-[#1d4ed8] bg-sky-50/70 dark:border-sky-400 dark:bg-sky-950/35'
                          : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-white dark:bg-[#0a1628]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div
                            className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                              selected
                                ? 'bg-[#1d4ed8] text-white dark:bg-sky-400 dark:text-slate-950'
                                : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                            }`}
                          >
                            <Droplets className="w-5 h-5" />
                          </div>
                          <div>
                            <p className="text-xl font-bold text-[#0a1f3c] dark:text-white tabular-nums">
                              {opt.label}
                            </p>
                            <p className="text-xs text-slate-500 dark:text-slate-400">{opt.subtitle}</p>
                          </div>
                        </div>
                        <span className="font-mono tabular-nums text-lg font-bold text-[#0a1f3c] dark:text-white">
                          {formatInr(price)}
                        </span>
                      </div>
                      <div className="mt-4 pt-3 border-t border-slate-200/70 dark:border-slate-800 flex items-center justify-between text-xs">
                        <span className="text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                          Target {opt.shortLabel}
                        </span>
                        <span
                          className={
                            stationAvailable
                              ? 'text-emerald-700 dark:text-emerald-400 font-medium'
                              : 'text-amber-700 dark:text-amber-400 font-medium'
                          }
                        >
                          {stationAvailable ? 'Available' : 'Station locked'}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center justify-between gap-4 pt-2 border-t border-slate-200 dark:border-slate-800">
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  Selected:{' '}
                  <strong className="text-[#0a1f3c] dark:text-white font-mono tabular-nums">
                    {selectedMl ? `${(selectedMl / 1000).toFixed(2)} L · ${formatInr(currentPrice)}` : 'None'}
                  </strong>
                </p>
                <button
                  type="button"
                  disabled={!selectedMl}
                  onClick={() => setStep('confirm')}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-lg bg-[#1d4ed8] hover:bg-[#1e40af] dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400 text-white disabled:opacity-40 cursor-pointer whitespace-nowrap"
                >
                  Continue to Confirmation
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </section>
          )}

          {/* STEP 2: CONFIRM ORDER */}
          {step === 'confirm' && selectedMl && station && (
            <section className="bg-white dark:bg-[#0d1a2d] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-6">
              <div>
                <h2 className="text-xl font-bold text-[#0a1f3c] dark:text-white">Confirm Water Order</h2>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                  Review your station, target quantity, and simulated payment method before proceeding.
                </p>
              </div>

              <dl className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                <div className="flex justify-between py-3">
                  <dt className="text-slate-500 dark:text-slate-400">Station</dt>
                  <dd className="font-semibold text-slate-900 dark:text-white">
                    {station.name} ({station.stationId})
                  </dd>
                </div>
                <div className="flex justify-between py-3">
                  <dt className="text-slate-500 dark:text-slate-400">Location</dt>
                  <dd className="text-slate-900 dark:text-white">{station.location}</dd>
                </div>
                <div className="flex justify-between py-3">
                  <dt className="text-slate-500 dark:text-slate-400">Target Quantity</dt>
                  <dd className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                    {formatLitres(selectedMl / 1000)}
                  </dd>
                </div>
                <div className="flex justify-between py-3">
                  <dt className="text-slate-500 dark:text-slate-400">Total Amount</dt>
                  <dd className="font-mono tabular-nums text-lg font-bold text-[#1d4ed8] dark:text-sky-400">
                    {formatInr(currentPrice)}
                  </dd>
                </div>
                <div className="flex justify-between py-3 items-center gap-4">
                  <dt className="text-slate-500 dark:text-slate-400">Payment Mode (Demo)</dt>
                  <dd className="flex gap-2">
                    {(['UPI Demo (QR)', 'UPI Demo (ID)'] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setPaymentMethod(m)}
                        className={`px-3 py-1.5 text-xs font-medium rounded-lg border cursor-pointer ${
                          paymentMethod === m
                            ? 'border-[#1d4ed8] bg-sky-50 text-[#1d4ed8] dark:border-sky-400 dark:bg-sky-950/40 dark:text-sky-300'
                            : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {m}
                      </button>
                    ))}
                  </dd>
                </div>
              </dl>

              <div className="rounded-lg bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 p-4 text-xs text-slate-600 dark:text-slate-300">
                This prototype uses <strong>simulated UPI payment verification</strong>. No real banking transaction is processed. Dispensing remains locked until the backend verifies the simulated payment as Successful.
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setStep('select')}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-200 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Back
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleInitiatePayment}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-lg bg-[#1d4ed8] hover:bg-[#1e40af] dark:bg-sky-500 dark:text-slate-950 text-white cursor-pointer"
                >
                  {busy ? 'Creating Order...' : 'Proceed to Digital Payment'}
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </section>
          )}

          {/* STEP 3: SIMULATED PAYMENT */}
          {step === 'payment' && payment && (
            <section className="bg-white dark:bg-[#0d1a2d] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-6">
              <div className="flex items-start justify-between gap-4 flex-wrap">
                <div>
                  <h2 className="text-xl font-bold text-[#0a1f3c] dark:text-white">Simulated UPI Payment</h2>
                  <p className="text-xs text-amber-700 dark:text-amber-400 mt-1 font-medium">
                    Demonstration only — real UPI payments are not processed.
                  </p>
                </div>
                <PaymentStatusText status={payment.status} />
              </div>

              <div className="grid sm:grid-cols-2 gap-6 items-center">
                {/* Clean geometric QR demonstration */}
                <div className="flex flex-col items-center justify-center p-6 rounded-xl bg-white border border-slate-200 text-slate-900">
                  <svg viewBox="0 0 120 120" className="w-40 h-40" role="img" aria-label="Simulated UPI QR code">
                    <rect width="120" height="120" fill="#ffffff" />
                    <rect x="6" y="6" width="32" height="32" rx="3" fill="none" stroke="#0a1f3c" strokeWidth="5" />
                    <rect x="15" y="15" width="14" height="14" fill="#0a1f3c" />
                    <rect x="82" y="6" width="32" height="32" rx="3" fill="none" stroke="#0a1f3c" strokeWidth="5" />
                    <rect x="91" y="15" width="14" height="14" fill="#0a1f3c" />
                    <rect x="6" y="82" width="32" height="32" rx="3" fill="none" stroke="#0a1f3c" strokeWidth="5" />
                    <rect x="15" y="91" width="14" height="14" fill="#0a1f3c" />
                    {/* deterministic demo grid */}
                    {[
                      [46, 10], [56, 10], [66, 10], [46, 22], [62, 22], [50, 34], [68, 34],
                      [10, 48], [24, 48], [38, 48], [52, 48], [66, 48], [80, 48], [94, 48],
                      [18, 60], [34, 60], [46, 60], [72, 60], [88, 60], [102, 60],
                      [46, 74], [58, 74], [74, 74], [90, 74], [102, 74],
                      [46, 88], [64, 88], [82, 88], [98, 88],
                      [52, 102], [68, 102], [86, 102], [102, 102],
                    ].map(([x, y], i) => (
                      <rect key={i} x={x} y={y} width="8" height="8" rx="1" fill={i % 5 === 0 ? '#0284c7' : '#0a1f3c'} />
                    ))}
                  </svg>
                  <p className="text-xs font-mono font-semibold text-slate-700 mt-3 flex items-center gap-1.5">
                    <QrCode className="w-3.5 h-3.5" />
                    smartwater.demo@upi
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5">Demo QR Pattern (Non-payable)</p>
                </div>

                <dl className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                  <div className="py-2.5 flex justify-between gap-2">
                    <dt className="text-slate-500 dark:text-slate-400">Amount</dt>
                    <dd className="font-mono tabular-nums font-bold text-lg text-[#0a1f3c] dark:text-white">
                      {formatInr(payment.amountInr)}
                    </dd>
                  </div>
                  <div className="py-2.5 flex justify-between gap-2">
                    <dt className="text-slate-500 dark:text-slate-400">Order ID</dt>
                    <dd className="font-mono tabular-nums text-xs">{payment.orderId}</dd>
                  </div>
                  <div className="py-2.5 flex justify-between gap-2">
                    <dt className="text-slate-500 dark:text-slate-400">Reference</dt>
                    <dd className="font-mono tabular-nums text-xs">{payment.reference}</dd>
                  </div>
                  <div className="py-2.5 flex justify-between gap-2">
                    <dt className="text-slate-500 dark:text-slate-400">Method</dt>
                    <dd className="text-xs">{payment.method}</dd>
                  </div>
                  <div className="py-2.5 flex justify-between gap-2">
                    <dt className="text-slate-500 dark:text-slate-400">Quantity</dt>
                    <dd className="font-mono tabular-nums text-xs">{formatLitres(payment.quantityMl / 1000)}</dd>
                  </div>
                </dl>
              </div>

              {/* Explicit evaluation controls */}
              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
                <p className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                  Evaluation Test Controls (Backend verifies state before authorizing valve)
                </p>
                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    disabled={busy || payment.status !== 'Pending'}
                    onClick={() => handleVerifyPayment('success')}
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-40 cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    Simulate Successful Payment
                  </button>
                  <button
                    type="button"
                    disabled={busy || payment.status !== 'Pending'}
                    onClick={() => handleVerifyPayment('failed')}
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-lg bg-red-600 hover:bg-red-700 text-white disabled:opacity-40 cursor-pointer"
                  >
                    <XCircle className="w-4 h-4" />
                    Simulate Failed Payment
                  </button>
                  <button
                    type="button"
                    disabled={busy || payment.status !== 'Pending'}
                    onClick={handleCancelPayment}
                    className="px-4 py-2.5 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
                  >
                    Cancel Payment
                  </button>
                </div>

                {(payment.status === 'Failed' || payment.status === 'Cancelled') && (
                  <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700 dark:text-red-400">
                      <Lock className="w-3.5 h-3.5" />
                      Dispensing blocked because payment is {payment.status}.
                    </span>
                    <button
                      type="button"
                      onClick={handleNewOrder}
                      className="text-xs font-semibold text-[#1d4ed8] dark:text-sky-400 hover:underline cursor-pointer"
                    >
                      Start a new order
                    </button>
                  </div>
                )}
              </div>
            </section>
          )}

          {/* STEP 4: AUTOMATED DISPENSING */}
          {step === 'dispense' && (
            <section className="space-y-4">
              <WaterTankVisual
                requestedLitres={session?.requestedLitres ?? (payment ? payment.quantityMl / 1000 : (selectedMl ?? 1000) / 1000)}
                actualLitres={session?.actualLitres ?? 0}
                flowRateLpm={session?.flowRateLpm ?? 0}
                valveState={session?.valveState ?? 'closed'}
                isDispensing={session?.status === 'Dispensing'}
                sensorHealthy={device?.flowSensor.health === 'healthy'}
                statusLabel={
                  session?.status === 'Dispensing'
                    ? 'Automated dispensing in progress — auto shutoff armed'
                    : payment?.status === 'Successful'
                    ? 'Payment verified — ready to open solenoid valve'
                    : 'Waiting for verified payment authorization'
                }
              />

              <div className="bg-white dark:bg-[#0d1a2d] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
                {!session || session.status !== 'Dispensing' ? (
                  <label className="flex items-center gap-2.5 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={simulateMismatch}
                      onChange={(e) => setSimulateMismatch(e.target.checked)}
                      className="rounded border-slate-300 text-amber-600 focus:ring-amber-500"
                    />
                    Simulate 10% flow sensor shortfall to demonstrate Dispense Assurance warning (e.g., 2.00 L → 1.80 L, 90% accuracy)
                  </label>
                ) : null}

                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    disabled={
                      busy ||
                      !payment ||
                      payment.status !== 'Successful' ||
                      Boolean(session && session.status === 'Dispensing') ||
                      !stationAvailable
                    }
                    onClick={handleStartDispensing}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-lg bg-[#1d4ed8] hover:bg-[#1e40af] dark:bg-sky-500 dark:text-slate-950 text-white disabled:opacity-40 cursor-pointer"
                  >
                    <Droplets className="w-4 h-4" />
                    Start Dispensing
                  </button>
                  <button
                    type="button"
                    disabled={busy || !session || session.status !== 'Dispensing'}
                    onClick={handleStopDispensing}
                    className="px-4 py-2.5 text-sm font-semibold rounded-lg border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
                  >
                    Stop Dispensing
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleEmergencyStop}
                    className="ml-auto inline-flex items-center gap-2 px-4 py-2.5 text-sm font-bold rounded-lg bg-red-600 hover:bg-red-700 text-white cursor-pointer"
                  >
                    <OctagonAlert className="w-4 h-4" />
                    Emergency Stop
                  </button>
                </div>
              </div>
            </section>
          )}

          {/* STEP 5: RECEIPT & DISPENSE ASSURANCE */}
          {step === 'receipt' && session && (
            <section className="bg-white dark:bg-[#0d1a2d] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
              <div className="flex items-start justify-between gap-4 flex-wrap">
                <div className="flex items-center gap-3">
                  <ShieldCheck
                    className={`w-7 h-7 ${
                      session.assurance?.status === 'Accurate'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : session.assurance?.status === 'Minor Mismatch'
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-red-600 dark:text-red-400'
                    }`}
                  />
                  <div>
                    <h2 className="text-xl font-bold text-[#0a1f3c] dark:text-white">
                      {session.status === 'EmergencyStopped'
                        ? 'Session Halted — Emergency Stop'
                        : session.status === 'Interrupted'
                        ? 'Session Interrupted'
                        : 'Dispensing Complete'}
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                      Transaction: {session.transactionId ?? 'Recording...'} · Valve closed safely
                    </p>
                  </div>
                </div>
                {session.assurance && <AssuranceText status={session.assurance.status} />}
              </div>

              {session.assurance && (
                <div
                  className={`rounded-xl p-5 border ${
                    session.assurance.status === 'Accurate'
                      ? 'bg-emerald-50/70 border-emerald-200 dark:bg-emerald-950/30 dark:border-emerald-900'
                      : session.assurance.status === 'Minor Mismatch'
                      ? 'bg-amber-50/70 border-amber-200 dark:bg-amber-950/30 dark:border-amber-900'
                      : 'bg-red-50/70 border-red-200 dark:bg-red-950/30 dark:border-red-900'
                  }`}
                >
                  <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Dispense Assurance Result — Exact Flow Sensor Measurement Retained
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-3 font-mono tabular-nums">
                    <div>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">Requested</span>
                      <p className="text-lg font-bold text-slate-900 dark:text-white">
                        {formatLitres(session.assurance.requestedLitres)}
                      </p>
                    </div>
                    <div>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">Actual Measured</span>
                      <p className="text-lg font-bold text-slate-900 dark:text-white">
                        {formatLitres(session.assurance.actualLitres)}
                      </p>
                    </div>
                    <div>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">Difference</span>
                      <p className="text-lg font-bold text-slate-900 dark:text-white">
                        {formatLitres(session.assurance.differenceLitres)}
                      </p>
                    </div>
                    <div>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">Accuracy</span>
                      <p className="text-lg font-bold text-slate-900 dark:text-white">
                        {session.assurance.accuracyPercent.toFixed(1)}%
                      </p>
                    </div>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-3">{session.assurance.summary}</p>
                </div>
              )}

              <div className="flex flex-wrap gap-3">
                {completedTx && (
                  <button
                    type="button"
                    onClick={() => onOpenReceipt(completedTx)}
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-lg bg-[#0a1f3c] text-white dark:bg-sky-500 dark:text-slate-950 hover:opacity-90 cursor-pointer"
                  >
                    <Receipt className="w-4 h-4" />
                    View Printable Receipt
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleNewOrder}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  Get More Water
                </button>
              </div>
            </section>
          )}
        </div>

        {/* Right live order summary panel */}
        <aside className="lg:col-span-4 bg-white dark:bg-[#0d1a2d] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <h3 className="text-sm font-bold text-[#0a1f3c] dark:text-white">Live Order Summary</h3>
          <dl className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
            <div className="py-2.5 flex justify-between gap-2">
              <dt className="text-slate-500 dark:text-slate-400">Selected Station</dt>
              <dd className="font-semibold text-slate-900 dark:text-white text-right">{station?.stationId}</dd>
            </div>
            <div className="py-2.5 flex justify-between gap-2">
              <dt className="text-slate-500 dark:text-slate-400">Selected Quantity</dt>
              <dd className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                {selectedMl ? formatLitres(selectedMl / 1000) : '—'}
              </dd>
            </div>
            <div className="py-2.5 flex justify-between gap-2">
              <dt className="text-slate-500 dark:text-slate-400">Price</dt>
              <dd className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                {selectedMl ? formatInr(currentPrice) : '—'}
              </dd>
            </div>
            <div className="py-2.5 flex justify-between gap-2">
              <dt className="text-slate-500 dark:text-slate-400">Payment Status</dt>
              <dd>{payment ? <PaymentStatusText status={payment.status} /> : <span className="text-slate-400">Not initiated</span>}</dd>
            </div>
            <div className="py-2.5 flex justify-between gap-2">
              <dt className="text-slate-500 dark:text-slate-400">Dispensing Status</dt>
              <dd className="font-semibold text-slate-900 dark:text-white">{session?.status ?? 'Idle'}</dd>
            </div>
            <div className="py-2.5 flex justify-between gap-2">
              <dt className="text-slate-500 dark:text-slate-400">Measured Quantity</dt>
              <dd className="font-mono tabular-nums font-semibold text-sky-700 dark:text-cyan-400">
                {formatLitres(session?.actualLitres ?? 0)}
              </dd>
            </div>
            <div className="py-2.5 flex justify-between gap-2">
              <dt className="text-slate-500 dark:text-slate-400">Valve Interlock</dt>
              <dd className="font-mono text-slate-900 dark:text-white">
                {device?.solenoidValve.state === 'open' ? 'Open' : 'Closed (Safe)'}
              </dd>
            </div>
          </dl>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-100 dark:border-slate-800">
            Simulated ESP32 &amp; Hall-effect flow telemetry. Tolerance limit: ±{settings.deviceConfig.tolerancePercent}% accurate.
          </p>
        </aside>
      </div>
    </div>
  );
}
