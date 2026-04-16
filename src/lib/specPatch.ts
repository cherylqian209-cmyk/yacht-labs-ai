/**
 * specPatch.ts — strict patch-based mutation system for AppSpec.
 *
 * Plan and Playground only emit structured AppSpecPatch objects.
 */

import type {
  AppSpec,
  AppMetadata,
  ProductDefinition,
  AppPage,
  AppSection,
  AppComponent,
  AppNavigation,
  DataModel,
  AuthSpec,
  UserFlow,
  AppAction,
  IntegrationSpec,
  DesignSystemSpec,
  UISpec,
  BuildTargetSpec,
  DeploymentTargetSpec,
  AppConstraints,
} from './appSpec';

type PatchSource = AppSpec['source']['lastModifiedBy'];

export type RebuildScope =
  | { mode: 'none' }
  | { mode: 'pages'; pageIds: string[] }
  | { mode: 'shell' }
  | { mode: 'full'; reason: string };

export interface PatchApplyResult {
  spec: AppSpec;
  rebuild: RebuildScope;
  changedRoots: string[];
}

// ---------------------------------------------------------------------------
// Patch operation union
// ---------------------------------------------------------------------------
export type SpecPatch =
  | { op: 'set_metadata'; payload: Partial<AppMetadata> }
  | { op: 'set_product'; payload: Partial<ProductDefinition> }
  | { op: 'set_constraints'; payload: Partial<AppConstraints> }
  | { op: 'add_page'; payload: AppPage }
  | { op: 'update_page'; payload: { pageId: string; changes: Partial<Omit<AppPage, 'id' | 'sections'>> } }
  | { op: 'remove_page'; payload: { pageId: string } }
  | { op: 'add_section'; payload: { pageId: string; section: AppSection } }
  | { op: 'update_section'; payload: { pageId: string; sectionId: string; changes: Partial<Omit<AppSection, 'id' | 'components'>> } }
  | { op: 'remove_section'; payload: { pageId: string; sectionId: string } }
  | { op: 'add_component'; payload: { pageId: string; sectionId: string; component: AppComponent } }
  | { op: 'update_component'; payload: { pageId: string; sectionId: string; componentId: string; changes: Partial<Omit<AppComponent, 'id'>> } }
  | { op: 'remove_component'; payload: { pageId: string; sectionId: string; componentId: string } }
  | { op: 'set_navigation'; payload: Partial<AppNavigation> }
  | { op: 'set_design'; payload: Partial<DesignSystemSpec> }
  | { op: 'set_ui'; payload: Partial<UISpec> }
  | { op: 'add_model'; payload: DataModel }
  | { op: 'update_model'; payload: { modelId: string; changes: Partial<DataModel> } }
  | { op: 'remove_model'; payload: { modelId: string } }
  | { op: 'set_auth'; payload: AuthSpec | null }
  | { op: 'add_flow'; payload: UserFlow }
  | { op: 'update_flow'; payload: { flowId: string; changes: Partial<UserFlow> } }
  | { op: 'remove_flow'; payload: { flowId: string } }
  | { op: 'add_action'; payload: AppAction }
  | { op: 'update_action'; payload: { actionId: string; changes: Partial<AppAction> } }
  | { op: 'add_integration'; payload: IntegrationSpec }
  | { op: 'update_integration'; payload: { integrationId: string; changes: Partial<IntegrationSpec> } }
  | { op: 'set_build_target'; payload: Partial<BuildTargetSpec> }
  | { op: 'set_deployment'; payload: Partial<DeploymentTargetSpec> };

type PatchDomain = 'design' | 'layout' | 'content' | 'feature' | 'fix';

const DOMAIN_ALLOWED_OPS: Record<PatchDomain, Set<SpecPatch['op']>> = {
  design: new Set(['set_design']),
  layout: new Set([
    'add_page',
    'update_page',
    'remove_page',
    'add_section',
    'update_section',
    'remove_section',
    'add_component',
    'update_component',
    'remove_component',
    'set_navigation',
  ]),
  content: new Set(['set_metadata', 'set_product']),
  feature: new Set([
    'set_constraints',
    'add_model',
    'update_model',
    'remove_model',
    'set_auth',
    'add_flow',
    'update_flow',
    'remove_flow',
    'add_action',
    'update_action',
    'add_integration',
    'update_integration',
    'set_build_target',
    'set_deployment',
  ]),
  fix: new Set([
    'set_metadata',
    'set_product',
    'set_constraints',
    'add_page',
    'update_page',
    'remove_page',
    'add_section',
    'update_section',
    'remove_section',
    'add_component',
    'update_component',
    'remove_component',
    'set_navigation',
    'set_design',
    'add_model',
    'update_model',
    'remove_model',
    'set_auth',
    'add_flow',
    'update_flow',
    'remove_flow',
    'add_action',
    'update_action',
    'add_integration',
    'update_integration',
    'set_build_target',
    'set_deployment',
  ]),
};

