import { SUPPORTED_PAGE_TYPES, type AppSpec } from './types';

export interface ValidationResult {
  valid: boolean;
  errors: string[];
}

export function validateAppSpec(spec: AppSpec): ValidationResult {
  const errors: string[] = [];
  const pageTypeSet = new Set(SUPPORTED_PAGE_TYPES);
  const pageIds = new Set<string>();
  const modelNames = new Set<string>();

  if (!spec.metadata.name.trim()) errors.push('metadata.name is required');
  if (!spec.metadata.slug.trim()) errors.push('metadata.slug is required');

  for (const page of spec.pages) {
    if (pageIds.has(page.id)) errors.push(`duplicate page id: ${page.id}`);
    pageIds.add(page.id);
    if (!pageTypeSet.has(page.type)) errors.push(`unsupported page type: ${page.type}`);
    if (!page.path.startsWith('/')) errors.push(`page path must start with /: ${page.path}`);
  }

  for (const model of spec.models) {
    if (modelNames.has(model.name)) errors.push(`duplicate model name: ${model.name}`);
    modelNames.add(model.name);
    if (model.fields.length === 0) errors.push(`model ${model.name} must include at least one field`);
  }

  return { valid: errors.length === 0, errors };
}
