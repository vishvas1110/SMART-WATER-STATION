import { useState } from 'react';
import { CheckCircle2, Moon, RotateCcw, Save, Sun } from 'lucide-react';
import type { QuantityOptionMl, SystemSettings, UserRole } from '../types/sws';
import { QUANTITY_OPTIONS } from '../utils/waterLogic';
import { api } from '../services/api';

interface SettingsPageProps {
  settings: SystemSettings;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  role: UserRole;
  onSetRole: (role: UserRole) => void;
  onRefresh: () => Promise<void>;
}

export function SettingsPage({
  settings,
  darkMode,
  onToggleDarkMode,
  role,
  onSetRole,
  onRefresh,
}: SettingsPageProps) {
  const [pricing, setPricing] = useState<Record<QuantityOptionMl, number>>(settings.pricingInr);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const handleSavePricing = async () => {
    setBusy(true);
    setMsg(null);
    try {
      await api.saveSettings({ pricingInr: pricing });
      await onRefresh();
      setMsg({ type: 'ok', text: 'Water preset pricing saved and applied immediately to Get Water.' });
    } catch (err) {
      setMsg({ type: 'err', text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  };

  const handleResetDemo = async () => {
    setBusy(true);
    setMsg(null);
    try {
      await api.resetDemoData();
      await onRefresh();
      setMsg({ type: 'ok', text: 'Demonstration database restored to clean initial seed data.' });
    } catch (err) {
      setMsg({ type: 'err', text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      {msg && (
        <div
          className={`rounded-xl p-4 text-xs font-medium border flex items-center gap-2 ${
            msg.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/30 dark:border-emerald-900 dark:text-emerald-300'
              : 'bg-red-50 border-red-200 text-red-800 dark:bg-red-950/30 dark:border-red-900 dark:text-red-300'
          }`}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          {msg.text}
        </div>
      )}

      {/* Configurable water pricing */}
      <section className="bg-white dark:bg-[#0d1a2d] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
        <div>
          <h2 className="text-base font-bold text-[#0a1f3c] dark:text-white">Configurable Water Pricing (INR)</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Changes update the Get Water selection cards and backend order calculation immediately.
          </p>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          {QUANTITY_OPTIONS.map((opt) => (
            <div key={opt.ml}>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {opt.label} ({opt.shortLabel})
              </label>
              <input
                type="number"
                min={0.5}
                max={500}
                step={0.5}
                value={pricing[opt.ml]}
                onChange={(e) => setPricing({ ...pricing, [opt.ml]: Number(e.target.value) })}
                className="w-full px-3 py-2 font-mono text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
            </div>
          ))}
        </div>

        <button
          type="button"
          disabled={busy}
          onClick={handleSavePricing}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#1d4ed8] hover:bg-[#1e40af] dark:bg-sky-500 dark:text-slate-950 text-white cursor-pointer"
        >
          <Save className="w-3.5 h-3.5" />
          Save Pricing
        </button>
      </section>

      {/* Role switcher & Theme */}
      <section className="bg-white dark:bg-[#0d1a2d] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-[#0a1f3c] dark:text-white">Demo Role Selector</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Clearly labelled demonstration toggle for previewing User vs Admin experiences (not secure authentication).
            </p>
          </div>
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg w-fit">
            {(['user', 'admin'] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => onSetRole(r)}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-md capitalize cursor-pointer ${
                  role === r ? 'bg-white dark:bg-[#0d1a2d] text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {r}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-4 border-t border-slate-100 dark:border-slate-800">
          <div>
            <h2 className="text-base font-bold text-[#0a1f3c] dark:text-white">Interface Theme</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Light theme is default; Dark theme is tuned for monitoring dashboards.
            </p>
          </div>
          <button
            type="button"
            onClick={onToggleDarkMode}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer w-fit"
          >
            {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-700" />}
            {darkMode ? 'Switch to Light Theme' : 'Switch to Dark Theme'}
          </button>
        </div>
      </section>

      {/* Storage fallback info & reset */}
      <section className="bg-white dark:bg-[#0d1a2d] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
        <div>
          <h2 className="text-base font-bold text-[#0a1f3c] dark:text-white">Persistence &amp; Demonstration Reset</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Active storage backend: <strong>{settings.demoModeLabel}</strong>. All transactions, stations, alerts, and pricing updates persist across reloads and server restarts.
          </p>
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={handleResetDemo}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg border border-red-200 dark:border-red-900 text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Reset Demonstration Seed Data
        </button>
      </section>
    </div>
  );
}
