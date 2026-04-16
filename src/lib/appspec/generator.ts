import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import type {
  AppSpecInput,
  BuildVerificationResult,
  CommandExecutor,
  NormalizedAppSpec,
  RenderedFile,
  RenderedProject,
  ValidationIssue,
} from './types';

const DEFAULT_MODEL = {
  name: 'Item',
  fields: [
    { name: 'id', type: 'string' as const },
    { name: 'title', type: 'string' as const },
    { name: 'status', type: 'string' as const },
  ],
};

export const normalizeSpec = (spec: AppSpecInput): NormalizedAppSpec => {
  const normalizedRoutes = (spec.routes ?? []).map((route, index) => ({
    ...route,
    id: route.id || `page-${index + 1}`,
    title: route.title || route.path.replace('/', '') || 'Home',
    model: route.model || undefined,
  }));

  return {
    meta: {
      name: spec.meta?.name?.trim() || 'Generated App',
      description: spec.meta?.description?.trim() || 'A deterministic Yacht Labs application.',
      ctaLabel: spec.meta?.ctaLabel?.trim() || 'Continue',
    },
    shell: {
      mode: spec.shell?.mode ?? 'sidebar',
      navigation: (spec.shell?.navigation ?? []).map((item) => ({ label: item.label.trim(), path: item.path.trim() })),
    },
    routes: normalizedRoutes,
    models: spec.models?.length ? spec.models : [DEFAULT_MODEL],
    workflows: spec.workflows ?? [],
    ui: {
      primaryCta: spec.ui?.primaryCta?.trim() || 'Save Changes',
    },
  };
};

export const validateSpec = (spec: NormalizedAppSpec): ValidationIssue[] => {
  const issues: ValidationIssue[] = [];
  if (!spec.routes.length) {
    issues.push({ code: 'missing_routes', message: 'AppSpec must define at least one route.' });
  }
  if (!spec.shell.navigation.length) {
    issues.push({ code: 'missing_nav', message: 'App shell navigation cannot be empty.' });
  }

  const routeIds = new Set(spec.routes.map((route) => route.id));
  for (const workflow of spec.workflows) {
    for (const pageId of workflow.pageIds) {
      if (!routeIds.has(pageId)) {
        issues.push({
          code: 'workflow_page_missing',
          message: `Workflow "${workflow.name}" references unknown page id "${pageId}".`,
        });
      }
    }
  }

  const models = new Set(spec.models.map((model) => model.name));
  for (const route of spec.routes) {
    if (route.model && !models.has(route.model)) {
      issues.push({
        code: 'component_model_missing',
        message: `Route "${route.title}" references unknown model "${route.model}".`,
      });
    }
  }

  const meaningfulRoutes = spec.routes.filter((route) => route.title.trim().length > 0);
  const hasWorkflow = spec.workflows.some((workflow) => workflow.pageIds.length > 0);
  if (!meaningfulRoutes.length || (!hasWorkflow && spec.models.length === 0)) {
    issues.push({ code: 'empty_app', message: 'AppSpec does not define meaningful, renderable content.' });
  }

  return issues;
};

const renderRoutePage = (spec: NormalizedAppSpec, route: NormalizedAppSpec['routes'][number]): string => {
  const componentMap: Record<string, string> = {
    landing: `
      <PageHeader title="${route.title}" description="${spec.meta.description}" ctaLabel="${spec.meta.ctaLabel}" />
      <div className="grid gap-4 md:grid-cols-3">
        <MetricCard label="Active users" value="1,284" trend="+12%" />
        <MetricCard label="Conversion" value="8.4%" trend="+1.1%" />
        <MetricCard label="Tasks completed" value="3,642" trend="+5.8%" />
      </div>
      <EmptyState title="Need a quick start?" description="Create your first workflow to unlock guided automation." actionLabel="${spec.ui.primaryCta}" />
    `,
    dashboard: `
      <PageHeader title="${route.title}" description="Operational overview for your team." ctaLabel="${spec.ui.primaryCta}" />
      <div className="grid gap-4 md:grid-cols-3">
        <MetricCard label="MRR" value="$54,200" trend="+8%" />
        <MetricCard label="Open tickets" value="17" trend="-3" />
        <MetricCard label="NPS" value="62" trend="+2" />
      </div>
      <DataTable title="Latest records" rows={seed.${route.model ?? 'Item'}} />
      <EmptyState title="No alerts" description="Everything is running smoothly today." actionLabel="Review settings" />
    `,
    list: `
      <PageHeader title="${route.title}" description="Browse and filter records." ctaLabel="Add item" />
      <DataTable title="${route.model ?? 'Item'} list" rows={seed.${route.model ?? 'Item'}} />
      <EmptyState title="No records yet" description="Use the add action to create your first record." actionLabel="Add ${route.model ?? 'Item'}" />
    `,
    detail: `
      <PageHeader title="${route.title}" description="Detailed entity profile." ctaLabel="Edit" />
      <MetricCard label="Health score" value="94" trend="Stable" />
      <DataTable title="Related history" rows={seed.${route.model ?? 'Item'}} />
      <EmptyState title="No related activity" description="Activity appears here once events are recorded." actionLabel="View docs" />
    `,
    form: `
      <PageHeader title="${route.title}" description="Capture structured data." ctaLabel="${spec.ui.primaryCta}" />
      <DynamicForm
        title="${route.title} form"
        submitLabel="${spec.ui.primaryCta}"
        fields={[
          { name: 'name', label: 'Name', type: 'text' },
          { name: 'email', label: 'Email', type: 'email' },
        ]}
      />
    `,
    settings: `
      <PageHeader title="${route.title}" description="Manage preferences and access." ctaLabel="Save settings" />
      <DynamicForm
        title="Workspace settings"
        submitLabel="Save settings"
        fields={[
          { name: 'workspaceName', label: 'Workspace name', type: 'text' },
          { name: 'timezone', label: 'Timezone', type: 'text' },
        ]}
      />
      <EmptyState title="No pending changes" description="Settings are currently up to date." actionLabel="Review audit log" />
    `,
  };

  const markup = componentMap[route.recipe];
  return `import { DataTable } from '@/src/components/appspec/DataTable';
import { DynamicForm } from '@/src/components/appspec/DynamicForm';
import { EmptyState } from '@/src/components/appspec/EmptyState';
import { MetricCard } from '@/src/components/appspec/MetricCard';
import { PageHeader } from '@/src/components/appspec/PageHeader';
import { seed } from '@/src/data/seed';

export default function ${route.id.replace(/[^a-zA-Z0-9]/g, '')}Page() {
  return (
    <div className="space-y-6">
      ${markup}
    </div>
  );
}
`;
};

