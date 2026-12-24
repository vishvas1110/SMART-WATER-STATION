import crypto from 'node:crypto';
import type {
  AlertRecord,
  FaultSeverity,
  FaultType,
  QuantityOptionMl,
  TransactionRecord,
} from '../../src/types/sws.ts';
import {
  CRITICAL_FAULTS,
  calculateDispenseAssurance,
  canAuthorizeDispensing,
  round2,
  round3,
} from '../../src/utils/waterLogic.ts';
import { createDefaultDevice, db } from '../database/store.ts';

export const FAULT_CATALOG: Record<
  FaultType,
  { title: string; severity: FaultSeverity; component: string; description: string; recommendedAction: string }
> = {
  FLOW_SENSOR_DISCONNECTED: {
    title: 'Flow Sensor Disconnected',
    severity: 'critical',
    component: 'YF-S201 Hall-Effect Flow Sensor',
    description: 'No pulse telemetry received from the Hall-effect sensor while expecting water flow.',
    recommendedAction: 'Verify 3-pin sensor harness, check 5V supply rail, and run Sensor Test.',
  },
  NETWORK_INTERRUPTION: {
    title: 'Network Interruption',
    severity: 'critical',
    component: 'Wi-Fi / IoT Telemetry Link',
    description: 'Station lost connectivity with the backend verification server.',
    recommendedAction: 'Restore Wi-Fi access point or wait for automatic reconnection before resuming.',
  },
  VALVE_MALFUNCTION: {
    title: 'Solenoid Valve Malfunction',
    severity: 'critical',
    component: '12V DC Solenoid Valve',
    description: 'Valve driver feedback indicates stuck coil or abnormal current draw.',
    recommendedAction: 'Cut coil power, inspect mechanical plunger, and test valve relay.',
  },
  ESP32_OFFLINE: {
    title: 'ESP32 Controller Offline',
    severity: 'critical',
    component: 'ESP32 Microcontroller',
    description: 'Heartbeat missed from the ESP32 controller exceeding configured threshold.',
    recommendedAction: 'Check regulated 5V supply, reset ESP32 module, and confirm serial status.',
  },
  PAYMENT_FAILURE: {
    title: 'Payment Verification Failure',
    severity: 'warning',
    component: 'Payment Verification Service',
    description: 'Digital payment failed or timed out; dispensing authorization remained locked.',
    recommendedAction: 'Retry payment with a new order reference if user wishes to proceed.',
  },
  QUANTITY_MISMATCH: {
    title: 'Dispensing Quantity Mismatch',
    severity: 'warning',
    component: 'Flow Sensor / Dispense Assurance',
    description: 'Measured volume differed from requested volume beyond configured tolerance.',
    recommendedAction: 'Check inlet water pressure, clean inline strainer, and recalibrate pulse factor.',
  },
  EMERGENCY_STOP: {
    title: 'Emergency Stop Activated',
    severity: 'critical',
    component: 'Safety Interlock System',
    description: 'Emergency stop immediately closed the solenoid valve and halted active dispensing.',
    recommendedAction: 'Inspect station for safety issues, clear faults, and execute a safe reset.',
  },
  SENSOR_READING_ERROR: {
    title: 'Abnormal Sensor Reading Error',
    severity: 'critical',
    component: 'Hall-Effect Flow Sensor',
    description: 'Flow sensor reported noisy or impossible pulse spikes.',
    recommendedAction: 'Inspect shielded signal wire, grounding, and optical/Hall pickup.',
  },
  DISPENSING_TIMEOUT: {
    title: 'Dispensing Timeout Exceeded',
    severity: 'warning',
    component: 'Dispensing Controller',
    description: 'Target volume was not reached within the configured dispensing timeout window.',
    recommendedAction: 'Verify supply tank water level and confirm adequate line pressure.',
  },
  STATION_UNAVAILABLE: {
    title: 'Station Unavailable',
    severity: 'critical',
    component: 'Station Management',
    description: 'Station has been marked unavailable or put into maintenance lock.',
    recommendedAction: 'Return station to active online mode when servicing is complete.',
  },
};

const activeTimers = new Map<string, NodeJS.Timeout>();

function nextId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
}

