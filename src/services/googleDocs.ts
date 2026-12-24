import type { AlertRecord, DashboardKpis, Station, TransactionRecord } from '../types/sws';
import { formatDateTime, formatInr, formatLitres } from '../utils/waterLogic';

export class GoogleApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'GoogleApiError';
    this.status = status;
  }
}

export interface DriveDocSummary {
  id: string;
  name: string;
  modifiedTime: string;
  webViewLink?: string;
  ownerName?: string;
}

export interface GoogleDocContent {
  documentId: string;
  title: string;
  plainText: string;
  endIndex: number;
  revisionId?: string;
}

interface DocsStructuralElement {
  startIndex?: number;
  endIndex?: number;
  paragraph?: {
    elements?: Array<{
      textRun?: { content?: string };
    }>;
  };
  table?: {
    tableRows?: Array<{
      tableCells?: Array<{
        content?: DocsStructuralElement[];
      }>;
    }>;
  };
}

interface DocsApiResponse {
  documentId: string;
  title: string;
  revisionId?: string;
  body?: {
    content?: DocsStructuralElement[];
  };
}

async function googleFetch<T>(url: string, token: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });

  if (!res.ok) {
    let message = `Google API request failed (${res.status}).`;
    try {
      const payload = (await res.json()) as { error?: { message?: string } };
      if (payload?.error?.message) {
        message = payload.error.message;
      }
    } catch {
      // Keep default message when body is empty or non-JSON
    }
    throw new GoogleApiError(message, res.status);
  }

  if (res.status === 204) {
    return {} as T;
  }
  return (await res.json()) as T;
}

