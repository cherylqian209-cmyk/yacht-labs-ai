/**
 * specPatch.ts — patch-based mutation system for AppSpec.
 *
 * Every change to an AppSpec goes through a typed patch operation.
 * This ensures:
 *  - auditability (we know which module made which change)
 *  - safe partial updates (no full rewrites for small edits)
 *  - a clear contract between Plan/Playground and the spec
 *
 * Usage:
 *   const patch: SpecPatch = { op: 'set_metadata', payload: { name: 'My App' } };
 *   const nextSpec = applyPatch(currentSpec, patch, 'playground');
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
  AppUISpec,
} from './appSpec';
import { computeReadiness } from './appSpec';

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
  | { op: 'set_ui'; payload: Partial<AppUISpec> }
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

    case 'set_ui':
      next.ui = { ...next.ui, ...patch.payload };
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

  // Always recompute readiness after any patch
  next.readiness = computeReadiness(next);
  return next;
}

/** Apply multiple patches in sequence. */
export function applyPatches(
  spec: AppSpec,
  patches: SpecPatch[],
  source: AppSpec['source']['lastModifiedBy'],
): AppSpec {
  return patches.reduce((s, p) => applyPatch(s, p, source), spec);
}

/** Describe a patch in human-readable form (for event logs). */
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
    case 'set_ui': return `Updated UI settings`;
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
