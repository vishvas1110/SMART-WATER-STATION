import { useState } from 'react';
import { CheckCircle2, FlaskConical, Play, XCircle } from 'lucide-react';
import type { TestScenarioResult } from '../types/sws';
import { api } from '../services/api';

const INITIAL_SCENARIOS: TestScenarioResult[] = [
  { id: 's1', name: 'Successful 250 ml dispensing', expectedBehaviour: 'Verifies payment, opens valve, dispenses ~0.25 L, closes valve, marks Accurate.', status: 'idle', actualResult: 'Not executed yet.' },
  { id: 's2', name: 'Successful 500 ml dispensing', expectedBehaviour: 'Verifies payment, dispenses ~0.50 L, records transaction and receipt.', status: 'idle', actualResult: 'Not executed yet.' },
  { id: 's3', name: 'Successful 1 litre dispensing', expectedBehaviour: 'Verifies payment, dispenses ~1.00 L with accurate flow sensor total.', status: 'idle', actualResult: 'Not executed yet.' },
  { id: 's4', name: 'Successful 2 litre dispensing', expectedBehaviour: 'Verifies payment, dispenses ~2.00 L and shuts valve automatically.', status: 'idle', actualResult: 'Not executed yet.' },
  { id: 's5', name: 'Failed payment', expectedBehaviour: 'Marks payment Failed, blocks dispensing authorization, logs alert.', status: 'idle', actualResult: 'Not executed yet.' },
  { id: 's6', name: 'Flow sensor disconnection', expectedBehaviour: 'Logs critical sensor fault and blocks new dispensing orders while active.', status: 'idle', actualResult: 'Not executed yet.' },
  { id: 's7', name: 'Network interruption', expectedBehaviour: 'Sets station offline, blocks dispensing, logs critical network alert.', status: 'idle', actualResult: 'Not executed yet.' },
  { id: 's8', name: 'Quantity mismatch (2.00 L → 1.80 L)', expectedBehaviour: 'Retains 1.80 L actual, flags 90% Minor Mismatch, creates warning alert.', status: 'idle', actualResult: 'Not executed yet.' },
  { id: 's9', name: 'Valve malfunction', expectedBehaviour: 'Locks solenoid valve fault state and rejects dispensing until cleared.', status: 'idle', actualResult: 'Not executed yet.' },
  { id: 's10', name: 'Emergency stop', expectedBehaviour: 'Immediately stops active session, closes valve, latches safety lock, logs alert.', status: 'idle', actualResult: 'Not executed yet.' },
];

interface TestSuitePageProps {
  stationId: string;
  onRefresh: () => Promise<void>;
}

export function TestSuitePage({ stationId, onRefresh }: TestSuitePageProps) {
  const [scenarios, setScenarios] = useState<TestScenarioResult[]>(INITIAL_SCENARIOS);
  const [runningId, setRunningId] = useState<string | null>(null);
  const [runningAll, setRunningAll] = useState(false);

  const runOne = async (id: string) => {
    setRunningId(id);
    setScenarios((prev) =>
      prev.map((s) => (s.id === id ? { ...s, status: 'running', actualResult: 'Executing live simulation...' } : s))
    );
    try {
      const res = await api.runTestScenario(id, stationId);
      setScenarios((prev) => prev.map((s) => (s.id === id ? { ...s, ...res } : s)));
      await onRefresh();
    } catch (err) {
      setScenarios((prev) =>
        prev.map((s) => (s.id === id ? { ...s, status: 'failed', actualResult: (err as Error).message } : s))
      );
    } finally {
      setRunningId(null);
    }
  };

  const runAll = async () => {
    setRunningAll(true);
    for (const s of INITIAL_SCENARIOS) {
      await runOne(s.id);
    }
    setRunningAll(false);
  };

  const passedCount = scenarios.filter((s) => s.status === 'passed').length;
  const failedCount = scenarios.filter((s) => s.status === 'failed').length;

  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-[#0d1a2d] border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-[#0a1f3c] dark:text-white flex items-center gap-2">
            <FlaskConical className="w-5 h-5 text-[#1d4ed8] dark:text-sky-400" />
            Evaluator Interactive Test Suite (10 Scenarios)
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Each scenario executes live against the backend simulator and database—results are never pre-marked passed.
            {' '}Passed: <strong className="text-emerald-700 dark:text-emerald-400">{passedCount}</strong> · Failed:{' '}
            <strong className="text-red-700 dark:text-red-400">{failedCount}</strong>
          </p>
        </div>
        <button
          type="button"
          disabled={runningAll || runningId !== null}
          onClick={() => void runAll()}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-lg bg-[#1d4ed8] hover:bg-[#1e40af] dark:bg-sky-500 dark:text-slate-950 text-white disabled:opacity-40 cursor-pointer whitespace-nowrap"
        >
          <Play className="w-3.5 h-3.5" />
          {runningAll ? 'Running All Scenarios...' : 'Run All 10 Scenarios'}
        </button>
      </div>

      <div className="bg-white dark:bg-[#0d1a2d] border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
        {scenarios.map((s, idx) => (
          <div key={s.id} className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1 max-w-3xl">
              <div className="flex items-center gap-2.5 flex-wrap">
                <span className="font-mono text-xs text-slate-400">{String(idx + 1).padStart(2, '0')}.</span>
                <h3 className="text-sm font-bold text-[#0a1f3c] dark:text-white">{s.name}</h3>
                {s.status === 'passed' && (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Passed
                  </span>
                )}
                {s.status === 'failed' && (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-700 dark:text-red-400">
                    <XCircle className="w-3.5 h-3.5" /> Failed
                  </span>
                )}
                {s.status === 'running' && (
                  <span className="text-xs font-semibold text-sky-600 dark:text-sky-400">Running...</span>
                )}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Expected: {s.expectedBehaviour}</p>
              <p className="text-xs text-slate-700 dark:text-slate-200">Actual: {s.actualResult}</p>
              {(s.relatedTransactionId || s.relatedAlertId) && (
                <p className="text-[11px] font-mono text-slate-500">
                  {s.relatedTransactionId ? `Tx: ${s.relatedTransactionId} ` : ''}
                  {s.relatedAlertId ? `Alert: ${s.relatedAlertId}` : ''}
                </p>
              )}
            </div>
            <button
              type="button"
              disabled={runningAll || runningId !== null}
              onClick={() => void runOne(s.id)}
              className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer shrink-0 w-fit"
            >
              Execute Test
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
