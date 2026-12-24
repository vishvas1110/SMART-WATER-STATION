import { useState, type FormEvent } from 'react';
import { MapPin, Pencil, Plus, Power, X } from 'lucide-react';
import { StationStatusText } from '../components/StatusText';
import type { Station } from '../types/sws';
import { formatLitres, formatRelativeTime } from '../utils/waterLogic';
import { api } from '../services/api';

interface StationsPageProps {
  stations: Station[];
  onRefresh: () => Promise<void>;
  onSelectStation: (stationId: string) => void;
}

export function StationsPage({ stations, onRefresh, onSelectStation }: StationsPageProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Station | null>(null);
  const [name, setName] = useState('');
  const [location, setLocation] = useState('');
  const [stationId, setStationId] = useState('');
  const [deviceId, setDeviceId] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const openAdd = () => {
    setEditing(null);
    setName('');
    setLocation('');
    setStationId('');
    setDeviceId('');
    setError(null);
    setModalOpen(true);
  };

  const openEdit = (st: Station) => {
    setEditing(st);
    setName(st.name);
    setLocation(st.location);
    setStationId(st.stationId);
    setDeviceId(st.deviceId);
    setError(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !location.trim()) {
      setError('Station name and location are required.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      if (editing) {
        await api.updateStation(editing.stationId, {
          name: name.trim(),
          location: location.trim(),
          deviceId: deviceId.trim() || editing.deviceId,
        });
      } else {
        await api.createStation({
          name: name.trim(),
          location: location.trim(),
          stationId: stationId.trim() || undefined,
          deviceId: deviceId.trim() || undefined,
        });
      }
      await onRefresh();
      setModalOpen(false);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const handleToggle = async (st: Station) => {
    await api.toggleStation(st.stationId);
    await onRefresh();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-[#0d1a2d] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
        <div>
          <h2 className="text-lg font-bold text-[#0a1f3c] dark:text-white">Station Fleet Management</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Architected for multi-station deployments. Default station SWS-001 represents the primary demonstration unit.
          </p>
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#1d4ed8] hover:bg-[#1e40af] dark:bg-sky-500 dark:text-slate-950 text-white cursor-pointer w-fit whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          Add Station
        </button>
      </div>

      <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-5">
        {stations.map((st) => (
          <div
            key={st.stationId}
            className="bg-white dark:bg-[#0d1a2d] border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col gap-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0">
                  <MapPin className="w-4 h-4 text-[#1d4ed8] dark:text-sky-400" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-[#0a1f3c] dark:text-white truncate">{st.name}</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    {st.location} · <span className="font-mono">{st.stationId}</span>
                  </p>
                </div>
              </div>
              <StationStatusText status={st.status} />
            </div>

            <dl className="grid grid-cols-2 gap-3 text-xs font-mono tabular-nums pt-2 border-t border-slate-100 dark:border-slate-800">
              <div><dt className="text-slate-500 font-sans">Device ID</dt><dd className="mt-0.5 font-semibold truncate">{st.deviceId}</dd></div>
              <div><dt className="text-slate-500 font-sans">Health</dt><dd className="mt-0.5 font-semibold">{st.deviceHealthPct.toFixed(0)}%</dd></div>
              <div><dt className="text-slate-500 font-sans">Water Dispensed</dt><dd className="mt-0.5 font-semibold">{formatLitres(st.totalWaterDispensedLitres)}</dd></div>
              <div><dt className="text-slate-500 font-sans">Transactions</dt><dd className="mt-0.5 font-semibold">{st.totalTransactions}</dd></div>
              <div><dt className="text-slate-500 font-sans">Avg Accuracy</dt><dd className="mt-0.5 font-semibold">{st.averageAccuracyPct.toFixed(1)}%</dd></div>
              <div><dt className="text-slate-500 font-sans">Last Update</dt><dd className="mt-0.5 font-sans text-slate-600 dark:text-slate-300">{formatRelativeTime(st.lastCommunication)}</dd></div>
            </dl>

            <div className="mt-auto flex flex-wrap gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => onSelectStation(st.stationId)}
                className="flex-1 px-3 py-1.5 text-xs font-semibold rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 cursor-pointer"
              >
                Select
              </button>
              <button
                type="button"
                onClick={() => openEdit(st)}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Pencil className="w-3 h-3" />
                Edit
              </button>
              <button
                type="button"
                onClick={() => handleToggle(st)}
                className={`inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg border cursor-pointer ${
                  st.active
                    ? 'border-amber-200 text-amber-700 hover:bg-amber-50 dark:border-amber-900 dark:text-amber-400 dark:hover:bg-amber-950/30'
                    : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50 dark:border-emerald-900 dark:text-emerald-400 dark:hover:bg-emerald-950/30'
                }`}
              >
                <Power className="w-3 h-3" />
                {st.active ? 'Deactivate' : 'Activate'}
              </button>
            </div>
          </div>
        ))}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm" role="dialog" aria-modal="true">
          <div className="w-full max-w-md rounded-xl bg-white dark:bg-[#0d1a2d] border border-slate-200 dark:border-slate-800 shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#0a1f3c] dark:text-white">
                {editing ? 'Edit Station' : 'Add New Station'}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)} aria-label="Close modal" className="p-1 text-slate-500 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}

            <form onSubmit={handleSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Station Name</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Smart Water Station 02"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Location</label>
                <input
                  type="text"
                  required
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="Science Block Lobby"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>
              {!editing && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Station ID (optional)</label>
                  <input
                    type="text"
                    value={stationId}
                    onChange={(e) => setStationId(e.target.value)}
                    placeholder="SWS-002"
                    className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                  />
                </div>
              )}
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">ESP32 Device ID (optional)</label>
                <input
                  type="text"
                  value={deviceId}
                  onChange={(e) => setDeviceId(e.target.value)}
                  placeholder="ESP32-SWS-002"
                  className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#1d4ed8] text-white cursor-pointer"
                >
                  {busy ? 'Saving...' : editing ? 'Save Changes' : 'Create Station'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
