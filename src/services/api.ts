import type {
  AlertRecord,
  DashboardKpis,
  DeviceHardwareStatus,
  DispensingSession,
  FaultSeverity,
  FaultType,
  PaymentRecord,
  QuantityOptionMl,
  SensorReading,
  Station,
  SystemSettings,
  TestScenarioResult,
  TimeframeFilter,
  TransactionRecord,
} from '../types/sws';

export interface FaultMeta {
  title: string;
  severity: FaultSeverity;
  component: string;
  description: string;
  recommendedAction: string;
}

export interface BootstrapResponse {
  stations: Station[];
  devices: Record<string, DeviceHardwareStatus>;
  transactions: TransactionRecord[];
  payments: PaymentRecord[];
  alerts: AlertRecord[];
  sensorReadings: SensorReading[];
  activeSessions: Record<string, DispensingSession>;
  settings: SystemSettings;
  kpis: DashboardKpis;
  faultCatalog: Record<FaultType, FaultMeta>;
  serverTime: string;
}

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(options?.headers ?? {}) },
    ...options,
  });
  const text = await res.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
  }
  if (!res.ok) {
    const errMsg =
      typeof data === 'object' && data !== null && 'error' in data
        ? String((data as { error: unknown }).error)
        : `Request failed with status ${res.status}`;
    throw new Error(errMsg);
  }
  return data as T;
}

export const api = {
  bootstrap: () => request<BootstrapResponse>('/api/bootstrap'),

  analytics: (range: TimeframeFilter, start?: string, end?: string) => {
    const params = new URLSearchParams({ range });
    if (start) params.set('start', start);
    if (end) params.set('end', end);
    return request<{ range: TimeframeFilter; transactions: TransactionRecord[]; kpis: DashboardKpis }>(
      `/api/analytics?${params.toString()}`
    );
  },

  createStation: (payload: { name: string; location: string; stationId?: string; deviceId?: string }) =>
    request<Station>('/api/stations', { method: 'POST', body: JSON.stringify(payload) }),

  updateStation: (stationId: string, payload: Partial<Pick<Station, 'name' | 'location' | 'deviceId' | 'active'>>) =>
    request<Station>(`/api/stations/${encodeURIComponent(stationId)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  toggleStation: (stationId: string) =>
    request<Station>(`/api/stations/${encodeURIComponent(stationId)}/toggle`, { method: 'POST' }),

  setDeviceConnection: (stationId: string, online: boolean) =>
    request<DeviceHardwareStatus>(`/api/devices/${encodeURIComponent(stationId)}/connection`, {
      method: 'POST',
      body: JSON.stringify({ online }),
    }),

  testDeviceComponent: (stationId: string, component: 'sensor' | 'valve' | 'connection') =>
    request<{ component: string; passed: boolean; message: string; timestamp: string }>(
      `/api/devices/${encodeURIComponent(stationId)}/test`,
      { method: 'POST', body: JSON.stringify({ component }) }
    ),

  initiatePayment: (payload: {
    stationId: string;
    quantityMl: QuantityOptionMl;
    method: 'UPI Demo (QR)' | 'UPI Demo (ID)';
    idempotencyKey?: string;
  }) => request<PaymentRecord>('/api/payments/initiate', { method: 'POST', body: JSON.stringify(payload) }),

  verifyPayment: (paymentId: string, outcome: 'success' | 'failed', failureReason?: string) =>
    request<{ payment: PaymentRecord; duplicateIgnored: boolean }>(
      `/api/payments/${encodeURIComponent(paymentId)}/verify`,
      { method: 'POST', body: JSON.stringify({ outcome, failureReason }) }
    ),

  cancelPayment: (paymentId: string) =>
    request<PaymentRecord>(`/api/payments/${encodeURIComponent(paymentId)}/cancel`, { method: 'POST' }),

  startDispensing: (payload: {
    stationId: string;
    paymentId: string;
    simulatedMismatchLitres?: number;
    fastMode?: boolean;
  }) => request<DispensingSession>('/api/dispensing/start', { method: 'POST', body: JSON.stringify(payload) }),

  stopDispensing: (stationId: string) =>
    request<DispensingSession>(`/api/dispensing/${encodeURIComponent(stationId)}/stop`, { method: 'POST' }),

  emergencyStop: (stationId: string, reason?: string) =>
    request<{ alert: AlertRecord; session: DispensingSession | null }>(
      `/api/dispensing/${encodeURIComponent(stationId)}/emergency-stop`,
      { method: 'POST', body: JSON.stringify({ reason }) }
    ),

  safeReset: (stationId: string) =>
    request<{ device: DeviceHardwareStatus; station: Station }>(
      `/api/dispensing/${encodeURIComponent(stationId)}/reset`,
      { method: 'POST' }
    ),

  getActiveSession: (stationId: string) =>
    request<DispensingSession | null>(`/api/dispensing/${encodeURIComponent(stationId)}/session`),

  simulateFault: (stationId: string, faultType: FaultType, description?: string) =>
    request<AlertRecord>('/api/alerts/simulate', {
      method: 'POST',
      body: JSON.stringify({ stationId, faultType, description }),
    }),

  acknowledgeAlert: (alertId: string) =>
    request<AlertRecord>(`/api/alerts/${encodeURIComponent(alertId)}/acknowledge`, { method: 'POST' }),

  resolveAlert: (alertId: string) =>
    request<AlertRecord>(`/api/alerts/${encodeURIComponent(alertId)}/resolve`, { method: 'POST' }),

  saveSettings: (payload: Partial<SystemSettings>) =>
    request<SystemSettings>('/api/settings', { method: 'PUT', body: JSON.stringify(payload) }),

  resetSettings: () => request<SystemSettings>('/api/settings/reset', { method: 'POST' }),

  askAdvisor: (question: string) =>
    request<{ answer: string; source: 'gemini' | 'unavailable'; model: string; error?: string }>(
      '/api/ai/advisor',
      { method: 'POST', body: JSON.stringify({ question }) }
    ),

  runTestScenario: (scenarioId: string, stationId = 'SWS-001') =>
    request<Omit<TestScenarioResult, 'name' | 'expectedBehaviour'>>('/api/tests/run-scenario', {
      method: 'POST',
      body: JSON.stringify({ scenarioId, stationId }),
    }),

  resetDemoData: () => request<BootstrapResponse>('/api/demo/reset', { method: 'POST' }),
};
