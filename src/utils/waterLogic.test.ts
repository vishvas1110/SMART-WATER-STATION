import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateDispenseAssurance,
  calculateOrderPrice,
  canAuthorizeDispensing,
  computeDashboardKpis,
  filterTransactionsByRange,
  transactionsToCsv,
} from './waterLogic.ts';
import type { AlertRecord, Station, TransactionRecord } from '../types/sws.ts';

test('Dispense Assurance computes exact prompt example (2.00 L vs 1.80 L = 90%)', () => {
  const result = calculateDispenseAssurance(2.0, 1.8, 5, 12);
  assert.equal(result.requestedLitres, 2);
  assert.equal(result.actualLitres, 1.8);
  assert.equal(result.differenceLitres, 0.2);
  assert.equal(result.signedDifferenceLitres, -0.2);
  assert.equal(result.accuracyPercent, 90);
  assert.equal(result.status, 'Minor Mismatch');
});

test('Dispense Assurance classifies accurate and critical mismatch properly', () => {
  const accurate = calculateDispenseAssurance(1.0, 0.99, 5, 12);
  assert.equal(accurate.status, 'Accurate');
  assert.equal(accurate.accuracyPercent, 99);

  const criticalShort = calculateDispenseAssurance(2.0, 1.5, 5, 12);
  assert.equal(criticalShort.status, 'Critical Mismatch');
  assert.equal(criticalShort.accuracyPercent, 75);

  const overDispense = calculateDispenseAssurance(1.0, 1.18, 5, 12);
  assert.equal(overDispense.status, 'Critical Mismatch');
  assert.equal(overDispense.signedDifferenceLitres, 0.18);
});

test('Order pricing calculation validates allowed quantities', () => {
  const pricing = { 250: 3, 500: 5, 1000: 10, 2000: 18 } as const;
  assert.equal(calculateOrderPrice(250, pricing), 3);
  assert.equal(calculateOrderPrice(1000, pricing), 10);
  assert.equal(calculateOrderPrice(2000, pricing), 18);
  assert.throws(() => calculateOrderPrice(750, pricing), /Unsupported quantity/);
});

test('Safety authorization enforces payment, duplicate, e-stop, and fault rules', () => {
  const base = {
    paymentStatus: 'Successful' as const,
    paymentAlreadyConsumed: false,
    stationActive: true,
    stationStatus: 'online' as const,
    hasActiveSession: false,
    emergencyStopLatched: false,
    unresolvedCriticalAlerts: 0,
  };

  assert.equal(canAuthorizeDispensing(base).allowed, true);
  assert.equal(canAuthorizeDispensing({ ...base, paymentStatus: 'Failed' }).allowed, false);
  assert.equal(canAuthorizeDispensing({ ...base, paymentAlreadyConsumed: true }).allowed, false);
  assert.equal(canAuthorizeDispensing({ ...base, hasActiveSession: true }).allowed, false);
  assert.equal(canAuthorizeDispensing({ ...base, emergencyStopLatched: true }).allowed, false);
  assert.equal(canAuthorizeDispensing({ ...base, unresolvedCriticalAlerts: 1 }).allowed, false);
  assert.equal(canAuthorizeDispensing({ ...base, stationStatus: 'offline' }).allowed, false);
});

test('Timeframe filtering, KPI aggregation, and CSV export match actual records', () => {
  const now = new Date('2026-12-23T12:00:00.000Z').getTime();
  const tx: TransactionRecord[] = [
    {
      transactionId: 'TXN-1',
      orderId: 'ORD-1',
      paymentId: 'PAY-1',
      stationId: 'SWS-001',
      stationName: 'Smart Water Station 01',
      requestedMl: 1000,
      requestedLitres: 1.0,
      actualLitres: 0.99,
      differenceLitres: 0.01,
      accuracyPercent: 99,
      assuranceStatus: 'Accurate',
      amountInr: 10,
      paymentStatus: 'Successful',
      paymentReference: 'REF-1',
      dispensingStatus: 'Completed',
      durationSeconds: 10,
      timestamp: '2026-12-23T10:00:00.000Z',
    },
    {
      transactionId: 'TXN-2',
      orderId: 'ORD-2',
      paymentId: 'PAY-2',
      stationId: 'SWS-001',
      stationName: 'Smart Water Station 01',
      requestedMl: 2000,
      requestedLitres: 2.0,
      actualLitres: 1.8,
      differenceLitres: 0.2,
      accuracyPercent: 90,
      assuranceStatus: 'Minor Mismatch',
      amountInr: 18,
      paymentStatus: 'Successful',
      paymentReference: 'REF-2',
      dispensingStatus: 'Completed',
      durationSeconds: 18,
      timestamp: '2026-12-10T10:00:00.000Z',
    },
  ];

  const todayOnly = filterTransactionsByRange(tx, 'today', undefined, undefined, now);
  assert.equal(todayOnly.length, 1);

  const last30 = filterTransactionsByRange(tx, '30d', undefined, undefined, now);
  assert.equal(last30.length, 2);

  const station: Station = {
    stationId: 'SWS-001',
    name: 'Smart Water Station 01',
    location: 'Demo Location',
    deviceId: 'ESP32-SWS-001',
    status: 'online',
    active: true,
    connectivity: 'online',
    signalStrengthPct: 92,
    deviceHealthPct: 98,
    totalWaterDispensedLitres: 2.79,
    totalTransactions: 2,
    averageAccuracyPct: 94.5,
    lastCommunication: '2026-12-23T11:59:00.000Z',
    isSimulated: true,
  };

  const alerts: AlertRecord[] = [
    {
      alertId: 'ALT-1',
      stationId: 'SWS-001',
      deviceId: 'ESP32-SWS-001',
      faultType: 'QUANTITY_MISMATCH',
      title: 'Minor Quantity Mismatch',
      severity: 'warning',
      component: 'Flow Sensor',
      description: 'Sample mismatch',
      recommendedAction: 'Check calibration',
      status: 'active',
      createdAt: '2026-12-10T10:00:00.000Z',
      updatedAt: '2026-12-10T10:00:00.000Z',
    },
  ];

  const kpis = computeDashboardKpis(tx, [station], alerts, 1);
  assert.equal(kpis.totalWaterLitres, 2.79);
  assert.equal(kpis.totalTransactions, 2);
  assert.equal(kpis.successfulPayments, 2);
  assert.equal(kpis.failedPayments, 1);
  assert.equal(kpis.averageAccuracyPercent, 94.5);
  assert.equal(kpis.quantityMismatches, 1);
  assert.equal(kpis.activeCriticalAlerts, 0);

  const csv = transactionsToCsv(tx);
  assert.ok(csv.includes('Transaction ID,Order ID'));
  assert.ok(csv.includes('TXN-1'));
  assert.ok(csv.includes('Minor Mismatch'));
});