export function ensureDevice(stationId: string) {
  const state = db.get();
  const station = state.stations.find((s) => s.stationId === stationId);
  if (!station) {
    throw new Error(`Station "${stationId}" not found.`);
  }
  if (!state.devices[stationId]) {
    state.devices[stationId] = createDefaultDevice(stationId, station.deviceId);
    db.persist();
  }
  return state.devices[stationId];
}

export function getUnresolvedCriticalFaultCount(stationId: string): number {
  return db
    .get()
    .alerts.filter((a) => a.stationId === stationId && a.severity === 'critical' && a.status !== 'resolved').length;
}

export function createAlert(
  stationId: string,
  faultType: FaultType,
  overrides?: Partial<Pick<AlertRecord, 'title' | 'severity' | 'description' | 'relatedTransactionId'>>
): AlertRecord {
  const state = db.get();
  const device = ensureDevice(stationId);
  const spec = FAULT_CATALOG[faultType];
  const now = new Date().toISOString();

  const alert: AlertRecord = {
    alertId: nextId('ALT'),
    stationId,
    deviceId: device.deviceId,
    faultType,
    title: overrides?.title ?? spec.title,
    severity: overrides?.severity ?? spec.severity,
    component: spec.component,
    description: overrides?.description ?? spec.description,
    recommendedAction: spec.recommendedAction,
    status: 'active',
    createdAt: now,
    updatedAt: now,
    relatedTransactionId: overrides?.relatedTransactionId,
    isDemoData: false,
  };

  state.alerts.unshift(alert);

  // Sync device hardware state immediately for realism
  if (!device.activeFaults.includes(faultType) && alert.severity === 'critical') {
    device.activeFaults.push(faultType);
  }
  const station = state.stations.find((s) => s.stationId === stationId);

  switch (faultType) {
    case 'FLOW_SENSOR_DISCONNECTED':
      device.flowSensor.health = 'disconnected';
      device.flowSensor.active = false;
      device.flowSensor.flowRateLpm = 0;
      if (station) station.status = 'fault';
      break;
    case 'SENSOR_READING_ERROR':
      device.flowSensor.health = 'fault';
      if (station) station.status = 'fault';
      break;
    case 'NETWORK_INTERRUPTION':
      device.network.online = false;
      device.network.connectionQuality = 'offline';
      device.network.rssiDbm = -110;
      if (station) {
        station.connectivity = 'offline';
        station.signalStrengthPct = 0;
        station.status = 'offline';
      }
      break;
    case 'ESP32_OFFLINE':
      device.esp32.connected = false;
      device.esp32.health = 'offline';
      device.network.online = false;
      if (station) {
        station.connectivity = 'offline';
        station.status = 'offline';
      }
      break;
    case 'VALVE_MALFUNCTION':
      device.solenoidValve.operatingStatus = 'fault';
      device.solenoidValve.faultStatus = 'coil_fault';
      device.solenoidValve.state = 'closed';
      if (station) station.status = 'fault';
      break;
    case 'EMERGENCY_STOP':
      device.emergencyStopLatched = true;
      device.solenoidValve.state = 'closed';
      device.solenoidValve.operatingStatus = 'locked';
      device.flowSensor.active = false;
      device.flowSensor.flowRateLpm = 0;
      if (station) station.status = 'fault';
      break;
    case 'STATION_UNAVAILABLE':
      if (station) {
        station.active = false;
        station.status = 'maintenance';
      }
      break;
    default:
      break;
  }

  // Any critical fault interrupts an active dispensing session safely
  if (alert.severity === 'critical') {
    const active = state.activeSessions[stationId];
    if (active && active.status === 'Dispensing') {
      stopDispensingInternal(
        stationId,
        faultType === 'EMERGENCY_STOP' ? 'EmergencyStopped' : 'Interrupted',
        `Halted automatically due to: ${alert.title}`
      );
    }
  }

  db.recomputeStationMetrics(stationId);
  db.persist();
  return alert;
}