const DOMAIN_ALLOWED_ROOTS: Record<PatchDomain, Set<keyof AppSpec>> = {
  design: new Set(['design', 'updatedAt', 'version', 'source', 'readiness']),
  layout: new Set(['structure', 'updatedAt', 'version', 'source', 'readiness']),
  content: new Set(['metadata', 'product', 'updatedAt', 'version', 'source', 'readiness']),
  feature: new Set([
    'product',
    'data',
    'behavior',
    'integrations',
    'build',
    'deployment',
    'updatedAt',
    'version',
    'source',
    'readiness',
  ]),
  fix: new Set([
    'metadata',
    'product',
    'structure',
    'design',
    'data',
    'behavior',
    'integrations',
    'build',
    'deployment',
    'updatedAt',
    'version',
    'source',
    'readiness',
  ]),
};

// ---------------------------------------------------------------------------
// Apply a single patch to a spec and return the new spec
// ---------------------------------------------------------------------------
export function applyPatch(
  spec: AppSpec,
  patch: SpecPatch,
  source: AppSpec['source']['lastModifiedBy'],
): AppSpec {
  const now = new Date().toISOString();
  let next = { ...spec, updatedAt: now, version: spec.version + 1 };
  next.source = { ...next.source, lastModifiedBy: source };

  switch (patch.op) {
    case 'set_metadata':
      next.metadata = { ...next.metadata, ...patch.payload };
      break;

    case 'set_product':
      next.product = { ...next.product, ...patch.payload };
      break;

    case 'set_constraints':
      next.product = {
        ...next.product,
        constraints: { ...next.product.constraints, ...patch.payload },
      };
      break;

    case 'add_page':
      next.structure = {
        ...next.structure,
        pages: [...next.structure.pages, patch.payload],
      };
      break;

    case 'update_page':
      next.structure = {
        ...next.structure,
        pages: next.structure.pages.map(p =>
          p.id === patch.payload.pageId ? { ...p, ...patch.payload.changes } : p
        ),
      };
      break;

    case 'remove_page':
      next.structure = {
        ...next.structure,
        pages: next.structure.pages.filter(p => p.id !== patch.payload.pageId),
        routes: next.structure.routes.filter(r => {
          const page = spec.structure.pages.find(p => p.id === patch.payload.pageId);
          return !page || r.pageId !== page.id;
        }),
      };
      break;

    case 'add_section': {
      next.structure = {
        ...next.structure,
        pages: next.structure.pages.map(p =>
          p.id === patch.payload.pageId
            ? { ...p, sections: [...p.sections, patch.payload.section] }
            : p
        ),
      };
      break;
    }

    case 'update_section':
      next.structure = {
        ...next.structure,
        pages: next.structure.pages.map(p =>
          p.id === patch.payload.pageId
            ? {
                ...p,
                sections: p.sections.map(s =>
                  s.id === patch.payload.sectionId
                    ? { ...s, ...patch.payload.changes }
                    : s
                ),
              }
            : p
        ),
      };
      break;

    case 'remove_section':
      next.structure = {
        ...next.structure,
        pages: next.structure.pages.map(p =>
          p.id === patch.payload.pageId
            ? { ...p, sections: p.sections.filter(s => s.id !== patch.payload.sectionId) }
            : p
        ),
      };
      break;

    case 'add_component':
      next.structure = {
        ...next.structure,
        pages: next.structure.pages.map(p =>
          p.id === patch.payload.pageId
            ? {
                ...p,
                sections: p.sections.map(s =>
                  s.id === patch.payload.sectionId
                    ? { ...s, components: [...s.components, patch.payload.component] }
                    : s
                ),
              }
            : p
        ),
      };
      break;

    case 'update_component':
      next.structure = {
        ...next.structure,
        pages: next.structure.pages.map(p =>
          p.id === patch.payload.pageId
            ? {
                ...p,
                sections: p.sections.map(s =>
                  s.id === patch.payload.sectionId
                    ? {
                        ...s,
                        components: s.components.map(c =>
                          c.id === patch.payload.componentId
                            ? { ...c, ...patch.payload.changes }
                            : c
                        ),
                      }
                    : s
                ),
              }
            : p
        ),
      };
      break;

    case 'remove_component':
      next.structure = {
        ...next.structure,
        pages: next.structure.pages.map(p =>
          p.id === patch.payload.pageId
            ? {
                ...p,
                sections: p.sections.map(s =>
                  s.id === patch.payload.sectionId
                    ? {
                        ...s,
                        components: s.components.filter(
                          c => c.id !== patch.payload.componentId
                        ),
                      }
                    : s
                ),
              }
            : p
        ),
      };
      break;

    case 'set_navigation':
      next.structure = {
        ...next.structure,
        navigation: { ...next.structure.navigation, ...patch.payload },
      };
      break;

    case 'set_design':
      next.design = { ...next.design, ...patch.payload };
      break;

    case 'add_model':
      next.data = { ...next.data, models: [...next.data.models, patch.payload] };
      break;

    case 'update_model':
      next.data = {
        ...next.data,
        models: next.data.models.map(m =>
          m.id === patch.payload.modelId ? { ...m, ...patch.payload.changes } : m
        ),
      };
      break;

    case 'remove_model':
      next.data = {
        ...next.data,
        models: next.data.models.filter(m => m.id !== patch.payload.modelId),
      };
      break;

    case 'set_auth':
      next.data = { ...next.data, auth: patch.payload };
      break;

    case 'add_flow':
      next.behavior = {
        ...next.behavior,
        userFlows: [...next.behavior.userFlows, patch.payload],
      };
      break;

    case 'update_flow':
      next.behavior = {
        ...next.behavior,
        userFlows: next.behavior.userFlows.map(f =>
          f.id === patch.payload.flowId ? { ...f, ...patch.payload.changes } : f
        ),
      };
      break;

    case 'remove_flow':
      next.behavior = {
        ...next.behavior,
        userFlows: next.behavior.userFlows.filter(f => f.id !== patch.payload.flowId),
      };
      break;

    case 'add_action':
      next.behavior = {
        ...next.behavior,
        actions: [...next.behavior.actions, patch.payload],
      };
      break;

    case 'update_action':
      next.behavior = {
        ...next.behavior,
        actions: next.behavior.actions.map(a =>
          a.id === patch.payload.actionId ? { ...a, ...patch.payload.changes } : a
        ),
      };
      break;

    case 'add_integration':
      next.integrations = [...next.integrations, patch.payload];
      break;

    case 'update_integration':
      next.integrations = next.integrations.map(i =>
        i.id === patch.payload.integrationId ? { ...i, ...patch.payload.changes } : i
      );
      break;

    case 'set_build_target':
      next.build = { ...next.build, ...patch.payload };
      break;

    case 'set_deployment':
      next.deployment = { ...next.deployment, ...patch.payload };
      break;
  }

  return next;
}

