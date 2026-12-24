import { useState } from 'react';
import { CheckCircle2, RotateCcw, Save } from 'lucide-react';
import type { SystemSettings } from '../types/sws';
import { api } from '../services/api';

interface DeviceConfigPageProps {
  settings: SystemSettings;
  stationId: string;
  onRefresh: () => Promise<void>;
}

export function DeviceConfigPage({ settings, stationId, onRefresh }: DeviceConfigPageProps) {
  const [form, setForm] = useState(settings.deviceConfig);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const handleSave = async () => {
    setFeedback(null);
    setBusy(true);
    try {
      await api.saveSettings({ deviceConfig: form });
      await onRefresh();
      setFeedback({ type: 'ok', text: 'Device configuration validated and saved successfully.' });
    } catch (err) {
      setFeedback({ type: 'err', text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  };

  const handleReset = async () => {
    setFeedback(null);
    setBusy(true);
    try {
      const defaults = await api.resetSettings();
      setForm(defaults.deviceConfig);
      await onRefresh();
      setFeedback({ type: 'ok', text: 'Configuration reset to factory simulation defaults.' });
    } finally {
      setBusy(false);
    }
  };

  const handleComponentTest = async (component: 'sensor' | 'valve' | 'connection') => {
    setFeedback(null);
    try {
      const res = await api.testDeviceComponent(stationId, component);
      setFeedback({ type: res.passed ? 'ok' : 'err', text: `${res.component}: ${res.message}` });
    } catch (err) {
      setFeedback({ type: 'err', text: (err as Error).message });
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="bg-white dark:bg-[#0d1a2d] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-6">
        <div>
          <h2 className="text-lg font-bold text-[#0a1f3c] dark:text-white">Simulated Hardware Configuration</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Parameters below drive the active software simulator. Real ESP32 firmware configuration requires physical device provisioning.
          </p>
        </div>

        {feedback && (
          <div
            className={`rounded-lg p-3 text-xs font-medium border flex items-center gap-2 ${
              feedback.type === 'ok'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/40 dark:border-emerald-900 dark:text-emerald-300'
                : 'bg-red-50 border-red-200 text-red-800 dark:bg-red-950/40 dark:border-red-900 dark:text-red-300'
            }`}
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            {feedback.text}
          </div>
        )}

        <div className="grid sm:grid-cols-2 gap-4 text-sm">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">ESP32 Device ID</label>
            <input
              type="text"
              value={form.esp32DeviceId}
              onChange={(e) => setForm({ ...form, esp32DeviceId: e.target.value })}
              className="w-full px-3 py-2 font-mono text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Flow Sensor Model</label>
            <input
              type="text"
              value={form.flowSensorModel}
              onChange={(e) => setForm({ ...form, flowSensorModel: e.target.value })}
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Solenoid Valve Configuration</label>
            <input
              type="text"
              value={form.solenoidValveModel}
              onChange={(e) => setForm({ ...form, solenoidValveModel: e.target.value })}
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Calibration (Pulses / Litre)</label>
            <input
              type="number"
              min={100}
              max={2000}
              value={form.flowCalibrationPulsesPerLitre}
              onChange={(e) => setForm({ ...form, flowCalibrationPulsesPerLitre: Number(e.target.value) })}
              className="w-full px-3 py-2 font-mono text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Maximum Quantity (ml)</label>
            <input
              type="number"
              min={250}
              max={5000}
              step={250}
              value={form.maxQuantityMl}
              onChange={(e) => setForm({ ...form, maxQuantityMl: Number(e.target.value) })}
              className="w-full px-3 py-2 font-mono text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Dispensing Timeout (seconds)</label>
            <input
              type="number"
              min={10}
              max={300}
              value={form.dispensingTimeoutSeconds}
              onChange={(e) => setForm({ ...form, dispensingTimeoutSeconds: Number(e.target.value) })}
              className="w-full px-3 py-2 font-mono text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Accurate Tolerance (±%)</label>
            <input
              type="number"
              step={0.5}
              min={0.5}
              max={25}
              value={form.tolerancePercent}
              onChange={(e) => setForm({ ...form, tolerancePercent: Number(e.target.value) })}
              className="w-full px-3 py-2 font-mono text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Critical Mismatch Threshold (±%)</label>
            <input
              type="number"
              step={0.5}
              min={2}
              max={50}
              value={form.criticalTolerancePercent}
              onChange={(e) => setForm({ ...form, criticalTolerancePercent: Number(e.target.value) })}
              className="w-full px-3 py-2 font-mono text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Simulated Flow Rate (L/min)</label>
            <input
              type="number"
              min={2}
              max={30}
              value={form.simulatedFlowRateLpm}
              onChange={(e) => setForm({ ...form, simulatedFlowRateLpm: Number(e.target.value) })}
              className="w-full px-3 py-2 font-mono text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Network SSID (Simulated)</label>
            <input
              type="text"
              value={form.networkSsid}
              onChange={(e) => setForm({ ...form, networkSsid: e.target.value })}
              className="w-full px-3 py-2 font-mono text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => handleComponentTest('sensor')}
              className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              Test Sensor
            </button>
            <button
              type="button"
              onClick={() => handleComponentTest('valve')}
              className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              Test Valve
            </button>
            <button
              type="button"
              onClick={() => handleComponentTest('connection')}
              className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              Test Connection
            </button>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#1d4ed8] hover:bg-[#1e40af] dark:bg-sky-500 dark:text-slate-950 text-white cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              Save Configuration
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
