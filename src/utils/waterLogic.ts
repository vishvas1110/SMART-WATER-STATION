import type {
  AlertRecord,
  AssuranceStatus,
  DashboardKpis,
  DispenseAssuranceResult,
  FaultType,
  PaymentStatus,
  QuantityOptionMl,
  Station,
  TimeframeFilter,
  TransactionRecord,
} from '../types/sws.ts';

export const QUANTITY_OPTIONS: { ml: QuantityOptionMl; label: string; shortLabel: string; subtitle: string }[] = [
  { ml: 250, label: '250 ml', shortLabel: '0.25 L', subtitle: 'Single glass' },
  { ml: 500, label: '500 ml', shortLabel: '0.50 L', subtitle: 'Standard bottle' },
  { ml: 1000, label: '1 Litre', shortLabel: '1.00 L', subtitle: 'Daily flask' },
  { ml: 2000, label: '2 Litres', shortLabel: '2.00 L', subtitle: 'Family jug' },
];

export const CRITICAL_FAULTS: FaultType[] = [
  'FLOW_SENSOR_DISCONNECTED',
  'NETWORK_INTERRUPTION',
  'VALVE_MALFUNCTION',
  'ESP32_OFFLINE',
  'EMERGENCY_STOP',
  'SENSOR_READING_ERROR',
  'STATION_UNAVAILABLE',
];

export function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export function round3(value: number): number {
  return Math.round(value * 1000) / 1000;
}

export function calculateDispenseAssurance(
  requestedLitres: number,
  actualLitres: number,
  tolerancePercent = 5,
  criticalTolerancePercent = 12
): DispenseAssuranceResult {
  const safeRequested = Math.max(0, round3(requestedLitres));
  const safeActual = Math.max(0, round3(actualLitres));

  if (safeRequested === 0) {
    return {
      requestedLitres: 0,
      actualLitres: safeActual,
      differenceLitres: safeActual,
      signedDifferenceLitres: safeActual,
      accuracyPercent: 0,
      deviationPercent: 100,
      status: 'Critical Mismatch',
      tolerancePercent,
      criticalTolerancePercent,
      summary: 'Invalid requested volume of 0.00 L.',
    };
  }

  const signedDiff = round3(safeActual - safeRequested);
  const absDiff = round3(Math.abs(signedDiff));
  const rawAccuracy = (safeActual / safeRequested) * 100;
  const accuracyPercent = round2(rawAccuracy);
  const deviationPercent = round2(Math.abs(100 - rawAccuracy));

  let status: AssuranceStatus;
  let summary: string;

  if (deviationPercent <= tolerancePercent) {
    status = 'Accurate';
    summary = `Dispensed ${safeActual.toFixed(2)} L vs ${safeRequested.toFixed(2)} L requested (${accuracyPercent.toFixed(1)}% accuracy, within ±${tolerancePercent}% tolerance).`;
  } else if (deviationPercent <= criticalTolerancePercent) {
    status = 'Minor Mismatch';
    const dir = signedDiff < 0 ? 'shortfall' : 'over-dispense';
    summary = `Minor ${dir} detected: ${absDiff.toFixed(2)} L variance (${accuracyPercent.toFixed(1)}% accuracy). Administrator notified and actual reading logged.`;
  } else {
    status = 'Critical Mismatch';
    const dir = signedDiff < 0 ? 'shortfall' : 'over-dispense';
    summary = `Critical ${dir} detected: ${absDiff.toFixed(2)} L variance (${accuracyPercent.toFixed(1)}% accuracy). Inspection recommended immediately.`;
  }

  return {
    requestedLitres: safeRequested,
    actualLitres: safeActual,
    differenceLitres: absDiff,
    signedDifferenceLitres: signedDiff,
    accuracyPercent,
    deviationPercent,
    status,
    tolerancePercent,
    criticalTolerancePercent,
    summary,
  };
}

export function calculateOrderPrice(
  quantityMl: number,
  pricing: Record<QuantityOptionMl, number>
): number {
  const validMl = [250, 500, 1000, 2000] as const;
  if (!validMl.includes(quantityMl as QuantityOptionMl)) {
    throw new Error(`Unsupported quantity: ${quantityMl} ml. Choose 250, 500, 1000, or 2000 ml.`);
  }
  const price = pricing[quantityMl as QuantityOptionMl];
  if (typeof price !== 'number' || !Number.isFinite(price) || price <= 0) {
    throw new Error(`Invalid configured price for ${quantityMl} ml.`);
  }
  return round2(price);
}

export interface AuthorizationCheckInput {
  paymentStatus: PaymentStatus | null;
  paymentAlreadyConsumed: boolean;
  stationActive: boolean;
  stationStatus: Station['status'];
  hasActiveSession: boolean;
  emergencyStopLatched: boolean;
  unresolvedCriticalAlerts: number;
}

export interface AuthorizationCheckResult {
  allowed: boolean;
  reasons: string[];
}

