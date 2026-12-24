import { AlertTriangle, CheckCircle2, Clock, ShieldAlert, WifiOff, XCircle } from 'lucide-react';
import type { AlertResolutionStatus, AssuranceStatus, DispensingStatus, FaultSeverity, PaymentStatus, StationStatus } from '../types/sws';

export function AssuranceText({ status }: { status: AssuranceStatus }) {
  if (status === 'Accurate') {
    return (
      <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400 font-medium text-xs whitespace-nowrap">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
        Accurate
      </span>
    );
  }
  if (status === 'Minor Mismatch') {
    return (
      <span className="inline-flex items-center gap-1.5 text-amber-700 dark:text-amber-400 font-medium text-xs whitespace-nowrap">
        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
        Minor Mismatch
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-red-700 dark:text-red-400 font-medium text-xs whitespace-nowrap">
      <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
      Critical Mismatch
    </span>
  );
}

export function PaymentStatusText({ status }: { status: PaymentStatus }) {
  const styles: Record<PaymentStatus, { cls: string; Icon: typeof CheckCircle2 }> = {
    Successful: { cls: 'text-emerald-700 dark:text-emerald-400', Icon: CheckCircle2 },
    Failed: { cls: 'text-red-700 dark:text-red-400', Icon: XCircle },
    Cancelled: { cls: 'text-slate-600 dark:text-slate-400', Icon: XCircle },
    Pending: { cls: 'text-amber-700 dark:text-amber-400', Icon: Clock },
    Initiated: { cls: 'text-sky-700 dark:text-sky-400', Icon: Clock },
  };
  const { cls, Icon } = styles[status];
  return (
    <span className={`inline-flex items-center gap-1.5 font-medium text-xs whitespace-nowrap ${cls}`}>
      <Icon className="w-3.5 h-3.5 shrink-0" />
      {status}
    </span>
  );
}

export function DispensingStatusText({ status }: { status: DispensingStatus }) {
  const map: Record<DispensingStatus, string> = {
    Completed: 'text-emerald-700 dark:text-emerald-400',
    Dispensing: 'text-sky-700 dark:text-sky-400',
    Authorized: 'text-blue-700 dark:text-blue-400',
    Idle: 'text-slate-600 dark:text-slate-400',
    Interrupted: 'text-amber-700 dark:text-amber-400',
    EmergencyStopped: 'text-red-700 dark:text-red-400',
    Failed: 'text-red-700 dark:text-red-400',
  };
  const label = status === 'EmergencyStopped' ? 'Emergency Stopped' : status;
  return <span className={`font-medium text-xs whitespace-nowrap ${map[status]}`}>{label}</span>;
}

export function StationStatusText({ status }: { status: StationStatus }) {
  if (status === 'online') {
    return (
      <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400 font-medium text-xs whitespace-nowrap">
        <span className="w-2 h-2 rounded-full bg-emerald-500" aria-hidden="true" />
        Online
      </span>
    );
  }
  if (status === 'dispensing') {
    return (
      <span className="inline-flex items-center gap-1.5 text-sky-700 dark:text-sky-400 font-medium text-xs whitespace-nowrap">
        <span className="w-2 h-2 rounded-full bg-sky-500" aria-hidden="true" />
        Dispensing
      </span>
    );
  }
  if (status === 'offline') {
    return (
      <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-400 font-medium text-xs whitespace-nowrap">
        <WifiOff className="w-3.5 h-3.5 shrink-0" />
        Offline
      </span>
    );
  }
  if (status === 'maintenance') {
    return (
      <span className="inline-flex items-center gap-1.5 text-amber-700 dark:text-amber-400 font-medium text-xs whitespace-nowrap">
        <Clock className="w-3.5 h-3.5 shrink-0" />
        Maintenance
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-red-700 dark:text-red-400 font-medium text-xs whitespace-nowrap">
      <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
      Fault Locked
    </span>
  );
}

export function SeverityText({ severity }: { severity: FaultSeverity }) {
  if (severity === 'critical') {
    return <span className="text-xs font-semibold text-red-700 dark:text-red-400 whitespace-nowrap">Critical</span>;
  }
  if (severity === 'warning') {
    return <span className="text-xs font-semibold text-amber-700 dark:text-amber-400 whitespace-nowrap">Warning</span>;
  }
  return <span className="text-xs font-semibold text-sky-700 dark:text-sky-400 whitespace-nowrap">Info</span>;
}

export function ResolutionText({ status }: { status: AlertResolutionStatus }) {
  if (status === 'resolved') {
    return <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400 whitespace-nowrap">Resolved</span>;
  }
  if (status === 'acknowledged') {
    return <span className="text-xs font-medium text-sky-700 dark:text-sky-400 whitespace-nowrap">Acknowledged</span>;
  }
  return <span className="text-xs font-medium text-red-700 dark:text-red-400 whitespace-nowrap">Active</span>;
}
