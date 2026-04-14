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
    return memory;
  }

  const stored = readStorageCache(key);
  if (stored && now - stored.fetchedAt < CACHE_TTL_MS) {
    memoryCache.set(key, stored);
    return stored;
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
          return fallbackPage;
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
            return emptyPage;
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
    return page;
  } catch (error) {
    const fallback = memory || stored;
    if (fallback) {
      return { ...fallback, stale: true };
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
