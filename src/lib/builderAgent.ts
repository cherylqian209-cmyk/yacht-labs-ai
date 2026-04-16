import { blankAppSpec, computeReadiness, normalizeSpec, type AppSpec } from './appSpec';
import type { SpecPatch } from './specPatch';
import { applyPatches } from './specPatch';

export const BUILDER_READINESS_THRESHOLD = 70;

export type BuilderPreviewState = 'empty' | 'generating_spec' | 'preview_ready' | 'build_in_progress' | 'build_failed';

export interface BuilderChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
  error?: boolean;
}

export interface BuilderSpecContract {
  id: string;
  version: number;
  title: string;
  summary: string;
  userPrompt: string;
  sections: string[];
  entities: string[];
  routes: string[];
  components: string[];
  actions: string[];
  readiness: {
    score: number;
    blockers: string[];
  };
}

export interface BuilderAgentSuccessResponse {
  ok: true;
  mode: 'create' | 'patch';
  message: Pick<BuilderChatMessage, 'role' | 'content'>;
  patches: SpecPatch[] | null;
  specDocument: AppSpec;
  spec: BuilderSpecContract;
  diagnostics?: BuilderAgentDiagnostics;
}

export interface BuilderAgentDiagnostics {
  userId: string | null;
  workspaceId: string | null;
  projectId: string;
  projectOwnerId: string | null;
  accessCheck: 'granted' | 'denied' | 'unknown';
  failedPermissionCheck: string | null;
}

export interface BuilderAgentErrorResponse {
  ok: false;
  error: {
    code:
      | 'INVALID_REQUEST'
      | 'SPEC_GENERATION_FAILED'
      | 'NOT_AUTHENTICATED'
      | 'PROJECT_NOT_FOUND'
      | 'PROJECT_ACCESS_DENIED'
      | 'WORKSPACE_ACCESS_DENIED'
      | 'MISSING_SERVER_API_KEY'
      | 'DB_SCHEMA_VALIDATION_FAILED'
      | 'DB_INSERT_DENIED'
      | 'DB_UPDATE_DENIED'
      | 'DB_RLS_DENIED'
      | 'DB_MISSING_REQUIRED_FIELD'
      | 'DB_INVALID_PAYLOAD'
      | 'DB_TRANSACTION_FAILED'
      | 'DB_UNKNOWN_WRITE_ERROR'
      | 'ADMIN_CREDENTIALS_MISSING'
      | 'ADMIN_CREDENTIALS_INVALID'
      | 'SPEC_PAYLOAD_INVALID'
      | 'FEATURE_NOT_ENABLED'
      | 'UNKNOWN_PERMISSION_ERROR';
    message: string;
    hint?: string;
    failedStage?: string;
  };
  diagnostics?: BuilderAgentDiagnostics;
}

export type BuilderAgentResponse = BuilderAgentSuccessResponse | BuilderAgentErrorResponse;

export interface BuilderAgentRequest {
  prompt: string;
  projectId: string;
  currentSpec: AppSpec | null;
}

export interface BuilderStageLog {
  stage:
    | 'load_session'
    | 'load_user'
    | 'load_project'
    | 'verify_project_access'
    | 'verify_workspace_access'
    | 'verify_builder_entitlement'
    | 'verify_server_keys'
    | 'detect_mode=create'
    | 'detect_mode=patch'
    | 'create_spec'
    | 'patch_spec'
    | 'persist_spec'
    | 'compute_readiness'
    | 'update_preview'
    | 'create_version'
    | 'success'
    | 'failure';
  status: 'ok' | 'error';
  detail?: string;
}

const slugify = (value: string): string =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48) || 'app';

const makeId = (prefix: string): string => `${prefix}_${Date.now()}`;

export function generateSpecPatches(currentSpec: AppSpec | null, prompt: string): SpecPatch[] {
  const normalizedPrompt = prompt.trim();
  const sentence = normalizedPrompt.split(/[.!?]/)[0]?.trim() || 'New app idea';
  const title = sentence
    .split(' ')
    .slice(0, 5)
    .map((token) => token.charAt(0).toUpperCase() + token.slice(1))
    .join(' ');
  const slug = slugify(title);

  const pageId = makeId('page');
  const sectionId = makeId('section');
  const modelId = makeId('model');
  const flowId = makeId('flow');
  const actionId = makeId('action');

  const patches: SpecPatch[] = [
    {
      op: 'set_metadata',
      payload: {
        name: title,
        slug,
        summary: normalizedPrompt,
      },
    },
    {
      op: 'set_product',
      payload: {
        primaryWorkflow: normalizedPrompt,
        targetUsers: ['Product teams'],
        coreJobs: ['Describe the product intent', 'Review generated spec', 'Build and iterate quickly'],
        successCriteria: ['Builder generates a runnable app shell', 'Core user workflow is represented in routes and actions'],
      },
    },
  ];

  if (!currentSpec || currentSpec.structure.pages.length === 0) {
    patches.push(
      {
        op: 'add_page',
        payload: {
          id: pageId,
          name: 'Home',
          slug: 'home',
          purpose: 'Primary workspace for users',
          sections: [],
        },
      },
      {
        op: 'add_section',
        payload: {
          pageId,
          section: {
            id: sectionId,
            type: 'hero',
            name: 'Hero',
            components: [
              {
                id: makeId('component'),
                type: 'summary_card',
                name: 'SummaryCard',
                props: { title, description: normalizedPrompt },
              },
            ],
            props: {
              headline: title,
              summary: normalizedPrompt,
            },
          },
        },
      },
      {
        op: 'set_navigation',
        payload: {
          primary: [{ label: 'Home', href: '/home' }],
        },
      },
      {
        op: 'add_model',
        payload: {
          id: modelId,
          name: 'Item',
          tableName: 'items',
          fields: [
            { name: 'id', type: 'uuid', required: true },
            { name: 'title', type: 'string', required: true },
            { name: 'status', type: 'enum', required: true, enumValues: ['todo', 'doing', 'done'] },
          ],
          relations: [],
        },
      },
      {
        op: 'add_flow',
        payload: {
          id: flowId,
          name: 'Primary workflow',
          trigger: 'User opens Home and starts task flow',
          steps: ['Open dashboard', 'Review summary', 'Create or update item'],
          successState: 'User completes a core action in one pass',
          errorState: 'Show inline error with retry action',
        },
      },
      {
        op: 'add_action',
        payload: {
          id: actionId,
          name: 'Create item',
          type: 'form_submit',
          successFeedback: 'Item created successfully',
          errorFeedback: 'Unable to create item. Try again.',
        },
      },
      {
        op: 'set_build_target',
        payload: {
          outputType: 'nextjs',
          framework: 'nextjs',
          styling: 'tailwind',
          backendMode: 'api_routes',
          qualityBar: 'mvp',
        },
      },
    );
  }

  return patches;
}

