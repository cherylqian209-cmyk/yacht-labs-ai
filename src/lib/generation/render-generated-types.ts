import type { AppSpec } from '../appspec/types';

const tsSafeName = (value: string): string => value.replace(/[^a-zA-Z0-9]/g, '_');

export function renderGeneratedTypes(spec: AppSpec): string {
  const modelTypes = spec.models
    .map((model) => {
      const lines = model.fields.map((field) => {
        const tsType = field.type === 'number'
          ? 'number'
          : field.type === 'boolean'
            ? 'boolean'
            : field.type === 'json'
              ? 'Record<string, unknown>'
              : 'string';
        return `  ${field.name}${field.required ? '' : '?'}: ${tsType};`;
      });
      return `export interface ${tsSafeName(model.name)} {\n${lines.join('\n')}\n}`;
    })
    .join('\n\n');

  return `${modelTypes}\n\nexport type GeneratedPageType = ${spec.pages.map((page) => `'${page.type}'`).join(' | ')};\n`;
}
