import type {
  ChangeIntent,
  ChangePlannerResult,
  ChangeTarget,
  PatchType,
  PlannedFileChange,
  PlannedSpecChange,
  RiskLevel,
} from './schemas/change-planner-result.schema';
import { validateChangePlannerResult } from './schemas/change-planner-result.schema';

const architectureKeywords = [
  're-architect',
  'rearchitect',
  'rewrite',
  'migrate framework',
  'replace framework',
  'global architecture',
  'new app shell',
  'full rebuild',
];

const classifyIntent = (request: string): { intent: ChangeIntent; patchType: PatchType } => {
  const normalized = request.toLowerCase();

  if (/broken|fix|error|bug|not working/.test(normalized)) {
    return { intent: 'bug_fix', patchType: 'bugfix_patch' };
  }

  if (/auth|authentication|sign in|login/.test(normalized)) {
    return { intent: 'feature_addition', patchType: 'auth_patch' };
  }

  if (architectureKeywords.some((keyword) => normalized.includes(keyword))) {
    return { intent: 'architecture_upgrade', patchType: 'architecture_patch' };
  }

  if (/feel|look|style|theme|linear/.test(normalized)) {
    return { intent: 'visual_refinement', patchType: 'style_patch' };
  }

  if (/empty|sparse|more content|add cards|populate/.test(normalized)) {
    return { intent: 'content_enrichment', patchType: 'content_patch' };
  }

  if (/add|filters|search|dashboard|projects page|submit/.test(normalized)) {
    return { intent: 'feature_addition', patchType: 'feature_patch' };
  }

  return { intent: 'unknown', patchType: 'feature_patch' };
};

const inferTargets = (request: string): ChangeTarget => {
  const normalized = request.toLowerCase();

  const routes: string[] = [];
  const components: string[] = [];
  const workflows: string[] = [];
  const styling: string[] = [];
  const dataModels: string[] = [];

  if (normalized.includes('projects')) {
    routes.push('/projects');
    components.push('ProjectsPage');
  }

  if (normalized.includes('dashboard')) {
    routes.push('/dashboard');
    components.push('DashboardPage');
  }

  if (/submit button|submit/.test(normalized)) {
    components.push('SubmitButton');
    workflows.push('form_submit');
  }

  if (/linear|feel|style|theme/.test(normalized)) {
    styling.push('global-theme');
    components.push('surface-components');
  }

  if (/auth|authentication|sign in|login/.test(normalized)) {
    routes.push('/login');
    workflows.push('authentication');
    dataModels.push('User');
  }

  if (routes.length === 0) {
    routes.push('/');
  }

  return {
    routes,
    components,
    workflows,
    styling,
    dataModels,
  };
};

const inferSpecChanges = (request: string, targets: ChangeTarget, patchType: PatchType): PlannedSpecChange[] => {
  const normalized = request.toLowerCase();
  const changes: PlannedSpecChange[] = [];

  if (patchType === 'style_patch') {
    changes.push({
      area: 'design',
      operation: 'update',
      path: 'design.tokens',
      description: 'Apply tighter typography, subtle borders, and muted neutral palette for Linear-like feel.',
    });
  }

  if (patchType === 'content_patch') {
    changes.push({
      area: 'content',
      operation: 'update',
      path: `structure.pages.${targets.routes[0] ?? '/'}.sections`,
      description: 'Increase useful data density with realistic summaries, stats, and recent activity.',
    });
  }

  if (/filters/.test(normalized)) {
    changes.push({
      area: 'behavior',
      operation: 'add',
      path: 'behavior.actions.projects.filters',
      description: 'Add filter controls and state transitions on projects list.',
    });
  }

  if (/submit button|broken submit|fix/.test(normalized)) {
    changes.push({
      area: 'behavior',
      operation: 'update',
      path: 'behavior.actions.form_submit',
      description: 'Repair submit handler wiring and success/error feedback states.',
    });
  }

  if (/auth|authentication|login|sign in/.test(normalized)) {
    changes.push({
      area: 'auth',
      operation: 'add',
      path: 'data.auth',
      description: 'Configure authentication strategy and protected routes.',
    });
  }

  if (changes.length === 0) {
    changes.push({
      area: 'behavior',
      operation: 'update',
      path: 'behavior.actions',
      description: 'Apply minimal targeted behavior update based on classified request intent.',
    });
  }

  return changes;
};

