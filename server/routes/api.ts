import express from 'express';
import crypto from 'node:crypto';
import type { FaultType, QuantityOptionMl, TimeframeFilter } from '../../src/types/sws.ts';
import {
  computeDashboardKpis,
  filterTransactionsByRange,
  round2,
  transactionsToCsv,
} from '../../src/utils/waterLogic.ts';
import { createDefaultDevice, createDefaultSettings, db } from '../database/store.ts';
import {
  FAULT_CATALOG,
  acknowledgeAlert,
  createAlert,
  ensureDevice,
  resolveAlert,
  runDeviceSelfTest,
  safeResetStation,
  startDispensingSession,
  stopDispensingInternal,
  triggerEmergencyStop,
} from '../iot/simulator.ts';
import {
  cancelSimulatedPayment,
  initiateSimulatedPayment,
  verifySimulatedPayment,
} from '../payment/service.ts';
import { askWaterAdvisor } from '../ai/advisor.ts';

export const apiRouter = express.Router();

function getBootstrapPayload() {
  const state = db.get();
  const failedPaymentsCount = state.payments.filter((p) => p.status === 'Failed').length;
  const kpis = computeDashboardKpis(state.transactions, state.stations, state.alerts, failedPaymentsCount);
  return {
    stations: state.stations,
    devices: state.devices,
    transactions: state.transactions,
    payments: state.payments,
    alerts: state.alerts,
    sensorReadings: state.sensorReadings.slice(0, 60),
    activeSessions: state.activeSessions,
    settings: state.settings,
    kpis,
    faultCatalog: FAULT_CATALOG,
    serverTime: new Date().toISOString(),
  };
}

apiRouter.get('/health', (_req, res) => {
  res.json({ ok: true, status: 'running', storageMode: db.get().settings.storageMode });
});

apiRouter.get('/bootstrap', (_req, res) => {
  res.json(getBootstrapPayload());
});

apiRouter.get('/dashboard', (_req, res) => {
  const state = db.get();
  const failedPaymentsCount = state.payments.filter((p) => p.status === 'Failed').length;
  const kpis = computeDashboardKpis(state.transactions, state.stations, state.alerts, failedPaymentsCount);
  res.json({
    kpis,
    stations: state.stations,
    recentTransactions: state.transactions.slice(0, 8),
    recentAlerts: state.alerts.slice(0, 8),
    devices: state.devices,
    activeSessions: state.activeSessions,
  });
});

apiRouter.get('/analytics', (req, res) => {
  const state = db.get();
  const range = (String(req.query.range || '30d') as TimeframeFilter);
  const start = req.query.start ? String(req.query.start) : undefined;
  const end = req.query.end ? String(req.query.end) : undefined;
  const filtered = filterTransactionsByRange(state.transactions, range, start, end);
  const failedPaymentsCount = filtered.filter((t) => t.paymentStatus === 'Failed').length;
  const kpis = computeDashboardKpis(filtered, state.stations, state.alerts, failedPaymentsCount);

  res.json({ range, transactions: filtered, kpis });
});

// Stations CRUD
apiRouter.get('/stations', (_req, res) => {
  res.json(db.get().stations);
});

apiRouter.post('/stations', (req, res) => {
  const { name, location, stationId, deviceId } = req.body ?? {};
  if (!name || !String(name).trim() || !location || !String(location).trim()) {
    return res.status(400).json({ error: 'Station name and location are required.' });
  }
  const state = db.get();
  const cleanId =
    (stationId && String(stationId).trim().toUpperCase()) ||
    `SWS-${String(state.stations.length + 1).padStart(3, '0')}`;
  if (state.stations.some((s) => s.stationId === cleanId)) {
    return res.status(409).json({ error: `Station ID "${cleanId}" already exists.` });
  }
  const cleanDeviceId =
    (deviceId && String(deviceId).trim().toUpperCase()) || `ESP32-${cleanId}`;

  const station = {
    stationId: cleanId,
    name: String(name).trim(),
    location: String(location).trim(),
    deviceId: cleanDeviceId,
    status: 'online' as const,
    active: true,
    connectivity: 'online' as const,
    signalStrengthPct: 90,
    deviceHealthPct: 100,
    totalWaterDispensedLitres: 0,
    totalTransactions: 0,
    averageAccuracyPct: 100,
    lastCommunication: new Date().toISOString(),
    isSimulated: true,
  };

  state.stations.push(station);
  state.devices[cleanId] = createDefaultDevice(cleanId, cleanDeviceId);
  db.persist();
  res.status(201).json(station);
});

