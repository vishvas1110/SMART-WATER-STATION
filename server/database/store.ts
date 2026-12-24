import fs from 'node:fs';
import path from 'node:path';
import type {
  AlertRecord,
  DeviceHardwareStatus,
  DispensingSession,
  PaymentRecord,
  QuantityOptionMl,
  SensorReading,
  Station,
  SystemSettings,
  TransactionRecord,
} from '../../src/types/sws.ts';
import { calculateDispenseAssurance, round2 } from '../../src/utils/waterLogic.ts';

export interface DatabaseSchema {
  version: number;
  updatedAt: string;
  stations: Station[];
  devices: Record<string, DeviceHardwareStatus>;
  transactions: TransactionRecord[];
  payments: PaymentRecord[];
  alerts: AlertRecord[];
  sensorReadings: SensorReading[];
  activeSessions: Record<string, DispensingSession>;
  settings: SystemSettings;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'sws-database.json');

export function createDefaultSettings(): SystemSettings {
  return {
    pricingInr: {
      250: 3,
      500: 5,
      1000: 10,
      2000: 18,
    },
    deviceConfig: {
      esp32DeviceId: 'ESP32-SWS-001',
      flowSensorModel: 'YF-S201 Hall-Effect Flow Sensor',
      solenoidValveModel: '12V DC Normally-Closed Brass Solenoid',
      flowCalibrationPulsesPerLitre: 450,
      maxQuantityMl: 2000,
      dispensingTimeoutSeconds: 45,
      tolerancePercent: 5,
      criticalTolerancePercent: 12,
      networkSsid: 'SWS-Campus-IoT-2.4G',
      mqttBrokerLabel: 'Simulated MQTT Telemetry Bus (Local)',
      heartbeatIntervalSeconds: 3,
      simulatedFlowRateLpm: 12,
    },
    storageMode: 'local-persistent-json',
    demoModeLabel: 'Local Persistent Demo Storage (Firestore-ready repository)',
  };
}

export function createDefaultDevice(stationId: string, deviceId: string): DeviceHardwareStatus {
  const now = new Date().toISOString();
  return {
    deviceId,
    stationId,
    esp32: {
      id: deviceId,
      connected: true,
      health: 'healthy',
      firmware: 'SWS-ESP32 Firmware (Sim)',
      uptimeSeconds: 184320,
      temperatureC: 36.4,
      lastCommunication: now,
    },
    flowSensor: {
      model: 'YF-S201 Hall-Effect Flow Sensor',
      active: false,
      health: 'healthy',
      flowRateLpm: 0,
      measuredLitres: 0,
      pulsesPerLitre: 450,
    },
    solenoidValve: {
      model: '12V DC Normally-Closed Solenoid',
      state: 'closed',
      operatingStatus: 'ready',
      faultStatus: 'none',
    },
    driverCircuit: {
      model: 'MOSFET / Relay Driver Module',
      status: 'normal',
      voltageV: 12.1,
    },
    powerSupply: {
      inputV: 12.0,
      rail5v: 5.02,
      status: 'stable',
    },
    network: {
      online: true,
      connectionQuality: 'excellent',
      rssiDbm: -56,
      lastUpdate: now,
      protocol: 'HTTPS / Simulated Telemetry',
    },
    activeFaults: [],
    emergencyStopLatched: false,
    simulated: true,
  };
}