const TOP_LEVEL_ROOTS: Array<keyof AppSpec> = [
  'metadata',
  'product',
  'structure',
  'design',
  'data',
  'behavior',
  'integrations',
  'build',
  'deployment',
  'readiness',
  'updatedAt',
  'version',
  'source',
];

const uniqueById = <T extends { id: string }>(items: T[]): T[] => {
  const seen = new Set<string>();
  return items.filter((item) => {
    if (seen.has(item.id)) return false;
    seen.add(item.id);
    return true;
  });
};

export function normalizeSpec(spec: AppSpec): AppSpec {
  const pageIds = new Set(spec.structure.pages.map((p) => p.id));
  const normalizedPages = spec.structure.pages.map((page) => ({
    ...page,
    sections: uniqueById(page.sections).map((section) => ({
      ...section,
      components: uniqueById(section.components),
    })),
  }));

  return {
    ...spec,
    structure: {
      ...spec.structure,
      pages: uniqueById(normalizedPages),
      routes: uniqueById(spec.structure.routes).filter((route) => pageIds.has(route.pageId)),
    },
    data: {
      ...spec.data,
      models: uniqueById(spec.data.models),
    },
    behavior: {
      ...spec.behavior,
      userFlows: uniqueById(spec.behavior.userFlows),
      actions: uniqueById(spec.behavior.actions),
    },
    integrations: uniqueById(spec.integrations),
  };
}

