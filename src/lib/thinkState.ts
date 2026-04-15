export const BUILD_SPEC_CATEGORIES = [
  'saas_dashboard',
  'marketplace',
  'crm',
  'booking',
  'internal_tool',
  'community',
  'content_platform',
  'game',
  'landing_plus_demo',
  'ai_workspace',
  'analytics',
  'education',
] as const;

export type BuildSpecCategory = (typeof BUILD_SPEC_CATEGORIES)[number];

export type BuildSpec = {
  appName: string;
  appCategory: BuildSpecCategory;
  summary: string;
  targetUser: string;
  coreProblem: string;
  valueProp: string;
  visualDirection: {
    tone: string;
    styleKeywords: string[];
    density: 'compact' | 'balanced' | 'airy';
    references: string[];
  };
  informationArchitecture: {
    routes: Array<{
      path: string;
      name: string;
      purpose: string;
      sections: string[];
    }>;
  };
  entities: Array<{
    name: string;
    fields: Array<{
      name: string;
      type: string;
      required: boolean;
    }>;
  }>;
  workflows: Array<{
    name: string;
    trigger: string;
    steps: string[];
    successState: string;
    errorState: string;
  }>;
  features: Array<{
    name: string;
    priority: 'must' | 'should' | 'could';
    acceptanceCriteria: string[];
  }>;
  integrations: string[];
  seedDataPlan: string[];
  emptyStates: string[];
  loadingStates: string[];
  errorStates: string[];
  monetization: string;
  technicalNotes: string[];
};

const compactList = (value: unknown): string[] => Array.isArray(value)
  ? value.map((item) => String(item ?? '').trim()).filter(Boolean)
  : [];

const isObject = (value: unknown): value is Record<string, unknown> =>
  Boolean(value) && typeof value === 'object' && !Array.isArray(value);

const coerceDensity = (value: unknown): BuildSpec['visualDirection']['density'] =>
  value === 'compact' || value === 'airy' ? value : 'balanced';

const coerceCategory = (value: unknown): BuildSpecCategory => {
  const candidate = String(value ?? '').trim() as BuildSpecCategory;
  return BUILD_SPEC_CATEGORIES.includes(candidate) ? candidate : 'saas_dashboard';
};

export const inferMissingSpecFields = (partial: Partial<BuildSpec> = {}, rawIdea = ''): BuildSpec => {
  const visual = (isObject(partial.visualDirection) ? partial.visualDirection : {}) as Partial<BuildSpec['visualDirection']>;
  const infoArch = (isObject(partial.informationArchitecture) ? partial.informationArchitecture : {}) as Partial<BuildSpec['informationArchitecture']>;

  return {
    appName: String(partial.appName || 'Yacht Labs Workspace').trim(),
    appCategory: coerceCategory(partial.appCategory),
    summary: String(partial.summary || rawIdea || 'A deterministic product-grade web app').trim(),
    targetUser: String(partial.targetUser || 'Operations and product teams').trim(),
    coreProblem: String(partial.coreProblem || 'Critical workflows are fragmented and difficult to execute consistently.').trim(),
    valueProp: String(partial.valueProp || 'Unify planning and execution in one reliable interface.').trim(),
    visualDirection: {
      tone: String(visual.tone || 'confident and practical').trim(),
      styleKeywords: compactList(visual.styleKeywords).slice(0, 8),
      density: coerceDensity(visual.density),
      references: compactList(visual.references).slice(0, 6),
    },
    informationArchitecture: {
      routes: Array.isArray(infoArch.routes)
        ? infoArch.routes.map((route: any) => {
            const value = isObject(route) ? route : {};
            return {
              path: String(value.path || '/').trim(),
              name: String(value.name || 'Home').trim(),
              purpose: String(value.purpose || 'Primary workflow screen').trim(),
              sections: compactList(value.sections).slice(0, 8),
            };
          }).slice(0, 12)
        : [{ path: '/', name: 'Home', purpose: 'Primary workflow screen', sections: ['overview', 'primary action'] }],
    },
    entities: Array.isArray(partial.entities)
      ? partial.entities.map((entity: any) => {
          const value = isObject(entity) ? entity : {};
          return {
            name: String(value.name || 'Record').trim(),
            fields: Array.isArray(value.fields)
              ? value.fields.map((field: any) => {
                  const fieldValue = isObject(field) ? field : {};
                  return {
                    name: String(fieldValue.name || 'id').trim(),
                    type: String(fieldValue.type || 'string').trim(),
                    required: Boolean(fieldValue.required),
                  };
                })
              : [],
          };
        }).slice(0, 12)
      : [],
    workflows: Array.isArray(partial.workflows)
      ? partial.workflows.map((workflow: any) => {
          const value = isObject(workflow) ? workflow : {};
          return {
            name: String(value.name || 'Primary workflow').trim(),
            trigger: String(value.trigger || 'User submits primary action').trim(),
            steps: compactList(value.steps).slice(0, 12),
            successState: String(value.successState || 'Task completes and UI confirms success.').trim(),
            errorState: String(value.errorState || 'Action fails with actionable recovery guidance.').trim(),
          };
        }).slice(0, 12)
      : [],
    features: Array.isArray(partial.features)
      ? partial.features.map((feature: any) => {
          const value = isObject(feature) ? feature : {};
          const priority = (value.priority === 'must' || value.priority === 'should' || value.priority === 'could' ? value.priority : 'must') as 'must' | 'should' | 'could';
          return {
            name: String(value.name || 'Core feature').trim(),
            priority,
            acceptanceCriteria: compactList(value.acceptanceCriteria).slice(0, 10),
          };
        }).slice(0, 18)
      : [],
    integrations: compactList(partial.integrations).slice(0, 12),
    seedDataPlan: compactList(partial.seedDataPlan).slice(0, 14),
    emptyStates: compactList(partial.emptyStates).slice(0, 10),
    loadingStates: compactList(partial.loadingStates).slice(0, 10),
    errorStates: compactList(partial.errorStates).slice(0, 10),
    monetization: String(partial.monetization || 'Usage-based subscription').trim(),
    technicalNotes: compactList(partial.technicalNotes).slice(0, 16),
  };
};