const toRouteFilePath = (path: string): string => {
  if (path === '/') {
    return 'src/app/(app)/page.tsx';
  }
  const normalized = path.replace(/^\//, '');
  return `src/app/(app)/${normalized}/page.tsx`;
};

export const renderApp = (spec: NormalizedAppSpec): RenderedProject => {
  const routeFiles = spec.routes.map((route) => ({ path: toRouteFilePath(route.path), content: renderRoutePage(spec, route) }));

  const typesFile = `export type GeneratedRoutes = ${spec.routes.map((route) => `'${route.path}'`).join(' | ')};

export type GeneratedModelMap = {
${spec.models
  .map((model) => `  ${model.name}: Array<{ ${model.fields.map((field) => `${field.name}: ${field.type === 'number' ? 'number' : field.type === 'boolean' ? 'boolean' : 'string'}`).join('; ')} }>;`)
  .join('\n')}
};
`;

  const seedFile = `import type { GeneratedModelMap } from '@/src/types/generated';

export const seed: GeneratedModelMap = {
${spec.models
  .map((model) => `  ${model.name}: [
    { ${model.fields.map((field, i) => `${field.name}: ${field.type === 'number' ? i + 1 : field.type === 'boolean' ? 'true' : `'${field.name}-sample-${i + 1}'`}`).join(', ')} },
    { ${model.fields.map((field, i) => `${field.name}: ${field.type === 'number' ? i + 10 : field.type === 'boolean' ? 'false' : `'${field.name}-sample-${i + 2}'`}`).join(', ')} },
  ],`)
  .join('\n')}
};
`;

  const files: RenderedFile[] = [
    {
      path: 'src/app/layout.tsx',
      content: `import type { Metadata } from 'next';
import '@/src/app/globals.css';

export const metadata: Metadata = {
  title: '${spec.meta.name}',
  description: '${spec.meta.description}',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
`,
    },
    {
      path: 'src/app/page.tsx',
      content: `import { redirect } from 'next/navigation';

export default function Home() {
  redirect('${spec.routes[0]?.path ?? '/'}');
}
`,
    },
    {
      path: 'src/app/(app)/layout.tsx',
      content: `import { AppShell } from '@/src/components/appspec/AppShell';

const nav = ${JSON.stringify(spec.shell.navigation, null, 2)};

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return <AppShell mode="${spec.shell.mode}" navigation={nav}>{children}</AppShell>;
}
`,
    },
    ...routeFiles,
    { path: 'src/data/seed.ts', content: seedFile },
    { path: 'src/types/generated.ts', content: typesFile },
  ];

  return { files };
};

export const polishGeneratedOutput = (_spec: NormalizedAppSpec, project: RenderedProject): RenderedProject => ({
  files: project.files.map((file) => ({
    ...file,
    content: file.content
      .replaceAll('className="space-y-6"', 'className="space-y-8"')
      .replaceAll('className="grid gap-4', 'className="grid gap-6')
      .replaceAll('ctaLabel="', 'ctaLabel="Review '),
  })),
});

const defaultExecutor: CommandExecutor = (command) => {
  const [bin, ...args] = command.split(' ');
  const result = spawnSync(bin, args, { encoding: 'utf8' });
  return {
    status: result.status,
    output: `${result.stdout ?? ''}${result.stderr ?? ''}`,
  };
};

export const verifyBuild = (executor: CommandExecutor = defaultExecutor): BuildVerificationResult[] => {
  const commands = ['npm run typecheck', 'npm run build', 'npx vercel build'];
  const results = commands.map((command) => {
    const { status, output } = executor(command);
    return { command, ok: status === 0, output };
  });

  if (results.some((result) => !result.ok)) {
    const failing = results.filter((result) => !result.ok).map((result) => result.command).join(', ');
    throw new Error(`Build verification failed for: ${failing}`);
  }

  return results;
};

export const writeRenderedProject = (project: RenderedProject, rootDir = process.cwd()): void => {
  for (const file of project.files) {
    const outputPath = resolve(rootDir, file.path);
    mkdirSync(dirname(outputPath), { recursive: true });
    writeFileSync(outputPath, file.content, 'utf8');
  }
};

export const generateNextAppFromSpec = (input: AppSpecInput, rootDir = process.cwd()) => {
  const normalized = normalizeSpec(input);
  const issues = validateSpec(normalized);
  if (issues.length > 0) {
    throw new Error(issues.map((issue) => issue.message).join('\n'));
  }
  const rendered = renderApp(normalized);
  const polished = polishGeneratedOutput(normalized, rendered);
  writeRenderedProject(polished, rootDir);
  const verification = verifyBuild();
  return { spec: normalized, files: polished.files, verification };
};