export function validateSpec(spec: AppSpec): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  const pageIds = new Set(spec.structure.pages.map((page) => page.id));
  const routeIds = new Set<string>();
  const pageSeen = new Set<string>();
  const modelSeen = new Set<string>();
  const flowSeen = new Set<string>();
  const actionSeen = new Set<string>();

  for (const page of spec.structure.pages) {
    if (pageSeen.has(page.id)) errors.push(`Duplicate page id: ${page.id}`);
    pageSeen.add(page.id);
  }

  for (const route of spec.structure.routes) {
    if (routeIds.has(route.id)) errors.push(`Duplicate route id: ${route.id}`);
    routeIds.add(route.id);
    if (!pageIds.has(route.pageId)) {
      errors.push(`Route ${route.id} points to missing page ${route.pageId}`);
    }
  }

  for (const model of spec.data.models) {
    if (modelSeen.has(model.id)) errors.push(`Duplicate model id: ${model.id}`);
    modelSeen.add(model.id);
  }
  for (const flow of spec.behavior.userFlows) {
    if (flowSeen.has(flow.id)) errors.push(`Duplicate user flow id: ${flow.id}`);
    flowSeen.add(flow.id);
  }
  for (const action of spec.behavior.actions) {
    if (actionSeen.has(action.id)) errors.push(`Duplicate action id: ${action.id}`);
    actionSeen.add(action.id);
  }

  return { valid: errors.length === 0, errors };
}

function detectChangedRoots(before: AppSpec, after: AppSpec): string[] {
  return TOP_LEVEL_ROOTS.filter((root) => JSON.stringify(before[root]) !== JSON.stringify(after[root]));
}

function collectTouchedPageIds(before: AppSpec, after: AppSpec): string[] {
  const prev = new Map(before.structure.pages.map((page) => [page.id, JSON.stringify(page)]));
  const next = new Map(after.structure.pages.map((page) => [page.id, JSON.stringify(page)]));
  const ids = new Set<string>();
  for (const [id, snapshot] of prev.entries()) {
    if (!next.has(id) || next.get(id) !== snapshot) ids.add(id);
  }
  for (const [id, snapshot] of next.entries()) {
    if (!prev.has(id) || prev.get(id) !== snapshot) ids.add(id);
  }
  return Array.from(ids);
}

function computeRebuildScope(before: AppSpec, after: AppSpec, changedRoots: string[]): RebuildScope {
  if (changedRoots.length === 0) return { mode: 'none' };
  if (changedRoots.some((root) => ['build', 'deployment', 'data'].includes(root))) {
    return { mode: 'full', reason: 'build/data/deployment changed' };
  }
  if (changedRoots.includes('structure')) {
    const touched = collectTouchedPageIds(before, after);
    return touched.length ? { mode: 'pages', pageIds: touched } : { mode: 'shell' };
  }
  if (changedRoots.some((root) => ['design', 'metadata', 'product'].includes(root))) {
    return { mode: 'shell' };
  }
  return { mode: 'none' };
}

function enforcePatchDomain(patch: SpecPatch, domain: PatchDomain): void {
  if (!DOMAIN_ALLOWED_OPS[domain].has(patch.op)) {
    throw new Error(`Operation "${patch.op}" is not allowed for ${domain} patches.`);
  }
}

function enforcePreservation(before: AppSpec, after: AppSpec, domain: PatchDomain): string[] {
  const changedRoots = detectChangedRoots(before, after);
  const allowedRoots = DOMAIN_ALLOWED_ROOTS[domain];
  const violations = changedRoots.filter((root) => !allowedRoots.has(root as keyof AppSpec));
  if (violations.length) {
    throw new Error(`Unintended cross-domain changes detected: ${violations.join(', ')}`);
  }
  if (domain === 'design') {
    if (JSON.stringify(before.structure.routes) !== JSON.stringify(after.structure.routes)) {
      throw new Error('Design patches cannot mutate routes.');
    }
    if (JSON.stringify(before.data) !== JSON.stringify(after.data)) {
      throw new Error('Design patches cannot mutate data models/auth.');
    }
  }
  if (domain === 'content' && JSON.stringify(before.structure) !== JSON.stringify(after.structure)) {
    throw new Error('Content patches cannot change structure.');
  }
  return changedRoots;
}

function applyDomainPatches(
  spec: AppSpec,
  patches: SpecPatch[],
  source: PatchSource,
  domain: PatchDomain,
): PatchApplyResult {
  if (patches.length === 0) {
    return { spec, rebuild: { mode: 'none' }, changedRoots: [] };
  }
  patches.forEach((patch) => enforcePatchDomain(patch, domain));
  const patched = patches.reduce((state, patch) => applyPatch(state, patch, source), spec);
  const normalized = normalizeSpec(patched);
  const changedRoots = enforcePreservation(spec, normalized, domain);
  const validation = validateSpec(normalized);
  if (!validation.valid) {
    throw new Error(`Spec validation failed after ${domain} patch: ${validation.errors.join('; ')}`);
  }
  const rebuild = computeRebuildScope(spec, normalized, changedRoots);
  return { spec: normalized, rebuild, changedRoots };
}