export function resolveAlert(alertId: string): AlertRecord {
  const state = db.get();
  const alert = state.alerts.find((a) => a.alertId === alertId);
  if (!alert) throw new Error(`Alert "${alertId}" not found.`);

  const now = new Date().toISOString();
  alert.status = 'resolved';
  alert.updatedAt = now;
  alert.resolvedAt = now;

  const device = ensureDevice(alert.stationId);
  device.activeFaults = device.activeFaults.filter((f) => f !== alert.faultType);

  const hasRemaining = (type: FaultType) =>
    state.alerts.some(
      (a) => a.stationId === alert.stationId && a.faultType === type && a.status !== 'resolved'
    );

  if (alert.faultType === 'FLOW_SENSOR_DISCONNECTED' && !hasRemaining('FLOW_SENSOR_DISCONNECTED')) {
    device.flowSensor.health = 'healthy';
  }
  if (alert.faultType === 'SENSOR_READING_ERROR' && !hasRemaining('SENSOR_READING_ERROR')) {
    device.flowSensor.health = 'healthy';
  }
  if (alert.faultType === 'NETWORK_INTERRUPTION' && !hasRemaining('NETWORK_INTERRUPTION')) {
    device.network.online = true;
    device.network.connectionQuality = 'excellent';
    device.network.rssiDbm = -56;
  }
  if (alert.faultType === 'ESP32_OFFLINE' && !hasRemaining('ESP32_OFFLINE')) {
    device.esp32.connected = true;
    device.esp32.health = 'healthy';
    device.network.online = true;
    device.network.connectionQuality = 'excellent';
  }
  if (alert.faultType === 'VALVE_MALFUNCTION' && !hasRemaining('VALVE_MALFUNCTION')) {
    device.solenoidValve.faultStatus = 'none';
    device.solenoidValve.operatingStatus = device.emergencyStopLatched ? 'locked' : 'ready';
  }
  if (alert.faultType === 'STATION_UNAVAILABLE' && !hasRemaining('STATION_UNAVAILABLE')) {
    const st = state.stations.find((s) => s.stationId === alert.stationId);
    if (st) st.active = true;
  }
  if (alert.faultType === 'EMERGENCY_STOP' && !hasRemaining('EMERGENCY_STOP')) {
    device.emergencyStopLatched = false;
    device.solenoidValve.operatingStatus = 'ready';
  }

  const remainingCritical = getUnresolvedCriticalFaultCount(alert.stationId);
  const station = state.stations.find((s) => s.stationId === alert.stationId);
  if (station && remainingCritical === 0) {
    station.connectivity = 'online';
    station.signalStrengthPct = 92;
    station.status = station.active ? 'online' : 'maintenance';
    device.emergencyStopLatched = false;
    device.solenoidValve.operatingStatus = 'ready';
  }

  db.recomputeStationMetrics(alert.stationId);
  db.persist();
  return alert;
}

export function acknowledgeAlert(alertId: string): AlertRecord {
  const state = db.get();
  const alert = state.alerts.find((a) => a.alertId === alertId);
  if (!alert) throw new Error(`Alert "${alertId}" not found.`);
  alert.status = alert.status === 'resolved' ? 'resolved' : 'acknowledged';
  alert.updatedAt = new Date().toISOString();
  db.persist();
  return alert;
}

export function clearTimer(stationId: string): void {
  const t = activeTimers.get(stationId);
  if (t) {
    clearInterval(t);
    activeTimers.delete(stationId);
  }
}

