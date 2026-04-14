import type { BuildSpec } from './thinkState';

export type ScaffoldFamily =
  | 'saas_dashboard'
  | 'ai_workspace'
  | 'marketplace'
  | 'internal_ops_tool'
  | 'landing_plus_demo'
  | 'crm_pipeline';

export type ScaffoldDefinition = {
  family: ScaffoldFamily;
  label: string;
  categories: BuildSpec['appCategory'][];
  routeStructure: string[];
  shellLayout: 'topbar_sidebar' | 'topbar_only' | 'split_workspace';
  sharedComponents: string[];
  mockDataLayer: string;
  seededRecordsMinimum: number;
  workflow: string;
};

export const scaffoldRegistry: Record<ScaffoldFamily, ScaffoldDefinition> = {
  saas_dashboard: {
    family: 'saas_dashboard',
    label: 'SaaS dashboard',
    categories: ['saas_dashboard', 'analytics', 'education'],
    routeStructure: ['/', '/reports', '/settings'],
    shellLayout: 'topbar_sidebar',
    sharedComponents: ['AppShell', 'TopBar', 'Sidebar', 'StatCard', 'DataTable'],
    mockDataLayer: 'lib/mock-data/dashboard.ts',
    seededRecordsMinimum: 8,
    workflow: 'Create record -> update status -> review analytics card deltas',
  },
  ai_workspace: {
    family: 'ai_workspace',
    label: 'AI workspace',
    categories: ['ai_workspace', 'content_platform'],
    routeStructure: ['/', '/projects', '/history'],
    shellLayout: 'split_workspace',
    sharedComponents: ['AppShell', 'CommandBar', 'DetailPanel', 'ActivityFeed', 'Tabs'],
    mockDataLayer: 'lib/mock-data/ai-workspace.ts',
    seededRecordsMinimum: 6,
    workflow: 'Submit prompt -> run job -> review result and status timeline',
  },
  marketplace: {
    family: 'marketplace',
    label: 'Marketplace',
    categories: ['marketplace', 'community'],
    routeStructure: ['/', '/listing/[id]', '/sell'],
    shellLayout: 'topbar_only',
    sharedComponents: ['TopBar', 'FilterBar', 'DataTable', 'DetailPanel', 'EmptyState'],
    mockDataLayer: 'lib/mock-data/marketplace.ts',
    seededRecordsMinimum: 10,
    workflow: 'Browse listings -> filter -> open listing -> submit offer/request',
  },
  internal_ops_tool: {
    family: 'internal_ops_tool',
    label: 'Internal ops tool',
    categories: ['internal_tool', 'booking'],
    routeStructure: ['/', '/queue', '/settings'],
    shellLayout: 'topbar_sidebar',
    sharedComponents: ['AppShell', 'PageHeader', 'DataTable', 'FormSection', 'Toast'],
    mockDataLayer: 'lib/mock-data/internal-ops.ts',
    seededRecordsMinimum: 8,
    workflow: 'Create task -> assign owner -> close task with audit trail',
  },
  landing_plus_demo: {
    family: 'landing_plus_demo',
    label: 'Landing + demo',
    categories: ['landing_plus_demo', 'game'],
    routeStructure: ['/', '/demo', '/pricing'],
    shellLayout: 'topbar_only',
    sharedComponents: ['TopBar', 'PageHeader', 'MetricChart', 'Tabs', 'Modal'],
    mockDataLayer: 'lib/mock-data/landing-demo.ts',
    seededRecordsMinimum: 4,
    workflow: 'View landing value prop -> enter demo -> complete guided conversion action',
  },
  crm_pipeline: {
    family: 'crm_pipeline',
    label: 'CRM / pipeline tool',
    categories: ['crm'],
    routeStructure: ['/', '/pipeline', '/accounts'],
    shellLayout: 'topbar_sidebar',
    sharedComponents: ['AppShell', 'StatCard', 'DataTable', 'DetailPanel', 'ActivityFeed'],
    mockDataLayer: 'lib/mock-data/crm.ts',
    seededRecordsMinimum: 12,
    workflow: 'Capture lead -> move stage -> close opportunity with success/error path',
  },
};

export const selectScaffold = (spec: BuildSpec): ScaffoldDefinition => {
  const selected = Object.values(scaffoldRegistry).find((scaffold) => scaffold.categories.includes(spec.appCategory));
  return selected || scaffoldRegistry.saas_dashboard;
};