apiRouter.put('/stations/:stationId', (req, res) => {
  const state = db.get();
  const station = state.stations.find((s) => s.stationId === req.params.stationId);
  if (!station) return res.status(404).json({ error: 'Station not found.' });

  const { name, location, deviceId, active } = req.body ?? {};
  if (typeof name === 'string' && name.trim()) station.name = name.trim();
  if (typeof location === 'string' && location.trim()) station.location = location.trim();
  if (typeof deviceId === 'string' && deviceId.trim()) {
    station.deviceId = deviceId.trim();
    const device = ensureDevice(station.stationId);
    device.deviceId = station.deviceId;
    device.esp32.id = station.deviceId;
  }
  if (typeof active === 'boolean') {
    station.active = active;
    station.status = active ? 'online' : 'maintenance';
  }
  db.persist();
  res.json(station);
});

apiRouter.post('/stations/:stationId/toggle', (req, res) => {
  const state = db.get();
  const station = state.stations.find((s) => s.stationId === req.params.stationId);
  if (!station) return res.status(404).json({ error: 'Station not found.' });
  station.active = !station.active;
  station.status = station.active ? 'online' : 'maintenance';
  db.persist();
  res.json(station);
});

// Devices
apiRouter.get('/devices', (_req, res) => {
  res.json(db.get().devices);
});

apiRouter.get('/devices/:stationId', (req, res) => {
  try {
    res.json(ensureDevice(req.params.stationId));
  } catch (err) {
    res.status(404).json({ error: (err as Error).message });
  }
});

