import { useState } from 'react';
import {
  Activity,
  Cpu,
  Gauge,
  Power,
  RefreshCw,
  Wifi,
  WifiOff,
  Zap,
} from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { DeviceHardwareStatus, SensorReading, Station } from '../types/sws';
import { formatRelativeTime } from '../utils/waterLogic';
import { api } from '../services/api';

interface LiveMonitoringPageProps {
  station?: Station;
  device?: DeviceHardwareStatus;
  sensorReadings: SensorReading[];
  onRefresh: () => Promise<void>;
  darkMode: boolean;
}

export function LiveMonitoringPage({
  station,
  device,
  sensorReadings,
  onRefresh,
  darkMode,
}: LiveMonitoringPageProps) {
  const [testOutput, setTestOutput] = useState<{ component: string; passed: boolean; message: string } | null>(null);
  const [busy, setBusy] = useState(false);

  if (!station || !device) {
    return (
      <div className="bg-white dark:bg-[#0d1a2d] border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center text-sm text-slate-500">
        Select a station to inspect simulated IoT hardware telemetry.
      </div>
    );
  }

  const handleToggleConnection = async () => {
    setBusy(true);
    try {
      await api.setDeviceConnection(station.stationId, !device.network.online);
      await onRefresh();
    } finally {
      setBusy(false);
    }
  };

  const handleRunTest = async (component: 'sensor' | 'valve' | 'connection') => {
    setBusy(true);
    try {
      const res = await api.testDeviceComponent(station.stationId, component);
      setTestOutput(res);
      await onRefresh();
    } finally {
      setBusy(false);
    }
  };

  const chartData = sensorReadings
    .filter((r) => r.stationId === station.stationId)
    .slice(0, 16)
    .reverse()
    .map((r) => ({
      time: new Date(r.timestamp).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      flow: r.flowRateLpm,
      litres: r.quantityLitres,
    }));

  const gridColor = darkMode ? '#1e293b' : '#e2e8f0';
  const axisColor = darkMode ? '#94a3b8' : '#475569';

  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-[#0d1a2d] border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-[#0a1f3c] dark:text-white">
            {station.name} — Simulated IoT Hardware Telemetry
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            All hardware components below are clearly labelled as <strong>simulated</strong> until physical ESP32 hardware is attached.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={handleToggleConnection}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
          >
            {device.network.online ? <WifiOff className="w-3.5 h-3.5" /> : <Wifi className="w-3.5 h-3.5" />}
            {device.network.online ? 'Simulate Disconnect' : 'Restore Connection'}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => onRefresh()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#0a1f3c] text-white dark:bg-sky-500 dark:text-slate-950 cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </button>
        </div>
      </div>

      {testOutput && (
        <div
          className={`rounded-xl p-4 border text-xs font-medium ${
            testOutput.passed
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/30 dark:border-emerald-900 dark:text-emerald-300'
              : 'bg-red-50 border-red-200 text-red-800 dark:bg-red-950/30 dark:border-red-900 dark:text-red-300'
          }`}
        >
          <strong>Self-Test ({testOutput.component}):</strong> {testOutput.message}
        </div>
      )}

      {/* Hardware component cards */}
      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
        {/* ESP32 */}
        <div className="bg-white dark:bg-[#0d1a2d] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-2.5">
              <Cpu className="w-5 h-5 text-[#1d4ed8] dark:text-sky-400" />
              <div>
                <h3 className="text-sm font-bold text-[#0a1f3c] dark:text-white">ESP32 Microcontroller</h3>
                <p className="text-[11px] text-slate-500">Simulated controller node</p>
              </div>
            </div>
            <span className={`text-xs font-semibold ${device.esp32.connected ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-700 dark:text-red-400'}`}>
              {device.esp32.connected ? 'Connected' : 'Disconnected'}
            </span>
          </div>
          <dl className="space-y-2 text-xs font-mono tabular-nums">
            <div className="flex justify-between"><dt className="text-slate-500">Device ID</dt><dd>{device.esp32.id}</dd></div>
            <div className="flex justify-between"><dt className="text-slate-500">Controller Health</dt><dd className="capitalize">{device.esp32.health}</dd></div>
            <div className="flex justify-between"><dt className="text-slate-500">Core Temp</dt><dd>{device.esp32.temperatureC.toFixed(1)} °C</dd></div>
            <div className="flex justify-between"><dt className="text-slate-500">Last Comm</dt><dd>{formatRelativeTime(device.esp32.lastCommunication)}</dd></div>
          </dl>
          <button
            type="button"
            onClick={() => handleRunTest('connection')}
            className="w-full py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            Test Connection
          </button>
        </div>

        {/* Flow Sensor */}
        <div className="bg-white dark:bg-[#0d1a2d] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-2.5">
              <Gauge className="w-5 h-5 text-sky-600 dark:text-cyan-400" />
              <div>
                <h3 className="text-sm font-bold text-[#0a1f3c] dark:text-white">Hall-Effect Flow Sensor</h3>
                <p className="text-[11px] text-slate-500">Simulated · {device.flowSensor.pulsesPerLitre} pulses/L</p>
              </div>
            </div>
            <span className={`text-xs font-semibold ${device.flowSensor.active ? 'text-sky-700 dark:text-cyan-400' : 'text-slate-500'}`}>
              {device.flowSensor.active ? 'Active' : 'Inactive'}
            </span>
          </div>
          <dl className="space-y-2 text-xs font-mono tabular-nums">
            <div className="flex justify-between"><dt className="text-slate-500">Flow Rate</dt><dd>{device.flowSensor.flowRateLpm.toFixed(2)} L/min</dd></div>
            <div className="flex justify-between"><dt className="text-slate-500">Measured Volume</dt><dd>{device.flowSensor.measuredLitres.toFixed(2)} L</dd></div>
            <div className="flex justify-between"><dt className="text-slate-500">Sensor Health</dt><dd className="capitalize">{device.flowSensor.health}</dd></div>
            <div className="flex justify-between"><dt className="text-slate-500">Model</dt><dd className="truncate max-w-[140px]">YF-S201</dd></div>
          </dl>
          <button
            type="button"
            onClick={() => handleRunTest('sensor')}
            className="w-full py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            Test Sensor
          </button>
        </div>

        {/* Solenoid Valve */}
        <div className="bg-white dark:bg-[#0d1a2d] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-2.5">
              <Power className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
              <div>
                <h3 className="text-sm font-bold text-[#0a1f3c] dark:text-white">Solenoid Valve</h3>
                <p className="text-[11px] text-slate-500">Normally-closed 12V DC (Sim)</p>
              </div>
            </div>
            <span className={`text-xs font-semibold capitalize ${device.solenoidValve.state === 'open' ? 'text-cyan-600 dark:text-cyan-400' : 'text-slate-600 dark:text-slate-300'}`}>
              {device.solenoidValve.state}
            </span>
          </div>
          <dl className="space-y-2 text-xs font-mono tabular-nums">
            <div className="flex justify-between"><dt className="text-slate-500">Operating Status</dt><dd className="capitalize">{device.solenoidValve.operatingStatus}</dd></div>
            <div className="flex justify-between"><dt className="text-slate-500">Fault Status</dt><dd className="capitalize">{device.solenoidValve.faultStatus.replace('_', ' ')}</dd></div>
            <div className="flex justify-between"><dt className="text-slate-500">E-Stop Latch</dt><dd>{device.emergencyStopLatched ? 'Latched' : 'Clear'}</dd></div>
            <div className="flex justify-between"><dt className="text-slate-500">Default State</dt><dd>Closed</dd></div>
          </dl>
          <button
            type="button"
            onClick={() => handleRunTest('valve')}
            className="w-full py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            Test Valve
          </button>
        </div>

        {/* Network */}
        <div className="bg-white dark:bg-[#0d1a2d] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-2.5">
              <Wifi className="w-5 h-5 text-sky-600 dark:text-sky-400" />
              <h3 className="text-sm font-bold text-[#0a1f3c] dark:text-white">Network Link (Sim)</h3>
            </div>
            <span className={`text-xs font-semibold ${device.network.online ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-700 dark:text-red-400'}`}>
              {device.network.online ? 'Online' : 'Offline'}
            </span>
          </div>
          <dl className="space-y-2 text-xs font-mono tabular-nums">
            <div className="flex justify-between"><dt className="text-slate-500">Quality</dt><dd className="capitalize">{device.network.connectionQuality}</dd></div>
            <div className="flex justify-between"><dt className="text-slate-500">RSSI</dt><dd>{device.network.rssiDbm} dBm</dd></div>
            <div className="flex justify-between"><dt className="text-slate-500">Last Update</dt><dd>{formatRelativeTime(device.network.lastUpdate)}</dd></div>
          </dl>
        </div>

        {/* Driver Circuit */}
        <div className="bg-white dark:bg-[#0d1a2d] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
          <div className="flex items-center gap-2.5">
            <Activity className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
            <h3 className="text-sm font-bold text-[#0a1f3c] dark:text-white">Driver Circuit (Sim)</h3>
          </div>
          <dl className="space-y-2 text-xs font-mono tabular-nums">
            <div className="flex justify-between"><dt className="text-slate-500">Module</dt><dd>MOSFET / Relay</dd></div>
            <div className="flex justify-between"><dt className="text-slate-500">Status</dt><dd className="capitalize">{device.driverCircuit.status}</dd></div>
            <div className="flex justify-between"><dt className="text-slate-500">Coil Voltage</dt><dd>{device.driverCircuit.voltageV.toFixed(1)} V</dd></div>
          </dl>
        </div>

        {/* Power Supply */}
        <div className="bg-white dark:bg-[#0d1a2d] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
          <div className="flex items-center gap-2.5">
            <Zap className="w-5 h-5 text-amber-600 dark:text-amber-400" />
            <h3 className="text-sm font-bold text-[#0a1f3c] dark:text-white">Power Supply (Sim)</h3>
          </div>
          <dl className="space-y-2 text-xs font-mono tabular-nums">
            <div className="flex justify-between"><dt className="text-slate-500">Main Rail</dt><dd>{device.powerSupply.inputV.toFixed(1)} V DC</dd></div>
            <div className="flex justify-between"><dt className="text-slate-500">Logic Rail</dt><dd>{device.powerSupply.rail5v.toFixed(2)} V DC</dd></div>
            <div className="flex justify-between"><dt className="text-slate-500">Status</dt><dd className="capitalize">{device.powerSupply.status}</dd></div>
          </dl>
        </div>
      </div>

      {/* Sensor readings chart */}
      <div className="bg-white dark:bg-[#0d1a2d] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
        <h3 className="text-sm font-bold text-[#0a1f3c] dark:text-white mb-4">
          Recent Simulated Flow Sensor Readings
        </h3>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
              <XAxis dataKey="time" tick={{ fontSize: 10, fill: axisColor }} />
              <YAxis tick={{ fontSize: 11, fill: axisColor }} />
              <Tooltip contentStyle={{ backgroundColor: darkMode ? '#0a1628' : '#ffffff', borderColor: gridColor, fontSize: 12 }} />
              <Line type="monotone" dataKey="flow" name="Flow (L/min)" stroke="#0ea5e9" strokeWidth={2} dot={{ r: 2.5 }} />
              <Line type="monotone" dataKey="litres" name="Volume (L)" stroke="#16a34a" strokeWidth={2} dot={{ r: 2.5 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
