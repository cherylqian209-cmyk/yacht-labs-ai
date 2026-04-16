import { createPreviewSrcDoc } from './previewRuntime';
import { db } from '../firebase';
import { Timestamp, collection, getDocs, limit as firestoreLimit, orderBy, query, startAfter } from 'firebase/firestore';

export type PublicGalleryItem = {
  id: string;
  title?: string;
  description?: string;
  status?: string;
  deployedAtMs?: number | null;
  previewContent?: string;
};

type PublicGalleryPage = {
  items: PublicGalleryItem[];
  nextCursor: string | null;
  fetchedAt: number;
  stale?: boolean;
};

type GalleryApiResponse = {
  items?: Array<Record<string, unknown>>;
  nextCursor?: string | null;
};

const CACHE_TTL_MS = 10 * 60 * 1000;
const CACHE_PREFIX = 'yacht_public_gallery_v1';

const memoryCache = new Map<string, PublicGalleryPage>();

const cacheKeyFor = (limit: number, cursor: string | null) => `${CACHE_PREFIX}:${limit}:${cursor || 'first'}`;

const readStorageCache = (key: string): PublicGalleryPage | null => {
  if (typeof window === 'undefined') return null;

  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PublicGalleryPage;
    if (!Array.isArray(parsed.items) || typeof parsed.fetchedAt !== 'number') {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
};

const writeStorageCache = (key: string, value: PublicGalleryPage) => {
  if (typeof window === 'undefined') return;

  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // noop
  }
};

const normalizeItem = (item: Record<string, unknown>): PublicGalleryItem => ({
  id: String(item.id || ''),
  title: typeof item.title === 'string' ? item.title : undefined,
  description: typeof item.description === 'string' ? item.description : undefined,
  status: typeof item.status === 'string' ? item.status : undefined,
  deployedAtMs: typeof item.deployedAtMs === 'number' ? item.deployedAtMs : null,
  previewContent: typeof item.previewContent === 'string' ? item.previewContent : undefined,
});

const mapFirestoreItem = (id: string, raw: Record<string, unknown>): PublicGalleryItem => {
  const deployedAtValue = (raw.deployedAt as { toMillis?: () => number } | undefined)?.toMillis?.();

  return normalizeItem({
    id,
    title: raw.title,
    description: raw.description,
    status: raw.status,
    deployedAtMs: typeof deployedAtValue === 'number' ? deployedAtValue : raw.deployedAtMs,
    previewContent: typeof raw.previewContent === 'string' ? raw.previewContent : raw.content,
  });
};

const fetchPublicGalleryFromFirestore = async (limit: number, cursor: string | null): Promise<PublicGalleryPage> => {
  const pageSize = Math.max(1, Math.min(24, Math.floor(limit)));
  const cursorMs = cursor ? Number(cursor) : null;
  const hasCursor = Number.isFinite(cursorMs as number);
  const cursorTimestamp = hasCursor ? Timestamp.fromMillis(cursorMs as number) : null;

  const runQuery = async (collectionName: 'public_gallery' | 'deployments') => {
    const ref = collection(db, collectionName);
    const constraints = hasCursor && cursorTimestamp
      ? [orderBy('deployedAt', 'desc'), startAfter(cursorTimestamp), firestoreLimit(pageSize + 1)]
      : [orderBy('deployedAt', 'desc'), firestoreLimit(pageSize + 1)];
    return getDocs(query(ref, ...constraints));
  };

  let snapshot = await runQuery('public_gallery');
  if (snapshot.empty && !hasCursor) {
    snapshot = await runQuery('deployments');
  }

  const docs = snapshot.docs.slice(0, pageSize);
  const items = docs.map((entry) => mapFirestoreItem(entry.id, entry.data() as Record<string, unknown>));
  const tail = docs[docs.length - 1];
  const tailTimestamp = tail?.get('deployedAt') as { toMillis?: () => number } | undefined;
  const nextCursor = snapshot.docs.length > pageSize && tailTimestamp?.toMillis ? String(tailTimestamp.toMillis()) : null;

  return {
    items,
    nextCursor,
    fetchedAt: Date.now(),
  };
};

const isFirestorePermissionError = (error: unknown) => {
  if (!error || typeof error !== 'object') return false;
  const maybeError = error as { code?: string; message?: string };
  return (
    maybeError.code === 'permission-denied' ||
    maybeError.code === 'failed-precondition' ||
    maybeError.message?.toLowerCase().includes('missing or insufficient permissions') === true
  );
};

