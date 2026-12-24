export type UserRole = 'user' | 'admin';

export type StationStatus = 'online' | 'offline' | 'maintenance' | 'fault' | 'dispensing';

export type PaymentStatus = 'Initiated' | 'Pending' | 'Successful' | 'Failed' | 'Cancelled';

export type DispensingStatus =
  | 'Idle'
  | 'Authorized'
  | 'Dispensing'
  | 'Completed'
  | 'Interrupted'
  | 'Failed'
  | 'EmergencyStopped';

export type AssuranceStatus = 'Accurate' | 'Minor Mismatch' | 'Critical Mismatch';

export type FaultSeverity = 'info' | 'warning' | 'critical';

export type AlertResolutionStatus = 'active' | 'acknowledged' | 'resolved';

export type FaultType =
  | 'FLOW_SENSOR_DISCONNECTED'
  | 'NETWORK_INTERRUPTION'
  | 'VALVE_MALFUNCTION'
  | 'ESP32_OFFLINE'
  | 'PAYMENT_FAILURE'
  | 'QUANTITY_MISMATCH'
  | 'EMERGENCY_STOP'
  | 'SENSOR_READING_ERROR'
  | 'DISPENSING_TIMEOUT'
  | 'STATION_UNAVAILABLE';

export type QuantityOptionMl = 250 | 500 | 1000 | 2000;

export type TimeframeFilter = 'today' | '7d' | '30d' | '90d' | 'custom';

export interface UserProfile {
  userId: string;
  name: string;
  role: UserRole;
  email: string;
}

export interface Station {
  stationId: string;
  name: string;
  location: string;
  deviceId: string;
  status: StationStatus;
  active: boolean;
  connectivity: 'online' | 'degraded' | 'offline';
  signalStrengthPct: number;
  deviceHealthPct: number;
  totalWaterDispensedLitres: number;
  totalTransactions: number;
  averageAccuracyPct: number;
  lastCommunication: string;
  isSimulated: boolean;
}

export interface DeviceHardwareStatus {
  deviceId: string;
  stationId: string;
  esp32: {
    id: string;
    connected: boolean;
    health: 'healthy' | 'degraded' | 'fault' | 'offline';
    firmware: string;
    uptimeSeconds: number;
    temperatureC: number;
    lastCommunication: string;
  };
  flowSensor: {
    model: string;
    active: boolean;
    health: 'healthy' | 'warning' | 'fault' | 'disconnected';
    flowRateLpm: number;
    measuredLitres: number;
    pulsesPerLitre: number;
  };
  solenoidValve: {
    model: string;
    state: 'open' | 'closed';
    operatingStatus: 'ready' | 'dispensing' | 'fault' | 'locked';
    faultStatus: 'none' | 'stuck_open' | 'stuck_closed' | 'coil_fault';
  };
  driverCircuit: {
    model: string;
    status: 'normal' | 'overcurrent' | 'fault';
    voltageV: number;
  };
  powerSupply: {
    inputV: number;
    rail5v: number;
    status: 'stable' | 'fluctuating' | 'offline';
  };
  network: {
    online: boolean;
    connectionQuality: 'excellent' | 'good' | 'weak' | 'offline';
    rssiDbm: number;
    lastUpdate: string;
    protocol: string;
  };
  activeFaults: FaultType[];
  emergencyStopLatched: boolean;
  simulated: boolean;
}

export interface PaymentRecord {
  paymentId: string;
  orderId: string;
  stationId: string;
  quantityMl: QuantityOptionMl;
  amountInr: number;
  method: 'UPI Demo (QR)' | 'UPI Demo (ID)';
  status: PaymentStatus;
  reference: string;
  idempotencyKey: string;
  verifiedAt?: string;
  createdAt: string;
  updatedAt: string;
  failureReason?: string;
  isDemoData?: boolean;
  consumedBySessionId?: string;
}

export interface SensorReading {
  readingId: string;
  deviceId: string;
  stationId: string;
  sessionId?: string;
  flowRateLpm: number;
  quantityLitres: number;
  pulseCount: number;
  timestamp: string;
}