export function startDispensingSession(params: {
  stationId: string;
  paymentId: string;
  simulatedMismatchLitres?: number;
  fastMode?: boolean;
}) {
  const state = db.get();
  const station = state.stations.find((s) => s.stationId === params.stationId);
  if (!station) throw new Error(`Station "${params.stationId}" not found.`);

  const payment = state.payments.find((p) => p.paymentId === params.paymentId);
  const device = ensureDevice(params.stationId);
  const currentActive = state.activeSessions[params.stationId];
  const hasActive = Boolean(currentActive && currentActive.status === 'Dispensing');
  const unresolvedCritical = getUnresolvedCriticalFaultCount(params.stationId);

  const authCheck = canAuthorizeDispensing({
    paymentStatus: payment?.status ?? null,
    paymentAlreadyConsumed: Boolean(payment?.consumedBySessionId),
    stationActive: station.active,
    stationStatus: station.status,
    hasActiveSession: hasActive,
    emergencyStopLatched: device.emergencyStopLatched,
    unresolvedCriticalAlerts: unresolvedCritical,
  });

  if (!authCheck.allowed || !payment) {
    const error = new Error(authCheck.reasons.join(' '));
    (error as Error & { statusCode?: number; reasons?: string[] }).statusCode = 409;
    (error as Error & { reasons?: string[] }).reasons = authCheck.reasons;
    throw error;
  }

  const sessionId = nextId('SES');
  const requestedLitres = payment.quantityMl / 1000;
  const mismatch =
    typeof params.simulatedMismatchLitres === 'number' && Number.isFinite(params.simulatedMismatchLitres)
      ? params.simulatedMismatchLitres
      : 0;
  const targetActualLitres = Math.max(0.05, round3(requestedLitres - mismatch));
  const now = new Date().toISOString();

  // Lock payment immediately to guarantee no duplicate authorization
  payment.consumedBySessionId = sessionId;
  payment.updatedAt = now;

  const session = {
    sessionId,
    orderId: payment.orderId,
    paymentId: payment.paymentId,
    stationId: station.stationId,
    deviceId: device.deviceId,
    requestedMl: payment.quantityMl as QuantityOptionMl,
    requestedLitres,
    actualLitres: 0,
    remainingLitres: requestedLitres,
    flowRateLpm: state.settings.deviceConfig.simulatedFlowRateLpm,
    progressPercent: 0,
    status: 'Dispensing' as const,
    valveState: 'open' as const,
    sensorActive: true,
    startedAt: now,
    elapsedSeconds: 0,
    simulatedMismatchLitres: mismatch,
  };

  state.activeSessions[station.stationId] = session;
  station.status = 'dispensing';
  device.solenoidValve.state = 'open';
  device.solenoidValve.operatingStatus = 'dispensing';
  device.flowSensor.active = true;
  device.flowSensor.flowRateLpm = session.flowRateLpm;
  device.flowSensor.measuredLitres = 0;
  device.esp32.lastCommunication = now;
  device.network.lastUpdate = now;

  db.persist();

  // Simulated hardware loop (ticks every 250ms; 10x faster when fastMode requested by automated test)
  const tickMs = 250;
  const stepSeconds = params.fastMode ? 1.5 : 0.25;
  const stepLitres = (session.flowRateLpm / 60) * stepSeconds;

  clearTimer(station.stationId);
  const interval = setInterval(() => {
    const liveSession = db.get().activeSessions[station.stationId];
    if (!liveSession || liveSession.status !== 'Dispensing') {
      clearTimer(station.stationId);
      return;
    }

    const liveDevice = ensureDevice(station.stationId);
    const liveCfg = db.get().settings.deviceConfig;

    liveSession.elapsedSeconds = round2(liveSession.elapsedSeconds + stepSeconds);
    if (liveSession.elapsedSeconds >= liveCfg.dispensingTimeoutSeconds) {
      createAlert(station.stationId, 'DISPENSING_TIMEOUT', {
        description: `Session ${liveSession.sessionId} reached timeout (${liveCfg.dispensingTimeoutSeconds}s). Valve closed safely.`,
      });
      stopDispensingInternal(station.stationId, 'Interrupted', 'Dispensing timeout exceeded');
      return;
    }

    // Small realistic ripple in flow rate (sensor never altered post-hoc)
    const jitter = ((Math.sin(liveSession.elapsedSeconds * 3.1) * 0.4) + 1) * 0.3;
    const instantaneousRate = round2(liveCfg.simulatedFlowRateLpm - 0.15 + jitter);
    liveSession.flowRateLpm = instantaneousRate;

    const nextMeasured = round3(Math.min(targetActualLitres, liveSession.actualLitres + stepLitres));
    liveSession.actualLitres = nextMeasured;
    liveSession.remainingLitres = round3(Math.max(0, liveSession.requestedLitres - nextMeasured));
    liveSession.progressPercent = round2(
      Math.min(100, (nextMeasured / Math.max(0.001, liveSession.requestedLitres)) * 100)
    );

    liveDevice.flowSensor.flowRateLpm = instantaneousRate;
    liveDevice.flowSensor.measuredLitres = nextMeasured;
    liveDevice.esp32.lastCommunication = new Date().toISOString();
    liveDevice.network.lastUpdate = liveDevice.esp32.lastCommunication;

    // Log sensor reading periodically
    if (Math.round(liveSession.elapsedSeconds * 4) % 4 === 0 || nextMeasured >= targetActualLitres) {
      db.get().sensorReadings.unshift({
        readingId: nextId('RDG'),
        deviceId: liveDevice.deviceId,
        stationId: station.stationId,
        sessionId: liveSession.sessionId,
        flowRateLpm: instantaneousRate,
        quantityLitres: nextMeasured,
        pulseCount: Math.round(nextMeasured * liveCfg.flowCalibrationPulsesPerLitre),
        timestamp: liveDevice.esp32.lastCommunication,
      });
      if (db.get().sensorReadings.length > 200) {
        db.get().sensorReadings.length = 200;
      }
    }

    if (nextMeasured >= targetActualLitres) {
      finalizeDispensingSession(station.stationId, 'Completed');
    } else {
      db.persist();
    }
  }, tickMs);

  activeTimers.set(station.stationId, interval);

  return session;
}

