import type { BuildSpec } from './thinkState';
import { inferMissingSpecFields } from './thinkState';
import type { UISchema, SchemaComponent } from './playgroundSchema';
import { SAAS_SCHEMA, gid } from './playgroundSchema';

export type AppStateStatus = 'draft' | 'ready_for_build' | 'building' | 'build_failed' | 'build_succeeded' | 'deployed';

export interface AppStateMetadata {
  projectId: string;
  appId: string;
  name: string;
  slug: string;
  ownerId?: string;
  createdAt?: string;
  updatedAt?: string;
  version: number;
  status: AppStateStatus;
}

export interface AppStatePageSection {
  id: string;
  type: string;
  props: Record<string, unknown>;
  bindings: Array<{ prop: string; source: string }>;
  interactions: Array<{ event: string; actionId: string }>;
}

export interface AppStatePage {
  id: string;
  route: string;
  name: string;
  purpose: string;
  layout: 'marketing' | 'dashboard' | 'form' | 'detail' | 'list' | 'custom';
  sections: AppStatePageSection[];
}

export interface AppState {
  metadata: AppStateMetadata;
  summary: string;
  targetUser: string;
  coreProblem: string;
  valueProp: string;
  theme: {
    mode: 'light' | 'dark' | 'system';
    tokens: {
      color: Record<string, string>;
      spacing: Record<string, string>;
      radius: Record<string, string>;
      typography: Record<string, string>;
      shadow: Record<string, string>;
    };
  };
  pages: AppStatePage[];
  userFlows: Array<{
    id: string;
    name: string;
    actors: string[];
    trigger: string;
    steps: Array<{ id: string; pageId: string; actionId?: string }>;
    successCriteria: string[];
    failureStates: string[];
  }>;
  dataModels: Array<{
    id: string;
    name: string;
    fields: Array<{ name: string; type: string; required: boolean; unique?: boolean }>;
    relations: Array<{ type: 'one_to_many' | 'many_to_many' | 'one_to_one'; target: string }>;
  }>;
  actions: Array<{
    id: string;
    name: string;
    type: 'create' | 'read' | 'update' | 'delete' | 'custom';
    inputSchema: Record<string, unknown>;
    outputSchema: Record<string, unknown>;
    sideEffects: string[];
    auth: 'public' | 'user' | 'admin';
  }>;
  integrations: Array<{
    id: string;
    provider: string;
    purpose: string;
    status: 'configured' | 'missing_config' | 'error';
    configRefs: string[];
  }>;
  deployment: {
    latestBuildId?: string;
    latestDeploymentId?: string;
  };
}

export const slugify = (value: string): string =>
  (value || 'yacht-app').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || 'yacht-app';

export const createDefaultAppState = (input: { projectId: string; ownerId?: string; name?: string }): AppState => {
  const seed = inferMissingSpecFields({ appName: input.name || 'Yacht App' });
  return appStateFromBuildSpec(seed, {
    projectId: input.projectId,
    ownerId: input.ownerId,
    previousVersion: 0,
  });
};

export const isAppStateLike = (value: unknown): value is AppState => {
  const candidate = value as Record<string, unknown>;
  return Boolean(candidate && typeof candidate === 'object' && candidate.metadata && candidate.pages && candidate.theme);
};

export const appStateFromBuildSpec = (
  specInput: Partial<BuildSpec>,
  opts: { projectId: string; ownerId?: string; previousVersion?: number }
): AppState => {
  const spec = inferMissingSpecFields(specInput);
  const version = Math.max(1, (opts.previousVersion ?? 0) + 1);

  return {
    metadata: {
      projectId: opts.projectId,
      appId: opts.projectId,
      name: spec.appName,
      slug: slugify(spec.appName),
      ownerId: opts.ownerId,
      version,
      status: 'draft',
    },
    summary: spec.summary,
    targetUser: spec.targetUser,
    coreProblem: spec.coreProblem,
    valueProp: spec.valueProp,
    theme: {
      mode: 'system',
      tokens: {
        color: {},
        spacing: {},
        radius: {},
        typography: {},
        shadow: {},
      },
    },
    pages: spec.informationArchitecture.routes.map((route, idx) => ({
      id: `page_${idx + 1}`,
      route: route.path,
      name: route.name,
      purpose: route.purpose,
      layout: 'custom',
      sections: route.sections.map((section, sectionIdx) => ({
        id: `section_${idx + 1}_${sectionIdx + 1}`,
        type: section,
        props: { title: section },
        bindings: [],
        interactions: [],
      })),
    })),
    userFlows: spec.workflows.map((workflow, idx) => ({
      id: `flow_${idx + 1}`,
      name: workflow.name,
      actors: [spec.targetUser],
      trigger: workflow.trigger,
      steps: workflow.steps.map((step, stepIdx) => ({
        id: `flow_${idx + 1}_step_${stepIdx + 1}`,
        pageId: `page_${Math.min(stepIdx + 1, Math.max(1, spec.informationArchitecture.routes.length))}`,
        actionId: step,
      })),
      successCriteria: [workflow.successState],
      failureStates: [workflow.errorState],
    })),
    dataModels: spec.entities.map((entity, idx) => ({
      id: `entity_${idx + 1}`,
      name: entity.name,
      fields: entity.fields,
      relations: [],
    })),
    actions: spec.features.map((feature, idx) => ({
      id: `action_${idx + 1}`,
      name: feature.name,
      type: 'custom' as const,
      inputSchema: {},
      outputSchema: {},
      sideEffects: feature.acceptanceCriteria,
      auth: 'user' as const,
    })),
    integrations: spec.integrations.map((integration, idx) => ({
      id: `integration_${idx + 1}`,
      provider: integration,
      purpose: integration,
      status: 'missing_config' as const,
      configRefs: [],
    })),
    deployment: {},
  };
};

