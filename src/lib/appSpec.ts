/**
 * AppSpec — the single canonical object that defines every app built on Yacht Labs.
 *
 * This is the source of truth for Plan, Playground, Build, and Deploy.
 * Nothing in the product may invent state that is not reflected here.
 *
 * Flow:
 *   Plan    → writes spec via patch operations
 *   Playground → reads spec to render; writes spec via patch operations
 *   Build   → reads spec + produces Build records
 *   Deploy  → reads Build records + produces Deployment records
 */

// ---------------------------------------------------------------------------
// A. Metadata
// ---------------------------------------------------------------------------
export interface AppMetadata {
  name: string;
  slug: string;
  summary: string;
  category: AppCategory;
  tags: string[];
}

export const APP_CATEGORIES = [
  'saas_dashboard',
  'marketplace',
  'crm',
  'booking',
  'internal_tool',
  'community',
  'content_platform',
  'ecommerce',
  'ai_workspace',
  'analytics',
  'education',
  'portfolio',
  'landing',
  'other',
] as const;
export type AppCategory = typeof APP_CATEGORIES[number];

// ---------------------------------------------------------------------------
// B. Product definition
// ---------------------------------------------------------------------------
export interface ProductDefinition {
  targetUsers: string[];
  coreJobs: string[];           // Jobs-to-be-done
  primaryWorkflow: string;
  successCriteria: string[];
  constraints: AppConstraints;
}

export interface AppConstraints {
  mobileResponsive: boolean;
  accessibilityTarget: 'none' | 'aa' | 'aaa';
  requiresAuthentication: boolean;
  requiresDatabase: boolean;
  requiresFileUpload: boolean;
  requiresSearch: boolean;
  requiresPayments: boolean;
  requiresRealtime: boolean;
}

// ---------------------------------------------------------------------------
// C. Structure — routes, pages, sections, components, navigation
// ---------------------------------------------------------------------------
export interface AppRoute {
  id: string;
  path: string;
  name: string;
  pageId: string;
  isPublic: boolean;
  requiresAuth: boolean;
}

export interface AppPage {
  id: string;
  name: string;
  slug: string;
  purpose: string;
  sections: AppSection[];
}

export interface AppSection {
  id: string;
  type: SectionType;
  name: string;
  components: AppComponent[];
  props: Record<string, unknown>;
}

export const SECTION_TYPES = [
  'navbar',
  'hero',
  'features',
  'pricing',
  'testimonials',
  'cta',
  'footer',
  'header',
  'stats',
  'data_table',
  'form',
  'card_grid',
  'sidebar',
  'modal',
  'custom',
] as const;
export type SectionType = typeof SECTION_TYPES[number];

export interface AppComponent {
  id: string;
  type: string;
  name: string;
  props: Record<string, unknown>;
}

export interface AppNavigation {
  primary: NavItem[];
  secondary?: NavItem[];
  footerLinks?: NavItem[];
}

export interface NavItem {
  label: string;
  href: string;
  icon?: string;
  requiresAuth?: boolean;
}

export interface AppStructure {
  routes: AppRoute[];
  pages: AppPage[];
  navigation: AppNavigation;
}

// ---------------------------------------------------------------------------
// D. Design system
// ---------------------------------------------------------------------------
export interface DesignSystemSpec {
  theme: 'light' | 'dark' | 'system';
  brand: BrandSpec;
  tokens: DesignTokens;
}

export type DesignMode = 'default' | 'stripe' | 'linear' | 'notion';

export interface UISpec {
  designMode: DesignMode;
}

export interface BrandSpec {
  primaryColor: string;       // hex
  accentColor: string;        // hex
  neutralColor: string;       // hex
  fontFamily: string;
  borderRadius: 'none' | 'sm' | 'md' | 'lg' | 'full';
  density: 'compact' | 'balanced' | 'airy';
}

export interface DesignTokens {
  colors: Record<string, string>;
  fontSizes: Record<string, string>;
  spacing: Record<string, string>;
}

// ---------------------------------------------------------------------------
// E. Data spec — models, auth, storage, seed
// ---------------------------------------------------------------------------
export interface DataSpec {
  models: DataModel[];
  auth: AuthSpec | null;
  storage: StorageSpec | null;
  seedData: SeedDataSpec[];
}

export interface DataModel {
  id: string;
  name: string;
  tableName: string;
  fields: DataField[];
  relations: DataRelation[];
}

export interface DataField {
  name: string;
  type: 'string' | 'number' | 'boolean' | 'date' | 'json' | 'enum' | 'uuid';
  required: boolean;
  unique?: boolean;
  defaultValue?: unknown;
  enumValues?: string[];
}

