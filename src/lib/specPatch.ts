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
  BuildTargetSpec,
  DeploymentTargetSpec,
  AppConstraints,
} from './appSpec';

export type SpecPatch = AppSpecPatch;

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
