import { GoogleGenAI } from '@google/genai';
import { computeDashboardKpis, filterTransactionsByRange } from '../../src/utils/waterLogic.ts';
import { db } from '../database/store.ts';

function buildLiveDataContext(): string {
  const state = db.get();
  const failedPaymentsCount = state.payments.filter((p) => p.status === 'Failed').length;
  const kpis = computeDashboardKpis(state.transactions, state.stations, state.alerts, failedPaymentsCount);
  const todayTx = filterTransactionsByRange(state.transactions, 'today');
  const weekTx = filterTransactionsByRange(state.transactions, '7d');
  const mismatches = state.transactions.filter(
    (t) => t.assuranceStatus === 'Minor Mismatch' || t.assuranceStatus === 'Critical Mismatch'
  );
  const activeAlerts = state.alerts.filter((a) => a.status !== 'resolved');

  const todayLitres = todayTx
    .filter((t) => t.paymentStatus === 'Successful')
    .reduce((s, t) => s + t.actualLitres, 0);
  const weekLitres = weekTx
    .filter((t) => t.paymentStatus === 'Successful')
    .reduce((s, t) => s + t.actualLitres, 0);

  const faultCounts: Record<string, number> = {};
  state.alerts.forEach((a) => {
    faultCounts[a.faultType] = (faultCounts[a.faultType] ?? 0) + 1;
  });

  const stationSummaries = state.stations.map((s) => ({
    stationId: s.stationId,
    name: s.name,
    location: s.location,
    status: s.status,
    active: s.active,
    totalWaterDispensedLitres: s.totalWaterDispensedLitres,
    totalTransactions: s.totalTransactions,
    averageAccuracyPct: s.averageAccuracyPct,
    deviceHealthPct: s.deviceHealthPct,
  }));

  return JSON.stringify(
    {
      generatedAt: new Date().toISOString(),
      storageNotice: 'Local Persistent Demo Storage (some records are clearly marked demonstration seed data).',
      kpis,
      todaySummary: {
        transactions: todayTx.length,
        waterDispensedLitres: Number(todayLitres.toFixed(2)),
      },
      last7DaysSummary: {
        transactions: weekTx.length,
        waterDispensedLitres: Number(weekLitres.toFixed(2)),
      },
      stations: stationSummaries,
      recentMismatches: mismatches.slice(0, 8).map((m) => ({
        transactionId: m.transactionId,
        stationId: m.stationId,
        requestedLitres: m.requestedLitres,
        actualLitres: m.actualLitres,
        differenceLitres: m.differenceLitres,
        accuracyPercent: m.accuracyPercent,
        status: m.assuranceStatus,
        timestamp: m.timestamp,
      })),
      activeAlerts: activeAlerts.slice(0, 10).map((a) => ({
        alertId: a.alertId,
        faultType: a.faultType,
        severity: a.severity,
        stationId: a.stationId,
        component: a.component,
        status: a.status,
      })),
      faultFrequency: faultCounts,
      config: {
        tolerancePercent: state.settings.deviceConfig.tolerancePercent,
        criticalTolerancePercent: state.settings.deviceConfig.criticalTolerancePercent,
        simulatedFlowRateLpm: state.settings.deviceConfig.simulatedFlowRateLpm,
        pricingInr: state.settings.pricingInr,
      },
    },
    null,
    2
  );
}

export async function askWaterAdvisor(question: string): Promise<{
  answer: string;
  source: 'gemini' | 'unavailable';
  model: string;
  error?: string;
}> {
  const apiKey = process.env.GEMINI_API_KEY;
  const contextJson = buildLiveDataContext();

  if (!apiKey) {
    return {
      source: 'unavailable',
      model: 'gemini-helium',
      answer:
        'Live Gemini AI service is currently unavailable because GEMINI_API_KEY is not configured in the server environment. You can still review exact consumption, mismatch, and fault figures in Overview Dashboard, Dispense Assurance, Analytics, and Fault Centre.',
      error: 'GEMINI_API_KEY not configured on server.',
    };
  }

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction:
        'You are the Smart Water Station AI Water Management Advisor. Answer concisely, practically, and accurately using ONLY the live station telemetry JSON provided. Never invent numbers, stations, faults, or events that are not present in the JSON. When citing demonstration seed metrics, clearly note they come from the current station dataset. Provide actionable water conservation, calibration, or maintenance advice when relevant. Keep answers well-structured with short paragraphs or concise bullet points (under 220 words).',
      input: `Live Smart Water Station Telemetry Snapshot:\n${contextJson}\n\nUser Question: ${question}`,
      store: false,
    });

    const text = interaction.output_text?.trim();
    if (!text) {
      return {
        source: 'unavailable',
        model: 'gemini-helium',
        answer: 'The AI service returned an empty response. Please try asking again.',
        error: 'Empty output_text returned from Gemini.',
      };
    }

    return {
      source: 'gemini',
      model: 'gemini-helium',
      answer: text,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown Gemini API error';
    return {
      source: 'unavailable',
      model: 'gemini-helium',
      answer:
        'The Gemini AI service could not be reached right now. Please verify your API configuration in Settings > Secrets or try again shortly.',
      error: message,
    };
  }
}