const asPatchList = (patch: SpecPatch | SpecPatch[]): SpecPatch[] => Array.isArray(patch) ? patch : [patch];

export function applyDesignPatch(spec: AppSpec, patch: SpecPatch | SpecPatch[], source: PatchSource): PatchApplyResult {
  return applyDomainPatches(spec, asPatchList(patch), source, 'design');
}

export function applyLayoutPatch(spec: AppSpec, patch: SpecPatch | SpecPatch[], source: PatchSource): PatchApplyResult {
  return applyDomainPatches(spec, asPatchList(patch), source, 'layout');
}

export function applyContentPatch(spec: AppSpec, patch: SpecPatch | SpecPatch[], source: PatchSource): PatchApplyResult {
  return applyDomainPatches(spec, asPatchList(patch), source, 'content');
}

export function applyFeaturePatch(spec: AppSpec, patch: SpecPatch | SpecPatch[], source: PatchSource): PatchApplyResult {
  return applyDomainPatches(spec, asPatchList(patch), source, 'feature');
}

export function applyFixPatch(spec: AppSpec, patch: SpecPatch | SpecPatch[], source: PatchSource): PatchApplyResult {
  return applyDomainPatches(spec, asPatchList(patch), source, 'fix');
}

/** Apply multiple patches in sequence. */
export function applyPatches(
  spec: AppSpec,
  patches: SpecPatch[],
  source: AppSpec['source']['lastModifiedBy'],
): AppSpec {
  return patches.reduce((current, patch) => applyPatch(current, patch, source), spec);
}

export function describePatch(patch: SpecPatch): string {
  switch (patch.op) {
    case 'set_metadata': return `Updated metadata: ${Object.keys(patch.payload).join(', ')}`;
    case 'set_product': return `Updated product definition`;
    case 'set_constraints': return `Updated app constraints`;
    case 'add_page': return `Added page: ${patch.payload.name}`;
    case 'update_page': return `Updated page`;
    case 'remove_page': return `Removed page`;
    case 'add_section': return `Added section`;
    case 'update_section': return `Updated section`;
    case 'remove_section': return `Removed section`;
    case 'add_component': return `Added component`;
    case 'update_component': return `Updated component`;
    case 'remove_component': return `Removed component`;
    case 'set_navigation': return `Updated navigation`;
    case 'set_design': return `Updated design tokens`;
    case 'set_ui': return `Updated UI mode`;
    case 'add_model': return `Added data model: ${patch.payload.name}`;
    case 'update_model': return `Updated data model`;
    case 'remove_model': return `Removed data model`;
    case 'set_auth': return patch.payload ? `Configured authentication` : `Removed authentication`;
    case 'add_flow': return `Added user flow: ${patch.payload.name}`;
    case 'update_flow': return `Updated user flow`;
    case 'remove_flow': return `Removed user flow`;
    case 'add_action': return `Added action: ${patch.payload.name}`;
    case 'update_action': return `Updated action`;
    case 'add_integration': return `Added integration: ${patch.payload.provider}`;
    case 'update_integration': return `Updated integration`;
    case 'set_build_target': return `Updated build target`;
    case 'set_deployment': return `Updated deployment settings`;
    default: return `Applied spec patch`;
  }
}

const SPEC_PATCH_OPS: ReadonlySet<SpecPatch['op']> = new Set([
  'set_metadata',
  'set_product',
  'set_constraints',
  'add_page',
  'update_page',
  'remove_page',
  'add_section',
  'update_section',
  'remove_section',
  'add_component',
  'update_component',
  'remove_component',
  'set_navigation',
  'set_design',
  'set_ui',
  'add_model',
  'update_model',
  'remove_model',
  'set_auth',
  'add_flow',
  'update_flow',
  'remove_flow',
  'add_action',
  'update_action',
  'add_integration',
  'update_integration',
  'set_build_target',
  'set_deployment',
]);

export function isSpecPatch(value: unknown): value is SpecPatch {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as { op?: unknown; payload?: unknown };
  return typeof candidate.op === 'string' && SPEC_PATCH_OPS.has(candidate.op as SpecPatch['op']) && 'payload' in candidate;
}