export function canAuthorizeDispensing(input: AuthorizationCheckInput): AuthorizationCheckResult {
  const reasons: string[] = [];

  if (input.paymentStatus !== 'Successful') {
    reasons.push(
      input.paymentStatus
        ? `Payment status is "${input.paymentStatus}". Verified successful payment is mandatory.`
        : 'No verified payment found for this order.'
    );
  }
  if (input.paymentAlreadyConsumed) {
    reasons.push('This payment reference has already authorized a dispensing session (duplicate blocked).');
  }
  if (!input.stationActive) {
    reasons.push('Station is deactivated and unavailable for dispensing.');
  }
  if (input.stationStatus === 'offline') {
    reasons.push('Station controller (ESP32) is offline.');
  }
  if (input.stationStatus === 'maintenance') {
    reasons.push('Station is currently in maintenance mode.');
  }
  if (input.hasActiveSession) {
    reasons.push('Another dispensing session is currently active on this station.');
  }
  if (input.emergencyStopLatched) {
    reasons.push('Emergency stop is latched. Perform a safe reset after clearing faults.');
  }
  if (input.unresolvedCriticalAlerts > 0) {
    reasons.push(
      `${input.unresolvedCriticalAlerts} unresolved critical fault(s) block new dispensing operations.`
    );
  }

  return {
    allowed: reasons.length === 0,
    reasons,
  };
}

export function filterTransactionsByRange(
  transactions: TransactionRecord[],
  range: TimeframeFilter,
  customStart?: string,
  customEnd?: string,
  nowMs = Date.now()
): TransactionRecord[] {
  if (range === 'today') {
    const startOfToday = new Date(nowMs);
    startOfToday.setHours(0, 0, 0, 0);
    return transactions.filter((t) => new Date(t.timestamp).getTime() >= startOfToday.getTime());
  }

  if (range === '7d' || range === '30d' || range === '90d') {
    const days = range === '7d' ? 7 : range === '30d' ? 30 : 90;
    const cutoff = nowMs - days * 24 * 60 * 60 * 1000;
    return transactions.filter((t) => new Date(t.timestamp).getTime() >= cutoff);
  }

  // Custom date range
  const startMs = customStart ? new Date(customStart).setHours(0, 0, 0, 0) : 0;
  const endMs = customEnd ? new Date(customEnd).setHours(23, 59, 59, 999) : Number.MAX_SAFE_INTEGER;
  return transactions.filter((t) => {
    const ts = new Date(t.timestamp).getTime();
    return ts >= startMs && ts <= endMs;
  });
}

export function computeDashboardKpis(
  transactions: TransactionRecord[],
  stations: Station[],
  alerts: AlertRecord[],
  allPaymentsFailedCount = 0
): DashboardKpis {
  const completedOrAttempted = transactions.filter((t) => t.paymentStatus === 'Successful');
  const totalWaterLitres = round2(
    completedOrAttempted.reduce((sum, t) => sum + (t.actualLitres || 0), 0)
  );
  const totalRevenueInr = round2(
    completedOrAttempted.reduce((sum, t) => sum + (t.amountInr || 0), 0)
  );

  const accuracyEligible = completedOrAttempted.filter(
    (t) => t.requestedLitres > 0 && t.dispensingStatus === 'Completed'
  );
  const averageAccuracyPercent =
    accuracyEligible.length > 0
      ? round2(
          accuracyEligible.reduce((sum, t) => sum + t.accuracyPercent, 0) / accuracyEligible.length
        )
      : 100;

  const quantityMismatches = transactions.filter(
    (t) => t.assuranceStatus === 'Minor Mismatch' || t.assuranceStatus === 'Critical Mismatch'
  ).length;

  const failedFromTx = transactions.filter((t) => t.paymentStatus === 'Failed').length;
  const failedPayments = Math.max(failedFromTx, allPaymentsFailedCount);

  const activeStations = stations.filter((s) => s.active && s.status !== 'offline').length;
  const averageDeviceHealthPercent =
    stations.length > 0
      ? round2(stations.reduce((sum, s) => sum + s.deviceHealthPct, 0) / stations.length)
      : 0;

  const activeCriticalAlerts = alerts.filter(
    (a) => a.severity === 'critical' && a.status !== 'resolved'
  ).length;

  return {
    totalWaterLitres,
    totalTransactions: transactions.length,
    successfulPayments: completedOrAttempted.length,
    failedPayments,
    averageAccuracyPercent,
    activeStations,
    totalStations: stations.length,
    averageDeviceHealthPercent,
    quantityMismatches,
    activeCriticalAlerts,
    totalRevenueInr,
  };
}

function escapeCsvCell(value: string | number | undefined): string {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function transactionsToCsv(transactions: TransactionRecord[]): string {
  const headers = [
    'Transaction ID',
    'Order ID',
    'Timestamp',
    'Station ID',
    'Requested (L)',
    'Actual (L)',
    'Difference (L)',
    'Accuracy (%)',
    'Assurance Status',
    'Amount (INR)',
    'Payment Status',
    'Payment Reference',
    'Dispensing Status',
    'Duration (s)',
    'Demo Seed',
  ];

  const rows = transactions.map((t) =>
    [
      t.transactionId,
      t.orderId,
      t.timestamp,
      t.stationId,
      t.requestedLitres.toFixed(2),
      t.actualLitres.toFixed(2),
      t.differenceLitres.toFixed(2),
      t.accuracyPercent.toFixed(2),
      t.assuranceStatus,
      t.amountInr.toFixed(2),
      t.paymentStatus,
      t.paymentReference,
      t.dispensingStatus,
      t.durationSeconds.toFixed(1),
      t.isDemoData ? 'Yes' : 'No',
    ]
      .map(escapeCsvCell)
      .join(',')
  );

  return [headers.join(','), ...rows].join('\n');
}

export function formatInr(amount: number): string {
  return `₹${amount.toFixed(2)}`;
}

export function formatLitres(litres: number): string {
  return `${litres.toFixed(2)} L`;
}

export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

export function formatRelativeTime(iso: string): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 10) return 'Just now';
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  return `${diffDay}d ago`;
}
