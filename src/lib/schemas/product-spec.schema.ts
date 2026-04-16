export type ProductSpecFlow = {
  name: string;
  steps: string[];
  successDefinition: string;
};

export type ProductSpecPage = {
  route: string;
  name: string;
  purpose: string;
};

export type ProductSpec = {
  appName: string;
  oneSentencePitch: string;
  targetUser: string;
  primaryJobToBeDone: string;
  appType: string;
  ui: {
    designMode: 'default' | 'stripe' | 'linear' | 'notion';
  };
  coreUserFlows: ProductSpecFlow[];
  pages: ProductSpecPage[];
  requiredFeatures: string[];
  optionalFeatures: string[];
  constraints: string[];
  designIntent: string[];
  qualityBar: string[];
  explicitAvoids: string[];
};

export type SchemaValidationResult<T> =
  | { valid: true; data: T; errors: [] }
  | { valid: false; data: null; errors: string[] };

const isNonEmptyString = (value: unknown): value is string => typeof value === 'string' && value.trim().length > 0;
const isStringArray = (value: unknown): value is string[] => Array.isArray(value) && value.every(isNonEmptyString);
const isAllowedDesignMode = (value: unknown): value is ProductSpec['ui']['designMode'] =>
  value === 'default' || value === 'stripe' || value === 'linear' || value === 'notion';

export const validateProductSpec = (value: unknown): SchemaValidationResult<ProductSpec> => {
  const errors: string[] = [];
  const record = (value ?? {}) as Record<string, unknown>;

  const requiredStringFields: Array<keyof ProductSpec> = [
    'appName',
    'oneSentencePitch',
    'targetUser',
    'primaryJobToBeDone',
    'appType'
  ];

  for (const field of requiredStringFields) {
    if (!isNonEmptyString(record[field])) {
      errors.push(`Field "${field}" must be a non-empty string.`);
    }
  }

  const ui = (record.ui ?? {}) as Record<string, unknown>;
  if (!isAllowedDesignMode(ui.designMode)) {
    errors.push('Field "ui.designMode" must be one of: default, stripe, linear, notion.');
  }

  const requiredArrayFields: Array<keyof ProductSpec> = [
    'requiredFeatures',
    'optionalFeatures',
    'constraints',
    'designIntent',
    'qualityBar',
    'explicitAvoids'
  ];

  for (const field of requiredArrayFields) {
    if (!isStringArray(record[field])) {
      errors.push(`Field "${field}" must be a string array.`);
    }
  }

  if (!Array.isArray(record.coreUserFlows) || record.coreUserFlows.length === 0) {
    errors.push('Field "coreUserFlows" must be a non-empty array.');
  } else {
    for (const [index, flow] of record.coreUserFlows.entries()) {
      const candidate = flow as Record<string, unknown>;
      if (!isNonEmptyString(candidate.name) || !isStringArray(candidate.steps) || !isNonEmptyString(candidate.successDefinition)) {
        errors.push(`coreUserFlows[${index}] must include name, steps[], and successDefinition.`);
      }
    }
  }

  if (!Array.isArray(record.pages) || record.pages.length === 0) {
    errors.push('Field "pages" must be a non-empty array.');
  } else {
    for (const [index, page] of record.pages.entries()) {
      const candidate = page as Record<string, unknown>;
      if (!isNonEmptyString(candidate.route) || !isNonEmptyString(candidate.name) || !isNonEmptyString(candidate.purpose)) {
        errors.push(`pages[${index}] must include route, name, and purpose.`);
      }
    }
  }

  if (errors.length > 0) {
    return { valid: false, data: null, errors };
  }

  return { valid: true, data: record as ProductSpec, errors: [] };
};
