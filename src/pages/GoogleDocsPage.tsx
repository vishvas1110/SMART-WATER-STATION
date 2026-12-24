import { useCallback, useEffect, useState, type FormEvent } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertCircle,
  ExternalLink,
  FilePlus2,
  FileText,
  LogOut,
  Plus,
  RefreshCw,
  Save,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { ConfirmActionModal } from '../components/ConfirmActionModal';
import { GoogleSignInButton } from '../components/GoogleSignInButton';
import {
  clearCachedToken,
  googleSignIn,
  googleSignOut,
  initGoogleAuth,
} from '../services/googleAuth';
import {
  appendToGoogleDoc,
  createGoogleDoc,
  formatStationReportText,
  getGoogleDoc,
  GoogleApiError,
  listGoogleDocs,
  replaceGoogleDocContent,
  trashGoogleDoc,
  type DriveDocSummary,
  type GoogleDocContent,
} from '../services/googleDocs';
import type { AlertRecord, DashboardKpis, Station, TransactionRecord } from '../types/sws';
import { formatDateTime } from '../utils/waterLogic';

interface GoogleDocsPageProps {
  kpis: DashboardKpis;
  stations: Station[];
  transactions: TransactionRecord[];
  alerts: AlertRecord[];
}

type PendingMutation =
  | { type: 'save'; docId: string; docTitle: string; content: string }
  | { type: 'append-report'; docId: string; docTitle: string; reportText: string }
  | { type: 'trash'; docId: string; docTitle: string };