export function createSeedDatabase(): DatabaseSchema {
  const now = Date.now();
  const stationId = 'SWS-001';
  const deviceId = 'ESP32-SWS-001';
  const settings = createDefaultSettings();

  const sampleDefs: Array<{
    daysAgo: number;
    hourOffset: number;
    ml: QuantityOptionMl;
    actualLitres: number;
    failedPayment?: boolean;
    notes?: string;
  }> = [
    // Today's demonstration activity
    { daysAgo: 0, hourOffset: 1, ml: 1000, actualLitres: 0.99, notes: 'Routine morning refill (demo seed)' },
    { daysAgo: 0, hourOffset: 2.5, ml: 500, actualLitres: 0.5, notes: 'Standard bottle refill (demo seed)' },
    { daysAgo: 0, hourOffset: 4, ml: 2000, actualLitres: 1.8, notes: 'Prompt reference example: 2.00 L requested vs 1.80 L measured (90%)' },
    { daysAgo: 0, hourOffset: 5, ml: 250, actualLitres: 0.25, notes: 'Quick cup refill (demo seed)' },
    // Last 7 days
    { daysAgo: 1, hourOffset: 3, ml: 1000, actualLitres: 0.98 },
    { daysAgo: 1, hourOffset: 6, ml: 500, actualLitres: 0.49 },
    { daysAgo: 2, hourOffset: 2, ml: 2000, actualLitres: 1.98 },
    { daysAgo: 2, hourOffset: 8, ml: 1000, actualLitres: 0.97 },
    { daysAgo: 3, hourOffset: 4, ml: 500, actualLitres: 0.5 },
    { daysAgo: 3, hourOffset: 7, ml: 2000, actualLitres: 1.72, notes: 'Temporary line pressure drop detected (demo seed)' },
    { daysAgo: 4, hourOffset: 1, ml: 1000, actualLitres: 1.0 },
    { daysAgo: 5, hourOffset: 5, ml: 250, actualLitres: 0.25 },
    { daysAgo: 5, hourOffset: 9, ml: 1000, actualLitres: 0.99 },
    { daysAgo: 6, hourOffset: 3, ml: 500, actualLitres: 0.5, failedPayment: true, notes: 'Simulated UPI timeout (demo seed)' },
    { daysAgo: 6, hourOffset: 4, ml: 500, actualLitres: 0.49 },
    // 8–30 days ago
    { daysAgo: 8, hourOffset: 5, ml: 2000, actualLitres: 1.97 },
    { daysAgo: 10, hourOffset: 4, ml: 1000, actualLitres: 0.98 },
    { daysAgo: 12, hourOffset: 6, ml: 500, actualLitres: 0.46, notes: 'Minor flow drift before calibration (demo seed)' },
    { daysAgo: 15, hourOffset: 3, ml: 2000, actualLitres: 1.99 },
    { daysAgo: 18, hourOffset: 2, ml: 1000, actualLitres: 0.99 },
    { daysAgo: 21, hourOffset: 7, ml: 500, actualLitres: 0.5 },
    { daysAgo: 24, hourOffset: 4, ml: 250, actualLitres: 0.24 },
    { daysAgo: 27, hourOffset: 5, ml: 2000, actualLitres: 2.0 },
    // Older than 30 days (for 90d analytics)
    { daysAgo: 38, hourOffset: 4, ml: 1000, actualLitres: 0.98 },
    { daysAgo: 52, hourOffset: 6, ml: 2000, actualLitres: 1.95 },
    { daysAgo: 67, hourOffset: 3, ml: 500, actualLitres: 0.49 },
  ];

  const transactions: TransactionRecord[] = [];
  const payments: PaymentRecord[] = [];
  const alerts: AlertRecord[] = [];
  const sensorReadings: SensorReading[] = [];

  sampleDefs.forEach((def, idx) => {
    const seq = String(sampleDefs.length - idx).padStart(4, '0');
    const tsMs = now - def.daysAgo * 86400000 - def.hourOffset * 3600000;
    const timestamp = new Date(tsMs).toISOString();
    const orderId = `ORD-DEMO-${seq}`;
    const paymentId = `PAY-DEMO-${seq}`;
    const transactionId = `TXN-DEMO-${seq}`;
    const reference = `UPI-DEMO-${100000 + idx * 173}`;
    const requestedLitres = def.ml / 1000;
    const amountInr = settings.pricingInr[def.ml];

    const paymentStatus = def.failedPayment ? 'Failed' : 'Successful';
    payments.push({
      paymentId,
      orderId,
      stationId,
      quantityMl: def.ml,
      amountInr,
      method: idx % 2 === 0 ? 'UPI Demo (QR)' : 'UPI Demo (ID)',
      status: paymentStatus,
      reference,
      idempotencyKey: `idem-demo-${seq}`,
      verifiedAt: def.failedPayment ? undefined : timestamp,
      createdAt: timestamp,
      updatedAt: timestamp,
      failureReason: def.failedPayment ? 'Simulated bank response timeout' : undefined,
      isDemoData: true,
      consumedBySessionId: def.failedPayment ? undefined : `SES-DEMO-${seq}`,
    });

    if (def.failedPayment) {
      transactions.push({
        transactionId,
        orderId,
        paymentId,
        stationId,
        stationName: 'Smart Water Station 01',
        requestedMl: def.ml,
        requestedLitres,
        actualLitres: 0,
        differenceLitres: requestedLitres,
        accuracyPercent: 0,
        assuranceStatus: 'Critical Mismatch',
        amountInr,
        paymentStatus: 'Failed',
        paymentReference: reference,
        dispensingStatus: 'Failed',
        durationSeconds: 0,
        timestamp,
        notes: def.notes,
        isDemoData: true,
      });

      alerts.push({
        alertId: `ALT-DEMO-PAY-${seq}`,
        stationId,
        deviceId,
        faultType: 'PAYMENT_FAILURE',
        title: 'Simulated Payment Verification Failed',
        severity: 'warning',
        component: 'Payment Gateway (Demo)',
        description: `Order ${orderId} payment failed; dispensing authorization was blocked automatically.`,
        recommendedAction: 'User may retry payment with a new order reference.',
        status: 'resolved',
        createdAt: timestamp,
        updatedAt: timestamp,
        resolvedAt: new Date(tsMs + 120000).toISOString(),
        relatedTransactionId: transactionId,
        isDemoData: true,
      });
      return;
    }

    const assurance = calculateDispenseAssurance(
      requestedLitres,
      def.actualLitres,
      settings.deviceConfig.tolerancePercent,
      settings.deviceConfig.criticalTolerancePercent
    );
    const durationSeconds = round2((requestedLitres / settings.deviceConfig.simulatedFlowRateLpm) * 60);

    transactions.push({
      transactionId,
      orderId,
      paymentId,
      stationId,
      stationName: 'Smart Water Station 01',
      requestedMl: def.ml,
      requestedLitres,
      actualLitres: assurance.actualLitres,
      differenceLitres: assurance.differenceLitres,
      accuracyPercent: assurance.accuracyPercent,
      assuranceStatus: assurance.status,
      amountInr,
      paymentStatus: 'Successful',
      paymentReference: reference,
      dispensingStatus: 'Completed',
      durationSeconds,
      timestamp,
      notes: def.notes ?? 'Demonstration record',
      isDemoData: true,
    });

    sensorReadings.push({
      readingId: `RDG-DEMO-${seq}`,
      deviceId,
      stationId,
      sessionId: `SES-DEMO-${seq}`,
      flowRateLpm: settings.deviceConfig.simulatedFlowRateLpm,
      quantityLitres: assurance.actualLitres,
      pulseCount: Math.round(assurance.actualLitres * settings.deviceConfig.flowCalibrationPulsesPerLitre),
      timestamp,
    });

    if (assurance.status !== 'Accurate') {
      alerts.push({
        alertId: `ALT-DEMO-MM-${seq}`,
        stationId,
        deviceId,
        faultType: 'QUANTITY_MISMATCH',
        title: `${assurance.status}: ${requestedLitres.toFixed(2)} L vs ${assurance.actualLitres.toFixed(2)} L`,
        severity: assurance.status === 'Critical Mismatch' ? 'critical' : 'warning',
        component: 'Hall-Effect Flow Sensor',
        description: assurance.summary,
        recommendedAction: 'Inspect inlet water pressure, check impeller for debris, and verify pulse calibration.',
        status: def.daysAgo === 0 ? 'active' : 'resolved',
        createdAt: timestamp,
        updatedAt: timestamp,
        resolvedAt: def.daysAgo === 0 ? undefined : new Date(tsMs + 3600000).toISOString(),
        relatedTransactionId: transactionId,
        isDemoData: true,
      });
    }
  });

  // Sort newest first
  transactions.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  payments.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  alerts.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const completed = transactions.filter((t) => t.paymentStatus === 'Successful' && t.dispensingStatus === 'Completed');
  const totalWater = round2(completed.reduce((sum, t) => sum + t.actualLitres, 0));
  const avgAccuracy =
    completed.length > 0
      ? round2(completed.reduce((sum, t) => sum + t.accuracyPercent, 0) / completed.length)
      : 100;

  const station: Station = {
    stationId,
    name: 'Smart Water Station 01',
    location: 'Demo Location',
    deviceId,
    status: 'online',
    active: true,
    connectivity: 'online',
    signalStrengthPct: 92,
    deviceHealthPct: 97,
    totalWaterDispensedLitres: totalWater,
    totalTransactions: transactions.length,
    averageAccuracyPct: avgAccuracy,
    lastCommunication: new Date().toISOString(),
    isSimulated: true,
  };

  return {
    version: 1,
    updatedAt: new Date().toISOString(),
    stations: [station],
    devices: {
      [stationId]: createDefaultDevice(stationId, deviceId),
    },
    transactions,
    payments,
    alerts,
    sensorReadings,
    activeSessions: {},
    settings,
  };
}