export function stopDispensingInternal(
  stationId: string,
  endStatus: 'Interrupted' | 'EmergencyStopped',
  reason?: string
) {
  clearTimer(stationId);
  const state = db.get();
  const session = state.activeSessions[stationId];
  if (!session) return null;

  if (session.status !== 'Dispensing' && session.status !== 'Authorized') {
    return session;
  }

  session.errorMessage = reason;
  return finalizeDispensingSession(stationId, endStatus);
}

export function finalizeDispensingSession(
  stationId: string,
  finalStatus: 'Completed' | 'Interrupted' | 'EmergencyStopped'
) {
  clearTimer(stationId);
  const state = db.get();
  const session = state.activeSessions[stationId];
  if (!session) return null;
  if (session.transactionId) return session;

  const device = ensureDevice(stationId);
  const station = state.stations.find((s) => s.stationId === stationId);
  const payment = state.payments.find((p) => p.paymentId === session.paymentId);
  const now = new Date().toISOString();

  // Close solenoid valve immediately
  device.solenoidValve.state = 'closed';
  device.solenoidValve.operatingStatus = device.emergencyStopLatched ? 'locked' : 'ready';
  device.flowSensor.active = false;
  device.flowSensor.flowRateLpm = 0;
  device.esp32.lastCommunication = now;
  device.network.lastUpdate = now;

  session.status = finalStatus;
  session.valveState = 'closed';
  session.sensorActive = false;
  session.flowRateLpm = 0;
  session.completedAt = now;

  const cfg = state.settings.deviceConfig;
  const assurance = calculateDispenseAssurance(
    session.requestedLitres,
    session.actualLitres,
    cfg.tolerancePercent,
    cfg.criticalTolerancePercent
  );
  session.assurance = assurance;

  const transactionId = nextId('TXN');
  session.transactionId = transactionId;

  const tx: TransactionRecord = {
    transactionId,
    orderId: session.orderId,
    paymentId: session.paymentId,
    stationId: session.stationId,
    stationName: station?.name ?? session.stationId,
    requestedMl: session.requestedMl,
    requestedLitres: session.requestedLitres,
    actualLitres: assurance.actualLitres,
    differenceLitres: assurance.differenceLitres,
    accuracyPercent: assurance.accuracyPercent,
    assuranceStatus: assurance.status,
    amountInr: payment?.amountInr ?? 0,
    paymentStatus: payment?.status ?? 'Successful',
    paymentReference: payment?.reference ?? 'N/A',
    dispensingStatus: finalStatus,
    durationSeconds: session.elapsedSeconds,
    timestamp: now,
    notes: session.errorMessage ?? assurance.summary,
    isDemoData: false,
  };

  state.transactions.unshift(tx);

  if (station) {
    const unresolvedCritical = getUnresolvedCriticalFaultCount(stationId);
    station.status = unresolvedCritical > 0 ? 'fault' : station.active ? 'online' : 'maintenance';
  }

  // Trigger Dispense Assurance alert when mismatch occurs
  if (assurance.status !== 'Accurate' && finalStatus === 'Completed') {
    createAlert(stationId, 'QUANTITY_MISMATCH', {
      title: `${assurance.status}: ${session.requestedLitres.toFixed(2)} L vs ${assurance.actualLitres.toFixed(2)} L`,
      severity: assurance.status === 'Critical Mismatch' ? 'critical' : 'warning',
      description: assurance.summary,
      relatedTransactionId: transactionId,
    });
  }

  db.recomputeStationMetrics(stationId);
  db.persist();
  return session;
}

