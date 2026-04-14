import type { SchemaValidationResult } from './product-spec.schema';

export type ImplementationPlan = {
  appShell: string[];
  routes: Array<{ path: string; page: string; requiresAuth?: boolean }>;
  navigationModel: string[];
  pageBlueprints: Array<{ page: string; route: string; sections: string[]; primaryActions: string[] }>;
  entities: Array<{ name: string; description: string }>;
  dataModel: Array<{ entity: string; fields: string[] }>;
  stateModel: string[];
  backendPlan: string[];
  apiPlan: Array<{ name: string; method: string; path: string; purpose: string }>;
  componentLibraryPlan: string[];
  visualSystem: string[];
  interactionRequirements: string[];
  loadingStates: string[];
  emptyStates: string[];
  errorStates: string[];
  acceptanceCriteria: string[];
  buildConstraints: string[];
};

const isNonEmptyString = (value: unknown): value is string => typeof value === 'string' && value.trim().length > 0;
const isStringArray = (value: unknown): value is string[] => Array.isArray(value) && value.every(isNonEmptyString);

export const validateImplementationPlan = (value: unknown): SchemaValidationResult<ImplementationPlan> => {
  const errors: string[] = [];
  const record = (value ?? {}) as Record<string, unknown>;

  const requiredStringArrayFields: Array<keyof ImplementationPlan> = [
    'appShell',
    'navigationModel',
    'stateModel',
    'backendPlan',
    'componentLibraryPlan',
    'visualSystem',
    'interactionRequirements',
    'loadingStates',
    'emptyStates',
    'errorStates',
    'acceptanceCriteria',
    'buildConstraints'
  ];

  for (const field of requiredStringArrayFields) {
    if (!isStringArray(record[field])) {
      errors.push(`Field "${field}" must be a string array.`);
    }
  }

  if (!Array.isArray(record.routes) || record.routes.length === 0) {
    errors.push('Field "routes" must be a non-empty array.');
  }

  if (!Array.isArray(record.pageBlueprints) || record.pageBlueprints.length === 0) {
    errors.push('Field "pageBlueprints" must be a non-empty array.');
  }

  if (!Array.isArray(record.entities) || record.entities.length === 0) {
    errors.push('Field "entities" must be a non-empty array.');
  }

  if (!Array.isArray(record.dataModel) || record.dataModel.length === 0) {
    errors.push('Field "dataModel" must be a non-empty array.');
  }

  if (!Array.isArray(record.apiPlan)) {
    errors.push('Field "apiPlan" must be an array.');
  }

  if (errors.length > 0) {
    return { valid: false, data: null, errors };
  }

  return { valid: true, data: record as ImplementationPlan, errors: [] };
};