const inferFileChangesFromSpec = (specChanges: PlannedSpecChange[]): PlannedFileChange[] =>
  specChanges.map((change) => ({
    path: change.area === 'auth' ? 'src/app/api/auth/[...nextauth]/route.ts' : 'src/lib/appSpec.ts',
    operation: 'update',
    reason: `Implement ${change.description}`,
    derivedFromSpecChangePath: change.path,
  }));

const inferFullRebuildNeed = (request: string): boolean => {
  const normalized = request.toLowerCase();
  return architectureKeywords.some((keyword) => normalized.includes(keyword));
};

const inferRisk = (patchType: PatchType, requiresFullRebuild: boolean): { level: RiskLevel; reasons: string[]; mitigation: string[] } => {
  if (requiresFullRebuild) {
    return {
      level: 'high',
      reasons: ['Change touches global architecture and cross-cutting app shell behavior.'],
      mitigation: ['Protect current routes with snapshot tests before migration.', 'Run full regression and route smoke tests.'],
    };
  }

  if (patchType === 'auth_patch' || patchType === 'feature_patch') {
    return {
      level: 'medium',
      reasons: ['Feature changes can impact route protection or page state handling.'],
      mitigation: ['Limit edits to targeted routes and verify auth/feature flow end-to-end.'],
    };
  }

  return {
    level: 'low',
    reasons: ['Patch is local and scoped to a small, explicit change set.'],
    mitigation: ['Keep diff small and validate only affected surfaces.'],
  };
};

export const planChange = (userRequest: string): ChangePlannerResult => {
  const classification = classifyIntent(userRequest);
  const targets = inferTargets(userRequest);
  const specChanges = inferSpecChanges(userRequest, targets, classification.patchType);
  const fileChanges = inferFileChangesFromSpec(specChanges);
  const requiresFullRebuild = inferFullRebuildNeed(userRequest);
  const risk = inferRisk(classification.patchType, requiresFullRebuild);

  const result: ChangePlannerResult = {
    userRequest,
    intent: classification.intent,
    patchType: classification.patchType,
    targets,
    specChanges,
    fileChanges,
    preservationRules: {
      preserveUnrelatedRoutes: true,
      preserveUnrelatedComponents: true,
      preserveUnrelatedWorkflows: true,
      preserveUnrelatedStyling: true,
      preserveWorkingFeatures: true,
      notes: ['Default to minimal patch scope.', 'Do not regenerate unrelated pages unless explicitly requested.'],
    },
    execution: {
      diffFirst: true,
      requiresFullRebuild,
      rebuildScope: requiresFullRebuild ? 'full' : 'targeted',
      planSteps: [
        'classify user request before any build/edit',
        'derive minimal specChanges (source of truth)',
        'generate diff-first change plan',
        'apply spec changes before file edits',
        'derive file changes from spec changes',
      ],
      postApplySteps: ['normalizeSpec', 'validateSpec', 'targeted rebuild', 'build verification'],
    },
    validationChecks: [
      { name: 'normalizeSpec', required: true, passed: false, details: 'Pending execution after patch apply.' },
      { name: 'validateSpec', required: true, passed: false, details: 'Pending execution after patch apply.' },
      { name: 'targeted rebuild', required: true, passed: false, details: 'Pending execution after patch apply.' },
      { name: 'build verification', required: true, passed: false, details: 'Pending execution after patch apply.' },
    ],
    risk,
    summary: requiresFullRebuild
      ? 'Global architecture impact detected; full rebuild allowed after diff-first planning.'
      : 'Classified request as a targeted change; preserve unrelated pages and features while applying the smallest patch.',
  };

  const validation = validateChangePlannerResult(result);
  if (!validation.valid) {
    throw new Error(`ChangePlannerResult validation failed: ${validation.errors.join(' | ')}`);
  }

  return result;
};

export const markValidationCheckPassed = (
  result: ChangePlannerResult,
  checkName: ChangePlannerResult['validationChecks'][number]['name'],
  details = 'Completed.',
): ChangePlannerResult => ({
  ...result,
  validationChecks: result.validationChecks.map((check) =>
    check.name === checkName ? { ...check, passed: true, details } : check,
  ),
});