export function triggerEmergencyStop(stationId: string, reason = 'Operator activated Emergency Stop button.') {
  const alert = createAlert(stationId, 'EMERGENCY_STOP', {
    description: `${reason} Solenoid valve closed immediately and dispensing halted.`,
  });
  const session = db.get().activeSessions[stationId] ?? null;
  return { alert, session };
}

export function safeResetStation(stationId: string) {
  const state = db.get();
  const device = ensureDevice(stationId);
  const nonEstopCritical = state.alerts.filter(
    (a) =>
      a.stationId === stationId &&
      a.severity === 'critical' &&
      a.status !== 'resolved' &&
      a.faultType !== 'EMERGENCY_STOP'
  );

  if (nonEstopCritical.length > 0) {
    const err = new Error(
      `Cannot complete safe reset while ${nonEstopCritical.length} unresolved critical fault(s) remain: ${nonEstopCritical.map((a) => a.title).join(', ')}.`
    );
    (err as Error & { statusCode?: number }).statusCode = 409;
    throw err;
  }

  // Resolve any active Emergency Stop alerts
  const now = new Date().toISOString();
  state.alerts.forEach((a) => {
    if (a.stationId === stationId && a.faultType === 'EMERGENCY_STOP' && a.status !== 'resolved') {
      a.status = 'resolved';
      a.updatedAt = now;
      a.resolvedAt = now;
    }
  });

  device.emergencyStopLatched = false;
  device.activeFaults = device.activeFaults.filter((f) => f !== 'EMERGENCY_STOP');
  device.solenoidValve.state = 'closed';
  device.solenoidValve.operatingStatus = 'ready';
  device.solenoidValve.faultStatus = 'none';
  device.flowSensor.active = false;
  device.flowSensor.flowRateLpm = 0;
  device.flowSensor.health = 'healthy';
  device.esp32.connected = true;
  device.esp32.health = 'healthy';
  device.network.online = true;
  device.network.connectionQuality = 'excellent';
  device.network.lastUpdate = now;

  const station = state.stations.find((s) => s.stationId === stationId);
  if (station) {
    station.status = station.active ? 'online' : 'maintenance';
    station.connectivity = 'online';
  }

  // Clear finished session from live pointer so new orders start cleanly
  if (state.activeSessions[stationId] && state.activeSessions[stationId].status !== 'Dispensing') {
    delete state.activeSessions[stationId];
  }

  db.recomputeStationMetrics(stationId);
  db.persist();
  return { device, station };
}

export function runDeviceSelfTest(stationId: string, component: 'sensor' | 'valve' | 'connection') {
  const device = ensureDevice(stationId);
  const now = new Date().toISOString();
  device.esp32.lastCommunication = now;
  device.network.lastUpdate = now;

  if (component === 'sensor') {
    const ok = device.flowSensor.health === 'healthy';
    return {
      component: 'Flow Sensor',
      passed: ok,
      message: ok
        ? `Hall-effect sensor responded nominally (${device.flowSensor.pulsesPerLitre} pulses/L calibrated).`
        : `Sensor health is "${device.flowSensor.health}". Resolve sensor fault before dispensing.`,
      timestamp: now,
    };
  }

  if (component === 'valve') {
    const ok = device.solenoidValve.faultStatus === 'none' && !device.emergencyStopLatched;
    return {
      component: 'Solenoid Valve',
      passed: ok,
      message: ok
        ? '12V DC normally-closed solenoid valve actuation pulse acknowledged and returned to closed state.'
        : device.emergencyStopLatched
        ? 'Valve locked by Emergency Stop interlock.'
        : `Valve fault detected: ${device.solenoidValve.faultStatus}.`,
      timestamp: now,
    };
  }

  const ok = device.network.online && device.esp32.connected;
  return {
    component: 'Network & ESP32',
    passed: ok,
    message: ok
      ? `ESP32 (${device.esp32.id}) connected over simulated link (RSSI ${device.network.rssiDbm} dBm, ${device.network.connectionQuality}).`
      : 'Controller or network is currently offline.',
    timestamp: now,
  };
}

export function isCriticalFault(fault: FaultType): boolean {
  return CRITICAL_FAULTS.includes(fault);
}