export interface DataRelation {
  name: string;
  type: 'hasOne' | 'hasMany' | 'belongsTo' | 'manyToMany';
  targetModel: string;
}

export interface AuthSpec {
  provider: 'email' | 'oauth' | 'magic_link' | 'passkey';
  oauthProviders: ('google' | 'github' | 'twitter')[];
  sessionStrategy: 'jwt' | 'database';
  roles: string[];
}

export interface StorageSpec {
  provider: 'local' | 's3' | 'gcs' | 'r2';
  buckets: string[];
  maxFileSizeMb: number;
  allowedTypes: string[];
}

export interface SeedDataSpec {
  modelName: string;
  count: number;
  strategy: 'random' | 'realistic' | 'fixed';
  sample?: Record<string, unknown>[];
}

// ---------------------------------------------------------------------------
// F. Behavior spec — flows, actions, validations, UI states
// ---------------------------------------------------------------------------
export interface BehaviorSpec {
  userFlows: UserFlow[];
  actions: AppAction[];
  validations: ValidationRule[];
  uiStates: UIStateSpec[];
}

export interface UserFlow {
  id: string;
  name: string;
  trigger: string;
  steps: string[];
  successState: string;
  errorState: string;
}

export interface AppAction {
  id: string;
  name: string;
  type: 'mutation' | 'navigation' | 'fetch' | 'form_submit' | 'toggle' | 'modal';
  targetEndpoint?: string;
  successFeedback: string;
  errorFeedback: string;
}

export interface ValidationRule {
  field: string;
  rules: string[];
  errorMessages: Record<string, string>;
}

export interface UIStateSpec {
  screen: string;
  loadingState: string;
  emptyState: string;
  errorState: string;
}

// ---------------------------------------------------------------------------
// G. Integrations
// ---------------------------------------------------------------------------
export interface IntegrationSpec {
  id: string;
  provider: IntegrationProvider;
  enabled: boolean;
  config: Record<string, unknown>;
  requiredEnvVars: string[];
}

export const INTEGRATION_PROVIDERS = [
  'stripe',
  'resend',
  'openai',
  'anthropic',
  'slack',
  'github',
  'webhook',
  'custom',
] as const;
export type IntegrationProvider = typeof INTEGRATION_PROVIDERS[number];

// ---------------------------------------------------------------------------
// H. Build spec — target, framework, quality bar
// ---------------------------------------------------------------------------
export interface BuildTargetSpec {
  outputType: 'nextjs' | 'react_spa' | 'html';
  framework: 'nextjs' | 'vite' | 'vanilla';
  styling: 'tailwind' | 'css_modules' | 'styled_components';
  backendMode: 'none' | 'api_routes' | 'separate_service';
  qualityBar: 'mvp' | 'production' | 'enterprise';
}

// ---------------------------------------------------------------------------
// I. Deployment spec
// ---------------------------------------------------------------------------
export interface DeploymentTargetSpec {
  subdomain: string;           // e.g. "my-app" → my-app.yacht-labs.app
  customDomain?: string;
  envRequirements: string[];   // list of required env var names
  previewEnabled: boolean;
  productionEnabled: boolean;
}

// ---------------------------------------------------------------------------
// J. Readiness — computed from the spec, used as a build gate
// ---------------------------------------------------------------------------
export interface ReadinessSpec {
  score: number;
  hasPages: boolean;
  hasNavigation: boolean;
  hasPrimaryFlow: boolean;
  hasCoreContent: boolean;
  hasRequiredDataModel: boolean;
  hasAuthConfigured: boolean;
  hasIntegrationConfig: boolean;
  blockers: string[];           // human-readable list of what's missing
}

// ---------------------------------------------------------------------------
// Root AppSpec type
// ---------------------------------------------------------------------------
export interface AppSpec {
  id: string;
  projectId: string;
  version: number;
  createdAt: string;
  updatedAt: string;

  source: {
    createdBy: 'plan' | 'playground' | 'agent' | 'import';
    lastModifiedBy: 'plan' | 'playground' | 'agent' | 'import';
    sessionId?: string;
    promptId?: string;
  };

  /** Canonical spec sections (strict AppSpec foundation). */
  meta: AppMetadata;
  product: ProductDefinition;
  structure: AppStructure;
  design: DesignSystemSpec;
  ui: UISpec;
  data: DataSpec;
  behavior: BehaviorSpec;
  integrations: IntegrationSpec[];
  auth: AuthSpec | null;

