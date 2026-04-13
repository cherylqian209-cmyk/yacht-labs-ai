import { createPreviewSrcDoc } from './previewRuntime';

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
