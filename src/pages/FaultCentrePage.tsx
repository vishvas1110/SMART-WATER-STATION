import { useState } from 'react';
import { AlertTriangle, Check, OctagonAlert, RotateCcw, ShieldCheck } from 'lucide-react';
import { ResolutionText, SeverityText } from '../components/StatusText';
import type { AlertRecord, FaultType } from '../types/sws';
import { formatDateTime } from '../utils/waterLogic';
import { api, type FaultMeta } from '../services/api';

interface FaultCentrePageProps {
  stationId: string;
  alerts: AlertRecord[];
  faultCatalog: Record<FaultType, FaultMeta>;
  onRefresh: () => Promise<void>;
}

const FAULT_ORDER: FaultType[] = [
  'FLOW_SENSOR_DISCONNECTED',
  'NETWORK_INTERRUPTION',
  'VALVE_MALFUNCTION',
  'ESP32_OFFLINE',
  'PAYMENT_FAILURE',
  'QUANTITY_MISMATCH',
  'EMERGENCY_STOP',
  'SENSOR_READING_ERROR',
  'DISPENSING_TIMEOUT',
  'STATION_UNAVAILABLE',
];

export function FaultCentrePage({ stationId, alerts, faultCatalog, onRefresh }: FaultCentrePageProps) {
  const [selectedFault, setSelectedFault] = useState<FaultType>('FLOW_SENSOR_DISCONNECTED');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'acknowledged' | 'resolved'>('all');
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const visibleAlerts = statusFilter === 'all' ? alerts : alerts.filter((a) => a.status === statusFilter);

  const handleSimulate = async () => {
    setBusy(true);
    setMsg(null);
    try {
      const alert = await api.simulateFault(stationId, selectedFault);
      await onRefresh();
      setMsg(`Simulated "${alert.title}" on ${stationId}. Critical faults block new dispensing until resolved.`);
    } catch (err) {
      setMsg((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const handleEmergencyStop = async () => {
    setBusy(true);
    try {
      await api.emergencyStop(stationId, 'Emergency Stop triggered from Fault & Alert Centre.');
      await onRefresh();
      setMsg('Emergency Stop latched immediately. Solenoid valve closed.');
    } finally {
      setBusy(false);
    }
  };

  const handleSafeReset = async () => {
    setBusy(true);
    setMsg(null);
    try {
      await api.safeReset(stationId);
      await onRefresh();
      setMsg('Safe reset completed. Station ready.');
    } catch (err) {
      setMsg((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const handleAck = async (alertId: string) => {
    await api.acknowledgeAlert(alertId);
    await onRefresh();
  };

  const handleResolve = async (alertId: string) => {
    await api.resolveAlert(alertId);
    await onRefresh();
  };

  return (
    <div className="space-y-6">
      {/* Simulator control bar */}
      <div className="bg-white dark:bg-[#0d1a2d] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-[#0a1f3c] dark:text-white">Fault Injection &amp; Safety Centre</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Simulate any of the 10 hardware/software faults on <strong>{stationId}</strong>. Critical faults immediately block dispensing operations.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={handleSafeReset}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Safe Reset
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={handleEmergencyStop}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-lg bg-red-600 hover:bg-red-700 text-white cursor-pointer"
            >
              <OctagonAlert className="w-3.5 h-3.5" />
              Emergency Stop
            </button>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
          <select
            value={selectedFault}
            onChange={(e) => setSelectedFault(e.target.value as FaultType)}
            aria-label="Select fault type to simulate"
            className="flex-1 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
          >
            {FAULT_ORDER.map((ft) => (
              <option key={ft} value={ft}>
                {faultCatalog[ft]?.title ?? ft} ({faultCatalog[ft]?.severity ?? 'warning'})
              </option>
            ))}
          </select>
          <button
            type="button"
            disabled={busy}
            onClick={handleSimulate}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-amber-600 hover:bg-amber-700 text-white cursor-pointer whitespace-nowrap"
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            Simulate Fault
          </button>
        </div>

        {msg && (
          <p className="text-xs font-medium text-sky-800 dark:text-sky-300 bg-sky-50 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-900 rounded-lg px-3 py-2">
            {msg}
          </p>
        )}
      </div>

      {/* Alert history table */}
      <div className="bg-white dark:bg-[#0d1a2d] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-bold text-[#0a1f3c] dark:text-white">Alert History ({visibleAlerts.length})</h3>
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
            {(['all', 'active', 'acknowledged', 'resolved'] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setStatusFilter(s)}
                className={`px-3 py-1 text-xs font-medium rounded-md capitalize cursor-pointer ${
                  statusFilter === s
                    ? 'bg-white dark:bg-[#0d1a2d] text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {s}
              </button>
            ))}
          </div>
        </div>

        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {visibleAlerts.length === 0 ? (
            <p className="p-8 text-center text-xs text-slate-500">No alerts match the selected filter.</p>
          ) : (
            visibleAlerts.map((a) => (
              <div key={a.alertId} className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-1 max-w-3xl">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span className="font-mono text-xs text-slate-500">{a.alertId}</span>
                    <SeverityText severity={a.severity} />
                    <ResolutionText status={a.status} />
                    <span className="text-xs text-slate-500 tabular-nums">{formatDateTime(a.createdAt)}</span>
                  </div>
                  <h4 className="text-sm font-bold text-[#0a1f3c] dark:text-white">{a.title}</h4>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    <strong>{a.component}</strong> · {a.stationId} — {a.description}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Recommended action: {a.recommendedAction}
                  </p>
                </div>
                {a.status !== 'resolved' && (
                  <div className="flex items-center gap-2 shrink-0">
                    {a.status === 'active' && (
                      <button
                        type="button"
                        onClick={() => handleAck(a.alertId)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                        Acknowledge
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleResolve(a.alertId)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />
                      Resolve
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