  /** Legacy aliases retained for compatibility with older modules. */
  metadata?: AppMetadata;
  structure?: AppStructure;
  design?: DesignSystemSpec;
  data?: DataSpec;
  behavior?: BehaviorSpec;
  build: BuildTargetSpec;
  deployment: DeploymentTargetSpec;
  readiness: ReadinessSpec;
}

// ---------------------------------------------------------------------------
// Platform records (Build and Deployment)
// ---------------------------------------------------------------------------
export type ProjectStatus =
  | 'draft'
  | 'planned'
  | 'editing'
  | 'ready_to_build'
  | 'building'
  | 'build_failed'
  | 'built'
  | 'deploying'
  | 'live';

export interface BuildRecord {
  id: string;
  projectId: string;
  specVersionId: string;       // AppSpec.id at time of build
  status: 'queued' | 'building' | 'succeeded' | 'failed' | 'cancelled';
  target: BuildTargetSpec;
  steps: BuildStep[];
  logs: BuildLogEntry[];
  artifacts: BuildArtifact[];
  errorSummary?: string;
  previewUrl?: string;
  createdAt: string;
  completedAt?: string;
}

export interface BuildStep {
  id: string;
  name: string;
  status: 'pending' | 'running' | 'done' | 'failed';
  startedAt?: string;
  completedAt?: string;
  error?: string;
}

export interface BuildLogEntry {
  timestamp: string;
  level: 'info' | 'warn' | 'error';
  message: string;
  step?: string;
}

export interface BuildArtifact {
  id: string;
  name: string;
  type: 'html' | 'js' | 'css' | 'json' | 'manifest';
  sizeBytes: number;
  url: string;
}

export interface DeploymentRecord {
  id: string;
  projectId: string;
  buildId: string;
  environment: 'preview' | 'production';
  status: 'pending' | 'deploying' | 'live' | 'failed' | 'rolled_back';
  yachtLabsUrl: string;
  customDomain?: string;
  createdAt: string;
  completedAt?: string;
  error?: string;
}

// ---------------------------------------------------------------------------
// Factories
// ---------------------------------------------------------------------------
export function blankReadiness(): ReadinessSpec {
  return {
    score: 1,
    hasPages: false,
    hasNavigation: false,
    hasPrimaryFlow: false,
    hasCoreContent: false,
    hasRequiredDataModel: false,
    hasAuthConfigured: false,
    hasIntegrationConfig: false,
    blockers: ['No pages defined', 'No primary workflow defined'],
  };
}

export function blankAppSpec(projectId: string, name: string): Omit<AppSpec, 'id'> {
  const now = new Date().toISOString();
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return {
    projectId,
    version: 1,
    createdAt: now,
    updatedAt: now,
    source: { createdBy: 'plan', lastModifiedBy: 'plan' },
    meta: { name, slug, summary: '', category: 'saas_dashboard', tags: [] },
    product: {
      targetUsers: [],
      coreJobs: [],
      primaryWorkflow: '',
      successCriteria: [],
      constraints: {
        mobileResponsive: true,
        accessibilityTarget: 'aa',
        requiresAuthentication: false,
        requiresDatabase: false,
        requiresFileUpload: false,
        requiresSearch: false,
        requiresPayments: false,
        requiresRealtime: false,
      },
    },
    navigation: { primary: [] },
    pages: [],
    dataModels: [],
    workflows: [],
    ui: {
      theme: 'light',
      brand: {
        primaryColor: '#4F46E5',
        accentColor: '#7C3AED',
        neutralColor: '#6B7280',
        fontFamily: 'Inter',
        borderRadius: 'md',
        density: 'balanced',
      },
      tokens: { colors: {}, fontSizes: {}, spacing: {} },
    },
    ui: {
      designMode: 'default',
    },
    data: { models: [], auth: null, storage: null, seedData: [] },
    behavior: { userFlows: [], actions: [], validations: [], uiStates: [] },
    integrations: [],
    auth: null,
    build: {
      outputType: 'nextjs',
      framework: 'nextjs',
      styling: 'tailwind',
      backendMode: 'api_routes',
      qualityBar: 'mvp',
    },
    deployment: {
      subdomain: slug,
      envRequirements: [],
      previewEnabled: true,
      productionEnabled: false,
    },
    readiness: blankReadiness(),
    metadata: { name, slug, summary: '', category: 'saas_dashboard', tags: [] },
    structure: { routes: [], pages: [], navigation: { primary: [] } },
    design: {
      theme: 'light',
      brand: {
        primaryColor: '#4F46E5',
        accentColor: '#7C3AED',
        neutralColor: '#6B7280',
        fontFamily: 'Inter',
        borderRadius: 'md',
        density: 'balanced',
      },
      tokens: { colors: {}, fontSizes: {}, spacing: {} },
    },
    data: { models: [], auth: null, storage: null, seedData: [] },
    behavior: { userFlows: [], actions: [], validations: [], uiStates: [] },
  };
}