const MOCK_GALLERY_ITEMS: PublicGalleryItem[] = [
  {
    id: 'mock-taskflow',
    title: 'TaskFlow',
    description: 'A minimalist task manager with priority tagging, progress stats, and a clean dark UI built in minutes with Yacht Labs.',
    status: 'Live',
    deployedAtMs: 1744588800000, // Apr 14 2026
    previewContent: `<!DOCTYPE html><html><head><meta charset="utf-8"><style>*{margin:0;padding:0;box-sizing:border-box;}body{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;background:#09090b;color:#fafafa;height:100vh;display:flex;flex-direction:column;overflow:hidden;}.header{padding:20px 24px;border-bottom:1px solid #27272a;display:flex;justify-content:space-between;align-items:center;}.logo{font-weight:700;font-size:18px;letter-spacing:-0.5px;}.logo span{color:#3b82f6;}.badge{background:#22c55e18;color:#22c55e;font-size:11px;padding:3px 10px;border-radius:9999px;border:1px solid #22c55e30;}.content{padding:20px 24px;flex:1;overflow:hidden;}.stats{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:20px;}.stat{background:#18181b;border:1px solid #27272a;border-radius:10px;padding:14px;text-align:center;}.stat-num{font-size:26px;font-weight:700;line-height:1;margin-bottom:4px;}.stat-label{font-size:10px;color:#71717a;text-transform:uppercase;letter-spacing:1.5px;}.section-title{font-size:10px;text-transform:uppercase;letter-spacing:2px;color:#52525b;margin-bottom:10px;}.task{display:flex;align-items:center;gap:12px;padding:11px 14px;background:#18181b;border:1px solid #27272a;border-radius:8px;margin-bottom:6px;transition:border-color 0.2s;}.task:hover{border-color:#3f3f46;}.check{width:16px;height:16px;border-radius:4px;border:1.5px solid #3f3f46;flex-shrink:0;display:flex;align-items:center;justify-content:center;}.check.done{background:#3b82f6;border-color:#3b82f6;}.check.done::after{content:'✓';font-size:10px;color:#fff;line-height:1;}.task-text{font-size:13px;flex:1;}.task-text.done{color:#52525b;text-decoration:line-through;}.tag{font-size:9px;padding:2px 7px;border-radius:4px;font-weight:500;text-transform:uppercase;letter-spacing:0.5px;flex-shrink:0;}.tag.blue{background:#1d4ed825;color:#60a5fa;}.tag.purple{background:#7c3aed25;color:#a78bfa;}.tag.amber{background:#d9770625;color:#fbbf24;}.tag.green{background:#16a34a25;color:#4ade80;}</style></head><body><div class="header"><div class="logo">Task<span>Flow</span></div><div class="badge">3 of 7 done</div></div><div class="content"><div class="stats"><div class="stat"><div class="stat-num" style="color:#3b82f6">7</div><div class="stat-label">Total</div></div><div class="stat"><div class="stat-num" style="color:#22c55e">3</div><div class="stat-label">Done</div></div><div class="stat"><div class="stat-num" style="color:#f59e0b">4</div><div class="stat-label">Pending</div></div></div><div class="section-title">Today's Tasks</div><div class="task"><div class="check done"></div><div class="task-text done">Set up project repository</div><div class="tag blue">Dev</div></div><div class="task"><div class="check done"></div><div class="task-text done">Design system wireframes</div><div class="tag purple">Design</div></div><div class="task"><div class="check done"></div><div class="task-text done">Configure CI/CD pipeline</div><div class="tag green">Ops</div></div><div class="task"><div class="check"></div><div class="task-text">Implement auth flow</div><div class="tag blue">Dev</div></div><div class="task"><div class="check"></div><div class="task-text">Write unit tests</div><div class="tag blue">Dev</div></div><div class="task"><div class="check"></div><div class="task-text">Review open pull requests</div><div class="tag amber">Review</div></div><div class="task"><div class="check"></div><div class="task-text">Update API documentation</div><div class="tag purple">Docs</div></div></div></body></html>`,
  },
  {
    id: 'mock-weatherpulse',
    title: 'WeatherPulse',
    description: 'Real-time weather dashboard with 5-day forecast, humidity, wind speed, UV index, and visibility — generated with Yacht Labs.',
    status: 'Live',
    deployedAtMs: 1744329600000, // Apr 11 2026
    previewContent: `<!DOCTYPE html><html><head><meta charset="utf-8"><style>*{margin:0;padding:0;box-sizing:border-box;}body{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;background:linear-gradient(160deg,#0f172a 0%,#1e1b4b 60%,#0f172a 100%);color:#f8fafc;height:100vh;padding:22px 24px;overflow:hidden;}.city{font-size:11px;color:#94a3b8;letter-spacing:2.5px;text-transform:uppercase;margin-bottom:2px;}.temp{font-size:68px;font-weight:700;line-height:1;letter-spacing:-3px;margin-bottom:6px;}.sun-badge{display:inline-flex;align-items:center;gap:6px;background:rgba(251,191,36,0.12);border:1px solid rgba(251,191,36,0.25);border-radius:9999px;padding:4px 12px;font-size:12px;color:#fbbf24;margin-bottom:20px;}.cards{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-bottom:14px;}.card{background:rgba(255,255,255,0.07);border:1px solid rgba(255,255,255,0.1);border-radius:10px;padding:12px;}.card-label{font-size:9px;text-transform:uppercase;letter-spacing:1.5px;color:#94a3b8;margin-bottom:6px;}.card-value{font-size:20px;font-weight:600;}.forecast{display:flex;gap:6px;}.day{flex:1;background:rgba(255,255,255,0.05);border:1px solid rgba(255,255,255,0.08);border-radius:10px;padding:10px;text-align:center;}.day-name{font-size:9px;color:#94a3b8;text-transform:uppercase;letter-spacing:1px;margin-bottom:8px;}.day-icon{font-size:20px;margin-bottom:6px;}.day-hi{font-size:14px;font-weight:600;}.day-lo{font-size:11px;color:#64748b;margin-top:2px;}</style></head><body><div class="city">San Francisco, CA</div><div class="temp">72°</div><div class="sun-badge">☀️ Sunny &amp; Clear</div><div class="cards"><div class="card"><div class="card-label">Humidity</div><div class="card-value">58%</div></div><div class="card"><div class="card-label">Wind</div><div class="card-value">12 mph</div></div><div class="card"><div class="card-label">UV Index</div><div class="card-value">6</div></div><div class="card"><div class="card-label">Visibility</div><div class="card-value">10 mi</div></div></div><div class="forecast"><div class="day"><div class="day-name">Mon</div><div class="day-icon">☀️</div><div class="day-hi">74°</div><div class="day-lo">58°</div></div><div class="day"><div class="day-name">Tue</div><div class="day-icon">⛅</div><div class="day-hi">68°</div><div class="day-lo">54°</div></div><div class="day"><div class="day-name">Wed</div><div class="day-icon">🌧️</div><div class="day-hi">61°</div><div class="day-lo">50°</div></div><div class="day"><div class="day-name">Thu</div><div class="day-icon">⛅</div><div class="day-hi">65°</div><div class="day-lo">52°</div></div><div class="day"><div class="day-name">Fri</div><div class="day-icon">☀️</div><div class="day-hi">71°</div><div class="day-lo">56°</div></div></div></body></html>`,
  },
  {
    id: 'mock-financedash',
    title: 'FinanceDash',
    description: 'Personal finance tracker with net worth overview, income vs. expenses breakdown, and recent transaction history — shipped with Yacht Labs.',
    status: 'Live',
    deployedAtMs: 1743984000000, // Apr 7 2026
    previewContent: `<!DOCTYPE html><html><head><meta charset="utf-8"><style>*{margin:0;padding:0;box-sizing:border-box;}body{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;background:#09090b;color:#fafafa;height:100vh;padding:18px 22px;overflow:hidden;display:flex;flex-direction:column;gap:14px;}.header{display:flex;justify-content:space-between;align-items:center;}.title{font-size:17px;font-weight:700;letter-spacing:-0.3px;}.title span{color:#6366f1;}.period{font-size:11px;color:#52525b;}.balance-card{background:linear-gradient(135deg,#18181b,#1c1c1f);border:1px solid #27272a;border-radius:12px;padding:16px;}.balance-label{font-size:9px;text-transform:uppercase;letter-spacing:2px;color:#71717a;margin-bottom:4px;}.balance-amount{font-size:36px;font-weight:700;letter-spacing:-1.5px;margin-bottom:4px;}.balance-change{font-size:12px;color:#22c55e;}.metrics{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;}.metric{background:#18181b;border:1px solid #27272a;border-radius:10px;padding:12px;}.metric-label{font-size:9px;color:#71717a;text-transform:uppercase;letter-spacing:1px;margin-bottom:6px;}.metric-value{font-size:18px;font-weight:600;}.transactions{background:#18181b;border:1px solid #27272a;border-radius:10px;padding:12px;flex:1;overflow:hidden;}.tx-title{font-size:9px;text-transform:uppercase;letter-spacing:2px;color:#52525b;margin-bottom:10px;}.tx{display:flex;justify-content:space-between;align-items:center;padding:8px 0;border-bottom:1px solid #1f1f23;}.tx:last-child{border-bottom:none;}.tx-left{display:flex;flex-direction:column;gap:2px;}.tx-name{font-size:12px;}.tx-date{font-size:10px;color:#71717a;}.tx-amount{font-size:13px;font-weight:600;}.pos{color:#22c55e;}.neg{color:#f87171;}</style></head><body><div class="header"><div class="title">Finance<span>Dash</span></div><div class="period">April 2026</div></div><div class="balance-card"><div class="balance-label">Net Worth</div><div class="balance-amount">$24,850</div><div class="balance-change">↑ +$1,240 this month</div></div><div class="metrics"><div class="metric"><div class="metric-label">Income</div><div class="metric-value" style="color:#22c55e">$5,200</div></div><div class="metric"><div class="metric-label">Expenses</div><div class="metric-value" style="color:#f87171">$3,960</div></div><div class="metric"><div class="metric-label">Savings</div><div class="metric-value" style="color:#60a5fa">$1,240</div></div><div class="metric"><div class="metric-label">Invested</div><div class="metric-value" style="color:#a78bfa">$18,400</div></div></div><div class="transactions"><div class="tx-title">Recent Transactions</div><div class="tx"><div class="tx-left"><div class="tx-name">Salary Deposit</div><div class="tx-date">Apr 1</div></div><div class="tx-amount pos">+$5,200</div></div><div class="tx"><div class="tx-left"><div class="tx-name">Rent Payment</div><div class="tx-date">Apr 2</div></div><div class="tx-amount neg">-$1,800</div></div><div class="tx"><div class="tx-left"><div class="tx-name">Grocery Store</div><div class="tx-date">Apr 5</div></div><div class="tx-amount neg">-$124</div></div><div class="tx"><div class="tx-left"><div class="tx-name">ETF Purchase</div><div class="tx-date">Apr 8</div></div><div class="tx-amount neg">-$500</div></div></div></body></html>`,
  },
];

