import { useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { MediaImage } from '../components/MediaImage';
import type { AppPageId } from '../types/sws';

interface TourStage {
  title: string;
  durationSec: number;
  caption: string;
  highlight: string;
  image?: string;
  targetPage: AppPageId;
}

const TOUR_STAGES: TourStage[] = [
  { title: '1. Introduction', durationSec: 10, caption: 'Welcome to SMART WATER STATION — Connected Water. Convenient Access. Transforming conventional water dispensers into intelligent, payment-verified IoT stations.', highlight: 'Hackathon Theme: Smartify the Physical World', image: '/src/assets/images/hero_smart_water_station_1798071536087.jpg', targetPage: 'home' },
  { title: '2. Smart Water Station Hardware', durationSec: 10, caption: 'Each unit pairs an ESP32 microcontroller with a YF-S201 Hall-effect turbine flow sensor and a normally-closed 12V DC solenoid valve.', highlight: 'Affordable retrofit IoT architecture', image: '/src/assets/images/iot_hardware_cutaway_1798071535931.jpg', targetPage: 'live-monitoring' },
  { title: '3. Quantity Selection', durationSec: 10, caption: 'Consumers pick from 250 ml, 500 ml, 1 Litre, or 2 Litres with transparent administrator-configured pricing and station availability status.', highlight: 'Guided Get Water experience', targetPage: 'get-water' },
  { title: '4. Payment Verification', durationSec: 10, caption: 'Simulated UPI payment creates an order reference with idempotency protection. Failed or duplicate payments cannot authorize the valve.', highlight: 'Zero bypass safety enforcement', targetPage: 'payments' },
  { title: '5. Automated Dispensing', durationSec: 10, caption: 'Only verified Successful payments unlock a single active session per station and open the normally-closed solenoid valve.', highlight: 'Live animated dispensing bay', targetPage: 'smart-dispensing' },
  { title: '6. Flow Measurement', durationSec: 10, caption: 'As water flows, Hall-effect pulses accumulate in real time to report measured litres, remaining quantity, and flow rate in L/min.', highlight: 'Closed-loop sensing', image: '/src/assets/images/dispense_assurance_visual_1798071537229.jpg', targetPage: 'live-monitoring' },
  { title: '7. Automatic Valve Shutoff', durationSec: 10, caption: 'At the target volume—or on timeout, fault, or Emergency Stop—the solenoid valve closes immediately to prevent overflow.', highlight: 'Fail-safe default closed', targetPage: 'smart-dispensing' },
  { title: '8. Dispense Assurance', durationSec: 10, caption: 'Requested vs actual volume is scored using Accuracy (%) = (Actual / Requested) × 100. Example: 2.00 L vs 1.80 L triggers a 90% Minor Mismatch alert.', highlight: 'Main Innovation · Never alters raw sensor data', image: '/src/assets/images/dispense_assurance_visual_1798071537229.jpg', targetPage: 'dispense-assurance' },
  { title: '9. Live Monitoring', durationSec: 10, caption: 'Operators track ESP32 health, flow sensor status, valve state, power rails, network quality, and run self-tests remotely.', highlight: '6 hardware component telemetry cards', targetPage: 'live-monitoring' },
  { title: '10. Consumption Analytics', durationSec: 10, caption: 'Filter real transaction history by Today, 7 days, 30 days, 90 days, or custom dates with instant chart recalculation and CSV export.', highlight: 'Connected to persistent DB', targetPage: 'analytics' },
  { title: '11. AI Water Advisor', durationSec: 10, caption: 'Secure server-side Gemini API analyzes live telemetry to highlight mismatches, fault frequency, and practical water wastage reductions.', highlight: 'Grounded strictly in stored data', targetPage: 'ai-advisor' },
  { title: '12. Project Impact', durationSec: 10, caption: 'Transparent delivery, reduced avoidable wastage, faster fault detection, and effortless digital payments for shared hydration facilities.', highlight: 'Ready for multi-station scale', image: '/src/assets/images/campus_station_deployment_1798071536044.jpg', targetPage: 'dashboard' },
];

const TOTAL_SECONDS = 120; // 12 stages * 10s = 120s max duration

interface VisualTourPageProps {
  onNavigate: (page: AppPageId) => void;
}

export function VisualTourPage({ onNavigate }: VisualTourPageProps) {
  const [stageIdx, setStageIdx] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [elapsedInStage, setElapsedInStage] = useState(0);
  const [narration, setNarration] = useState(false);

  const stage = TOUR_STAGES[stageIdx];
  const totalElapsed = stageIdx * 10 + elapsedInStage;
  const progressPct = Math.min(100, (totalElapsed / TOTAL_SECONDS) * 100);

  useEffect(() => {
    if (!playing) return;
    const t = setInterval(() => {
      setElapsedInStage((prev) => {
        if (prev + 1 >= stage.durationSec) {
          if (stageIdx < TOUR_STAGES.length - 1) {
            setStageIdx((i) => i + 1);
            return 0;
          } else {
            setPlaying(false);
            return stage.durationSec;
          }
        }
        return prev + 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [playing, stageIdx, stage.durationSec]);

  useEffect(() => {
    if (!narration || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    if (playing) {
      const utter = new SpeechSynthesisUtterance(`${stage.title}. ${stage.caption}`);
      utter.rate = 1.0;
      window.speechSynthesis.speak(utter);
    }
    return () => {
      window.speechSynthesis.cancel();
    };
  }, [stageIdx, narration, playing, stage.title, stage.caption]);

  const handleRestart = () => {
    setStageIdx(0);
    setElapsedInStage(0);
    setPlaying(true);
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div className="bg-white dark:bg-[#0d1a2d] border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
        {/* Visual Stage Banner */}
        <div className="relative h-64 sm:h-80 bg-gradient-to-br from-[#061325] via-[#0a1f3c] to-[#0284c7] overflow-hidden">
          {stage.image && (
            <MediaImage
              src={stage.image}
              alt={stage.title}
              className="w-full h-full object-cover opacity-55"
              fallbackTitle={stage.title}
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#061325]/95 via-[#061325]/50 to-transparent p-6 sm:p-8 flex flex-col justify-end text-white">
            <p className="text-xs font-semibold text-cyan-300">
              Stage {stageIdx + 1} of {TOUR_STAGES.length} · {stage.highlight}
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold mt-1">{stage.title}</h2>
            <p className="text-sm sm:text-base text-slate-200 mt-2 max-w-3xl leading-relaxed">
              {stage.caption}
            </p>
          </div>
        </div>

        {/* Progress bar & controls */}
        <div className="p-5 sm:p-6 space-y-4">
          <div>
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums mb-1.5">
              <span>Tour Progress</span>
              <span>{totalElapsed}s / {TOTAL_SECONDS}s</span>
            </div>
            <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#1d4ed8] to-cyan-400 transition-[width] duration-500"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  if (totalElapsed >= TOTAL_SECONDS) handleRestart();
                  else setPlaying((p) => !p);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#1d4ed8] hover:bg-[#1e40af] dark:bg-sky-500 dark:text-slate-950 text-white cursor-pointer"
              >
                {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                {playing ? 'Pause' : totalElapsed > 0 && totalElapsed < TOTAL_SECONDS ? 'Resume' : 'Play Tour'}
              </button>
              <button
                type="button"
                disabled={stageIdx === 0}
                onClick={() => { setStageIdx((i) => Math.max(0, i - 1)); setElapsedInStage(0); }}
                className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                Previous
              </button>
              <button
                type="button"
                disabled={stageIdx === TOUR_STAGES.length - 1}
                onClick={() => { setStageIdx((i) => Math.min(TOUR_STAGES.length - 1, i + 1)); setElapsedInStage(0); }}
                className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 cursor-pointer"
              >
                Next
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={handleRestart}
                className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Restart
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setNarration((n) => !n)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer"
              >
                {narration ? <Volume2 className="w-3.5 h-3.5 text-sky-600" /> : <VolumeX className="w-3.5 h-3.5" />}
                {narration ? 'Narration On' : 'Narration Off'}
              </button>
              <button
                type="button"
                onClick={() => onNavigate(stage.targetPage)}
                className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
              >
                Open This Page
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Stage selector grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
        {TOUR_STAGES.map((st, idx) => (
          <button
            key={st.title}
            type="button"
            onClick={() => { setStageIdx(idx); setElapsedInStage(0); }}
            className={`text-left p-3.5 rounded-xl border text-xs transition-colors cursor-pointer ${
              idx === stageIdx
                ? 'border-[#1d4ed8] bg-sky-50 dark:border-sky-400 dark:bg-sky-950/35 text-[#0a1f3c] dark:text-white font-semibold'
                : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0d1a2d] text-slate-600 dark:text-slate-300 hover:border-slate-300'
            }`}
          >
            {st.title}
          </button>
        ))}
      </div>
    </div>
  );
}