function withLegacyAliases(spec: AppSpec): AppSpec {
  return {
    ...spec,
    metadata: spec.meta,
    structure: {
      routes: spec.pages.map((page) => ({
        id: `route_${page.id}`,
        path: `/${page.slug || page.id}`,
        name: page.name,
        pageId: page.id,
        isPublic: !(spec.auth && spec.product.constraints.requiresAuthentication),
        requiresAuth: Boolean(spec.auth && spec.product.constraints.requiresAuthentication),
      })),
      pages: spec.pages,
      navigation: spec.navigation,
    },
    design: spec.ui,
    data: { models: spec.dataModels, auth: spec.auth, storage: null, seedData: [] },
    behavior: { userFlows: spec.workflows, actions: [], validations: [], uiStates: [] },
  };
}

export interface AppSpecPatch {
  meta?: Partial<AppMetadata>;
  product?: Partial<ProductDefinition>;
  navigation?: Partial<AppNavigation>;
  pages?: AppPage[];
  dataModels?: DataModel[];
  workflows?: UserFlow[];
  ui?: Partial<DesignSystemSpec>;
  integrations?: IntegrationSpec[];
  auth?: AuthSpec | null;
}

export function mergeSpec(existingSpec: AppSpec, patch: AppSpecPatch): AppSpec {
  const next: AppSpec = {
    ...existingSpec,
    meta: patch.meta ? { ...existingSpec.meta, ...patch.meta } : existingSpec.meta,
    product: patch.product ? { ...existingSpec.product, ...patch.product } : existingSpec.product,
    navigation: patch.navigation
      ? {
          ...existingSpec.navigation,
          ...patch.navigation,
          primary: patch.navigation.primary ?? existingSpec.navigation.primary,
          secondary: patch.navigation.secondary ?? existingSpec.navigation.secondary,
          footerLinks: patch.navigation.footerLinks ?? existingSpec.navigation.footerLinks,
        }
      : existingSpec.navigation,
    pages: patch.pages ?? existingSpec.pages,
    dataModels: patch.dataModels ?? existingSpec.dataModels,
    workflows: patch.workflows ?? existingSpec.workflows,
    ui: patch.ui
      ? {
          ...existingSpec.ui,
          ...patch.ui,
          brand: patch.ui.brand
            ? { ...existingSpec.ui.brand, ...patch.ui.brand }
            : existingSpec.ui.brand,
          tokens: patch.ui.tokens
            ? {
                colors: { ...existingSpec.ui.tokens.colors, ...patch.ui.tokens.colors },
                fontSizes: { ...existingSpec.ui.tokens.fontSizes, ...patch.ui.tokens.fontSizes },
                spacing: { ...existingSpec.ui.tokens.spacing, ...patch.ui.tokens.spacing },
              }
            : existingSpec.ui.tokens,
        }
      : existingSpec.ui,
    integrations: patch.integrations ?? existingSpec.integrations,
    auth: patch.auth === undefined ? existingSpec.auth : patch.auth,
    updatedAt: new Date().toISOString(),
    version: existingSpec.version + 1,
  };

  const withAliases = withLegacyAliases(next);
  withAliases.readiness = computeReadiness(withAliases);
  return withAliases;
}

export function normalizeAppSpec(raw: AppSpec): AppSpec {
  const fallback = blankAppSpec(raw.projectId ?? '', raw.metadata?.name ?? raw.meta?.name ?? 'Untitled');
  const meta = raw.meta ?? raw.metadata ?? { name: 'Untitled', slug: 'untitled', summary: '', category: 'other', tags: [] };
  const pages = raw.pages ?? raw.structure?.pages ?? [];
  const navigation = raw.navigation ?? raw.structure?.navigation ?? { primary: [] };
  const dataModels = raw.dataModels ?? raw.data?.models ?? [];
  const workflows = raw.workflows ?? raw.behavior?.userFlows ?? [];
  const ui = raw.ui ?? raw.design ?? {
    theme: 'light',
    brand: {
      primaryColor: '#4F46E5',
      accentColor: '#7C3AED',
      neutralColor: '#6B7280',
      fontFamily: 'Inter',
      borderRadius: 'md',
      density: 'balanced',
    },
    tokens: { colors: {}, fontSizes: {}, spacing: {} },
  };
  const auth = raw.auth ?? raw.data?.auth ?? null;

  const normalized: AppSpec = {
    ...raw,
    meta,
    product: raw.product ?? fallback.product,
    navigation,
    pages,
    dataModels,
    workflows,
    ui,
    integrations: raw.integrations ?? [],
    auth,
    build: raw.build ?? fallback.build,
    deployment: raw.deployment ?? fallback.deployment,
  };

  return withLegacyAliases({
    ...normalized,
    readiness: computeReadiness(normalized),
  });
}