const withMockFallback = (page: PublicGalleryPage, cursor: string | null): PublicGalleryPage => {
  if (page.items.length === 0 && cursor === null) {
    return { ...page, items: MOCK_GALLERY_ITEMS };
  }
  return page;
};

export const fetchPublicGalleryPage = async ({
  limit,
  cursor = null,
}: {
  limit: number;
  cursor?: string | null;
}): Promise<PublicGalleryPage> => {
  const key = cacheKeyFor(limit, cursor);
  const now = Date.now();

  const memory = memoryCache.get(key);
  if (memory && now - memory.fetchedAt < CACHE_TTL_MS) {
    return withMockFallback(memory, cursor);
  }

  const stored = readStorageCache(key);
  if (stored && now - stored.fetchedAt < CACHE_TTL_MS) {
    memoryCache.set(key, stored);
    return withMockFallback(stored, cursor);
  }

  try {
    const params = new URLSearchParams({ limit: String(limit) });
    if (cursor) params.set('cursor', cursor);

    const response = await fetch(`/api/public-gallery?${params.toString()}`);
    if (!response.ok) {
      if (response.status === 404) {
        try {
          const fallbackPage = await fetchPublicGalleryFromFirestore(limit, cursor);
          memoryCache.set(key, fallbackPage);
          writeStorageCache(key, fallbackPage);
          return withMockFallback(fallbackPage, cursor);
        } catch (firestoreError) {
          if (isFirestorePermissionError(firestoreError)) {
            const emptyPage: PublicGalleryPage = {
              items: [],
              nextCursor: null,
              fetchedAt: Date.now(),
              stale: true,
            };
            memoryCache.set(key, emptyPage);
            writeStorageCache(key, emptyPage);
            return withMockFallback(emptyPage, cursor);
          }
          throw firestoreError;
        }
      }
      throw new Error(`Failed to fetch public gallery (${response.status})`);
    }

    const payload = (await response.json()) as GalleryApiResponse;
    const page: PublicGalleryPage = {
      items: Array.isArray(payload.items) ? payload.items.map((item) => normalizeItem(item)) : [],
      nextCursor: payload.nextCursor ?? null,
      fetchedAt: Date.now(),
    };

    memoryCache.set(key, page);
    writeStorageCache(key, page);
    return withMockFallback(page, cursor);
  } catch (error) {
    const fallback = memory || stored;
    if (fallback) {
      return withMockFallback({ ...fallback, stale: true }, cursor);
    }
    throw error;
  }
};

export const formatGalleryDate = (deployedAtMs?: number | null) => {
  if (!deployedAtMs) return 'Unknown Date';
  return new Date(deployedAtMs).toLocaleDateString();
};

export const createGalleryPreviewSrcDoc = (previewContent?: string) => {
  if (!previewContent) return null;
  return createPreviewSrcDoc(previewContent);
};
