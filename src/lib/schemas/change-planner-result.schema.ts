import type { SchemaValidationResult } from './product-spec.schema';

export type ChangeIntent =
  | 'visual_refinement'
  | 'content_enrichment'
  | 'feature_addition'
  | 'bug_fix'
  | 'architecture_upgrade'
  | 'unknown';

export type PatchType =
  | 'style_patch'
  | 'content_patch'
  | 'feature_patch'
  | 'bugfix_patch'
  | 'auth_patch'
  | 'architecture_patch';

export type RiskLevel = 'low' | 'medium' | 'high';

export type ChangeTarget = {
  routes: string[];
  components: string[];
  workflows: string[];
  styling: string[];
  dataModels: string[];
};

export type PlannedSpecChange = {
  area: 'design' | 'content' | 'structure' | 'behavior' | 'data' | 'auth' | 'integrations';
  operation: 'add' | 'update' | 'remove';
  path: string;
  description: string;
};

export type PlannedFileChange = {
  path: string;
  operation: 'create' | 'update' | 'delete';
  reason: string;
  derivedFromSpecChangePath: string;
};

export type PreservationRules = {
  preserveUnrelatedRoutes: boolean;
  preserveUnrelatedComponents: boolean;
  preserveUnrelatedWorkflows: boolean;
  preserveUnrelatedStyling: boolean;
  preserveWorkingFeatures: boolean;
  notes: string[];
};

export type ChangeExecutionPlan = {
  diffFirst: true;
  requiresFullRebuild: boolean;
  rebuildScope: 'none' | 'targeted' | 'full';
  planSteps: string[];
  postApplySteps: Array<'normalizeSpec' | 'validateSpec' | 'targeted rebuild' | 'build verification'>;
};

export type ChangeValidationCheck = {
  name: 'normalizeSpec' | 'validateSpec' | 'targeted rebuild' | 'build verification';
  required: true;
  passed: boolean;
  details: string;
};

export type ChangePlannerResult = {
  userRequest: string;
  intent: ChangeIntent;
  patchType: PatchType;
  targets: ChangeTarget;
  specChanges: PlannedSpecChange[];
  fileChanges: PlannedFileChange[];
  preservationRules: PreservationRules;
  execution: ChangeExecutionPlan;
  validationChecks: ChangeValidationCheck[];
  risk: {
    level: RiskLevel;
    reasons: string[];
    mitigation: string[];
  };
  summary: string;
};

const isNonEmptyString = (value: unknown): value is string => typeof value === 'string' && value.trim().length > 0;
const isStringArray = (value: unknown): value is string[] => Array.isArray(value) && value.every(isNonEmptyString);

export const validateChangePlannerResult = (value: unknown): SchemaValidationResult<ChangePlannerResult> => {
  const errors: string[] = [];
  const record = (value ?? {}) as Record<string, unknown>;

  const requiredFields: Array<keyof ChangePlannerResult> = [
    'userRequest',
    'intent',
    'patchType',
    'targets',
    'specChanges',
    'fileChanges',
    'preservationRules',
    'execution',
    'validationChecks',
    'risk',
    'summary',
  ];

  for (const field of requiredFields) {
    if (record[field] === undefined || record[field] === null) {
      errors.push(`Field "${field}" is required.`);
    }
  }

  if (!isNonEmptyString(record.userRequest)) {
    errors.push('Field "userRequest" must be a non-empty string.');
  }

  if (!isNonEmptyString(record.intent)) {
    errors.push('Field "intent" must be a non-empty string.');
  }

  if (!isNonEmptyString(record.patchType)) {
    errors.push('Field "patchType" must be a non-empty string.');
  }

  if (!Array.isArray(record.specChanges)) {
    errors.push('Field "specChanges" must be an array.');
  }

  if (!Array.isArray(record.fileChanges)) {
    errors.push('Field "fileChanges" must be an array.');
  }

  if (!Array.isArray(record.validationChecks) || record.validationChecks.length !== 4) {
    errors.push('Field "validationChecks" must include normalizeSpec, validateSpec, targeted rebuild, and build verification.');
  }

  const targets = record.targets as Record<string, unknown>;
  if (!targets || typeof targets !== 'object') {
    errors.push('Field "targets" must be an object.');
  } else {
    const targetFields = ['routes', 'components', 'workflows', 'styling', 'dataModels'] as const;
    for (const field of targetFields) {
      if (!isStringArray(targets[field])) {
        errors.push(`targets.${field} must be a string array.`);
      }
    }
  }

  const execution = record.execution as Record<string, unknown>;
  if (!execution || typeof execution !== 'object') {
    errors.push('Field "execution" must be an object.');
  } else {
    if (execution.diffFirst !== true) {
      errors.push('execution.diffFirst must be true.');
    }

    const postApplySteps = execution.postApplySteps;
    if (!Array.isArray(postApplySteps)) {
      errors.push('execution.postApplySteps must be an array.');
    } else {
      const requiredPostSteps: ChangeExecutionPlan['postApplySteps'] = [
        'normalizeSpec',
        'validateSpec',
        'targeted rebuild',
        'build verification',
      ];
      for (const step of requiredPostSteps) {
        if (!postApplySteps.includes(step)) {
          errors.push(`execution.postApplySteps missing "${step}".`);
        }
      }
    }
  }

  const preservation = record.preservationRules as Record<string, unknown>;
  if (!preservation || typeof preservation !== 'object') {
    errors.push('Field "preservationRules" must be an object.');
  } else {
    const requiredBools = [
      'preserveUnrelatedRoutes',
      'preserveUnrelatedComponents',
      'preserveUnrelatedWorkflows',
      'preserveUnrelatedStyling',
      'preserveWorkingFeatures',
    ];
    for (const field of requiredBools) {
      if (typeof preservation[field] !== 'boolean') {
        errors.push(`preservationRules.${field} must be boolean.`);
      }
    }
  }

  if (!isNonEmptyString(record.summary)) {
    errors.push('Field "summary" must be a non-empty string.');
  }

  if (errors.length > 0) {
    return { valid: false, data: null, errors };
  }

  return { valid: true, data: record as ChangePlannerResult, errors: [] };
};
