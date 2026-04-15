/**
 * specPatch.ts — strict patch-based mutation system for AppSpec.
 *
 * Plan and Playground only emit structured AppSpecPatch objects.
 */

import type { AppSpec, AppSpecPatch } from './appSpec';
import { mergeSpec } from './appSpec';

export type SpecPatch = AppSpecPatch;

export function applyPatch(
  spec: AppSpec,
  patch: SpecPatch,
  source: AppSpec['source']['lastModifiedBy'],
): AppSpec {
  const next = mergeSpec(spec, patch);
  return {
    ...next,
    source: {
      ...next.source,
      lastModifiedBy: source,
    },
  };
}

export function applyPatches(
  spec: AppSpec,
  patches: SpecPatch[],
  source: AppSpec['source']['lastModifiedBy'],
): AppSpec {
  return patches.reduce((current, patch) => applyPatch(current, patch, source), spec);
}

export function describePatch(patch: SpecPatch): string {
  const keys = Object.keys(patch);
  if (!keys.length) return 'No-op patch';
  return `Updated AppSpec sections: ${keys.join(', ')}`;
}

export function isSpecPatch(value: unknown): value is SpecPatch {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const allowed = new Set([
    'meta',
    'product',
    'navigation',
    'pages',
    'dataModels',
    'workflows',
    'ui',
    'integrations',
    'auth',
  ]);
  return Object.keys(value as Record<string, unknown>).every((key) => allowed.has(key));
}
