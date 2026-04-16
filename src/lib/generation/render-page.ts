import { STABLE_COMPONENT_RECIPES } from '../appspec/component-recipes';
import type { AppSpecPage } from '../appspec/types';

const stableComponentImportMap: Record<string, string> = {
  PageHeader: "@/src/components/shell/page-header",
  MetricCard: "@/src/components/primitives/metric-card",
  DataTable: "@/src/components/primitives/data-table",
  EmptyState: "@/src/components/primitives/empty-state",
  DynamicForm: "@/src/components/forms/dynamic-form",
};

/**
 * Render a generated page that only composes stable shared components.
 */
export function renderPage(page: AppSpecPage): string {
  const components = STABLE_COMPONENT_RECIPES[page.type];
  const imports = Array.from(new Set(components))
    .map((name) => `import { ${name} } from '${stableComponentImportMap[name]}';`)
    .join('\n');
  const body = components
    .filter((name) => name !== 'PageHeader')
    .map((name) => `      <${name} />`)
    .join('\n');

  return `import React from 'react';\n${imports}\n\nexport default function Generated${page.id.replace(/[^a-zA-Z0-9]/g, '')}Page() {\n  return (\n    <main className=\"space-y-6\">\n      <PageHeader title=\"${page.title}\" description=\"${page.description ?? ''}\" />\n${body}\n    </main>\n  );\n}\n`;
}