export interface DispenseAssuranceResult {
  requestedLitres: number;
  actualLitres: number;
  differenceLitres: number;
  signedDifferenceLitres: number;
  accuracyPercent: number;
  deviationPercent: number;
  status: AssuranceStatus;
  tolerancePercent: number;
  criticalTolerancePercent: number;
  summary: string;
}

export interface TransactionRecord {
  transactionId: string;
  orderId: string;
  paymentId: string;
  stationId: string;
  stationName: string;
  requestedMl: QuantityOptionMl;
  requestedLitres: number;
  actualLitres: number;
  differenceLitres: number;
  accuracyPercent: number;
  assuranceStatus: AssuranceStatus;
  amountInr: number;
  paymentStatus: PaymentStatus;
  paymentReference: string;
  dispensingStatus: DispensingStatus;
  durationSeconds: number;
  timestamp: string;
  notes?: string;
  isDemoData?: boolean;
}

export interface AlertRecord {
  alertId: string;
  stationId: string;
  deviceId: string;
  faultType: FaultType;
  title: string;
  severity: FaultSeverity;
  component: string;
  description: string;
  recommendedAction: string;
  status: AlertResolutionStatus;
  createdAt: string;
  updatedAt: string;
  resolvedAt?: string;
  relatedTransactionId?: string;
  isDemoData?: boolean;
}

export interface DispensingSession {
  sessionId: string;
  orderId: string;
  paymentId: string;
  stationId: string;
  deviceId: string;
  requestedMl: QuantityOptionMl;
  requestedLitres: number;
  actualLitres: number;
  remainingLitres: number;
  flowRateLpm: number;
  progressPercent: number;
  status: DispensingStatus;
  valveState: 'open' | 'closed';
  sensorActive: boolean;
  startedAt?: string;
  completedAt?: string;
  elapsedSeconds: number;
  simulatedMismatchLitres?: number;
  errorMessage?: string;
  assurance?: DispenseAssuranceResult;
  transactionId?: string;
}

export interface SystemSettings {
  pricingInr: Record<QuantityOptionMl, number>;
  deviceConfig: {
    esp32DeviceId: string;
    flowSensorModel: string;
    solenoidValveModel: string;
    flowCalibrationPulsesPerLitre: number;
    maxQuantityMl: number;
    dispensingTimeoutSeconds: number;
    tolerancePercent: number;
    criticalTolerancePercent: number;
    networkSsid: string;
    mqttBrokerLabel: string;
    heartbeatIntervalSeconds: number;
    simulatedFlowRateLpm: number;
  };
  storageMode: 'local-persistent-json';
  demoModeLabel: string;
}

export interface DashboardKpis {
  totalWaterLitres: number;
  totalTransactions: number;
  successfulPayments: number;
  failedPayments: number;
  averageAccuracyPercent: number;
  activeStations: number;
  totalStations: number;
  averageDeviceHealthPercent: number;
  quantityMismatches: number;
  activeCriticalAlerts: number;
  totalRevenueInr: number;
}

export interface TestScenarioResult {
  id: string;
  name: string;
  expectedBehaviour: string;
  status: 'idle' | 'running' | 'passed' | 'failed';
  actualResult: string;
  relatedTransactionId?: string;
  relatedAlertId?: string;
  executedAt?: string;
}

export type AppPageId =
  | 'home'
  | 'about'
  | 'how-it-works'
  | 'features'
  | 'technology'
  | 'architecture'
  | 'impact'
  | 'documentation'
  | 'dashboard'
  | 'get-water'
  | 'smart-dispensing'
  | 'live-monitoring'
  | 'dispense-assurance'
  | 'analytics'
  | 'payments'
  | 'transactions'
  | 'stations'
  | 'device-config'
  | 'fault-centre'
  | 'ai-advisor'
  | 'reports'
  | 'google-docs'
  | 'visual-tour'
  | 'test-suite'
  | 'settings';
