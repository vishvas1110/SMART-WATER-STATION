import { Download, Printer } from 'lucide-react';
import type { DashboardKpis, SystemSettings, TransactionRecord } from '../types/sws';
import { transactionsToCsv } from '../utils/waterLogic';

interface DocumentationPageProps {
  kpis: DashboardKpis;
  settings: SystemSettings;
  transactions: TransactionRecord[];
}

export function DocumentationPage({ kpis, settings, transactions }: DocumentationPageProps) {
  const downloadSpecJson = () => {
    const payload = {
      project: 'SMART WATER STATION',
      tagline: 'Connected Water. Convenient Access.',
      subtitle: 'An Affordable IoT-Based Smart Water Dispensing and Digital Payment System',
      exportedAt: new Date().toISOString(),
      currentConfig: settings,
      currentSummaryKpis: kpis,
      transactionCount: transactions.length,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'smart-water-station-technical-summary.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const downloadCsv = () => {
    const blob = new Blob([transactionsToCsv(transactions)], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'smart-water-station-transactions.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const sections: Array<[string, string, string]> = [
    ['01', 'Project Overview', 'SMART WATER STATION transforms conventional drinking-water dispensers into connected, automated, payment-enabled IoT units with verified volumetric accountability and centralized administration.'],
    ['02', 'Problem Statement', 'Manual water dispensers suffer from uncontrolled flow, unverified quantity per payment, cash/change friction, undetectable leaks or sensor failures, and high avoidable wastage.'],
    ['03', 'Proposed Solution', 'A retrofittable ESP32 node paired with a Hall-effect turbine flow sensor and normally-closed 12V DC solenoid valve links directly to a web ordering platform, payment verification service, and analytics dashboard.'],
    ['04', 'Novelty — Dispense Assurance', 'Unlike open-loop timed dispensers, every order runs closed-loop verification using Accuracy (%) = (Actual / Requested) × 100. Mismatches are never masked; actual sensor readings trigger warnings and administrator alerts.'],
    ['05', 'System Architecture', 'Consumer UI → Express REST Backend → Simulated UPI Payment Verification → Safety Interlock Engine → ESP32 Simulator → Solenoid Valve & Hall-Effect Flow Sensor → Persistent DB → Dashboard, Analytics & Gemini AI Advisor.'],
    ['06', 'Hardware Components', 'ESP32 microcontroller, YF-S201 Hall-effect water flow sensor (default 450 pulses/L), normally-closed 12V DC brass solenoid valve, MOSFET/relay driver module, regulated 12V/5V power supply, and status telemetry over Wi-Fi.'],
    ['07', 'Software Technologies', 'React 19, TypeScript, Tailwind CSS v4, Recharts, Lucide React, Node.js, Express, persistent local JSON repository (Firestore-ready), Node built-in test runner, and @google/genai server-side Interactions API.'],
    ['08', 'Working Methodology', 'Order selection calculates price from administrator settings. A pending payment reference is created with an idempotency key. Only verified Successful payments unlock a single active dispensing session per station.'],
    ['09', 'Dispensing Algorithm', '1) Confirm payment status is Successful and unused. 2) Check no critical fault or Emergency Stop latch exists. 3) Open solenoid valve. 4) Accumulate flow sensor pulses every 250 ms tick. 5) Shut valve immediately on target, timeout, fault, or Emergency Stop. 6) Compute Dispense Assurance and store receipt.'],
    ['10', 'Payment Workflow', 'Implements Initiated, Pending, Successful, Failed, and Cancelled states. Duplicate verification calls return duplicateIgnored without spawning duplicate dispensing sessions. Architected for drop-in sandbox integration with an approved UPI/payment gateway.'],
    ['11', 'IoT Communication', 'In this prototype, ESP32 heartbeats, flow pulses, valve states, and network RSSI are simulated deterministically on the server. When physical hardware is connected, MQTT/HTTPS JSON payloads map directly to the same DeviceHardwareStatus contract.'],
    ['12', 'Dispense Assurance Rules', `Accurate: within ±${settings.deviceConfig.tolerancePercent}%. Minor Mismatch: deviation between ${settings.deviceConfig.tolerancePercent}% and ${settings.deviceConfig.criticalTolerancePercent}%. Critical Mismatch: deviation above ${settings.deviceConfig.criticalTolerancePercent}%.`],
    ['13', 'Database Schema', 'Stores Users (demo role), Stations, Devices, Transactions, Payments, Sensor Readings, Alerts, Active Sessions, and Settings in atomic JSON persistence at data/sws-database.json with clean separation for Firestore migration.'],
    ['14', 'Safety Interlocks', 'Valve defaults closed. Payment verification mandatory. One active session per station. Sensor/network/ESP32/valve faults halt dispensing safely. Emergency Stop immediately closes the valve, latches the station, logs an alert, and requires safe reset only after clearing unresolved critical faults.'],
    ['15', 'Testing & Verification', 'Automated pure-logic unit tests validate Dispense Assurance math, pricing, safety rules, KPI aggregation, and CSV export. An Evaluator Test Suite executes 10 live scenarios directly against the simulator and database.'],
    ['16', 'Current Results (Dataset)', `Current stored dataset tracks ${kpis.totalTransactions} transactions totaling ${kpis.totalWaterLitres.toFixed(2)} L dispensed at ${kpis.averageAccuracyPercent.toFixed(1)}% average accuracy with ${kpis.quantityMismatches} recorded mismatch event(s).`],
    ['17', 'Limitations', 'Physical ESP32 hardware, live Hall-effect pulses, and real UPI banking settlements are simulated in this web prototype. Role selection is a demo switcher rather than authenticated RBAC.'],
    ['18', 'Future Improvements', 'Physical PCB & waterproof enclosure integration, approved payment gateway sandbox webhook verification, Firebase Firestore + Authentication production deployment, predictive maintenance forecasting, and multi-station load balancing.'],
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-[#0d1a2d] border border-slate-200 dark:border-slate-800 rounded-xl p-6">
        <div>
          <h2 className="text-xl font-bold text-[#0a1f3c] dark:text-white">Technical Documentation</h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Architecture, algorithms, safety interlocks, and generated exports for SMART WATER STATION.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 no-print">
          <button
            type="button"
            onClick={downloadSpecJson}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#0a1f3c] text-white dark:bg-sky-500 dark:text-slate-950 hover:opacity-90 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Download Summary JSON
          </button>
          <button
            type="button"
            onClick={downloadCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Export Transactions CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" />
            Print Guide
          </button>
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        {sections.map(([num, title, body]) => (
          <article
            key={num}
            className="rounded-xl bg-white dark:bg-[#0d1a2d] border border-slate-200 dark:border-slate-800 p-5"
          >
            <div className="flex items-baseline gap-2.5">
              <span className="font-mono tabular-nums text-xs font-semibold text-[#1d4ed8] dark:text-sky-400">
                {num}.
              </span>
              <h3 className="text-base font-bold text-[#0a1f3c] dark:text-white">{title}</h3>
            </div>
            <p className="mt-2.5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{body}</p>
          </article>
        ))}
      </div>
    </div>
  );
}
