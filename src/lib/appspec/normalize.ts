import { DEFAULT_APP_SPEC } from './defaults';
import { SUPPORTED_PAGE_TYPES, type AppSpec, type AppSpecPage } from './types';

const SUPPORTED_SET = new Set<string>(SUPPORTED_PAGE_TYPES);

const normalizePath = (path: string): string => {
  if (!path) return '/';
  const withLeadingSlash = path.startsWith('/') ? path : `/${path}`;
  return withLeadingSlash.replace(/\/+/g, '/');
};

const normalizePage = (page: AppSpecPage): AppSpecPage => ({
  ...page,
  path: normalizePath(page.path),
  type: SUPPORTED_SET.has(page.type) ? page.type : 'landing',
});

export function normalizeAppSpec(input: Partial<AppSpec> | null | undefined): AppSpec {
  const pages = (input?.pages ?? DEFAULT_APP_SPEC.pages).map(normalizePage);
  const dedupedPages = Array.from(new Map(pages.map((page) => [page.id, page])).values());

  return {
    metadata: {
      ...DEFAULT_APP_SPEC.metadata,
      ...input?.metadata,
    },
    pages: dedupedPages,
    models: input?.models ?? DEFAULT_APP_SPEC.models,
    navigation: (input?.navigation ?? DEFAULT_APP_SPEC.navigation).map((item) => ({
      ...item,
      path: normalizePath(item.path),
    })),
  };
}