/** Derive readiness from current spec state. */
export function computeReadiness(spec: AppSpec | null): ReadinessSpec {
  if (!spec) {
    return {
      score: 0,
      hasPages: false,
      hasNavigation: false,
      hasPrimaryFlow: false,
      hasCoreContent: false,
      hasRequiredDataModel: false,
      hasAuthConfigured: false,
      hasIntegrationConfig: false,
      blockers: ['No AppSpec yet.'],
    };
  }
  const blockers: string[] = [];

  const hasPages = spec.pages.length > 0;
  const hasNavigation = spec.navigation.primary.length > 0;
  const hasPrimaryFlow = Boolean(spec.product.primaryWorkflow?.trim());
  const hasCoreContent = spec.pages.some(p => p.sections.length > 0);
  const hasRequiredDataModel =
    !spec.product.constraints.requiresDatabase ||
    spec.dataModels.length > 0;
  const hasAuthConfigured =
    !spec.product.constraints.requiresAuthentication ||
    spec.auth !== null;
  const hasIntegrationConfig =
    spec.integrations.length === 0 ||
    spec.integrations.every(i => !i.enabled || Object.keys(i.config).length > 0);

  if (!hasPages) blockers.push('No pages defined — add at least one page in Plan or Playground.');
  if (!hasNavigation) blockers.push('No navigation defined — add navigation items.');
  if (!hasPrimaryFlow) blockers.push('Primary workflow is empty — describe the core user flow in Plan.');
  if (!hasCoreContent) blockers.push('No sections on any page — add content in Playground.');
  if (!hasRequiredDataModel) blockers.push('App requires a database but no data models are defined.');
  if (!hasAuthConfigured) blockers.push('App requires authentication but auth config is missing.');

  const scoreRaw = [
    hasPages,
    hasNavigation,
    hasPrimaryFlow,
    hasCoreContent,
    hasRequiredDataModel,
    hasAuthConfigured,
    hasIntegrationConfig,
  ].filter(Boolean).length;
  const score = Math.max(1, Math.round((scoreRaw / 7) * 100));

  return {
    score,
    hasPages,
    hasNavigation,
    hasPrimaryFlow,
    hasCoreContent,
    hasRequiredDataModel,
    hasAuthConfigured,
    hasIntegrationConfig,
    blockers,
  };
}

/** Derive project status from spec + build + deployment. */
export function deriveProjectStatus(
  spec: AppSpec | null,
  latestBuild: BuildRecord | null,
  latestDeployment: DeploymentRecord | null,
): ProjectStatus {
  if (!spec) return 'draft';
  if (latestDeployment?.status === 'live') return 'live';
  if (latestDeployment?.status === 'deploying') return 'deploying';
  if (latestBuild?.status === 'succeeded') return 'built';
  if (latestBuild?.status === 'building' || latestBuild?.status === 'queued') return 'building';
  if (latestBuild?.status === 'failed') return 'build_failed';
  const r = spec.readiness;
  const isReady = r.hasPages && r.hasPrimaryFlow && r.blockers.length === 0;
  if (isReady) return 'ready_to_build';
  const hasAnyContent =
    spec.pages.length > 0 ||
    spec.product.primaryWorkflow ||
    spec.meta.summary;
  if (hasAnyContent) return 'editing';
  return 'planned';
}

/** Firestore paths */
export const SPEC_DOC_PATH = (projectId: string) =>
  `projects/${projectId}/specs/current`;
export const BUILD_DOC_PATH = (projectId: string, buildId: string) =>
  `projects/${projectId}/builds/${buildId}`;
export const BUILDS_COLLECTION = (projectId: string) =>
  `projects/${projectId}/builds`;
export const DEPLOYMENT_DOC_PATH = (projectId: string, deploymentId: string) =>
  `projects/${projectId}/deployments/${deploymentId}`;
export const DEPLOYMENTS_COLLECTION = (projectId: string) =>
  `projects/${projectId}/deployments`;
