import {
  Activity,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Cpu,
  CreditCard,
  Droplets,
  Menu,
  Moon,
  ShieldCheck,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { MediaImage } from '../components/MediaImage';
import type { AppPageId, DashboardKpis } from '../types/sws';

interface LandingPageProps {
  onNavigate: (page: AppPageId) => void;
  kpis: DashboardKpis;
  darkMode: boolean;
  onToggleDarkMode: () => void;
}

export function LandingPage({ onNavigate, kpis, darkMode, onToggleDarkMode }: LandingPageProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const scrollTo = (id: string) => {
    setMobileMenuOpen(false);
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-[#f6f8fb] dark:bg-[#07111f] text-slate-900 dark:text-slate-100">
      {/* Top Bar — Strict 3-Zone Contract */}
      <header className="sticky top-0 z-40 h-16 bg-white/95 dark:bg-[#07111f]/95 backdrop-blur border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-[1280px] mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-8">
          {/* Zone 1: Single brand wordmark */}
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="text-base font-extrabold tracking-tight text-[#0a1f3c] dark:text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            SMART WATER STATION
          </button>

          {/* Zone 2: 5 concise single-line nav links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300" aria-label="Main navigation">
            <button type="button" onClick={() => scrollTo('about')} className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer">
              About
            </button>
            <button type="button" onClick={() => scrollTo('how-it-works')} className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer">
              How It Works
            </button>
            <button type="button" onClick={() => scrollTo('features')} className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer">
              Features
            </button>
            <button type="button" onClick={() => scrollTo('architecture')} className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer">
              Architecture
            </button>
            <button type="button" onClick={() => onNavigate('documentation')} className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer">
              Docs
            </button>
          </nav>

          {/* Zone 3: 1 primary CTA */}
          <div className="hidden md:flex items-center shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('get-water')}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#1d4ed8] hover:bg-[#1e40af] dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Get Water
            </button>
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="Toggle navigation menu"
            className="md:hidden p-2 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {/* Mobile menu dropdown */}
        {mobileMenuOpen && (
          <div className="md:hidden bg-white dark:bg-[#0a1628] border-b border-slate-200 dark:border-slate-800 px-4 py-4 space-y-2">
            {[
              ['About', () => scrollTo('about')],
              ['How It Works', () => scrollTo('how-it-works')],
              ['Features', () => scrollTo('features')],
              ['Architecture', () => scrollTo('architecture')],
              ['Impact', () => scrollTo('impact')],
              ['Documentation', () => onNavigate('documentation')],
              ['Open Dashboard', () => onNavigate('dashboard')],
            ].map(([label, handler]) => (
              <button
                key={String(label)}
                type="button"
                onClick={handler as () => void}
                className="block w-full text-left px-3 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                {label as string}
              </button>
            ))}
            <button
              type="button"
              onClick={() => onNavigate('get-water')}
              className="w-full mt-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#1d4ed8] rounded-lg cursor-pointer"
            >
              Get Water
            </button>
          </div>
        )}
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden bg-white dark:bg-[#0a1628] border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-12 lg:py-16">
          <div className="grid lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-xs font-semibold text-[#1d4ed8] dark:text-sky-400 tracking-wide mb-3">
                Connected Water. Convenient Access. · IoT &amp; Smart Device Integration
              </p>
              <h1
                className="text-4xl sm:text-5xl font-extrabold tracking-tight text-[#0a1f3c] dark:text-white leading-[1.08]"
                style={{ textWrap: 'balance' }}
              >
                Reimagining Water Dispensing Through Smart Technology
              </h1>
              <p className="mt-5 text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
                An affordable IoT-powered smart water dispensing solution combining automated quantity control, digital payments, real-time monitoring, and intelligent water management.
              </p>

              {/* 4 requested hero actions arranged in a balanced 2x2 grid */}
              <div className="mt-8 grid sm:grid-cols-2 gap-3 max-w-lg">
                <button
                  type="button"
                  onClick={() => onNavigate('get-water')}
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-[#1d4ed8] hover:bg-[#1e40af] dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  Get Water
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('dashboard')}
                  className="inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-semibold text-[#0a1f3c] dark:text-white bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  Open Dashboard
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('smart-dispensing')}
                  className="inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/70 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  Explore Smart Dispensing
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('live-monitoring')}
                  className="inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/70 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  View Live Monitoring
                </button>
              </div>
              <div className="mt-6 flex items-center gap-4 text-xs text-slate-500 dark:text-slate-400">
                <button
                  type="button"
                  onClick={() => onNavigate('visual-tour')}
                  className="font-medium text-[#1d4ed8] dark:text-sky-400 hover:underline cursor-pointer"
                >
                  Take the 2-minute Visual Tour
                </button>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => onNavigate('test-suite')}
                  className="font-medium hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
                >
                  Run 10 Evaluator Scenarios
                </button>
              </div>
            </div>

            <div className="lg:col-span-6 relative rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-[#0a1f3c] min-h-[320px]">
              <MediaImage
                src="/src/assets/images/hero_smart_water_station_1798071536087.jpg"
                alt="Smart Water Station automated dispensing unit pouring clean water into a glass carafe"
                className="w-full h-full object-cover object-center"
                fallbackTitle="Smart Water Station Hardware"
              />
              <div className="absolute inset-x-0 bottom-0 p-5 bg-gradient-to-t from-[#061325]/90 via-[#061325]/50 to-transparent text-white">
                <p className="text-xs font-medium text-sky-300">Prototype Showcase · Smartify the Physical World</p>
                <p className="text-sm font-semibold mt-0.5">
                  Automated ESP32 dispensing with closed-loop flow measurement &amp; digital payment verification.
                </p>
              </div>
            </div>
          </div>

          {/* Full-width live KPI proof strip connected to backend state */}
          <div className="mt-10 pt-8 border-t border-slate-200 dark:border-slate-800 grid grid-cols-2 lg:grid-cols-4 gap-6">
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Water Dispensed (Demo Data)</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-[#0a1f3c] dark:text-white mt-1">
                {kpis.totalWaterLitres.toFixed(2)} L
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Average Dispensing Accuracy</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400 mt-1">
                {kpis.averageAccuracyPercent.toFixed(1)}%
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Recorded Transactions</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-[#0a1f3c] dark:text-white mt-1">
                {kpis.totalTransactions}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Active Simulated Stations</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-[#0a1f3c] dark:text-white mt-1">
                {kpis.activeStations} / {kpis.totalStations}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* A. Problem Statement & B. Our Solution */}
      <section id="about" className="max-w-[1280px] mx-auto px-4 sm:px-6 py-16">
        <div className="grid lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-5">
            <p className="text-xs font-semibold text-[#1d4ed8] dark:text-sky-400 mb-2">Problem Statement</p>
            <h2 className="text-3xl font-bold tracking-tight text-[#0a1f3c] dark:text-white" style={{ textWrap: 'balance' }}>
              Conventional water dispensers waste drops and hide faults.
            </h2>
            <p className="mt-4 text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
              Shared drinking water stations in campuses, offices, and transit hubs rely on manual taps and unverified payment boxes. Operators cannot confirm whether a user actually received what they paid for.
            </p>
            <dl className="mt-6 space-y-3 border-t border-slate-200 dark:border-slate-800 pt-6 text-sm">
              {[
                ['Manual operation', 'Uncontrolled push-taps cause overfill spills and inconsistent hygiene.'],
                ['Uncertain quantity', 'Consumers pay for a litre without proof of measured delivery.'],
                ['Limited monitoring', 'No remote telemetry for water flow, valve state, or daily usage.'],
                ['Payment inconvenience', 'Exact coin change and unverified cash handling slow down queues.'],
                ['Difficult fault identification', 'Blocked lines, leaks, and sensor failures remain undetected for days.'],
                ['Water wastage', 'Open valves and miscalibrated dispensers silently drain treated water.'],
              ].map(([title, desc]) => (
                <div key={title} className="grid grid-cols-12 gap-3">
                  <dt className="col-span-5 font-semibold text-slate-900 dark:text-white">{title}</dt>
                  <dd className="col-span-7 text-slate-600 dark:text-slate-400">{desc}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="lg:col-span-7 space-y-6">
            <div className="rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0d1a2d]">
              <div className="aspect-[4/3] w-full overflow-hidden">
                <MediaImage
                  src="/src/assets/images/iot_hardware_cutaway_1798071535931.jpg"
                  alt="Internal hardware assembly showing ESP32 microcontroller, Hall-effect flow sensor, and solenoid valve"
                  fallbackTitle="IoT Hardware Assembly"
                />
              </div>
              <div className="p-6">
                <p className="text-xs font-semibold text-sky-700 dark:text-sky-400 mb-1">Our Solution</p>
                <h3 className="text-xl font-bold text-[#0a1f3c] dark:text-white">
                  Retrofitting conventional dispensers into verified, payment-enabled IoT stations
                </h3>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  SMART WATER STATION connects an affordable ESP32 controller, a Hall-effect turbine flow sensor, and a normally-closed 12V solenoid valve to a verified digital payment backend and real-time SaaS monitoring dashboard. Every dispensing cycle is locked until payment passes verification and closes automatically at the target volume.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Innovation Spotlight: Dispense Assurance */}
      <section className="bg-[#0a1f3c] text-white py-16 border-y border-slate-800">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 grid lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6">
            <p className="text-xs font-semibold text-cyan-300 mb-2">Main Innovation</p>
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight" style={{ textWrap: 'balance' }}>
              Dispense Assurance — Every Drop Accounted For
            </h2>
            <p className="mt-4 text-sm sm:text-base text-slate-300 leading-relaxed">
              Instead of trusting an open-loop timer, the station continuously compares the requested quantity with the actual volume counted by the Hall-effect flow sensor. Actual readings are never altered to look successful.
            </p>
            <div className="mt-6 rounded-xl bg-white/5 border border-white/15 p-5">
              <p className="text-xs text-slate-300 font-mono">
                Accuracy (%) = (Actual Quantity ÷ Requested Quantity) × 100
              </p>
              <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-4 font-mono tabular-nums">
                <div>
                  <span className="text-xs text-slate-400">Requested</span>
                  <p className="text-xl font-semibold text-white mt-0.5">2.00 L</p>
                </div>
                <div>
                  <span className="text-xs text-slate-400">Actual</span>
                  <p className="text-xl font-semibold text-amber-300 mt-0.5">1.80 L</p>
                </div>
                <div>
                  <span className="text-xs text-slate-400">Difference</span>
                  <p className="text-xl font-semibold text-amber-300 mt-0.5">0.20 L</p>
                </div>
                <div>
                  <span className="text-xs text-slate-400">Accuracy</span>
                  <p className="text-xl font-semibold text-amber-300 mt-0.5">90.0%</p>
                </div>
              </div>
              <p className="mt-3 text-xs text-amber-200">
                Status: Minor Mismatch flagged · Alert dispatched to administrator · Exact sensor reading persisted.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('dispense-assurance')}
              className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-[#0a1f3c] bg-cyan-300 hover:bg-cyan-200 rounded-lg transition-colors cursor-pointer"
            >
              Inspect Dispense Assurance
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
          <div className="lg:col-span-6 rounded-2xl overflow-hidden border border-white/15 aspect-[4/3]">
            <MediaImage
              src="/src/assets/images/dispense_assurance_visual_1798071537229.jpg"
              alt="Precision graduated cylinder measuring clear dispensed water"
              fallbackTitle="Volumetric Dispense Assurance"
            />
          </div>
        </div>
      </section>

      {/* C. How It Works — 5 Steps */}
      <section id="how-it-works" className="max-w-[1280px] mx-auto px-4 sm:px-6 py-16">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold text-[#1d4ed8] dark:text-sky-400 mb-2">How It Works</p>
          <h2 className="text-3xl font-bold tracking-tight text-[#0a1f3c] dark:text-white">
            Five verified steps from selection to digital receipt
          </h2>
        </div>
        <div className="mt-10 grid sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {[
            ['01', 'Select Quantity', 'Choose 250 ml, 500 ml, 1 L, or 2 L with transparent configured pricing.'],
            ['02', 'Complete Payment', 'Generate a simulated UPI QR order reference with idempotency protection.'],
            ['03', 'Verify Payment', 'Backend validates payment status and blocks failed or duplicate orders.'],
            ['04', 'Auto Dispensing', 'ESP32 opens the normally-closed solenoid valve and tracks live flow rate.'],
            ['05', 'Verify Volume', 'Valve closes at target; Dispense Assurance scores accuracy and saves receipt.'],
          ].map(([num, title, desc]) => (
            <div key={num} className="rounded-xl bg-white dark:bg-[#0d1a2d] border border-slate-200 dark:border-slate-800 p-5 flex flex-col">
              <span className="font-mono tabular-nums text-xs font-semibold text-[#1d4ed8] dark:text-sky-400">
                {num}.
              </span>
              <h3 className="text-base font-bold text-[#0a1f3c] dark:text-white mt-2">{title}</h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-2 leading-relaxed">{desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* D. Key Features (Asymmetric Bento Grid) */}
      <section id="features" className="bg-white dark:bg-[#0a1628] border-y border-slate-200 dark:border-slate-800 py-16">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6">
          <div className="max-w-2xl mb-10">
            <p className="text-xs font-semibold text-[#1d4ed8] dark:text-sky-400 mb-2">Key Features</p>
            <h2 className="text-3xl font-bold tracking-tight text-[#0a1f3c] dark:text-white">
              End-to-end hardware control, payments, and analytics
            </h2>
          </div>

          <div className="grid md:grid-cols-6 gap-5">
            <div className="md:col-span-3 rounded-xl border border-slate-200 dark:border-slate-800 p-6 bg-[#f6f8fb] dark:bg-[#0d1a2d]">
              <ShieldCheck className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
              <h3 className="text-lg font-bold mt-4 text-[#0a1f3c] dark:text-white">Dispense Assurance</h3>
              <p className="text-sm text-slate-600 dark:text-slate-300 mt-2">
                Automatic comparison of requested vs measured flow volume with configurable tolerance limits, mismatch warnings, and immutable audit logs.
              </p>
            </div>
            <div className="md:col-span-3 rounded-xl border border-slate-200 dark:border-slate-800 p-6 bg-[#f6f8fb] dark:bg-[#0d1a2d]">
              <Sparkles className="w-6 h-6 text-violet-600 dark:text-violet-400" />
              <h3 className="text-lg font-bold mt-4 text-[#0a1f3c] dark:text-white">AI Water Management Advisor</h3>
              <p className="text-sm text-slate-600 dark:text-slate-300 mt-2">
                Secure server-side Gemini assistant grounded strictly in real station telemetry for wastage reduction, mismatch diagnosis, and maintenance summaries.
              </p>
            </div>
            <div className="md:col-span-2 rounded-xl border border-slate-200 dark:border-slate-800 p-5">
              <Droplets className="w-5 h-5 text-sky-600 dark:text-sky-400" />
              <h3 className="text-base font-bold mt-3 text-[#0a1f3c] dark:text-white">Smart Quantity Selection</h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-1.5">
                Four selectable volume presets with administrator-configurable pricing.
              </p>
            </div>
            <div className="md:col-span-2 rounded-xl border border-slate-200 dark:border-slate-800 p-5">
              <CreditCard className="w-5 h-5 text-[#1d4ed8] dark:text-sky-400" />
              <h3 className="text-base font-bold mt-3 text-[#0a1f3c] dark:text-white">Digital Payment Verification</h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-1.5">
                Simulated UPI QR workflow with duplicate and failed-payment lockouts.
              </p>
            </div>
            <div className="md:col-span-2 rounded-xl border border-slate-200 dark:border-slate-800 p-5">
              <Activity className="w-5 h-5 text-cyan-600 dark:text-cyan-400" />
              <h3 className="text-base font-bold mt-3 text-[#0a1f3c] dark:text-white">Automated Dispensing</h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-1.5">
                Real-time animated fill visualization with automatic shutoff and emergency stop.
              </p>
            </div>
            <div className="md:col-span-3 rounded-xl border border-slate-200 dark:border-slate-800 p-5">
              <Cpu className="w-5 h-5 text-[#0a1f3c] dark:text-sky-300" />
              <h3 className="text-base font-bold mt-3 text-[#0a1f3c] dark:text-white">IoT Device Monitoring</h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-1.5">
                Live health cards for ESP32, Hall-effect flow sensor, solenoid valve, MOSFET driver, power supply, and Wi-Fi link.
              </p>
            </div>
            <div className="md:col-span-3 rounded-xl border border-slate-200 dark:border-slate-800 p-5">
              <BarChart3 className="w-5 h-5 text-sky-700 dark:text-cyan-400" />
              <h3 className="text-base font-bold mt-3 text-[#0a1f3c] dark:text-white">Water Consumption Analytics</h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-1.5">
                Interactive daily, weekly, monthly, and 90-day charts with CSV export and printable digital receipts.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* E. System Architecture */}
      <section id="architecture" className="max-w-[1280px] mx-auto px-4 sm:px-6 py-16">
        <div className="max-w-2xl mb-10">
          <p className="text-xs font-semibold text-[#1d4ed8] dark:text-sky-400 mb-2">System Architecture</p>
          <h2 className="text-3xl font-bold tracking-tight text-[#0a1f3c] dark:text-white">
            Closed-loop connected architecture from tap to cloud
          </h2>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#0d1a2d] border border-slate-200 dark:border-slate-800 p-6 sm:p-8 overflow-x-auto">
          <svg viewBox="0 0 1000 260" className="w-full min-w-[740px] h-auto" role="img" aria-label="Smart Water Station System Architecture Diagram">
            <defs>
              <marker id="arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#0284c7" />
              </marker>
            </defs>
            {/* Connections */}
            <line x1="165" y1="75" x2="225" y2="75" stroke="#0284c7" strokeWidth="2" markerEnd="url(#arrow)" />
            <line x1="385" y1="75" x2="445" y2="75" stroke="#0284c7" strokeWidth="2" markerEnd="url(#arrow)" />
            <line x1="605" y1="75" x2="665" y2="75" stroke="#0284c7" strokeWidth="2" markerEnd="url(#arrow)" />
            <line x1="745" y1="120" x2="745" y2="160" stroke="#0284c7" strokeWidth="2" markerEnd="url(#arrow)" />
            <line x1="665" y1="195" x2="605" y2="195" stroke="#0284c7" strokeWidth="2" markerEnd="url(#arrow)" />
            <line x1="445" y1="195" x2="385" y2="195" stroke="#0284c7" strokeWidth="2" markerEnd="url(#arrow)" />
            <line x1="225" y1="195" x2="165" y2="195" stroke="#0284c7" strokeWidth="2" markerEnd="url(#arrow)" />

            {/* Top Row */}
            {[
              { x: 15, y: 35, title: '1. Consumer', sub: 'Selects 250 ml–2 L', accent: '#1d4ed8' },
              { x: 230, y: 35, title: '2. Payment API', sub: 'UPI Demo & Verify', accent: '#0284c7' },
              { x: 450, y: 35, title: '3. Backend Safety', sub: 'Auth, Lock, Persist', accent: '#0a1f3c' },
              { x: 670, y: 35, title: '4. ESP32 Node', sub: 'Sim / Hardware Bridge', accent: '#0e7490' },
            ].map((node) => (
              <g key={node.title} transform={`translate(${node.x},${node.y})`}>
                <rect width="150" height="80" rx="10" fill={darkMode ? '#10243f' : '#f1f5f9'} stroke={node.accent} strokeWidth="1.5" />
                <text x="14" y="34" fontSize="13" fontWeight="700" fill={darkMode ? '#ffffff' : '#0a1f3c'}>{node.title}</text>
                <text x="14" y="56" fontSize="11" fill={darkMode ? '#94a3b8' : '#475569'}>{node.sub}</text>
              </g>
            ))}

            {/* Bottom Row */}
            {[
              { x: 670, y: 155, title: '5. Valve & Sensor', sub: 'Solenoid + Hall Flow', accent: '#0284c7' },
              { x: 450, y: 155, title: '6. Dispense Assurance', sub: 'Actual vs Target Check', accent: '#16a34a' },
              { x: 230, y: 155, title: '7. Analytics & Alerts', sub: 'KPIs, CSV & Faults', accent: '#d97706' },
              { x: 15, y: 155, title: '8. Gemini AI Advisor', sub: 'Live Data Insights', accent: '#7c3aed' },
            ].map((node) => (
              <g key={node.title} transform={`translate(${node.x},${node.y})`}>
                <rect width="150" height="80" rx="10" fill={darkMode ? '#10243f' : '#f8fafc'} stroke={node.accent} strokeWidth="1.5" />
                <text x="14" y="34" fontSize="13" fontWeight="700" fill={darkMode ? '#ffffff' : '#0a1f3c'}>{node.title}</text>
                <text x="14" y="56" fontSize="11" fill={darkMode ? '#94a3b8' : '#475569'}>{node.sub}</text>
              </g>
            ))}
          </svg>
        </div>
      </section>

      {/* F. Benefits & G. Technology Stack */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 pb-16 grid lg:grid-cols-12 gap-10">
        <div className="lg:col-span-7">
          <p className="text-xs font-semibold text-[#1d4ed8] dark:text-sky-400 mb-2">Stakeholder Benefits</p>
          <h2 className="text-2xl font-bold text-[#0a1f3c] dark:text-white mb-6">
            Built for everyone around a shared water station
          </h2>
          <div className="grid sm:grid-cols-2 gap-4">
            {[
              ['Water Consumers', 'Transparent per-litre pricing, contactless payment, verified volume receipt, and hygienic touch-minimal operation.'],
              ['Station Operators', 'Remote status visibility, instant mismatch detection, automated shutoff, and reduced manual cash reconciliation.'],
              ['Facility Administrators', 'Centralized consumption analytics, fault history, configurable pricing, and AI-assisted maintenance planning.'],
              ['Public & Shared Facilities', 'Scalable multi-station architecture ready for universities, hospitals, transit hubs, and community kiosks.'],
            ].map(([title, desc]) => (
              <div key={title} className="rounded-xl bg-white dark:bg-[#0d1a2d] border border-slate-200 dark:border-slate-800 p-5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 mb-2" />
                <h3 className="text-sm font-bold text-[#0a1f3c] dark:text-white">{title}</h3>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1.5 leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5">
          <p className="text-xs font-semibold text-[#1d4ed8] dark:text-sky-400 mb-2">Technology Stack</p>
          <h2 className="text-2xl font-bold text-[#0a1f3c] dark:text-white mb-6">Hardware &amp; Software</h2>
          <div className="rounded-xl bg-white dark:bg-[#0d1a2d] border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800 text-sm">
            {[
              ['Controller', 'ESP32 microcontroller (Wi-Fi IoT node, simulated)'],
              ['Sensors & Actuation', 'YF-S201 Hall-effect flow sensor & 12V NC solenoid valve'],
              ['Frontend', 'React 19, TypeScript, Tailwind CSS v4, Recharts, Lucide'],
              ['Backend', 'Node.js, Express REST API, server-side safety validation'],
              ['Persistence', 'Local persistent JSON DB (Firestore-ready repository)'],
              ['AI Integration', 'Gemini API via secure server-side @google/genai SDK'],
            ].map(([k, v]) => (
              <div key={k} className="px-5 py-3.5 flex items-center justify-between gap-4">
                <span className="font-semibold text-slate-900 dark:text-white shrink-0">{k}</span>
                <span className="text-slate-600 dark:text-slate-400 text-right text-xs">{v}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* H. Project Impact Banner */}
      <section id="impact" className="relative overflow-hidden border-t border-slate-200 dark:border-slate-800">
        <div className="absolute inset-0">
          <MediaImage
            src="/src/assets/images/campus_station_deployment_1798071536044.jpg"
            alt="Modern campus courtyard deployment of Smart Water Stations"
            fallbackTitle="Smart Water Station Impact"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#061325]/92 via-[#0a1f3c]/85 to-[#0a1f3c]/65" />
        </div>
        <div className="relative max-w-[1280px] mx-auto px-4 sm:px-6 py-20 text-white">
          <p className="text-xs font-semibold text-cyan-300 mb-2">Project Impact</p>
          <h2 className="text-3xl sm:text-4xl font-bold max-w-2xl" style={{ textWrap: 'balance' }}>
            Accountable hydration infrastructure designed to curb avoidable water wastage
          </h2>
          <div className="mt-8 grid sm:grid-cols-2 lg:grid-cols-5 gap-6 max-w-5xl">
            {[
              ['Transparent Dispensing', 'Every consumer receives proof of measured volume vs paid target.'],
              ['Less Wastage', 'Automatic valve shutoff removes overflow loss and open-tap runoff.'],
              ['Better Monitoring', 'Real-time alerts catch sensor drift or line faults promptly.'],
              ['Convenient Payment', 'Digital payment verification removes coin-change friction.'],
              ['Data-Driven Ops', 'Historical analytics inform station capacity and maintenance.'],
            ].map(([title, desc]) => (
              <div key={title}>
                <h3 className="text-sm font-bold text-white">{title}</h3>
                <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
          <div className="mt-10 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => onNavigate('get-water')}
              className="px-5 py-3 text-sm font-semibold bg-cyan-300 text-[#061325] hover:bg-cyan-200 rounded-lg transition-colors cursor-pointer"
            >
              Launch Get Water Flow
            </button>
            <button
              type="button"
              onClick={() => onNavigate('dashboard')}
              className="px-5 py-3 text-sm font-semibold bg-white/10 text-white hover:bg-white/20 border border-white/25 rounded-lg transition-colors cursor-pointer"
            >
              Open Admin Dashboard
            </button>
          </div>
        </div>
      </section>

      {/* I. Quiet Footer */}
      <footer className="bg-white dark:bg-[#061120] border-t border-slate-200 dark:border-slate-800 py-10">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div>
            <p className="font-bold text-sm text-[#0a1f3c] dark:text-white">SMART WATER STATION</p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Connected Water. Convenient Access. · Simulated IoT &amp; digital payment prototype for evaluation.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-5 text-xs font-medium text-slate-600 dark:text-slate-400">
            <button type="button" onClick={() => onNavigate('dashboard')} className="hover:text-slate-900 dark:hover:text-white cursor-pointer">
              Dashboard
            </button>
            <button type="button" onClick={() => onNavigate('dispense-assurance')} className="hover:text-slate-900 dark:hover:text-white cursor-pointer">
              Dispense Assurance
            </button>
            <button type="button" onClick={() => onNavigate('documentation')} className="hover:text-slate-900 dark:hover:text-white cursor-pointer">
              Documentation
            </button>
            <button type="button" onClick={() => onNavigate('test-suite')} className="hover:text-slate-900 dark:hover:text-white cursor-pointer">
              Test Suite
            </button>
            <button
              type="button"
              onClick={onToggleDarkMode}
              className="inline-flex items-center gap-1.5 hover:text-slate-900 dark:hover:text-white cursor-pointer"
            >
              {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              {darkMode ? 'Light' : 'Dark'}
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
