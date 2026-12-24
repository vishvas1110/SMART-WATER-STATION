import { useEffect, useState } from 'react';
import { OctagonAlert, RotateCcw, ShieldCheck, Square } from 'lucide-react';
import { WaterTankVisual } from '../components/WaterTankVisual';
import { StationStatusText } from '../components/StatusText';
import type { AppPageId, DeviceHardwareStatus, DispensingSession, Station } from '../types/sws';
import { api } from '../services/api';

interface SmartDispensingPageProps {
  station?: Station;
  device?: DeviceHardwareStatus;
  activeSession?: DispensingSession | null;
  onRefresh: () => Promise<void>;
  onNavigate: (page: AppPageId) => void;
}

export function SmartDispensingPage({
  station,
  device,
  activeSession,
  onRefresh,
  onNavigate,
}: SmartDispensingPageProps) {
  const [session, setSession] = useState<DispensingSession | null>(activeSession ?? null);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setSession(activeSession ?? null);
  }, [activeSession]);

  useEffect(() => {
    if (!station) return;
    if (session?.status !== 'Dispensing') return;
    const t = setInterval(async () => {
      try {
        const s = await api.getActiveSession(station.stationId);
        setSession(s);
        if (s && s.status !== 'Dispensing') {
          await onRefresh();
        }
      } catch {
        // ignore transient poll
      }
    }, 300);
    return () => clearInterval(t);
  }, [session?.status, station, onRefresh]);

  if (!station || !device) {
    return (
      <div className="rounded-xl bg-white dark:bg-[#0d1a2d] border border-slate-200 dark:border-slate-800 p-8 text-center text-sm text-slate-500">
        No station selected.
      </div>
    );
  }

  const handleStop = async () => {
    setBusy(true);
    setMsg(null);
    try {
      const s = await api.stopDispensing(station.stationId);
      setSession(s);
      await onRefresh();
      setMsg({ type: 'ok', text: `Dispensing stopped at ${s.actualLitres.toFixed(2)} L. Valve closed.` });
    } catch (err) {
      setMsg({ type: 'err', text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  };

  const handleEstop = async () => {
    setBusy(true);
    setMsg(null);
    try {
      const res = await api.emergencyStop(station.stationId, 'Emergency Stop activated from Smart Dispensing Console.');
      setSession(res.session);
      await onRefresh();
      setMsg({ type: 'err', text: 'Emergency Stop latched! Solenoid valve closed immediately and alert recorded.' });
    } catch (err) {
      setMsg({ type: 'err', text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  };

  const handleSafeReset = async () => {
    setBusy(true);
    setMsg(null);
    try {
      await api.safeReset(station.stationId);
      await onRefresh();
      setMsg({ type: 'ok', text: 'Safe reset complete. Station returned to ready standby with valve closed.' });
    } catch (err) {
      setMsg({ type: 'err', text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7">
          <WaterTankVisual
            requestedLitres={session?.requestedLitres ?? 1.0}
            actualLitres={session?.actualLitres ?? 0}
            flowRateLpm={session?.flowRateLpm ?? device.flowSensor.flowRateLpm}
            valveState={device.solenoidValve.state}
            isDispensing={session?.status === 'Dispensing'}
            sensorHealthy={device.flowSensor.health === 'healthy'}
            statusLabel={
              device.emergencyStopLatched
                ? 'LOCKED — Emergency Stop active'
                : session?.status === 'Dispensing'
                ? `Dispensing Order ${session.orderId}`
                : 'Standby — Valve closed (payment required to authorize)'
            }
          />
        </div>

        <div className="lg:col-span-5 space-y-4">
          <div className="bg-white dark:bg-[#0d1a2d] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-[#0a1f3c] dark:text-white">{station.name}</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">{device.deviceId} · Simulated</p>
              </div>
              <StationStatusText status={station.status} />
            </div>

            {msg && (
              <div
                className={`rounded-lg p-3 text-xs font-medium border ${
                  msg.type === 'ok'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/40 dark:border-emerald-900 dark:text-emerald-300'
                    : 'bg-red-50 border-red-200 text-red-800 dark:bg-red-950/40 dark:border-red-900 dark:text-red-300'
                }`}
              >
                {msg.text}
              </div>
            )}

            <dl className="grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-lg bg-slate-50 dark:bg-slate-900/60 p-3">
                <dt className="text-slate-500 dark:text-slate-400">Solenoid Valve</dt>
                <dd className="font-mono font-semibold text-sm text-slate-900 dark:text-white mt-0.5 capitalize">
                  {device.solenoidValve.state} ({device.solenoidValve.operatingStatus})
                </dd>
              </div>
              <div className="rounded-lg bg-slate-50 dark:bg-slate-900/60 p-3">
                <dt className="text-slate-500 dark:text-slate-400">Flow Sensor</dt>
                <dd className="font-mono font-semibold text-sm text-slate-900 dark:text-white mt-0.5 capitalize">
                  {device.flowSensor.health} · {device.flowSensor.flowRateLpm.toFixed(1)} L/m
                </dd>
              </div>
              <div className="rounded-lg bg-slate-50 dark:bg-slate-900/60 p-3">
                <dt className="text-slate-500 dark:text-slate-400">Controller Link</dt>
                <dd className="font-mono font-semibold text-sm text-slate-900 dark:text-white mt-0.5">
                  {device.esp32.connected && device.network.online ? 'Connected' : 'Disconnected'}
                </dd>
              </div>
              <div className="rounded-lg bg-slate-50 dark:bg-slate-900/60 p-3">
                <dt className="text-slate-500 dark:text-slate-400">Active Session</dt>
                <dd className="font-mono font-semibold text-sm text-slate-900 dark:text-white mt-0.5">
                  {session?.status ?? 'Idle'}
                </dd>
              </div>
            </dl>

            <div className="space-y-2.5 pt-2">
              <button
                type="button"
                onClick={() => onNavigate('get-water')}
                className="w-full py-2.5 text-sm font-semibold rounded-lg bg-[#1d4ed8] hover:bg-[#1e40af] dark:bg-sky-500 dark:text-slate-950 text-white cursor-pointer"
              >
                Start Verified Order in Get Water
              </button>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                Direct dispensing bypass is blocked — payment verification is mandatory.
              </p>

              <div className="grid grid-cols-2 gap-2 pt-2">
                <button
                  type="button"
                  disabled={busy || session?.status !== 'Dispensing'}
                  onClick={handleStop}
                  className="inline-flex items-center justify-center gap-1.5 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
                >
                  <Square className="w-3.5 h-3.5" />
                  Stop Dispensing
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleSafeReset}
                  className="inline-flex items-center justify-center gap-1.5 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Safe Reset
                </button>
              </div>

              <button
                type="button"
                disabled={busy}
                onClick={handleEstop}
                className="w-full inline-flex items-center justify-center gap-2 py-3 text-sm font-bold rounded-lg bg-red-600 hover:bg-red-700 text-white cursor-pointer"
              >
                <OctagonAlert className="w-4 h-4" />
                Emergency Stop
              </button>
            </div>
          </div>

          <div className="bg-white dark:bg-[#0d1a2d] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
            <h3 className="text-sm font-bold text-[#0a1f3c] dark:text-white mb-2.5">Safety Interlock Rules</h3>
            <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
              <li>• Solenoid valve defaults to closed on boot and after every order.</li>
              <li>• Only one active dispensing session permitted per station.</li>
              <li>• Sensor, network, valve, or ESP32 faults halt dispensing immediately.</li>
              <li>• Safe reset cannot bypass unresolved critical faults.</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