export const appStateToBuildSpec = (stateInput: AppState): BuildSpec => {
  return inferMissingSpecFields({
    appName: stateInput.metadata.name,
    summary: stateInput.summary,
    targetUser: stateInput.targetUser,
    coreProblem: stateInput.coreProblem,
    valueProp: stateInput.valueProp,
    informationArchitecture: {
      routes: stateInput.pages.map((page) => ({
        path: page.route,
        name: page.name,
        purpose: page.purpose,
        sections: page.sections.map((section) => section.type),
      })),
    },
    entities: stateInput.dataModels.map((model) => ({
      name: model.name,
      fields: model.fields,
    })),
    workflows: stateInput.userFlows.map((flow) => ({
      name: flow.name,
      trigger: flow.trigger,
      steps: flow.steps.map((step) => step.actionId || step.id),
      successState: flow.successCriteria[0] || 'Flow completed successfully.',
      errorState: flow.failureStates[0] || 'Flow failed.',
    })),
    features: stateInput.actions.map((action) => ({
      name: action.name,
      priority: 'must',
      acceptanceCriteria: action.sideEffects,
    })),
    integrations: stateInput.integrations.map((integration) => integration.provider),
    seedDataPlan: ['Seed realistic starter records for each core data model.'],
    emptyStates: ['Render clear call-to-action when no records exist.'],
    loadingStates: ['Show deterministic loading skeletons while data resolves.'],
    errorStates: ['Display recoverable, actionable error states.'],
  });
};

const toSchemaComponents = (sections: AppStatePageSection[]): SchemaComponent[] =>
  sections.map((section) => ({
    id: section.id || gid(),
    type: section.type as SchemaComponent['type'],
    props: section.props || {},
  }));

export const appStateToUISchema = (state: AppState): UISchema => {
  if (!state.pages.length) {
    return {
      ...SAAS_SCHEMA,
      name: state.metadata.name || SAAS_SCHEMA.name,
    };
  }

  return {
    name: state.metadata.name,
    pages: state.pages.map((page) => ({
      id: page.id,
      name: page.name,
      components: toSchemaComponents(page.sections),
    })),
    activePageIndex: 0,
    theme: state.theme.mode === 'dark' ? 'dark' : 'light',
    palette: 'indigo',
  };
};

export const applyUISchemaToAppState = (state: AppState, schema: UISchema): AppState => {
  const nextVersion = Math.max(1, (state.metadata.version || 0) + 1);
  return {
    ...state,
    metadata: {
      ...state.metadata,
      name: schema.name,
      slug: slugify(schema.name),
      version: nextVersion,
    },
    theme: {
      ...state.theme,
      mode: schema.theme === 'dark' ? 'dark' : 'light',
    },
    pages: schema.pages.map((page, idx) => {
      const existing = state.pages[idx];
      return {
        id: existing?.id || page.id || `page_${idx + 1}`,
        route: existing?.route || (idx === 0 ? '/' : `/${slugify(page.name || `page-${idx + 1}`)}`),
        name: page.name,
        purpose: existing?.purpose || 'Editable app page',
        layout: existing?.layout || 'custom',
        sections: page.components.map((component) => ({
          id: component.id,
          type: component.type,
          props: component.props || {},
          bindings: [],
          interactions: [],
        })),
      };
    }),
  };
};
