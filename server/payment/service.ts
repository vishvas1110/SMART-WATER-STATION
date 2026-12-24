import crypto from 'node:crypto';
import type { PaymentRecord, QuantityOptionMl } from '../../src/types/sws.ts';
import { calculateOrderPrice } from '../../src/utils/waterLogic.ts';
import { db } from '../database/store.ts';
import { createAlert } from '../iot/simulator.ts';

function nextId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
}

export function initiateSimulatedPayment(params: {
  stationId: string;
  quantityMl: QuantityOptionMl;
  method?: 'UPI Demo (QR)' | 'UPI Demo (ID)';
  idempotencyKey?: string;
}): PaymentRecord {
  const state = db.get();
  const station = state.stations.find((s) => s.stationId === params.stationId);
  if (!station) {
    throw new Error(`Station "${params.stationId}" not found.`);
  }
  if (!station.active) {
    throw new Error(`Station "${station.name}" is currently deactivated.`);
  }

  // Prevent duplicate payment initiation for same idempotency key
  if (params.idempotencyKey) {
    const existing = state.payments.find((p) => p.idempotencyKey === params.idempotencyKey);
    if (existing) {
      return existing;
    }
  }

  const amountInr = calculateOrderPrice(params.quantityMl, state.settings.pricingInr);
  const now = new Date().toISOString();
  const orderId = nextId('ORD');
  const paymentId = nextId('PAY');

  const payment: PaymentRecord = {
    paymentId,
    orderId,
    stationId: station.stationId,
    quantityMl: params.quantityMl,
    amountInr,
    method: params.method ?? 'UPI Demo (QR)',
    status: 'Pending',
    reference: `UPI-SIM-${Math.floor(100000 + Math.random() * 899999)}`,
    idempotencyKey: params.idempotencyKey ?? nextId('IDEM'),
    createdAt: now,
    updatedAt: now,
    isDemoData: false,
  };

  state.payments.unshift(payment);
  db.persist();
  return payment;
}

export function verifySimulatedPayment(params: {
  paymentId: string;
  outcome: 'success' | 'failed';
  failureReason?: string;
}): { payment: PaymentRecord; duplicateIgnored: boolean } {
  const state = db.get();
  const payment = state.payments.find((p) => p.paymentId === params.paymentId);
  if (!payment) {
    throw new Error(`Payment "${params.paymentId}" not found.`);
  }

  // Prevent duplicate payment state mutation / duplicate dispensing authorization
  if (payment.status === 'Successful' || payment.status === 'Failed' || payment.status === 'Cancelled') {
    return { payment, duplicateIgnored: true };
  }

  const now = new Date().toISOString();
  payment.updatedAt = now;

  if (params.outcome === 'success') {
    payment.status = 'Successful';
    payment.verifiedAt = now;
  } else {
    payment.status = 'Failed';
    payment.failureReason = params.failureReason ?? 'Simulated UPI verification declined.';

    // Log failed transaction & warning alert so dashboards and analytics reflect reality
    const station = state.stations.find((s) => s.stationId === payment.stationId);
    const txId = nextId('TXN');
    const requestedLitres = payment.quantityMl / 1000;

    state.transactions.unshift({
      transactionId: txId,
      orderId: payment.orderId,
      paymentId: payment.paymentId,
      stationId: payment.stationId,
      stationName: station?.name ?? payment.stationId,
      requestedMl: payment.quantityMl,
      requestedLitres,
      actualLitres: 0,
      differenceLitres: requestedLitres,
      accuracyPercent: 0,
      assuranceStatus: 'Critical Mismatch',
      amountInr: payment.amountInr,
      paymentStatus: 'Failed',
      paymentReference: payment.reference,
      dispensingStatus: 'Failed',
      durationSeconds: 0,
      timestamp: now,
      notes: payment.failureReason,
      isDemoData: false,
    });

    createAlert(payment.stationId, 'PAYMENT_FAILURE', {
      description: `Order ${payment.orderId} payment failed (${payment.failureReason}). Dispensing remained blocked.`,
      relatedTransactionId: txId,
    });
  }

  db.recomputeStationMetrics(payment.stationId);
  db.persist();
  return { payment, duplicateIgnored: false };
}

export function cancelSimulatedPayment(paymentId: string): PaymentRecord {
  const state = db.get();
  const payment = state.payments.find((p) => p.paymentId === paymentId);
  if (!payment) {
    throw new Error(`Payment "${paymentId}" not found.`);
  }
  if (payment.status === 'Successful') {
    throw new Error('Cannot cancel a payment that has already been verified as Successful.');
  }
  payment.status = 'Cancelled';
  payment.updatedAt = new Date().toISOString();
  db.persist();
  return payment;
}