class LocalJsonStore {
  private data: DatabaseSchema;

  constructor() {
    this.data = this.load();
  }

  private ensureDir(): void {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
  }

  private load(): DatabaseSchema {
    try {
      this.ensureDir();
      if (fs.existsSync(DB_FILE)) {
        const raw = fs.readFileSync(DB_FILE, 'utf-8');
        const parsed = JSON.parse(raw) as DatabaseSchema;
        if (parsed && Array.isArray(parsed.stations) && parsed.settings) {
          return parsed;
        }
      }
    } catch {
      // Fallback to fresh seed if corrupted
    }
    const seed = createSeedDatabase();
    this.data = seed;
    this.persist();
    return seed;
  }

  public get(): DatabaseSchema {
    return this.data;
  }

  public persist(): void {
    this.ensureDir();
    this.data.updatedAt = new Date().toISOString();
    const tmpFile = `${DB_FILE}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(this.data, null, 2), 'utf-8');
    fs.renameSync(tmpFile, DB_FILE);
  }

  public recomputeStationMetrics(stationId: string): void {
    const station = this.data.stations.find((s) => s.stationId === stationId);
    if (!station) return;
    const stationTx = this.data.transactions.filter((t) => t.stationId === stationId);
    const completed = stationTx.filter((t) => t.paymentStatus === 'Successful' && t.dispensingStatus === 'Completed');
    station.totalWaterDispensedLitres = round2(completed.reduce((s, t) => s + t.actualLitres, 0));
    station.totalTransactions = stationTx.length;
    station.averageAccuracyPct =
      completed.length > 0
        ? round2(completed.reduce((s, t) => s + t.accuracyPercent, 0) / completed.length)
        : 100;
    const activeCritical = this.data.alerts.filter(
      (a) => a.stationId === stationId && a.severity === 'critical' && a.status !== 'resolved'
    ).length;
    const activeWarn = this.data.alerts.filter(
      (a) => a.stationId === stationId && a.severity === 'warning' && a.status !== 'resolved'
    ).length;
    station.deviceHealthPct = Math.max(20, Math.min(100, 100 - activeCritical * 25 - activeWarn * 3));
    station.lastCommunication = new Date().toISOString();
  }

  public resetToSeed(): DatabaseSchema {
    this.data = createSeedDatabase();
    this.persist();
    return this.data;
  }
}

export const db = new LocalJsonStore();
