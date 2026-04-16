import type { AppSpec, AppSpecModel, AppSpecModelField } from '../appspec/types';

function mockField(field: AppSpecModelField, index: number): unknown {
  switch (field.type) {
    case 'number':
      return index + 1;
    case 'boolean':
      return index % 2 === 0;
    case 'date':
      return new Date(Date.UTC(2026, 0, index + 1)).toISOString();
    case 'json':
      return { seed: index + 1, label: `${field.name}-${index + 1}` };
    case 'string':
    default:
      return `${field.name}-${index + 1}`;
  }
}

function buildModelRows(model: AppSpecModel, count = 5): Record<string, unknown>[] {
  return Array.from({ length: count }, (_, index) => {
    return model.fields.reduce<Record<string, unknown>>((row, field) => {
      row[field.name] = mockField(field, index);
      return row;
    }, {});
  });
}

/** Generates mock rows for every model in the persisted app spec. */
export function renderMockData(spec: AppSpec): Record<string, Record<string, unknown>[]> {
  return spec.models.reduce<Record<string, Record<string, unknown>[]>>((acc, model) => {
    acc[model.name] = buildModelRows(model);
    return acc;
  }, {});
}