apiRouter.post('/devices/:stationId/connection', (req, res) => {
  try {
    const device = ensureDevice(req.params.stationId);
    const { online } = req.body ?? {};
    if (online === false) {
      createAlert(req.params.stationId, 'NETWORK_INTERRUPTION', {
        description: 'Connection manually toggled offline via Device Monitoring.',
      });
    } else {
      const state = db.get();
      state.alerts
        .filter((a) => a.stationId === req.params.stationId && a.faultType === 'NETWORK_INTERRUPTION' && a.status !== 'resolved')
        .forEach((a) => resolveAlert(a.alertId));
    }
    res.json(ensureDevice(req.params.stationId));
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

apiRouter.post('/devices/:stationId/test', (req, res) => {
  try {
    const component = req.body?.component as 'sensor' | 'valve' | 'connection';
    if (!['sensor', 'valve', 'connection'].includes(component)) {
      return res.status(400).json({ error: 'Invalid test component.' });
    }
    res.json(runDeviceSelfTest(req.params.stationId, component));
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

// Payments
apiRouter.get('/payments', (_req, res) => {
  res.json(db.get().payments);
});

apiRouter.post('/payments/initiate', (req, res) => {
  try {
    const { stationId, quantityMl, method, idempotencyKey } = req.body ?? {};
    const payment = initiateSimulatedPayment({
      stationId: String(stationId || 'SWS-001'),
      quantityMl: Number(quantityMl) as QuantityOptionMl,
      method,
      idempotencyKey,
    });
    res.status(201).json(payment);
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

apiRouter.post('/payments/:paymentId/verify', (req, res) => {
  try {
    const outcome = req.body?.outcome === 'failed' ? 'failed' : 'success';
    const result = verifySimulatedPayment({
      paymentId: req.params.paymentId,
      outcome,
      failureReason: req.body?.failureReason,
    });
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

apiRouter.post('/payments/:paymentId/cancel', (req, res) => {
  try {
    res.json(cancelSimulatedPayment(req.params.paymentId));
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

// Dispensing
apiRouter.post('/dispensing/start', (req, res) => {
  try {
    const { stationId, paymentId, simulatedMismatchLitres, fastMode } = req.body ?? {};
    if (!paymentId) {
      return res.status(400).json({ error: 'Verified paymentId is mandatory to start dispensing.' });
    }
    const session = startDispensingSession({
      stationId: String(stationId || 'SWS-001'),
      paymentId: String(paymentId),
      simulatedMismatchLitres:
        simulatedMismatchLitres !== undefined ? Number(simulatedMismatchLitres) : undefined,
      fastMode: Boolean(fastMode),
    });
    res.status(201).json(session);
  } catch (err) {
    const status = (err as Error & { statusCode?: number }).statusCode ?? 400;
    res.status(status).json({ error: (err as Error).message });
  }
});

apiRouter.post('/dispensing/:stationId/stop', (req, res) => {
  const session = stopDispensingInternal(req.params.stationId, 'Interrupted', 'Stopped manually by operator/user.');
  if (!session) return res.status(404).json({ error: 'No active dispensing session on this station.' });
  res.json(session);
});

apiRouter.post('/dispensing/:stationId/emergency-stop', (req, res) => {
  try {
    const result = triggerEmergencyStop(req.params.stationId, req.body?.reason);
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

apiRouter.post('/dispensing/:stationId/reset', (req, res) => {
  try {
    const result = safeResetStation(req.params.stationId);
    res.json(result);
  } catch (err) {
    const status = (err as Error & { statusCode?: number }).statusCode ?? 400;
    res.status(status).json({ error: (err as Error).message });
  }
});

apiRouter.get('/dispensing/:stationId/session', (req, res) => {
  res.json(db.get().activeSessions[req.params.stationId] ?? null);
});

apiRouter.get('/sensor-readings', (req, res) => {
  const limit = Math.min(200, Number(req.query.limit || 50));
  res.json(db.get().sensorReadings.slice(0, limit));
});

// Transactions & CSV Export
apiRouter.get('/transactions/export/csv', (req, res) => {
  const range = req.query.range ? (String(req.query.range) as TimeframeFilter) : undefined;
  const rows = range
    ? filterTransactionsByRange(
        db.get().transactions,
        range,
        req.query.start ? String(req.query.start) : undefined,
        req.query.end ? String(req.query.end) : undefined
      )
    : db.get().transactions;
  const csv = transactionsToCsv(rows);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="smart-water-station-transactions.csv"');
  res.send(csv);
});

apiRouter.get('/transactions', (_req, res) => {
  res.json(db.get().transactions);
});

apiRouter.get('/transactions/:transactionId', (req, res) => {
  const tx = db.get().transactions.find((t) => t.transactionId === req.params.transactionId);
  if (!tx) return res.status(404).json({ error: 'Transaction not found.' });
  res.json(tx);
});

// Alerts
apiRouter.get('/alerts', (_req, res) => {
  res.json(db.get().alerts);
});

apiRouter.post('/alerts/simulate', (req, res) => {
  try {
    const stationId = String(req.body?.stationId || 'SWS-001');
    const faultType = String(req.body?.faultType) as FaultType;
    if (!(faultType in FAULT_CATALOG)) {
      return res.status(400).json({ error: `Unsupported fault type: ${faultType}` });
    }
    const alert = createAlert(stationId, faultType, {
      description: req.body?.description,
    });
    res.status(201).json(alert);
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

apiRouter.post('/alerts/:alertId/acknowledge', (req, res) => {
  try {
    res.json(acknowledgeAlert(req.params.alertId));
  } catch (err) {
    res.status(404).json({ error: (err as Error).message });
  }
});

apiRouter.post('/alerts/:alertId/resolve', (req, res) => {
  try {
    res.json(resolveAlert(req.params.alertId));
  } catch (err) {
    res.status(404).json({ error: (err as Error).message });
  }
});

// Settings
apiRouter.get('/settings', (_req, res) => {
  res.json(db.get().settings);
});

apiRouter.put('/settings', (req, res) => {
  const state = db.get();
  const { pricingInr, deviceConfig } = req.body ?? {};

  if (pricingInr) {
    for (const ml of [250, 500, 1000, 2000] as const) {
      const val = Number(pricingInr[ml]);
      if (!Number.isFinite(val) || val <= 0 || val > 500) {
        return res.status(400).json({ error: `Price for ${ml} ml must be between ₹0.01 and ₹500.` });
      }
      state.settings.pricingInr[ml] = round2(val);
    }
  }

  if (deviceConfig) {
    const tol = Number(deviceConfig.tolerancePercent ?? state.settings.deviceConfig.tolerancePercent);
    const critTol = Number(deviceConfig.criticalTolerancePercent ?? state.settings.deviceConfig.criticalTolerancePercent);
    const cal = Number(deviceConfig.flowCalibrationPulsesPerLitre ?? state.settings.deviceConfig.flowCalibrationPulsesPerLitre);
    const timeout = Number(deviceConfig.dispensingTimeoutSeconds ?? state.settings.deviceConfig.dispensingTimeoutSeconds);
    const flowRate = Number(deviceConfig.simulatedFlowRateLpm ?? state.settings.deviceConfig.simulatedFlowRateLpm);

    if (tol < 0.5 || tol > 25) return res.status(400).json({ error: 'Tolerance must be between 0.5% and 25%.' });
    if (critTol <= tol || critTol > 50) {
      return res.status(400).json({ error: 'Critical tolerance must exceed warning tolerance and be <= 50%.' });
    }
    if (cal < 100 || cal > 2000) return res.status(400).json({ error: 'Calibration factor must be 100–2000 pulses/L.' });
    if (timeout < 10 || timeout > 300) return res.status(400).json({ error: 'Dispensing timeout must be 10–300 seconds.' });
    if (flowRate < 2 || flowRate > 30) return res.status(400).json({ error: 'Simulated flow rate must be 2–30 L/min.' });

    state.settings.deviceConfig = {
      ...state.settings.deviceConfig,
      ...deviceConfig,
      tolerancePercent: tol,
      criticalTolerancePercent: critTol,
      flowCalibrationPulsesPerLitre: cal,
      dispensingTimeoutSeconds: timeout,
      simulatedFlowRateLpm: flowRate,
    };

    // Sync calibration to primary station device
    const primary = state.devices['SWS-001'];
    if (primary) {
      primary.deviceId = state.settings.deviceConfig.esp32DeviceId;
      primary.esp32.id = state.settings.deviceConfig.esp32DeviceId;
      primary.flowSensor.model = state.settings.deviceConfig.flowSensorModel;
      primary.flowSensor.pulsesPerLitre = cal;
      primary.solenoidValve.model = state.settings.deviceConfig.solenoidValveModel;
    }
  }

  db.persist();
  res.json(state.settings);
});

apiRouter.post('/settings/reset', (_req, res) => {
  db.get().settings = createDefaultSettings();
  db.persist();
  res.json(db.get().settings);
});

// AI Advisor (Gemini)
apiRouter.post('/ai/advisor', async (req, res) => {
  const question = String(req.body?.question || '').trim();
  if (!question) {
    return res.status(400).json({ error: 'Please enter a question for the AI Water Advisor.' });
  }
  const result = await askWaterAdvisor(question);
  res.json(result);
});

// Demo reset
apiRouter.post('/demo/reset', (_req, res) => {
  db.resetToSeed();
  res.json(getBootstrapPayload());
});

// Evaluator automated scenario runner (executes real logic against live simulator & DB!)
apiRouter.post('/tests/run-scenario', async (req, res) => {
  const scenarioId = String(req.body?.scenarioId || '');
  const stationId = String(req.body?.stationId || 'SWS-001');
  const executedAt = new Date().toISOString();

  // Helper: ensure station is clean before scenario run
  const cleanStation = () => {
    const state = db.get();
    state.alerts
      .filter((a) => a.stationId === stationId && a.severity === 'critical' && a.status !== 'resolved')
      .forEach((a) => resolveAlert(a.alertId));
    safeResetStation(stationId);
  };

  try {
    if (['s1', 's2', 's3', 's4'].includes(scenarioId)) {
      cleanStation();
      const map: Record<string, QuantityOptionMl> = { s1: 250, s2: 500, s3: 1000, s4: 2000 };
      const ml = map[scenarioId];
      const pay = initiateSimulatedPayment({ stationId, quantityMl: ml, idempotencyKey: `test-${scenarioId}-${crypto.randomUUID()}` });
      verifySimulatedPayment({ paymentId: pay.paymentId, outcome: 'success' });
      const ses = startDispensingSession({ stationId, paymentId: pay.paymentId, fastMode: true });
      // Wait for completion quickly
      await new Promise<void>((resolve) => {
        const poll = setInterval(() => {
          const cur = db.get().activeSessions[stationId];
          if (!cur || cur.status !== 'Dispensing') {
            clearInterval(poll);
            resolve();
          }
        }, 120);
        setTimeout(() => { clearInterval(poll); resolve(); }, 6000);
      });
      const finalSes = db.get().activeSessions[stationId];
      const passed = Boolean(finalSes && finalSes.status === 'Completed' && finalSes.assurance?.status === 'Accurate');
      return res.json({
        id: scenarioId,
        status: passed ? 'passed' : 'failed',
        actualResult: finalSes
          ? `Dispensed ${finalSes.actualLitres.toFixed(2)} L of ${finalSes.requestedLitres.toFixed(2)} L (${finalSes.assurance?.accuracyPercent.toFixed(1)}% accuracy, valve closed).`
          : `Session ${ses.sessionId} did not finish.`,
        relatedTransactionId: finalSes?.transactionId,
        executedAt,
      });
    }

    if (scenarioId === 's5') {
      cleanStation();
      const pay = initiateSimulatedPayment({ stationId, quantityMl: 1000, idempotencyKey: `test-s5-${crypto.randomUUID()}` });
      verifySimulatedPayment({ paymentId: pay.paymentId, outcome: 'failed', failureReason: 'Evaluator scenario: declined payment' });
      let blocked = false;
      try {
        startDispensingSession({ stationId, paymentId: pay.paymentId });
      } catch {
        blocked = true;
      }
      const alert = db.get().alerts.find((a) => a.faultType === 'PAYMENT_FAILURE');
      return res.json({
        id: scenarioId,
        status: blocked ? 'passed' : 'failed',
        actualResult: blocked
          ? `Failed payment ${pay.paymentId} rejected dispensing authorization as expected; alert logged.`
          : 'ERROR: Dispensing was not blocked!',
        relatedTransactionId: alert?.relatedTransactionId,
        relatedAlertId: alert?.alertId,
        executedAt,
      });
    }

    if (scenarioId === 's6' || scenarioId === 's7' || scenarioId === 's9') {
      cleanStation();
      const faultMap: Record<string, FaultType> = {
        s6: 'FLOW_SENSOR_DISCONNECTED',
        s7: 'NETWORK_INTERRUPTION',
        s9: 'VALVE_MALFUNCTION',
      };
      const faultType = faultMap[scenarioId];
      const alert = createAlert(stationId, faultType);
      const pay = initiateSimulatedPayment({ stationId, quantityMl: 500, idempotencyKey: `test-${scenarioId}-${crypto.randomUUID()}` });
      verifySimulatedPayment({ paymentId: pay.paymentId, outcome: 'success' });
      let blocked = false;
      try {
        startDispensingSession({ stationId, paymentId: pay.paymentId });
      } catch {
        blocked = true;
      }
      // Restore cleanly after recording real alert
      resolveAlert(alert.alertId);
      safeResetStation(stationId);
      return res.json({
        id: scenarioId,
        status: blocked ? 'passed' : 'failed',
        actualResult: blocked
          ? `Critical fault "${alert.title}" recorded (${alert.alertId}); new dispensing was blocked while active, then cleared for continued testing.`
          : 'ERROR: Station allowed dispensing during critical fault.',
        relatedAlertId: alert.alertId,
        executedAt,
      });
    }

    if (scenarioId === 's8') {
      cleanStation();
      const pay = initiateSimulatedPayment({ stationId, quantityMl: 2000, idempotencyKey: `test-s8-${crypto.randomUUID()}` });
      verifySimulatedPayment({ paymentId: pay.paymentId, outcome: 'success' });
      startDispensingSession({ stationId, paymentId: pay.paymentId, simulatedMismatchLitres: 0.2, fastMode: true });
      await new Promise<void>((resolve) => {
        const poll = setInterval(() => {
          const cur = db.get().activeSessions[stationId];
          if (!cur || cur.status !== 'Dispensing') {
            clearInterval(poll);
            resolve();
          }
        }, 120);
        setTimeout(() => { clearInterval(poll); resolve(); }, 7000);
      });
      const finalSes = db.get().activeSessions[stationId];
      const mmAlert = db.get().alerts.find((a) => a.relatedTransactionId === finalSes?.transactionId);
      const passed = Boolean(finalSes?.assurance?.status === 'Minor Mismatch' && mmAlert);
      return res.json({
        id: scenarioId,
        status: passed ? 'passed' : 'failed',
        actualResult: finalSes
          ? `Requested 2.00 L, measured ${finalSes.actualLitres.toFixed(2)} L (Diff ${finalSes.assurance?.differenceLitres.toFixed(2)} L, Accuracy ${finalSes.assurance?.accuracyPercent.toFixed(1)}%, Status: ${finalSes.assurance?.status}). Alert logged.`
          : 'Mismatch session failed to finalize.',
        relatedTransactionId: finalSes?.transactionId,
        relatedAlertId: mmAlert?.alertId,
        executedAt,
      });
    }

    if (scenarioId === 's10') {
      cleanStation();
      const pay = initiateSimulatedPayment({ stationId, quantityMl: 2000, idempotencyKey: `test-s10-${crypto.randomUUID()}` });
      verifySimulatedPayment({ paymentId: pay.paymentId, outcome: 'success' });
      startDispensingSession({ stationId, paymentId: pay.paymentId, fastMode: false });
      await new Promise((r) => setTimeout(r, 600));
      const { alert, session } = triggerEmergencyStop(stationId, 'Evaluator Scenario 10 Emergency Stop test.');
      const stoppedClosed = session?.valveState === 'closed' && session?.status === 'EmergencyStopped';
      return res.json({
        id: scenarioId,
        status: stoppedClosed ? 'passed' : 'failed',
        actualResult: stoppedClosed
          ? `Emergency stop halted session at ${session?.actualLitres.toFixed(2)} L, closed solenoid valve immediately, latched safety lock, and recorded alert ${alert.alertId}.`
          : 'Emergency stop did not latch properly.',
        relatedTransactionId: session?.transactionId,
        relatedAlertId: alert.alertId,
        executedAt,
      });
    }

    return res.status(400).json({ error: `Unknown test scenario: ${scenarioId}` });
  } catch (err) {
    return res.status(500).json({
      id: scenarioId,
      status: 'failed',
      actualResult: (err as Error).message,
      executedAt,
    });
  }
});
