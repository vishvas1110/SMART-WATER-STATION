import { Activity, Lock, Unlock } from 'lucide-react';

interface WaterTankVisualProps {
  requestedLitres: number;
  actualLitres: number;
  flowRateLpm: number;
  valveState: 'open' | 'closed';
  isDispensing: boolean;
  sensorHealthy?: boolean;
  statusLabel: string;
}

export function WaterTankVisual({
  requestedLitres,
  actualLitres,
  flowRateLpm,
  valveState,
  isDispensing,
  sensorHealthy = true,
  statusLabel,
}: WaterTankVisualProps) {
  const pct = requestedLitres > 0 ? Math.min(100, Math.max(0, (actualLitres / requestedLitres) * 100)) : 0;
  const remaining = Math.max(0, requestedLitres - actualLitres);
  const marks = [100, 75, 50, 25];

  return (
    <div className="relative w-full rounded-xl bg-gradient-to-b from-[#061325] via-[#0a1f3c] to-[#0f294a] text-white p-6 overflow-hidden border border-slate-800">
      {/* Header strip */}
      <div className="flex items-center justify-between gap-4 pb-4 border-b border-white/10">
        <div>
          <p className="text-xs text-sky-300 font-medium">Simulated Dispensing Chamber</p>
          <p className="text-sm font-semibold text-white mt-0.5">{statusLabel}</p>
        </div>
        <div className="flex items-center gap-4 text-xs font-mono tabular-nums">
          <span className="inline-flex items-center gap-1.5 text-slate-200">
            {valveState === 'open' ? (
              <Unlock className="w-3.5 h-3.5 text-cyan-300" />
            ) : (
              <Lock className="w-3.5 h-3.5 text-slate-400" />
            )}
            Valve: {valveState === 'open' ? 'Open' : 'Closed'}
          </span>
          <span className="inline-flex items-center gap-1.5 text-slate-200">
            <Activity className={`w-3.5 h-3.5 ${sensorHealthy ? 'text-emerald-400' : 'text-red-400'}`} />
            {flowRateLpm.toFixed(1)} L/min
          </span>
        </div>
      </div>

      {/* Main animated dispenser bay */}
      <div className="relative mt-6 flex flex-col items-center">
        {/* Top dispenser manifold + nozzle */}
        <div className="w-40 h-5 rounded-t-md bg-slate-700/90 border border-slate-600 flex items-center justify-center">
          <div className="w-24 h-1.5 rounded-full bg-slate-900" />
        </div>
        <div className="w-10 h-6 bg-gradient-to-b from-slate-300 to-slate-500 rounded-b-sm shadow-md flex items-end justify-center">
          <div className="w-4 h-1.5 bg-slate-900/70 rounded-t-sm" />
        </div>

        {/* Stream space */}
        <div className="relative w-full flex justify-center h-28 overflow-hidden">
          {isDispensing && valveState === 'open' ? (
            <>
              <div className="relative w-3 h-full rounded-b-full overflow-hidden bg-cyan-500/30">
                <div className="absolute inset-x-0 top-0 h-[200%] animate-water-stream" />
              </div>
              <div className="absolute left-[calc(50%-10px)] top-2 w-1.5 h-1.5 rounded-full bg-cyan-200 animate-droplet" />
              <div
                className="absolute left-[calc(50%+8px)] top-0 w-1.5 h-1.5 rounded-full bg-sky-200 animate-droplet"
                style={{ animationDelay: '0.45s' }}
              />
            </>
          ) : (
            <div className="w-px h-full border-r border-dashed border-white/15" />
          )}

          {/* Readout beside stream */}
          <div className="absolute right-0 top-1/2 -translate-y-1/2 text-right font-mono tabular-nums">
            <div className="text-[11px] text-slate-400">Measured</div>
            <div className="text-2xl sm:text-3xl font-semibold text-cyan-300 tracking-tight">
              {actualLitres.toFixed(2)} L
            </div>
            <div className="text-[11px] text-slate-400 mt-1">
              Target {requestedLitres.toFixed(2)} L · Left {remaining.toFixed(2)} L
            </div>
          </div>
        </div>

        {/* Graduated glass container */}
        <div className="relative w-48 sm:w-56 h-52 rounded-b-2xl rounded-t-sm border-2 border-white/30 bg-white/[0.06] overflow-hidden">
          {/* Rising water fill */}
          <div
            className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-[#0284c7] via-[#0ea5e9] to-[#22d3ee] transition-[height] duration-300 ease-out"
            style={{ height: `${pct}%` }}
          >
            {pct > 2 && (
              <svg
                className="absolute -top-3 left-0 w-[200%] h-4 text-cyan-200/80 animate-water-wave"
                viewBox="0 0 400 20"
                preserveAspectRatio="none"
              >
                <path
                  d="M0,10 C50,2 100,18 150,10 C200,2 250,18 300,10 C350,2 400,18 400,10 L400,20 L0,20 Z"
                  fill="currentColor"
                />
              </svg>
            )}
          </div>

          {/* Graduation marks */}
          {marks.map((m) => (
            <div
              key={m}
              className="absolute left-0 right-0 flex items-center justify-between px-2.5 pointer-events-none"
              style={{ bottom: `${m}%`, transform: m === 100 ? 'translateY(10px)' : 'translateY(50%)' }}
            >
              <span className="w-4 h-px bg-white/55" />
              <span className="text-[10px] font-mono tabular-nums text-white/80 drop-shadow">
                {((requestedLitres * m) / 100).toFixed(2)}L
              </span>
            </div>
          ))}

          {/* Center percentage */}
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <span className="font-mono tabular-nums text-3xl font-semibold text-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.65)]">
              {pct.toFixed(0)}%
            </span>
          </div>
        </div>

        {/* Steel drip tray */}
        <div className="w-64 sm:w-72 h-3 rounded-full bg-gradient-to-r from-slate-700 via-slate-400 to-slate-700 mt-1 opacity-90" />
      </div>

      {/* Footer progress bar */}
      <div className="mt-6">
        <div className="flex items-center justify-between text-xs text-slate-300 mb-1.5 font-mono tabular-nums">
          <span>Dispensing Progress</span>
          <span>{pct.toFixed(1)}%</span>
        </div>
        <div className="w-full h-2 rounded-full bg-white/10 overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-sky-400 to-cyan-300 transition-[width] duration-300 ease-out"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>
    </div>
  );
}
