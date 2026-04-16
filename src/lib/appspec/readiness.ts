import persistedSpec from '../../generated/app-spec.json';
import type { AppSpec, ReadinessCheck, ReadinessReport } from './types';
import { normalizeAppSpec } from './normalize';
import { validateAppSpec } from './validate';

/**
 * Readiness is computed from persisted AppSpec only.
 */
export function computeReadinessFromPersistedSpec(spec: AppSpec): ReadinessReport {
  const checks: ReadinessCheck[] = [];

  checks.push({
    id: 'pages-exist',
    label: 'At least one page exists',
    ok: spec.pages.length > 0,
    reason: spec.pages.length > 0 ? undefined : 'No pages defined',
  });

  checks.push({
    id: 'navigation-linked',
    label: 'Navigation entries map to known page IDs',
    ok: spec.navigation.every((item) => spec.pages.some((page) => page.id === item.pageId)),
    reason: 'One or more nav items reference unknown page IDs',
  });

  checks.push({
    id: 'models-covered',
    label: 'Data models have fields',
    ok: spec.models.every((model) => model.fields.length > 0),
    reason: 'One or more models have zero fields',
  });

  const validation = validateAppSpec(spec);
  checks.push({
    id: 'schema-valid',
    label: 'Spec schema validation passes',
    ok: validation.valid,
    reason: validation.valid ? undefined : validation.errors.join('; '),
  });

  const blockers = checks.filter((check) => !check.ok).map((check) => check.reason ?? check.label);
  return {
    ready: blockers.length === 0,
    checks,
    blockers,
  };
}

export function computePersistedReadiness(): ReadinessReport {
  return computeReadinessFromPersistedSpec(normalizeAppSpec(persistedSpec));
}