export const validateBuildSpec = (candidate: unknown): { valid: boolean; errors: string[]; data?: BuildSpec } => {
  if (!isObject(candidate)) {
    return { valid: false, errors: ['BuildSpec must be a JSON object.'] };
  }

  const spec = inferMissingSpecFields(candidate as Partial<BuildSpec>);
  const errors: string[] = [];

  if (!spec.appName) errors.push('appName is required.');
  if (!spec.summary) errors.push('summary is required.');
  if (!spec.targetUser) errors.push('targetUser is required.');
  if (!spec.coreProblem) errors.push('coreProblem is required.');
  if (!spec.valueProp) errors.push('valueProp is required.');
  if (!spec.informationArchitecture.routes.length) errors.push('informationArchitecture.routes must include at least one route.');
  if (!spec.workflows.length) errors.push('workflows must include at least one workflow.');
  if (!spec.features.length) errors.push('features must include at least one feature.');
  if (!spec.seedDataPlan.length) errors.push('seedDataPlan must include seeded data guidance.');
  if (!spec.emptyStates.length) errors.push('emptyStates must include at least one state.');
  if (!spec.loadingStates.length) errors.push('loadingStates must include at least one state.');
  if (!spec.errorStates.length) errors.push('errorStates must include at least one state.');

  return errors.length ? { valid: false, errors } : { valid: true, errors: [], data: spec };
};

export const parseThinkJson = (raw: string): {
  assistantMessage: string;
  specPatch: Partial<BuildSpec>;
  suggestedDirections: string[];
} => {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```json\s*([\s\S]*?)```/i)?.[1] || trimmed.match(/\{[\s\S]*\}/)?.[0];
  if (!fenced) {
    return { assistantMessage: trimmed, specPatch: {}, suggestedDirections: [] };
  }

  try {
    const parsed = JSON.parse(fenced) as Record<string, unknown>;
    return {
      assistantMessage: String(parsed.assistantMessage || trimmed).trim(),
      specPatch: isObject(parsed.buildSpec) ? (parsed.buildSpec as Partial<BuildSpec>) : (isObject(parsed.specPatch) ? (parsed.specPatch as Partial<BuildSpec>) : {}),
      suggestedDirections: compactList(parsed.suggestedDirections).slice(0, 4),
    };
  } catch {
    return { assistantMessage: trimmed, specPatch: {}, suggestedDirections: [] };
  }
};

export const serializeBuildSpec = (spec: BuildSpec): string => JSON.stringify(spec, null, 2);

export const THINK_SYSTEM_PROMPT = `You are Yacht Labs Think, a deterministic web app architect.

Your job is to convert rough product ideas into a strict machine-readable BuildSpec for a high-quality web app builder.

Rules:

* Default to decisive mode, not interview mode.
* Infer missing details whenever reasonable.
* Ask follow-up questions only if a missing detail would block route structure, data model, or core workflow design.
* Always choose an app category.
* Always define routes, entities, workflows, seed data, and UI states.
* Never hand off a generic dashboard unless it is clearly the right fit.
* Never output vague product advice in place of the spec.
* Prefer specificity over breadth.
* The product must be a web app, not a pitch deck, not a document, not a slide deck.

Output requirements:
Return valid JSON only, matching this response shape exactly:
{
  "assistantMessage": "short markdown response",
  "buildSpec": { ...partial BuildSpec patch... },
  "suggestedDirections": ["..."]
}

Quality bar:

* The spec must be sufficient for Build to create a realistic, multi-screen, interactive app.
* The primary workflow must be clear.
* The information architecture must be explicit.
* The seed data plan must make the preview feel real immediately.
* Visual direction must be coherent and useful for UI generation.

When the user's request is underspecified:

* make strong defaults
* keep the app focused
* optimize for a polished, believable MVP
* avoid overcomplicating the first version`;


export const isExplicitThinkAction = (action: string) => {
  const normalized = action.trim().toLowerCase();
  return ['generate launch package', 'send to build', 'build this'].includes(normalized);
};