function escapeDriveQueryValue(input: string): string {
  return input.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

function extractElementsText(elements: DocsStructuralElement[] | undefined): string {
  if (!elements) return '';
  let out = '';
  for (const el of elements) {
    if (el.paragraph?.elements) {
      for (const pe of el.paragraph.elements) {
        if (pe.textRun?.content) {
          out += pe.textRun.content;
        }
      }
    } else if (el.table?.tableRows) {
      for (const row of el.table.tableRows) {
        const cells = (row.tableCells ?? []).map((cell) =>
          extractElementsText(cell.content).trim().replace(/\n+/g, ' ')
        );
        out += `${cells.join(' | ')}\n`;
      }
      out += '\n';
    }
  }
  return out;
}

function parseGoogleDoc(doc: DocsApiResponse): GoogleDocContent {
  const content = doc.body?.content ?? [];
  const lastEnd = content.length > 0 ? content[content.length - 1].endIndex ?? 1 : 1;
  const rawText = extractElementsText(content);
  return {
    documentId: doc.documentId,
    title: doc.title,
    plainText: rawText.endsWith('\n') ? rawText.slice(0, -1) : rawText,
    endIndex: Math.max(1, lastEnd),
    revisionId: doc.revisionId,
  };
}

export async function listGoogleDocs(
  token: string,
  searchQuery = ''
): Promise<DriveDocSummary[]> {
  const qParts = [
    "mimeType = 'application/vnd.google-apps.document'",
    'trashed = false',
  ];
  const trimmed = searchQuery.trim();
  if (trimmed) {
    qParts.push(`name contains '${escapeDriveQueryValue(trimmed)}'`);
  }

  const params = new URLSearchParams({
    q: qParts.join(' and '),
    pageSize: '50',
    orderBy: 'modifiedTime desc',
    fields: 'files(id,name,modifiedTime,webViewLink,owners(displayName))',
  });

  const data = await googleFetch<{
    files?: Array<{
      id: string;
      name: string;
      modifiedTime: string;
      webViewLink?: string;
      owners?: Array<{ displayName?: string }>;
    }>;
  }>(`https://www.googleapis.com/drive/v3/files?${params.toString()}`, token);

  return (data.files ?? []).map((f) => ({
    id: f.id,
    name: f.name,
    modifiedTime: f.modifiedTime,
    webViewLink: f.webViewLink,
    ownerName: f.owners?.[0]?.displayName,
  }));
}

export async function getGoogleDoc(
  token: string,
  documentId: string
): Promise<GoogleDocContent> {
  const doc = await googleFetch<DocsApiResponse>(
    `https://docs.googleapis.com/v1/documents/${encodeURIComponent(documentId)}`,
    token
  );
  return parseGoogleDoc(doc);
}

export async function createGoogleDoc(
  token: string,
  title: string,
  initialContent?: string
): Promise<GoogleDocContent> {
  const created = await googleFetch<DocsApiResponse>(
    'https://docs.googleapis.com/v1/documents',
    token,
    {
      method: 'POST',
      body: JSON.stringify({ title: title.trim() || 'Untitled Smart Water Station Report' }),
    }
  );

  if (initialContent && initialContent.trim().length > 0) {
    await googleFetch(
      `https://docs.googleapis.com/v1/documents/${encodeURIComponent(created.documentId)}:batchUpdate`,
      token,
      {
        method: 'POST',
        body: JSON.stringify({
          requests: [
            {
              insertText: {
                location: { index: 1 },
                text: initialContent,
              },
            },
          ],
        }),
      }
    );
    return getGoogleDoc(token, created.documentId);
  }

  return parseGoogleDoc(created);
}

export async function appendToGoogleDoc(
  token: string,
  documentId: string,
  textToAppend: string
): Promise<GoogleDocContent> {
  const current = await getGoogleDoc(token, documentId);
  const insertIndex = Math.max(1, current.endIndex - 1);
  const prefix = current.plainText.length > 0 ? '\n\n' : '';
  await googleFetch(
    `https://docs.googleapis.com/v1/documents/${encodeURIComponent(documentId)}:batchUpdate`,
    token,
    {
      method: 'POST',
      body: JSON.stringify({
        requests: [
          {
            insertText: {
              location: { index: insertIndex },
              text: `${prefix}${textToAppend}`,
            },
          },
        ],
      }),
    }
  );
  return getGoogleDoc(token, documentId);
}

export async function replaceGoogleDocContent(
  token: string,
  documentId: string,
  newContent: string
): Promise<GoogleDocContent> {
  const current = await getGoogleDoc(token, documentId);
  const requests: Array<Record<string, unknown>> = [];

  if (current.endIndex > 2) {
    requests.push({
      deleteContentRange: {
        range: {
          startIndex: 1,
          endIndex: current.endIndex - 1,
        },
      },
    });
  }

  if (newContent.length > 0) {
    requests.push({
      insertText: {
        location: { index: 1 },
        text: newContent,
      },
    });
  }

  if (requests.length > 0) {
    await googleFetch(
      `https://docs.googleapis.com/v1/documents/${encodeURIComponent(documentId)}:batchUpdate`,
      token,
      {
        method: 'POST',
        body: JSON.stringify({ requests }),
      }
    );
  }

  return getGoogleDoc(token, documentId);
}

export async function trashGoogleDoc(token: string, documentId: string): Promise<void> {
  await googleFetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(documentId)}`,
    token,
    {
      method: 'PATCH',
      body: JSON.stringify({ trashed: true }),
    }
  );
}

export function formatStationReportText(
  kpis: DashboardKpis,
  stations: Station[],
  transactions: TransactionRecord[],
  alerts: AlertRecord[]
): string {
  const activeAlerts = alerts.filter((a) => a.status !== 'resolved');
  const mismatches = transactions.filter((t) => t.assuranceStatus !== 'Accurate');

  const lines: string[] = [
    'SMART WATER STATION — OPERATIONAL & DISPENSE ASSURANCE REPORT',
    `Generated: ${formatDateTime(new Date().toISOString())}`,
    '',
    '1. KEY PERFORMANCE SUMMARY',
    `• Total Water Dispensed: ${formatLitres(kpis.totalWaterLitres)}`,
    `• Total Revenue (Demo): ${formatInr(kpis.totalRevenueInr)}`,
    `• Total Transactions: ${kpis.totalTransactions} (${kpis.successfulPayments} successful, ${kpis.failedPayments} failed)`,
    `• Average Dispensing Accuracy: ${kpis.averageAccuracyPercent.toFixed(1)}%`,
    `• Active Stations: ${kpis.activeStations} / ${kpis.totalStations}`,
    `• Average Device Health: ${kpis.averageDeviceHealthPercent.toFixed(0)}%`,
    `• Quantity Mismatches Recorded: ${kpis.quantityMismatches}`,
    `• Active Unresolved Alerts: ${activeAlerts.length} (${kpis.activeCriticalAlerts} critical)`,
    '',
    '2. STATION STATUS',
    ...stations.map(
      (s) =>
        `• ${s.stationId} (${s.name}, ${s.location}) — Status: ${s.status}, Health: ${s.deviceHealthPct}%, Dispensed: ${formatLitres(s.totalWaterDispensedLitres)}, Avg Accuracy: ${s.averageAccuracyPct.toFixed(1)}%`
    ),
    '',
    '3. DISPENSE ASSURANCE MISMATCHES (LATEST 10)',
    ...(mismatches.length === 0
      ? ['• No dispensing mismatches recorded.']
      : mismatches.slice(0, 10).map(
          (t) =>
            `• ${t.transactionId} (${formatDateTime(t.timestamp)}) — Requested: ${t.requestedLitres.toFixed(2)} L, Actual: ${t.actualLitres.toFixed(2)} L, Diff: ${t.differenceLitres.toFixed(2)} L, Accuracy: ${t.accuracyPercent.toFixed(1)}% [${t.assuranceStatus}]`
        )),
    '',
    '4. ACTIVE ALERTS & FAULTS',
    ...(activeAlerts.length === 0
      ? ['• No active unresolved alerts.']
      : activeAlerts.slice(0, 10).map(
          (a) =>
            `• [${a.severity.toUpperCase()}] ${a.title} (${a.stationId} · ${a.component}) — ${a.description}`
        )),
    '',
    'Note: Station telemetry, IoT hardware states, and UPI payment records reflect SMART WATER STATION local prototype storage.',
  ];

  return lines.join('\n');
}
