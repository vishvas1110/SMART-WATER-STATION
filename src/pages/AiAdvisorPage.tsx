import { useState, type FormEvent } from 'react';
import { Send, Sparkles } from 'lucide-react';
import type { AlertRecord, DashboardKpis, TransactionRecord } from '../types/sws';
import { filterTransactionsByRange, formatLitres, round2 } from '../utils/waterLogic';
import { api } from '../services/api';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  meta?: string;
  error?: boolean;
}

interface AiAdvisorPageProps {
  kpis: DashboardKpis;
  transactions: TransactionRecord[];
  alerts: AlertRecord[];
}

const SAMPLE_QUESTIONS = [
  'How much water was dispensed today?',
  'Which station has the highest consumption?',
  'Are there any quantity mismatches?',
  'What are the most common device faults?',
  'How can water wastage be reduced?',
  'Summarize the weekly performance.',
  'Which devices need inspection?',
];

export function AiAdvisorPage({ kpis, transactions, alerts }: AiAdvisorPageProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: 'Ask any question about Smart Water Station consumption, Dispense Assurance accuracy, active alerts, or maintenance priorities. Answers are generated through the backend Gemini API using your live stored station records.',
      meta: 'Grounded in live station telemetry',
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);

  const todayTx = filterTransactionsByRange(transactions, 'today').filter((t) => t.paymentStatus === 'Successful');
  const weekTx = filterTransactionsByRange(transactions, '7d').filter((t) => t.paymentStatus === 'Successful');
  const todayLitres = round2(todayTx.reduce((s, t) => s + t.actualLitres, 0));
  const weekLitres = round2(weekTx.reduce((s, t) => s + t.actualLitres, 0));
  const activeAlerts = alerts.filter((a) => a.status !== 'resolved').length;

  const sendQuestion = async (q: string) => {
    const trimmed = q.trim();
    if (!trimmed || loading) return;
    setMessages((prev) => [...prev, { id: `u-${Date.now()}`, role: 'user', text: trimmed }]);
    setInput('');
    setLoading(true);
    try {
      const res = await api.askAdvisor(trimmed);
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: res.answer,
          meta:
            res.source === 'gemini'
              ? `Gemini (${res.model}) · Live telemetry`
              : `Service unavailable${res.error ? ` · ${res.error}` : ''}`,
          error: res.source === 'unavailable',
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'assistant',
          text: (err as Error).message,
          meta: 'Backend request failed',
          error: true,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendQuestion(input);
  };

  return (
    <div className="grid lg:grid-cols-12 gap-6 items-start">
      {/* Left chat workspace */}
      <div className="lg:col-span-8 bg-white dark:bg-[#0d1a2d] border border-slate-200 dark:border-slate-800 rounded-xl flex flex-col h-[620px] overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-violet-600 text-white flex items-center justify-center">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-[#0a1f3c] dark:text-white">AI Water Management Advisor</h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Secure server-side Gemini analysis · Never fabricates station figures
              </p>
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {messages.map((m) => (
            <div key={m.id} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div
                className={`max-w-[85%] rounded-xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                  m.role === 'user'
                    ? 'bg-[#0a1f3c] text-white dark:bg-sky-500 dark:text-slate-950'
                    : m.error
                    ? 'bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 text-amber-900 dark:text-amber-200'
                    : 'bg-slate-100 dark:bg-slate-800/80 text-slate-900 dark:text-slate-100'
                }`}
              >
                <p>{m.text}</p>
                {m.meta && (
                  <p className={`text-[10px] mt-2 ${m.role === 'user' ? 'text-slate-300' : 'text-slate-500 dark:text-slate-400'}`}>
                    {m.meta}
                  </p>
                )}
              </div>
            </div>
          ))}
          {loading && (
            <div className="flex justify-start">
              <div className="rounded-xl px-4 py-3 bg-slate-100 dark:bg-slate-800/80 text-xs text-slate-500 dark:text-slate-400">
                Analyzing live station telemetry with Gemini...
              </div>
            </div>
          )}
        </div>

        <form onSubmit={handleSubmit} className="p-4 border-t border-slate-200 dark:border-slate-800 flex gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about consumption, mismatches, faults, or wastage..."
            aria-label="Ask AI Water Management Advisor"
            className="flex-1 px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-violet-500"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-semibold rounded-lg bg-violet-600 hover:bg-violet-700 text-white disabled:opacity-40 cursor-pointer"
          >
            <Send className="w-4 h-4" />
            Ask
          </button>
        </form>
      </div>

      {/* Right panel: sample questions & live snapshot */}
      <aside className="lg:col-span-4 space-y-5">
        <div className="bg-white dark:bg-[#0d1a2d] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <h3 className="text-sm font-bold text-[#0a1f3c] dark:text-white mb-3">Sample Prompts</h3>
          <div className="space-y-2">
            {SAMPLE_QUESTIONS.map((q) => (
              <button
                key={q}
                type="button"
                disabled={loading}
                onClick={() => void sendQuestion(q)}
                className="w-full text-left px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:border-violet-400 hover:bg-violet-50/50 dark:hover:bg-violet-950/30 transition-colors cursor-pointer disabled:opacity-50"
              >
                {q}
              </button>
            ))}
          </div>
        </div>

        <div className="bg-white dark:bg-[#0d1a2d] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
          <h3 className="text-sm font-bold text-[#0a1f3c] dark:text-white">Live Data Snapshot Sent</h3>
          <dl className="divide-y divide-slate-100 dark:divide-slate-800 text-xs font-mono tabular-nums">
            <div className="py-2 flex justify-between"><dt className="font-sans text-slate-500">Today Dispensed</dt><dd className="font-semibold">{formatLitres(todayLitres)}</dd></div>
            <div className="py-2 flex justify-between"><dt className="font-sans text-slate-500">Last 7 Days</dt><dd className="font-semibold">{formatLitres(weekLitres)}</dd></div>
            <div className="py-2 flex justify-between"><dt className="font-sans text-slate-500">Avg Accuracy</dt><dd className="font-semibold">{kpis.averageAccuracyPercent.toFixed(1)}%</dd></div>
            <div className="py-2 flex justify-between"><dt className="font-sans text-slate-500">Mismatches</dt><dd className="font-semibold">{kpis.quantityMismatches}</dd></div>
            <div className="py-2 flex justify-between"><dt className="font-sans text-slate-500">Active Alerts</dt><dd className="font-semibold">{activeAlerts}</dd></div>
          </dl>
        </div>
      </aside>
    </div>
  );
}