export function deriveSpecContract(spec: AppSpec, userPrompt: string): BuilderSpecContract {
  const readiness = computeReadiness(spec);

  return {
    id: spec.id,
    version: spec.version,
    title: spec.metadata.name,
    summary: spec.metadata.summary,
    userPrompt,
    sections: spec.structure.pages.flatMap((page) => page.sections.map((section) => `${page.name}: ${section.name}`)),
    entities: spec.data.models.map((model) => model.name),
    routes: spec.structure.routes.map((route) => route.path),
    components: spec.structure.pages.flatMap((page) =>
      page.sections.flatMap((section) => section.components.map((component) => component.name)),
    ),
    actions: spec.behavior.actions.map((action) => action.name),
    readiness: {
      score: readiness.score,
      blockers: readiness.blockers,
    },
  };
}

export function createSpecFromPrompt(request: BuilderAgentRequest): BuilderAgentSuccessResponse {
  const prompt = request.prompt.trim();
  if (!prompt) throw new Error('Prompt is required to generate a spec.');
  if (request.currentSpec) throw new Error('Cannot create initial spec: spec already exists.');

  const base = normalizeSpec({
    id: `spec_${request.projectId}`,
    ...blankAppSpec(request.projectId, 'Untitled app'),
  } as AppSpec);

  const patches = generateSpecPatches(base, prompt);
  const nextSpec = normalizeSpec(applyPatches(base, patches, 'plan'));

  return {
    ok: true,
    mode: 'create',
    message: {
      role: 'assistant',
      content: `Created initial spec v${nextSpec.version} with readiness ${nextSpec.readiness.score}%.`,
    },
    patches: null,
    specDocument: nextSpec,
    spec: deriveSpecContract(nextSpec, prompt),
  };
}

export function patchSpecFromPrompt(request: BuilderAgentRequest): BuilderAgentSuccessResponse {
  const prompt = request.prompt.trim();
  if (!prompt) throw new Error('Prompt is required to patch the spec.');
  if (!request.currentSpec) throw new Error('Cannot patch spec: no spec exists for this project yet.');

  const base = normalizeSpec(request.currentSpec);
  const patches = generateSpecPatches(base, prompt);
  const nextSpec = normalizeSpec(applyPatches(base, patches, 'plan'));

  return {
    ok: true,
    mode: 'patch',
    message: {
      role: 'assistant',
      content: `Generated spec v${nextSpec.version} with readiness ${nextSpec.readiness.score}%.`,
    },
    patches,
    specDocument: nextSpec,
    spec: deriveSpecContract(nextSpec, prompt),
  };
}

export function processPromptWithModeGate(
  request: BuilderAgentRequest,
  onStage?: (entry: BuilderStageLog) => void,
): BuilderAgentSuccessResponse {
  const emit = (entry: BuilderStageLog) => onStage?.(entry);
  emit({ stage: 'load_project', status: 'ok', detail: `projectId=${request.projectId}` });

  try {
    if (request.currentSpec === null) {
      emit({ stage: 'detect_mode=create', status: 'ok' });
      emit({ stage: 'create_spec', status: 'ok' });
      const response = createSpecFromPrompt(request);
      emit({ stage: 'persist_spec', status: 'ok', detail: 'client must persist initial spec and create v1 snapshot' });
      emit({ stage: 'compute_readiness', status: 'ok', detail: `${response.spec.readiness.score}` });
      emit({ stage: 'update_preview', status: 'ok' });
      emit({ stage: 'success', status: 'ok', detail: 'mode=create' });
      return response;
    }

    emit({ stage: 'detect_mode=patch', status: 'ok' });
    emit({ stage: 'patch_spec', status: 'ok' });
    const response = patchSpecFromPrompt(request);
    emit({ stage: 'persist_spec', status: 'ok', detail: 'client must persist patches' });
    emit({ stage: 'compute_readiness', status: 'ok', detail: `${response.spec.readiness.score}` });
    emit({ stage: 'update_preview', status: 'ok' });
    emit({ stage: 'success', status: 'ok', detail: 'mode=patch' });
    return response;
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown builder processing error.';
    emit({ stage: 'failure', status: 'error', detail: message });
    throw error;
  }
}