export function GoogleDocsPage({
  kpis,
  stations,
  transactions,
  alerts,
}: GoogleDocsPageProps) {
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  const [docs, setDocs] = useState<DriveDocSummary[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [listError, setListError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const [selectedDocMeta, setSelectedDocMeta] = useState<DriveDocSummary | null>(null);
  const [selectedDoc, setSelectedDoc] = useState<GoogleDocContent | null>(null);
  const [draftContent, setDraftContent] = useState('');
  const [loadingDoc, setLoadingDoc] = useState(false);
  const [docError, setDocError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);

  const [showCreate, setShowCreate] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newBody, setNewBody] = useState('');
  const [creating, setCreating] = useState(false);

  const [pendingMutation, setPendingMutation] = useState<PendingMutation | null>(null);
  const [mutating, setMutating] = useState(false);

  const handleUnauthorized = useCallback((message?: string) => {
    clearCachedToken();
    setToken(null);
    setNeedsAuth(true);
    setAuthNotice(
      message ?? 'Your Google session expired or requires permission. Please sign in again.'
    );
  }, []);

  const fetchDocs = useCallback(
    async (accessToken: string, query = '') => {
      setLoadingList(true);
      setListError(null);
      try {
        const files = await listGoogleDocs(accessToken, query);
        setDocs(files);
      } catch (err) {
        if (err instanceof GoogleApiError && err.status === 401) {
          handleUnauthorized();
          return;
        }
        setListError((err as Error).message || 'Unable to load Google Docs.');
      } finally {
        setLoadingList(false);
      }
    },
    [handleUnauthorized]
  );

  useEffect(() => {
    const unsubscribe = initGoogleAuth(
      (signedInUser, accessToken) => {
        setUser(signedInUser);
        setToken(accessToken);
        setNeedsAuth(false);
        setIsCheckingAuth(false);
      },
      () => {
        setUser(null);
        setToken(null);
        setNeedsAuth(true);
        setIsCheckingAuth(false);
      }
    );
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (token && !needsAuth) {
      void fetchDocs(token);
    }
  }, [token, needsAuth, fetchDocs]);

  const handleLogin = async () => {
    setIsLoggingIn(true);
    setAuthNotice(null);
    try {
      const result = await googleSignIn();
      setUser(result.user);
      setToken(result.accessToken);
      setNeedsAuth(false);
      setFeedback(null);
    } catch (err) {
      console.error('Google Sign-In failed:', err);
      setAuthNotice(
        'Sign-in was cancelled or blocked. Please allow pop-ups and try again.'
      );
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await googleSignOut();
    setUser(null);
    setToken(null);
    setNeedsAuth(true);
    setDocs([]);
    setSelectedDoc(null);
    setSelectedDocMeta(null);
    setDraftContent('');
    setFeedback(null);
    setAuthNotice(null);
  };

  const openDocument = async (doc: DriveDocSummary) => {
    if (!token) return;
    setSelectedDocMeta(doc);
    setLoadingDoc(true);
    setDocError(null);
    setFeedback(null);
    try {
      const content = await getGoogleDoc(token, doc.id);
      setSelectedDoc(content);
      setDraftContent(content.plainText);
    } catch (err) {
      if (err instanceof GoogleApiError && err.status === 401) {
        handleUnauthorized();
        return;
      }
      setDocError((err as Error).message || 'Could not load document content.');
      setSelectedDoc(null);
    } finally {
      setLoadingDoc(false);
    }
  };

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!token) return;
    void fetchDocs(token, searchQuery);
  };

  const handleCreateDoc = async (e: FormEvent) => {
    e.preventDefault();
    if (!token || creating) return;
    const title = newTitle.trim() || `Smart Water Station Report — ${new Date().toLocaleDateString('en-IN')}`;
    setCreating(true);
    setFeedback(null);
    try {
      const created = await createGoogleDoc(token, title, newBody);
      const summary: DriveDocSummary = {
        id: created.documentId,
        name: created.title,
        modifiedTime: new Date().toISOString(),
        webViewLink: `https://docs.google.com/document/d/${created.documentId}/edit`,
      };
      setDocs((prev) => [summary, ...prev]);
      setSelectedDocMeta(summary);
      setSelectedDoc(created);
      setDraftContent(created.plainText);
      setShowCreate(false);
      setNewTitle('');
      setNewBody('');
      setFeedback({ kind: 'success', text: `Created "${created.title}" in Google Docs.` });
    } catch (err) {
      if (err instanceof GoogleApiError && err.status === 401) {
        handleUnauthorized();
        return;
      }
      setFeedback({
        kind: 'error',
        text: (err as Error).message || 'Failed to create Google Doc.',
      });
    } finally {
      setCreating(false);
    }
  };

  const handleQuickExportReport = () => {
    const dateLabel = new Date().toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
    setNewTitle(`SMART WATER STATION Report — ${dateLabel}`);
    setNewBody(formatStationReportText(kpis, stations, transactions, alerts));
    setShowCreate(true);
  };

  const executeConfirmedMutation = async () => {
    if (!pendingMutation || !token) return;
    setMutating(true);
    setFeedback(null);
    try {
      if (pendingMutation.type === 'save') {
        const updated = await replaceGoogleDocContent(
          token,
          pendingMutation.docId,
          pendingMutation.content
        );
        setSelectedDoc(updated);
        setDraftContent(updated.plainText);
        setDocs((prev) =>
          prev.map((d) =>
            d.id === updated.documentId ? { ...d, modifiedTime: new Date().toISOString() } : d
          )
        );
        setFeedback({ kind: 'success', text: `Saved changes to "${pendingMutation.docTitle}".` });
      } else if (pendingMutation.type === 'append-report') {
        const updated = await appendToGoogleDoc(
          token,
          pendingMutation.docId,
          pendingMutation.reportText
        );
        setSelectedDoc(updated);
        setDraftContent(updated.plainText);
        setDocs((prev) =>
          prev.map((d) =>
            d.id === updated.documentId ? { ...d, modifiedTime: new Date().toISOString() } : d
          )
        );
        setFeedback({
          kind: 'success',
          text: `Appended live station report to "${pendingMutation.docTitle}".`,
        });
      } else if (pendingMutation.type === 'trash') {
        await trashGoogleDoc(token, pendingMutation.docId);
        setDocs((prev) => prev.filter((d) => d.id !== pendingMutation.docId));
        setSelectedDoc(null);
        setSelectedDocMeta(null);
        setDraftContent('');
        setFeedback({
          kind: 'success',
          text: `Moved "${pendingMutation.docTitle}" to Google Drive Trash.`,
        });
      }
    } catch (err) {
      if (err instanceof GoogleApiError && err.status === 401) {
        setPendingMutation(null);
        handleUnauthorized();
        return;
      }
      setFeedback({
        kind: 'error',
        text: (err as Error).message || 'Could not complete the Google Docs operation.',
      });
    } finally {
      setMutating(false);
      setPendingMutation(null);
    }
  };

  if (isCheckingAuth) {
    return (
      <div className="bg-white dark:bg-[#0d1a2d] border border-slate-200 dark:border-slate-800 rounded-xl p-12 flex flex-col items-center justify-center gap-3">
        <div className="w-7 h-7 border-2 border-[#1d4ed8] border-t-transparent rounded-full animate-spin" />
        <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
          Checking Google sign-in status...
        </p>
      </div>
    );
  }

  if (needsAuth) {
    return (
      <div className="max-w-2xl mx-auto py-8">
        <div className="bg-white dark:bg-[#0d1a2d] border border-slate-200 dark:border-slate-800 rounded-2xl p-8 sm:p-10 text-center space-y-6">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-[#eff6ff] dark:bg-sky-950/60 border border-sky-200 dark:border-sky-900 flex items-center justify-center">
            <FileText className="w-7 h-7 text-[#1d4ed8] dark:text-sky-400" />
          </div>

          <div className="space-y-2">
            <h2 className="text-2xl font-bold tracking-tight text-[#0a1f3c] dark:text-white">
              Connect Google Docs
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-lg mx-auto">
              Sign in with Google to browse, read, create, and update your real Google Docs documents directly inside SMART WATER STATION — including exporting live Dispense Assurance and operational reports.
            </p>
          </div>

          <div className="text-left max-w-md mx-auto rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 p-4 space-y-2 text-xs text-slate-600 dark:text-slate-300">
            <p className="font-semibold text-slate-900 dark:text-white">
              What connecting unlocks (with your permission):
            </p>
            <p>• Browse and search Google Docs files in your Google Drive.</p>
            <p>• Read, edit, or append live station reports to existing documents.</p>
            <p>• Create new Google Docs reports from live telemetry in one click.</p>
            <p>• Explicit confirmation is required before modifying or trashing any file.</p>
          </div>

          {authNotice && (
            <div className="max-w-md mx-auto rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 px-4 py-3 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2 text-left">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{authNotice}</span>
            </div>
          )}

          <div className="pt-1 flex justify-center">
            <GoogleSignInButton
              onClick={() => void handleLogin()}
              disabled={isLoggingIn}
              label={isLoggingIn ? 'Connecting...' : 'Sign in with Google'}
            />
          </div>

          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Access tokens stay in memory only for your active session and are cleared when you sign out or refresh.
          </p>
        </div>
      </div>
    );
  }

  const isDirty = selectedDoc !== null && draftContent !== selectedDoc.plainText;

  return (
    <div className="space-y-5">
      {/* Connected account bar */}
      <div className="bg-white dark:bg-[#0d1a2d] border border-slate-200 dark:border-slate-800 rounded-xl px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          {user?.photoURL ? (
            <img
              src={user.photoURL}
              alt={user.displayName ?? 'Google account avatar'}
              referrerPolicy="no-referrer"
              className="w-9 h-9 rounded-full object-cover shrink-0 border border-slate-200 dark:border-slate-700"
            />
          ) : (
            <div className="w-9 h-9 rounded-full bg-[#1d4ed8] text-white flex items-center justify-center text-xs font-bold shrink-0">
              {(user?.displayName || user?.email || 'G').charAt(0).toUpperCase()}
            </div>
          )}
          <div className="min-w-0">
            <p className="text-sm font-bold text-[#0a1f3c] dark:text-white truncate">
              {user?.displayName ?? 'Connected Google Account'}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
              {user?.email ?? 'Google Docs & Drive connected'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleQuickExportReport}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#1d4ed8] hover:bg-[#1e40af] dark:bg-sky-500 dark:text-slate-950 text-white cursor-pointer whitespace-nowrap"
          >
            <FilePlus2 className="w-3.5 h-3.5" />
            Export Live Report to Doc
          </button>
          <button
            type="button"
            onClick={() => {
              setNewTitle('');
              setNewBody('');
              setShowCreate(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            New Blank Doc
          </button>
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign out
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`rounded-lg px-4 py-3 text-xs font-medium border flex items-center justify-between gap-3 ${
            feedback.kind === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-200'
              : 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-900 text-red-800 dark:text-red-200'
          }`}
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            aria-label="Dismiss message"
            className="p-0.5 opacity-70 hover:opacity-100 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Main split workspace */}
      <div className="grid lg:grid-cols-12 gap-5 items-start">
        {/* Left: Real Google Docs list */}
        <section className="lg:col-span-4 bg-white dark:bg-[#0d1a2d] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col">
          <div className="p-4 border-b border-slate-200 dark:border-slate-800 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[#0a1f3c] dark:text-white">Your Google Docs</h3>
              <button
                type="button"
                disabled={loadingList}
                onClick={() => token && void fetchDocs(token, searchQuery)}
                aria-label="Refresh Google Docs list"
                className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-40"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingList ? 'animate-spin' : ''}`} />
              </button>
            </div>
            <form onSubmit={handleSearchSubmit} className="relative flex gap-1.5">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search docs by name..."
                  aria-label="Search Google Docs by name"
                  className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>
              <button
                type="submit"
                className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
              >
                Find
              </button>
            </form>
          </div>

          <div className="max-h-[540px] overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
            {loadingList ? (
              <div className="p-4 space-y-3">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="space-y-1.5 animate-pulse">
                    <div className="h-3.5 bg-slate-200 dark:bg-slate-800 rounded w-3/4" />
                    <div className="h-2.5 bg-slate-100 dark:bg-slate-800/60 rounded w-1/2" />
                  </div>
                ))}
              </div>
            ) : listError ? (
              <div className="p-5 text-center space-y-3">
                <p className="text-xs text-red-600 dark:text-red-400">{listError}</p>
                <button
                  type="button"
                  onClick={() => token && void fetchDocs(token, searchQuery)}
                  className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Retry
                </button>
              </div>
            ) : docs.length === 0 ? (
              <div className="p-8 text-center space-y-2">
                <FileText className="w-8 h-8 mx-auto text-slate-300 dark:text-slate-600" />
                <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  {searchQuery.trim()
                    ? 'No matching Google Docs found.'
                    : 'No Google Docs found in your Drive yet.'}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Create a new document or export a live Smart Water Station report above.
                </p>
              </div>
            ) : (
              docs.map((doc) => {
                const isSelected = selectedDocMeta?.id === doc.id;
                return (
                  <button
                    key={doc.id}
                    type="button"
                    onClick={() => void openDocument(doc)}
                    className={`w-full text-left px-4 py-3 transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-sky-50 dark:bg-sky-950/40'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    <p
                      className={`text-xs font-semibold truncate ${
                        isSelected
                          ? 'text-[#1d4ed8] dark:text-sky-300'
                          : 'text-slate-900 dark:text-white'
                      }`}
                    >
                      {doc.name}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                      Updated {formatDateTime(doc.modifiedTime)}
                    </p>
                  </button>
                );
              })
            )}
          </div>
        </section>

        {/* Right: Document viewer & editor */}
        <section className="lg:col-span-8 bg-white dark:bg-[#0d1a2d] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col min-h-[540px]">
          {loadingDoc ? (
            <div className="p-8 space-y-4 animate-pulse">
              <div className="h-6 bg-slate-200 dark:bg-slate-800 rounded w-1/2" />
              <div className="h-4 bg-slate-100 dark:bg-slate-800/60 rounded w-full" />
              <div className="h-4 bg-slate-100 dark:bg-slate-800/60 rounded w-5/6" />
              <div className="h-4 bg-slate-100 dark:bg-slate-800/60 rounded w-2/3" />
            </div>
          ) : docError ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center gap-3">
              <AlertCircle className="w-8 h-8 text-red-500" />
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                Failed to open document
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-400 max-w-md">{docError}</p>
              {selectedDocMeta && (
                <button
                  type="button"
                  onClick={() => void openDocument(selectedDocMeta)}
                  className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#1d4ed8] text-white cursor-pointer"
                >
                  Retry
                </button>
              )}
            </div>
          ) : !selectedDoc || !selectedDocMeta ? (
            <div className="flex-1 flex flex-col items-center justify-center p-10 text-center space-y-3">
              <FileText className="w-10 h-10 text-slate-300 dark:text-slate-600" />
              <h3 className="text-base font-bold text-[#0a1f3c] dark:text-white">
                Select a document to view or edit
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md">
                Choose any Google Doc from the list on the left, or export a live SMART WATER STATION summary report into a brand-new Google Doc.
              </p>
            </div>
          ) : (
            <>
              <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="text-base font-bold text-[#0a1f3c] dark:text-white truncate">
                    {selectedDoc.title}
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                    {isDirty ? 'Unsaved changes · ' : ''}Last modified{' '}
                    {formatDateTime(selectedDocMeta.modifiedTime)}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <a
                    href={
                      selectedDocMeta.webViewLink ??
                      `https://docs.google.com/document/d/${selectedDoc.documentId}/edit`
                    }
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    Open in Docs
                  </a>
                  <button
                    type="button"
                    onClick={() =>
                      setPendingMutation({
                        type: 'append-report',
                        docId: selectedDoc.documentId,
                        docTitle: selectedDoc.title,
                        reportText: formatStationReportText(kpis, stations, transactions, alerts),
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-sky-300 dark:border-sky-800 text-[#1d4ed8] dark:text-sky-300 hover:bg-sky-50 dark:hover:bg-sky-950/40 cursor-pointer"
                  >
                    <FilePlus2 className="w-3.5 h-3.5" />
                    Append Report
                  </button>
                  <button
                    type="button"
                    disabled={!isDirty}
                    onClick={() =>
                      setPendingMutation({
                        type: 'save',
                        docId: selectedDoc.documentId,
                        docTitle: selectedDoc.title,
                        content: draftContent,
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#1d4ed8] hover:bg-[#1e40af] dark:bg-sky-500 dark:text-slate-950 text-white disabled:opacity-40 cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" />
                    Save Changes
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setPendingMutation({
                        type: 'trash',
                        docId: selectedDoc.documentId,
                        docTitle: selectedDoc.title,
                      })
                    }
                    aria-label="Move document to Trash"
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="flex-1 p-5 flex flex-col">
                <textarea
                  value={draftContent}
                  onChange={(e) => setDraftContent(e.target.value)}
                  aria-label="Google Doc text editor"
                  placeholder="This document is currently empty. Type here or append a live station report."
                  className="flex-1 min-h-[420px] w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-4 text-sm font-mono leading-relaxed text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500 resize-y"
                />
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-2">
                  Plain-text view for quick editing. Saving replaces the document text in Google Docs after your confirmation; use &ldquo;Open in Docs&rdquo; for rich formatting.
                </p>
              </div>
            </>
          )}
        </section>
      </div>

      {/* Create New Doc modal */}
      {showCreate && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60"
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-doc-title"
        >
          <form
            onSubmit={handleCreateDoc}
            className="w-full max-w-xl rounded-xl bg-white dark:bg-[#0d1a2d] border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 id="create-doc-title" className="text-sm font-bold text-[#0a1f3c] dark:text-white">
                Create Google Doc
              </h3>
              <button
                type="button"
                disabled={creating}
                onClick={() => setShowCreate(false)}
                aria-label="Close modal"
                className="p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div>
                <label htmlFor="new-doc-title" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Document Title
                </label>
                <input
                  id="new-doc-title"
                  type="text"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="e.g. Smart Water Station Weekly Report"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>
              <div>
                <label htmlFor="new-doc-body" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Initial Content (optional)
                </label>
                <textarea
                  id="new-doc-body"
                  value={newBody}
                  onChange={(e) => setNewBody(e.target.value)}
                  rows={10}
                  placeholder="Leave blank or enter document content..."
                  className="w-full px-3 py-2 text-xs font-mono leading-relaxed rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500 resize-y"
                />
              </div>
            </div>
            <div className="px-5 py-3.5 bg-slate-50 dark:bg-slate-900/50 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={creating}
                onClick={() => setShowCreate(false)}
                className="px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0d1a2d] text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={creating}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#1d4ed8] hover:bg-[#1e40af] dark:bg-sky-500 dark:text-slate-950 text-white cursor-pointer disabled:opacity-50"
              >
                {creating ? 'Creating...' : 'Create in Google Docs'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Mandatory explicit confirmation dialog for all mutations & deletions */}
      <ConfirmActionModal
        open={pendingMutation !== null}
        busy={mutating}
        destructive={pendingMutation?.type === 'trash'}
        title={
          pendingMutation?.type === 'trash'
            ? 'Move Google Doc to Trash?'
            : pendingMutation?.type === 'append-report'
            ? 'Append Live Report to Google Doc?'
            : 'Update Google Doc Contents?'
        }
        description={
          pendingMutation?.type === 'trash'
            ? `Are you sure you want to move "${pendingMutation.docTitle}" to your Google Drive Trash? You can restore it later from Drive Trash.`
            : pendingMutation?.type === 'append-report'
            ? `This will append the current SMART WATER STATION operational & Dispense Assurance report to the end of "${pendingMutation.docTitle}".`
            : pendingMutation?.type === 'save'
            ? `This will overwrite the existing body text of "${pendingMutation.docTitle}" in Google Docs with your edited plain-text content.`
            : ''
        }
        confirmLabel={
          pendingMutation?.type === 'trash'
            ? 'Move to Trash'
            : pendingMutation?.type === 'append-report'
            ? 'Append Report'
            : 'Save Changes'
        }
        onConfirm={() => void executeConfirmedMutation()}
        onCancel={() => {
          if (!mutating) setPendingMutation(null);
        }}
      />
    </div>
  );
}
