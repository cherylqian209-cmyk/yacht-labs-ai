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
  threshold: number;
  thresholdMet: boolean;
  hasPages: boolean;
  hasNavigation: boolean;
  hasPrimaryFlow: boolean;
  hasCoreContent: boolean;
  hasRequiredDataModel: boolean;
  hasAuthConfigured: boolean;
  hasIntegrationConfig: boolean;
  hasDesignSystem: boolean;
  weightedBreakdown: {
    pages: number;
    dataModels: number;
    workflows: number;
    designSystem: number;
    completeness: number;
  };
  blockers: string[];           // human-readable list of what's missing
}

export interface SpecValidationError {
  code:
    | 'duplicate_page_id'
    | 'duplicate_route'
    | 'nav_missing_page'
    | 'component_missing_model'
    | 'no_meaningful_content';
  message: string;
  path: string;
}

export interface SpecValidationResult {
  valid: boolean;
  errors: SpecValidationError[];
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
  metadata: AppMetadata;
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

export type BuildStageStatus =
  | 'queued'
  | 'validating'
  | 'planning'
  | 'generating'
  | 'polishing'
  | 'packaging';

export const ACTIVE_BUILD_STATUSES: BuildStageStatus[] = [
  'queued',
  'validating',
  'planning',
  'generating',
  'polishing',
  'packaging',
];

export interface BuildRecord {
  id: string;
  projectId: string;
  specVersionId: string;       // AppSpec.id at time of build
  status: BuildStageStatus | 'succeeded' | 'failed' | 'cancelled';
  target: BuildTargetSpec;
  steps: BuildStep[];
  logs: BuildLogEntry[];
  artifacts: BuildArtifact[];
  errorSummary?: string;
  previewUrl?: string;
  createdAt: string;
  updatedAt?: string;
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

export interface ProjectSpecVersion {
  id: string;
  projectId: string;
  versionNumber: number;
  spec: AppSpec;
  createdAt: string;
  createdBy: AppSpec['source']['lastModifiedBy'] | 'system';
  sourceVersionId?: string;
}

export interface ProjectCheckpoint {
  id: string;
  projectId: string;
  versionId: string;
  versionNumber: number;
  name: string;
  description: string;
  createdAt: string;
  createdBy: string;
  pinned: boolean;
}

// ---------------------------------------------------------------------------
// Version history — append-only snapshots for undo/restore safety
// ---------------------------------------------------------------------------
export type VersionPatchType = 'patch' | 'restore' | 'undo' | 'preserve_before_restore';

export interface ProjectVersionSource {
  userRequest: string;
  planSummary: string;
  patchType: VersionPatchType;
}

export interface ProjectSnapshotFile {
  path: string;
  contentHash: string;
}

export interface ProjectSnapshotRoute {
  path: string;
  pageId: string;
  name: string;
}

export interface ProjectVersionSnapshot {
  spec: AppSpec;
  files: ProjectSnapshotFile[];
  routeMap: ProjectSnapshotRoute[];
  readiness: ReadinessSpec;
  build: BuildRecord | null;
}

export interface ProjectVersionDiffSummary {
  changedSpecPaths: string[];
  changedFiles: string[];
  addedRoutes: string[];
  removedRoutes: string[];
}

export interface ProjectVersion {
  id: string;
  projectId: string;
  versionNumber: number;
  createdAt: string;
  source: ProjectVersionSource;
  snapshot: ProjectVersionSnapshot;
  diffSummary: ProjectVersionDiffSummary;
}

// ---------------------------------------------------------------------------
// Factories
// ---------------------------------------------------------------------------
export function blankReadiness(): ReadinessSpec {
  return {
    score: 0,
    threshold: 70,
    thresholdMet: false,
    hasPages: false,
    hasNavigation: false,
    hasPrimaryFlow: false,
    hasCoreContent: false,
    hasRequiredDataModel: false,
    hasAuthConfigured: false,
    hasIntegrationConfig: false,
    hasDesignSystem: false,
    weightedBreakdown: {
      pages: 0,
      dataModels: 0,
      workflows: 0,
      designSystem: 0,
      completeness: 0,
    },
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
  };
}

function withLegacyAliases(spec: AppSpec): AppSpec {
  return {
    ...spec,
    metadata: spec.meta,
    structure: spec.structure,
    design: spec.design,
    data: spec.data,
    behavior: spec.behavior,
  };
}

const DEFAULT_DESIGN: DesignSystemSpec = {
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

const slugify = (value: string): string =>
  String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

const toTitleCase = (value: string): string =>
  value
    .replace(/[-_]/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase());

const getComponentModelRefs = (component: AppComponent): string[] => {
  const refs = new Set<string>();
  const props = component.props || {};
  for (const [key, rawValue] of Object.entries(props)) {
    if (typeof rawValue !== 'string') continue;
    const normalizedKey = key.toLowerCase();
    if (!/(model|entity)/.test(normalizedKey)) continue;
    const value = rawValue.trim();
    if (value) refs.add(value);
  }
  return [...refs];
};

/**
 * Normalize AppSpec into a fully-usable shape for Plan/Build.
 * Every update should pass through this before validation/persist.
 */
export function normalizeSpec(spec: AppSpec): AppSpec {
  const normalized = structuredClone(spec) as AppSpec;

  // 1) Ensure pages have id/slug/sections/components
  normalized.structure.pages = normalized.structure.pages.map((page, pageIndex) => {
    const pageSlug = slugify(page.slug || page.name || `page-${pageIndex + 1}`) || `page-${pageIndex + 1}`;
    const pageId = page.id?.trim() || pageSlug;
    const pageName = page.name?.trim() || toTitleCase(pageSlug);

    let sections = Array.isArray(page.sections) ? page.sections : [];
    sections = sections.map((section, sectionIndex) => {
      const sectionId = section.id?.trim() || `${pageId}-section-${sectionIndex + 1}`;
      let components = Array.isArray(section.components) ? section.components : [];
      if (components.length === 0) {
        components = [{
          id: `${sectionId}-content`,
          type: 'text',
          name: `${pageName} content`,
          props: { text: `${pageName} content area` },
        }];
      }
      return {
        ...section,
        id: sectionId,
        name: section.name?.trim() || toTitleCase(section.type || `section ${sectionIndex + 1}`),
        type: section.type || 'custom',
        props: section.props || {},
        components: components.map((component, componentIndex) => ({
          ...component,
          id: component.id?.trim() || `${sectionId}-component-${componentIndex + 1}`,
          name: component.name?.trim() || toTitleCase(component.type || `component ${componentIndex + 1}`),
          type: component.type || 'custom',
          props: component.props || {},
        })),
      };
    });

    // 2) Inject header section if missing
    const hasHeader = sections.some(s => s.type === 'header' || s.type === 'navbar');
    if (!hasHeader) {
      sections = [{
        id: `${pageId}-header`,
        type: 'header',
        name: 'Header',
        props: {},
        components: [{
          id: `${pageId}-header-nav`,
          type: 'navigation',
          name: 'Primary Navigation',
          props: { variant: 'primary' },
        }],
      }, ...sections];
    }

    if (sections.length === 0) {
      sections = [{
        id: `${pageId}-content`,
        type: 'custom',
        name: 'Content',
        props: {},
        components: [{
          id: `${pageId}-content-component`,
          type: 'text',
          name: `${pageName} content`,
          props: { text: `${pageName} content area` },
        }],
      }];
    }

    return {
      ...page,
      id: pageId,
      slug: pageSlug,
      name: pageName,
      purpose: page.purpose?.trim() || `${pageName} page`,
      sections,
    };
  });

  // 3) Enforce minimum 2 pages
  while (normalized.structure.pages.length < 2) {
    const isFirst = normalized.structure.pages.length === 0;
    const slug = isFirst ? 'home' : 'overview';
    const id = slug;
    const name = toTitleCase(slug);
    normalized.structure.pages.push({
      id,
      slug,
      name,
      purpose: isFirst ? 'Primary landing page' : 'Secondary workflow page',
      sections: [
        {
          id: `${id}-header`,
          type: 'header',
          name: 'Header',
          props: {},
          components: [{
            id: `${id}-header-nav`,
            type: 'navigation',
            name: 'Primary Navigation',
            props: { variant: 'primary' },
          }],
        },
        {
          id: `${id}-content`,
          type: 'custom',
          name: 'Content',
          props: {},
          components: [{
            id: `${id}-content-component`,
            type: 'text',
            name: `${name} content`,
            props: { text: `${name} content area` },
          }],
        },
      ],
    });
  }

  // 4) Ensure every page has a route entry
  const existingRoutesByPageId = new Map(
    normalized.structure.routes.map(route => [route.pageId, route]),
  );
  normalized.structure.routes = normalized.structure.pages.map((page, index) => {
    const existing = existingRoutesByPageId.get(page.id);
    const path = existing?.path?.trim()
      || (index === 0 ? '/' : `/${page.slug}`);
    return {
      id: existing?.id?.trim() || `route-${page.id}`,
      path,
      name: existing?.name?.trim() || page.name,
      pageId: page.id,
      isPublic: existing?.isPublic ?? true,
      requiresAuth: existing?.requiresAuth ?? false,
    };
  });

  // 5) Generate navigation if missing
  if (!normalized.structure.navigation?.primary?.length) {
    normalized.structure.navigation = {
      ...(normalized.structure.navigation || { primary: [] }),
      primary: normalized.structure.routes.map(route => ({
        label: route.name || toTitleCase(route.pageId),
        href: route.path,
        requiresAuth: route.requiresAuth,
      })),
    };
  }

  // 6) Create missing data models for referenced components
  const modelNames = new Set(normalized.data.models.map(model => model.name));
  for (const page of normalized.structure.pages) {
    for (const section of page.sections) {
      for (const component of section.components) {
        for (const ref of getComponentModelRefs(component)) {
          if (modelNames.has(ref)) continue;
          const modelId = slugify(ref) || `model-${normalized.data.models.length + 1}`;
          normalized.data.models.push({
            id: modelId,
            name: ref,
            tableName: slugify(ref) || modelId,
            fields: [
              { name: 'id', type: 'uuid', required: true, unique: true },
              { name: 'createdAt', type: 'date', required: true },
            ],
            relations: [],
          });
          modelNames.add(ref);
        }
      }
    }
  }

  // 7) Apply UI defaults
  normalized.design = {
    ...DEFAULT_DESIGN,
    ...normalized.design,
    brand: {
      ...DEFAULT_DESIGN.brand,
      ...(normalized.design?.brand || {}),
    },
    tokens: {
      ...DEFAULT_DESIGN.tokens,
      ...(normalized.design?.tokens || {}),
    },
  };

  return normalized;
}

export function validateSpec(spec: AppSpec): SpecValidationResult {
  const errors: SpecValidationError[] = [];

  const seenPageIds = new Set<string>();
  spec.structure.pages.forEach((page, index) => {
    if (seenPageIds.has(page.id)) {
      errors.push({
        code: 'duplicate_page_id',
        message: `Duplicate page id "${page.id}" found.`,
        path: `structure.pages[${index}].id`,
      });
    }
    seenPageIds.add(page.id);
  });

  const seenRoutes = new Set<string>();
  spec.structure.routes.forEach((route, index) => {
    if (seenRoutes.has(route.path)) {
      errors.push({
        code: 'duplicate_route',
        message: `Duplicate route path "${route.path}" found.`,
        path: `structure.routes[${index}].path`,
      });
    }
    seenRoutes.add(route.path);
  });

  const knownRoutePaths = new Set(spec.structure.routes.map(route => route.path));
  spec.structure.navigation.primary.forEach((item, index) => {
    if (!knownRoutePaths.has(item.href)) {
      errors.push({
        code: 'nav_missing_page',
        message: `Navigation item "${item.label}" points to missing page route "${item.href}".`,
        path: `structure.navigation.primary[${index}].href`,
      });
    }
  });

  const knownModelNames = new Set(spec.data.models.map(model => model.name));
  spec.structure.pages.forEach((page, pageIndex) => {
    page.sections.forEach((section, sectionIndex) => {
      section.components.forEach((component, componentIndex) => {
        for (const modelRef of getComponentModelRefs(component)) {
          if (!knownModelNames.has(modelRef)) {
            errors.push({
              code: 'component_missing_model',
              message: `Component "${component.name}" references missing model "${modelRef}".`,
              path: `structure.pages[${pageIndex}].sections[${sectionIndex}].components[${componentIndex}]`,
            });
          }
        }
      });
    });
  });

  const hasMeaningfulContent =
    Boolean((spec.metadata?.summary ?? spec.meta.summary).trim()) ||
    Boolean(spec.product.primaryWorkflow.trim()) ||
    spec.structure.pages.some((page) =>
      page.sections.some((section) =>
        section.components.some((component) => component.type !== 'navigation'),
      ),
    );
  if (!hasMeaningfulContent) {
    errors.push({
      code: 'no_meaningful_content',
      message: 'App spec has no meaningful content (summary, primary workflow, or functional components).',
      path: 'meta.summary',
    });
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

/** Derive readiness from current spec state. */
export function computeReadiness(spec: AppSpec | null): ReadinessSpec {
  const threshold = 70;

  if (!spec) {
    return {
      score: 0,
      threshold,
      thresholdMet: false,
      hasPages: false,
      hasNavigation: false,
      hasPrimaryFlow: false,
      hasCoreContent: false,
      hasRequiredDataModel: false,
      hasAuthConfigured: false,
      hasIntegrationConfig: false,
      hasDesignSystem: false,
      weightedBreakdown: {
        pages: 0,
        dataModels: 0,
        workflows: 0,
        designSystem: 0,
        completeness: 0,
      },
      blockers: ['No AppSpec yet.'],
    };
  }

  const blockers: string[] = [];

  const hasPages = spec.structure.pages.length > 0;
  const hasNavigation = spec.structure.navigation.primary.length > 0;
  const hasPrimaryFlow = Boolean(spec.product.primaryWorkflow?.trim());
  const hasCoreContent = spec.structure.pages.some((p) => p.sections.length > 0);
  const hasRequiredDataModel =
    !spec.product.constraints.requiresDatabase ||
    spec.data.models.length > 0;
  const hasAuthConfigured =
    !spec.product.constraints.requiresAuthentication ||
    spec.auth !== null;
  const hasIntegrationConfig =
    spec.integrations.length === 0 ||
    spec.integrations.every((i) => !i.enabled || Object.keys(i.config).length > 0);
  const hasDesignSystem = Boolean(spec.design?.brand?.primaryColor && spec.design?.brand?.fontFamily);

  const pagesPoints = hasPages && hasNavigation && hasCoreContent ? 25 : hasPages ? 12.5 : 0;
  const dataModelPoints = hasRequiredDataModel ? 25 : 0;
  const workflowPoints = hasPrimaryFlow && spec.behavior.userFlows.length > 0 ? 20 : hasPrimaryFlow ? 10 : 0;
  const designSystemPoints = hasDesignSystem ? 20 : 0;
  const completenessPoints = hasAuthConfigured && hasIntegrationConfig ? 10 : 0;

  if (!hasPages) blockers.push('No pages defined — add at least one page in Plan or Playground.');
  if (!hasNavigation) blockers.push('No navigation defined — add navigation items.');
  if (!hasPrimaryFlow) blockers.push('Primary workflow is empty — describe the core user flow in Plan.');
  if (!hasCoreContent) blockers.push('No sections on any page — add content in Playground.');
  if (!hasRequiredDataModel) blockers.push('App requires a database but no data models are defined.');
  if (!hasDesignSystem) blockers.push('Design system tokens are incomplete — define brand color and typography.');
  if (!hasAuthConfigured) blockers.push('App requires authentication but auth config is missing.');

  const score = Math.max(0, Math.round(pagesPoints + dataModelPoints + workflowPoints + designSystemPoints + completenessPoints));

  return {
    score,
    threshold,
    thresholdMet: score >= threshold,
    hasPages,
    hasNavigation,
    hasPrimaryFlow,
    hasCoreContent,
    hasRequiredDataModel,
    hasAuthConfigured,
    hasIntegrationConfig,
    hasDesignSystem,
    weightedBreakdown: {
      pages: pagesPoints,
      dataModels: dataModelPoints,
      workflows: workflowPoints,
      designSystem: designSystemPoints,
      completeness: completenessPoints,
    },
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
  if (latestBuild && ACTIVE_BUILD_STATUSES.includes(latestBuild.status as BuildStageStatus)) return 'building';
  if (latestBuild?.status === 'failed') return 'build_failed';
  const r = spec.readiness;
  const isReady = r.thresholdMet;
  if (isReady) return 'ready_to_build';
  const hasAnyContent =
    spec.structure.pages.length > 0 ||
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
export const SPEC_VERSIONS_COLLECTION = (projectId: string) =>
  `projects/${projectId}/specVersions`;
export const SPEC_VERSION_DOC_PATH = (projectId: string, versionId: string) =>
  `${SPEC_VERSIONS_COLLECTION(projectId)}/${versionId}`;
export const CHECKPOINTS_COLLECTION = (projectId: string) =>
  `projects/${projectId}/checkpoints`;
export const CHECKPOINT_DOC_PATH = (projectId: string, checkpointId: string) =>
  `${CHECKPOINTS_COLLECTION(projectId)}/${checkpointId}`;
