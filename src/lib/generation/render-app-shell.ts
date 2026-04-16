import type { AppSpec } from '../appspec/types';

export function renderAppShell(spec: AppSpec): string {
  const navItems = spec.navigation
    .map((item) => `{ label: '${item.label}', href: '${item.path}' }`)
    .join(', ');

  return `import React from 'react';\nimport { AppShell } from '@/src/components/shell/app-shell';\n\nexport default function GeneratedAppShell({ children }: { children: React.ReactNode }) {\n  return <AppShell navItems={[${navItems}]}>{children}</AppShell>;\n}\n`;
}
