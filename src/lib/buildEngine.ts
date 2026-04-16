import { chatWithLlm } from './llm';
import { getPrompt } from './promptRegistry';
import { validateProductSpec, type ProductSpec } from './schemas/product-spec.schema';
import { validateImplementationPlan, type ImplementationPlan as StructuredImplementationPlan } from './schemas/implementation-plan.schema';
import type { BuildValidationEnvelope } from './schemas/build-result.schema';
import { inferMissingSpecFields, type BuildSpec, validateBuildSpec } from './thinkState';
import { selectScaffold, type ScaffoldFamily } from './scaffolds';

export type AppCategory = 'saas' | 'dashboard' | 'marketplace' | 'social' | 'game' | 'landing' | 'tool';

export interface AppSpec {
  appName: string;
  oneSentencePitch: string;
  targetUser: string;
  primaryJobToBeDone: string;
  productSummary: string;
  appType: AppCategory;
  ui: {
    designMode: 'default' | 'stripe' | 'linear' | 'notion';
  };
  primaryUser: string;
  primaryUseCase: string;
  targetUsers: string[];
  requiredFeatures: string[];
  workflows: Array<{ name: string; steps: string[] }>;
  routes: Array<{ path: string; purpose: string }>;
  components: string[];
  actions: string[];
  entities: Array<{ name: string; purpose: string; relationships: string[] }>;
  dataModel: Array<{ entity: string; fields: string[]; relationships?: string[] }>;
  frontendState: string[];
  backendNeeds: string[];
  backendRequirements: string[];
  apiRequirements: Array<{ name: string; method: string; path: string; purpose: string }>;
  integrations: string[];
  uiStates: string[];
  seedDataNeeds: string[];
  monetization: string;
  deploymentAssumptions: string[];
  fallbackBehavior: string[];
  risks: string[];
  assumptions: string[];
  coreUserFlows: Array<{ name: string; steps: string[]; successDefinition: string }>;
  pages: Array<{ route: string; name: string; purpose: string }>;
  optionalFeatures: string[];
  constraints: string[];
  designIntent: string[];
  qualityBar: string[];
  explicitAvoids: string[];
}

type DesignMode = AppSpec['ui']['designMode'];

type DesignProfile = {
  mode: DesignMode;
  density: string;
  spacing: string;
  typographyTreatment: string;
  cardStyle: string;
  tableStyle: string;
  ctaHierarchy: string;
  copyTone: string;
  behaviorIntent: string;
  pageRecipes: {
    landing: string;
    dashboard: string;
    list: string;
    form: string;
    settings: string;
  };
};

const DESIGN_PROFILES: Record<DesignMode, DesignProfile> = {
  default: {
    mode: 'default',
    density: 'Balanced information density with room for scanning and confidence.',
    spacing: '8/12/16/24 rhythm; moderate whitespace between sections.',
    typographyTreatment: 'Neutral modern sans, clear heading scale, strong readability.',
    cardStyle: 'Rounded cards with subtle elevation and defined section boundaries.',
    tableStyle: 'Readable tables with row hover states and practical column spacing.',
    ctaHierarchy: 'One clear primary CTA per section, secondary actions visually softened.',
    copyTone: 'Helpful and direct, product-focused without hype.',
    behaviorIntent: 'Reliable, familiar SaaS baseline with clear workflow affordances.',
    pageRecipes: {
      landing: 'Hero + proof metrics + feature grid + CTA strip; conversion flow should be obvious above the fold.',
      dashboard: 'KPI ribbon + activity/data panel split + recent actions rail with clear state badges.',
      list: 'Filter bar + sortable list/table + contextual quick actions and empty-state guidance.',
      form: 'Single dominant form surface with grouped fields, helper text, and sticky submit area.',
      settings: 'Tabbed or sectioned settings groups with safe defaults, inline validation, and save feedback.',
    },
  },
  stripe: {
    mode: 'stripe',
    density: 'Structured medium density with deliberate breathing room and premium pacing.',
    spacing: 'Generous vertical spacing, disciplined grid alignment, clean gutters.',
    typographyTreatment: 'Crisp display headings with compact body text and polished label language.',
    cardStyle: 'Layered premium surfaces, soft gradients/highlights, precise borders and shadow depth.',
    tableStyle: 'Structured enterprise table composition, strong alignment, restrained chrome.',
    ctaHierarchy: 'Clear premium primary CTA, supporting CTAs understated but always discoverable.',
    copyTone: 'Confident, precise, and professional with concise value framing.',
    behaviorIntent: 'Polished, premium, structured interfaces that feel production-ready.',
    pageRecipes: {
      landing: 'Editorial hero with premium visual anchor, trust band, modular feature narratives, and strong conversion lane.',
      dashboard: 'Executive summary row, segmented analytic surfaces, and orchestrated workflows with obvious progression.',
      list: 'High-clarity command row + structured data grid + detail preview panel for selected rows.',
      form: 'Polished multi-section form with clear progression, assistive copy, and premium completion feedback.',
      settings: 'Enterprise-style settings architecture with grouped controls, integration blocks, and audit-friendly affordances.',
    },
  },
  linear: {
    mode: 'linear',
    density: 'Compact, high-signal density optimized for operators and keyboard-first speed.',
    spacing: 'Tight spacing cadence, compressed section gaps, minimal decorative whitespace.',
    typographyTreatment: 'Sharp compact typography, high contrast labels, minimal ornament.',
    cardStyle: 'Low-chrome panels with crisp edges and strong functional grouping.',
    tableStyle: 'Dense operator tables/lists with fast scan patterns and emphasis on status + ownership.',
    ctaHierarchy: 'Primary action always visible but restrained; quick actions prioritized over large hero CTAs.',
    copyTone: 'Brief, tactical, and action-oriented.',
    behaviorIntent: 'Compact, sharp, operator-focused surfaces optimized for throughput.',
    pageRecipes: {
      landing: 'Lean narrative header + immediate product screenshot/panel + fast path CTA and proof snippets.',
      dashboard: 'Command center layout with compact metrics, queue views, and prioritized action columns.',
      list: 'Issue/queue style list with dense rows, inline status editing, and bulk action affordances.',
      form: 'Fast-entry form with dense field layout, keyboard-first flow, and immediate validation feedback.',
      settings: 'Utility-first settings with compact grouped toggles and rapid-save controls.',
    },
  },
  notion: {
    mode: 'notion',
    density: 'Calm medium-low density with readable blocks and deliberate content rhythm.',
    spacing: 'Soft spacing, generous text breathing room, consistent block stacking.',
    typographyTreatment: 'Editorial hierarchy with readable body text and calm heading rhythm.',
    cardStyle: 'Gentle block-based surfaces with light borders and minimal shadow.',
    tableStyle: 'Document-like tables with subtle separators and content-first emphasis.',
    ctaHierarchy: 'Calm primary actions integrated into flow, with low-pressure secondary actions.',
    copyTone: 'Clear, thoughtful, and editorial without being verbose.',
    behaviorIntent: 'Calm, editorial, block-based product surfaces for focus and clarity.',
    pageRecipes: {
      landing: 'Narrative intro block + benefit sections as editorial blocks + soft conversion callout.',
      dashboard: 'Workspace digest with block sections, recent updates, and calm status overviews.',
      list: 'Collection view with block headers, gentle filters, and readable row rhythm.',
      form: 'Guided block-form experience with contextual notes and low-friction completion.',
      settings: 'Documentation-like settings grouped into readable blocks with explanatory context.',
    },
  },
};

type PageRecipeType = 'landing' | 'dashboard' | 'list' | 'form' | 'settings';

const inferPageRecipeType = (page: { name: string; route: string; purpose: string }): PageRecipeType => {
  const target = `${page.name} ${page.route} ${page.purpose}`.toLowerCase();
  if (/settings|preferences|account|integrations|billing/.test(target)) return 'settings';
  if (/form|create|new|submit|intake|onboard/.test(target)) return 'form';
  if (/list|table|catalog|directory|records|queue|backlog/.test(target)) return 'list';
  if (/dashboard|analytics|overview|reports|kpi|metrics/.test(target)) return 'dashboard';
  return 'landing';
};

const getDesignProfile = (mode: DesignMode | undefined): DesignProfile =>
  DESIGN_PROFILES[mode ?? 'default'] || DESIGN_PROFILES.default;

const buildDesignModeGuidance = (spec: AppSpec): string => {
  const profile = getDesignProfile(spec.ui?.designMode);
  const recipeHints = spec.pages
    .map((page) => {
      const recipeType = inferPageRecipeType(page);
      return `- ${page.name} (${page.route}) → ${recipeType}: ${profile.pageRecipes[recipeType]}`;
    })
    .join('\n');

  return `
Design mode: ${profile.mode}
- Density: ${profile.density}
- Spacing: ${profile.spacing}
- Typography treatment: ${profile.typographyTreatment}
- Card style: ${profile.cardStyle}
- Table style: ${profile.tableStyle}
- CTA hierarchy: ${profile.ctaHierarchy}
- Copy tone: ${profile.copyTone}
- Intent: ${profile.behaviorIntent}

Page recipe map:
${recipeHints || '- No pages defined; default to a balanced working home screen recipe.'}
`;
};

export interface ImplementationPlan {
  appShell: string[];
  routes: Array<{ path: string; page: string; requiresAuth?: boolean }>;
  navigationModel: string[];
  pageBlueprints: Array<{ page: string; route: string; sections: string[]; primaryActions: string[] }>;
  entities: Array<{ name: string; description: string }>;
  dataModel: Array<{ entity: string; fields: string[] }>;
  stateModel: string[];
  backendPlan: string[];
  apiPlan: Array<{ name: string; method: string; path: string; purpose: string }>;
  componentLibraryPlan: string[];
  visualSystem: string[];
  interactionRequirements: string[];
  loadingStates: string[];
  emptyStates: string[];
  errorStates: string[];
  acceptanceCriteria: string[];
  buildConstraints: string[];
  appCategory: AppCategory;
  capabilities: string[];
  pages: string[];
  userFlows: string[];
  edgeCases: string[];
  templateFamily: string;
  qualityDefaults: string[];
  executionSteps: Array<{ step: string; owner: 'design' | 'frontend' | 'backend' | 'database' | 'api'; deliverable: string }>;
  subagents: Array<{ agent: string; mission: string; outputs: string[] }>;
  stackRecommendation: string[];
}

export interface ParsedFile {
  name: string;
  content: string;
}

export interface BuildValidationIssue {
  code:
    | 'missing_index_html'
    | 'missing_runtime_logic'
    | 'dead_button'
    | 'dead_form'
    | 'unstyled_ui'
    | 'missing_app_shell'
    | 'missing_interaction_states'
    | 'placeholder_content'
    | 'unresolved_loading_state'
    | 'missing_route_destination'
    | 'unbound_navigation'
    | 'missing_data_backing'
    | 'missing_seed_data'
    | 'missing_routes'
    | 'dead_cta'
    | 'broken_primary_workflow'
    | 'missing_text_input_surface'
    | 'missing_output_feedback_surface'
    | 'artifact_contract_violation'
    | 'low_content_density'
    | 'leaked_builder_notes'
    | 'shallow_fullstack'
    | 'deploy_blocker'
    | 'direct_storage_access'
    | 'unsafe_location_navigation'
    | 'unsafe_anchor_navigation'
    | 'unguarded_runtime_boot'
    | 'stage_validation_failed';
  severity: 'error' | 'warning';
  message: string;
}

export interface BuildPipelineResult {
  spec: AppSpec;
  plan: ImplementationPlan;
  files: ParsedFile[];
  rawOutput: string;
  validation: {
    passed: boolean;
    issues: BuildValidationIssue[];
    attemptedRepair: boolean;
    stageErrors?: Array<{ stage: 'product-spec' | 'architect' | 'builder'; errors: string[] }>;
    stageRetries?: Record<'product-spec' | 'architect' | 'builder', number>;
    buildChecks?: BuildValidationEnvelope;
    qualityLoop?: {
      iterations: number;
      maxIterations: number;
      history: BuildQualityIteration[];
      finalAverage: number;
    };
  };
}

export interface BuildPipelineStageEvent {
  stage:
    | 'spec_loaded'
    | 'validation_started'
    | 'validation_completed'
    | 'plan_generation_started'
    | 'plan_generation_completed'
    | 'code_generation_started'
    | 'code_generation_completed'
    | 'ui_polish_started'
    | 'ui_polish_completed'
    | 'packaging_started'
    | 'packaging_completed'
    | 'success'
    | 'failure'
    | 'timeout';
  message: string;
  durationMs?: number;
  error?: string;
}

export interface RunBuildPipelineOptions {
  timeoutsMs?: Partial<{
    validation: number;
    planning: number;
    generating: number;
    polishing: number;
    packaging: number;
  }>;
  onStageEvent?: (event: BuildPipelineStageEvent) => void;
}

export interface BuildQualityScores {
  uiQuality: number;
  usability: number;
  completeness: number;
  visualHierarchy: number;
  productionReadiness: number;
}

export interface BuildQualityIteration {
  iteration: number;
  average: number;
  scores: BuildQualityScores;
  issues: string[];
  improvements: string[];
}

interface ArtifactContractParseResult {
  files: ParsedFile[];
  error?: string;
}

interface ArtifactRecoveryResult {
  files: ParsedFile[];
  error?: string;
  source: 'strict_json' | 'tagged_artifact' | 'standalone_html' | 'none';
  rawFormat: 'json' | 'tagged' | 'html' | 'markdown_fenced' | 'unknown' | 'empty';
  strategy: 'strict_json' | 'build_artifact_markers' | 'file_blocks' | 'standalone_html' | 'none';
}

const BUILD_ARTIFACT_START = 'BUILD_ARTIFACT_START';
const BUILD_ARTIFACT_END = 'BUILD_ARTIFACT_END';
const BUILD_ARTIFACT_ERROR = 'BUILD_ARTIFACT_ERROR';

export const normalizeGeneratedHtml = (content: string): string => {
  let normalized = content.trim().replace(/^\uFEFF/, '');
  normalized = normalized.replace(/^@+\s*doctype\b/i, '<!doctype');
  normalized = normalized.replace(/^doctype\b/i, '<!doctype');
  normalized = normalized.replace(/@--([\s\S]*?)--/g, '<!--$1-->');
  return normalized;
};

const isBudgetTrackerPrompt = (prompt: string): boolean => {
  const p = prompt.toLowerCase();
  return /(budget|expense|income|transaction)/.test(p) && /(tracker|balance|finance|spending)/.test(p);
};

const shouldRequireFullStack = (prompt: string): boolean =>
  /(saas|dashboard|marketplace|community|social|platform|portal|admin|crm|internal tool|multi-?screen|full-?stack)/i.test(prompt);

const UI_QUALITY_CODES: BuildValidationIssue['code'][] = [
  'unstyled_ui',
  'missing_app_shell',
  'missing_interaction_states',
  'placeholder_content',
  'unresolved_loading_state',
  'low_content_density',
  'leaked_builder_notes',
  'missing_text_input_surface',
  'missing_output_feedback_surface'
];

const SCORE_PENALTIES: Record<BuildValidationIssue['code'], Partial<Record<keyof BuildQualityScores, number>>> = {
  missing_index_html: { productionReadiness: 6, completeness: 6, usability: 4 },
  missing_runtime_logic: { usability: 4, completeness: 2, productionReadiness: 3 },
  dead_button: { usability: 2, completeness: 1, productionReadiness: 1.5 },
  dead_form: { usability: 2, completeness: 1.5, productionReadiness: 1.5 },
  unstyled_ui: { uiQuality: 3, visualHierarchy: 2.5, productionReadiness: 1.5 },
  missing_app_shell: { uiQuality: 2, visualHierarchy: 2.5, usability: 1 },
  missing_interaction_states: { uiQuality: 1.5, usability: 1.5, productionReadiness: 1 },
  placeholder_content: { completeness: 2, productionReadiness: 1.5 },
  unresolved_loading_state: { usability: 1.5, completeness: 1.5, productionReadiness: 2 },
  missing_route_destination: { usability: 2, completeness: 1.5, productionReadiness: 1.5 },
  unbound_navigation: { usability: 2.5, completeness: 1.5, productionReadiness: 1.5 },
  missing_data_backing: { completeness: 2, productionReadiness: 1.5 },
  missing_seed_data: { completeness: 1.5, productionReadiness: 1 },
  missing_routes: { usability: 2, visualHierarchy: 1, completeness: 1 },
  dead_cta: { visualHierarchy: 1.5, usability: 1.5, completeness: 1 },
  broken_primary_workflow: { usability: 2.5, completeness: 2.5, productionReadiness: 2 },
  missing_text_input_surface: { completeness: 1.5, usability: 1.5 },
  missing_output_feedback_surface: { completeness: 1.5, usability: 1.5 },
  artifact_contract_violation: { productionReadiness: 5, completeness: 4 },
  low_content_density: { completeness: 2.5, uiQuality: 1.5, visualHierarchy: 1.5 },
  leaked_builder_notes: { uiQuality: 1.5, productionReadiness: 2 },
  shallow_fullstack: { completeness: 2.5, productionReadiness: 2.5 },
  deploy_blocker: { productionReadiness: 7, completeness: 4 },
  direct_storage_access: { productionReadiness: 4, usability: 1 },
  unsafe_location_navigation: { productionReadiness: 4, usability: 1 },
  unsafe_anchor_navigation: { productionReadiness: 3, usability: 1.5 },
  unguarded_runtime_boot: { productionReadiness: 2.5, usability: 1 },
  stage_validation_failed: { productionReadiness: 5, completeness: 4 }
};

const clampScore = (score: number) => Math.max(0, Math.min(10, Number(score.toFixed(1))));

const mapIssuesToImprovements = (issues: BuildValidationIssue[]): string[] => {
  const improvements = new Set<string>();
  const codes = new Set(issues.map((issue) => issue.code));

  if (codes.has('low_content_density') || codes.has('placeholder_content') || codes.has('missing_seed_data')) {
    improvements.add('Fix empty or low-content pages with realistic modules and mock datasets.');
  }
  if (codes.has('unstyled_ui') || codes.has('missing_app_shell') || codes.has('missing_interaction_states')) {
    improvements.add('Enforce spacing, layout rhythm, and component-state consistency across all pages.');
  }
  if (codes.has('dead_cta') || codes.has('missing_output_feedback_surface')) {
    improvements.add('Strengthen CTA hierarchy and ensure each primary action has visible feedback states.');
  }
  if (codes.has('missing_routes') || codes.has('missing_route_destination') || codes.has('unbound_navigation')) {
    improvements.add('Clarify navigation structure so each route resolves to a clear destination.');
  }
  if (codes.has('dead_button') || codes.has('dead_form') || codes.has('broken_primary_workflow')) {
    improvements.add('Ensure all core flows are fully usable with success/error handling.');
  }

  if (improvements.size === 0) {
    improvements.add('Increase visual hierarchy clarity and production polish without changing app scope.');
  }

  return [...improvements];
};

const buildQualityIteration = (iteration: number, issues: BuildValidationIssue[]): BuildQualityIteration => {
  const scores: BuildQualityScores = {
    uiQuality: 10,
    usability: 10,
    completeness: 10,
    visualHierarchy: 10,
    productionReadiness: 10
  };

  for (const issue of issues) {
    const penalties = SCORE_PENALTIES[issue.code] || {};
    const multiplier = issue.severity === 'error' ? 1.35 : 1;
    for (const key of Object.keys(scores) as Array<keyof BuildQualityScores>) {
      const penalty = penalties[key] ?? 0;
      scores[key] = clampScore(scores[key] - penalty * multiplier);
    }
  }

  const average = clampScore((scores.uiQuality + scores.usability + scores.completeness + scores.visualHierarchy + scores.productionReadiness) / 5);

  return {
    iteration,
    average,
    scores,
    issues: issues.map((issue) => `[${issue.severity}] ${issue.code}: ${issue.message}`),
    improvements: mapIssuesToImprovements(issues)
  };
};

const PREMIUM_BASELINE_STYLES = `
<style id="yacht-premium-baseline">
  :root {
    --yl-bg: #f4f5f8;
    --yl-surface: #ffffff;
    --yl-surface-muted: #f8fafc;
    --yl-text: #111827;
    --yl-muted: #6b7280;
    --yl-border: #e5e7eb;
    --yl-primary: #4f46e5;
    --yl-primary-strong: #4338ca;
    --yl-primary-soft: #eef2ff;
    --yl-danger: #dc2626;
    --yl-radius: 16px;
    --yl-shadow: 0 16px 40px rgba(17, 24, 39, 0.08);
  }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    font-family: "Inter", "Geist", "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
    background: radial-gradient(1200px 600px at 8% -10%, #ede9fe 0%, transparent 45%), var(--yl-bg);
    color: var(--yl-text);
    line-height: 1.65;
  }
  .yl-shell-header {
    position: sticky;
    top: 0;
    z-index: 20;
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 16px 24px;
    border-bottom: 1px solid var(--yl-border);
    background: rgba(255,255,255,0.84);
    backdrop-filter: blur(10px);
  }
  .yl-shell-main {
    max-width: 1160px;
    margin: 0 auto;
    padding: 32px 24px 56px;
  }
  .yl-surface {
    background: var(--yl-surface);
    border: 1px solid var(--yl-border);
    border-radius: var(--yl-radius);
    box-shadow: var(--yl-shadow);
    padding: 24px;
  }
  h1, h2, h3 {
    letter-spacing: -0.02em;
    color: #0b1020;
    margin: 0 0 12px;
    line-height: 1.2;
  }
  h1 { font-size: clamp(2rem, 4vw, 3.6rem); font-weight: 700; }
  h2 { font-size: clamp(1.4rem, 2.2vw, 2rem); font-weight: 650; }
  h3 { font-size: 1.125rem; font-weight: 600; }
  p { margin: 0 0 12px; color: #374151; }
  .yl-label {
    font-size: 12px;
    letter-spacing: .08em;
    text-transform: uppercase;
    color: var(--yl-muted);
    font-weight: 600;
  }
  button, [type="button"], [type="submit"], [type="reset"] {
    border: 1px solid transparent;
    border-radius: 12px;
    background: var(--yl-primary);
    color: #fff;
    font-weight: 600;
    padding: 10px 16px;
    transition: all .2s ease;
    cursor: pointer;
    box-shadow: 0 8px 20px rgba(79, 70, 229, .22);
  }
  button:hover, [type="button"]:hover, [type="submit"]:hover, [type="reset"]:hover { background: var(--yl-primary-strong); transform: translateY(-1px); }
  button:active, [type="button"]:active, [type="submit"]:active, [type="reset"]:active { transform: translateY(0); }
  button:focus-visible, [type="button"]:focus-visible, [type="submit"]:focus-visible, [type="reset"]:focus-visible {
    outline: 2px solid #a5b4fc;
    outline-offset: 2px;
  }
  button:disabled, [type="button"]:disabled, [type="submit"]:disabled, [type="reset"]:disabled { opacity: .45; cursor: not-allowed; }
  input, select, textarea {
    border: 1px solid var(--yl-border);
    border-radius: 12px;
    background: var(--yl-surface-muted);
    color: var(--yl-text);
    padding: 10px 12px;
  }
  input:focus-visible, select:focus-visible, textarea:focus-visible {
    outline: 2px solid #c7d2fe;
    border-color: #818cf8;
  }
  a { color: #4338ca; text-decoration: none; }
  a:hover { text-decoration: underline; }
  .yl-muted { color: var(--yl-muted); }
  .yl-grid { display: grid; gap: 16px; }
  @media (max-width: 768px) {
    .yl-shell-main { padding: 16px; }
    .yl-shell-header { padding: 12px 16px; }
    .yl-surface { padding: 18px; }
  }
</style>
`;

const SAFE_BOOTSTRAP_MARKER = 'yacht-safe-bootstrap';
const SAFE_BOOTSTRAP_SCRIPT = `
<script id="${SAFE_BOOTSTRAP_MARKER}">
(() => {
  window.addEventListener('error', () => {});
  window.addEventListener('unhandledrejection', () => {});
  const root = document.getElementById('app') || document.body;
  const fallback = (message) => {
    try {
      const existing = document.getElementById('yl-runtime-fallback');
      if (existing) existing.remove();
      const panel = document.createElement('section');
      panel.id = 'yl-runtime-fallback';
      panel.className = 'yl-surface';
      panel.style.margin = '16px';
      panel.innerHTML = '<h2 style="margin:0 0 8px;">Safe Render Active</h2><p class="yl-muted" style="margin:0;">' + message + '</p>';
      root.prepend(panel);
    } catch (err) {
      console.error('Fallback UI failed', err);
    }
  };

  const normalizeRoute = (candidate) => {
    if (!candidate) return '/';
    const raw = String(candidate).trim();
    if (!raw || raw === '/index.html' || raw.endsWith('/index.html')) return '/';
    if (raw.includes('.html') && !raw.startsWith('#/')) return '/';
    if (raw.startsWith('#/')) return normalizeRoute(raw.slice(1));
    if (!raw.startsWith('/')) return '/' + raw.replace(/^\\/+/, '');
    return raw;
  };

  const pages = Array.from(root.querySelectorAll('[data-page]'));
  const knownRoutes = new Set(pages.map((el) => normalizeRoute(el.getAttribute('data-page') || '/')));

  const renderRoute = (route) => {
    const safeRoute = knownRoutes.has(route) ? route : '/';
    if (!pages.length) return safeRoute;
    pages.forEach((page) => {
      const pageRoute = normalizeRoute(page.getAttribute('data-page') || '/');
      page.style.display = pageRoute === safeRoute ? '' : 'none';
    });
    return safeRoute;
  };

  const currentRoute = () => {
    if (window.location.hash.startsWith('#/')) return normalizeRoute(window.location.hash.slice(1));
    return normalizeRoute(window.location.pathname || '/');
  };

  window.__ylSafeNavigate = (route) => {
    try {
      const next = renderRoute(normalizeRoute(route));
      if (window.location.hash !== '#' + next) {
        history.pushState({ route: next }, '', '#' + next);
      }
      return next;
    } catch (err) {
      console.error('Navigation recovery triggered', err);
      fallback('Navigation recovered. Showing default route.');
      return '/';
    }
  };

  document.addEventListener('click', (event) => {
    const target = event.target instanceof Element ? event.target.closest('a[data-route],a[href^="/"]') : null;
    if (!target || target.getAttribute('target') === '_blank') return;
    const route = target.getAttribute('data-route') || target.getAttribute('href');
    if (!route) return;
    event.preventDefault();
    window.__ylSafeNavigate(route);
  });

  const sync = () => {
    try {
      renderRoute(currentRoute());
    } catch (err) {
      console.error('Initial route sync failed', err);
      fallback('Initial route fallback rendered safely.');
    }
  };

  window.addEventListener('popstate', sync);
  window.addEventListener('hashchange', sync);
  sync();
})();
</script>
`;

const TEMPLATE_GUIDANCE: Record<AppCategory, string> = {
  saas: 'SaaS product with onboarding, pricing CTA, account settings, and value-first dashboard.',
  dashboard: 'Internal tool/dashboard with filters, sortable table, KPI cards, meaningful states, and clear workflows.',
  marketplace: 'Marketplace with browse/search/listing detail/create listing flow and trust indicators.',
  social: 'Social/community app with feed, profile, interaction actions, moderation/admin affordances.',
  game: 'Interactive game with loop, progression, score, and restart flow.',
  landing: 'Landing page that expands into a functional product with lead capture and interactive demo section.',
  tool: 'Interactive utility app with focused workflow, stateful UI, and export/share actions.'
};

const BASELINE_QUALITY_DEFAULTS = [
  'Responsive layout with mobile-first breakpoints',
  'Meaningful loading, empty, success, and error states',
  'Consistent typography, spacing, and visual hierarchy',
  'Every primary CTA and form has real behavior or explicit disabled reason',
  'No fake backend promises; clearly labeled simulated integrations when needed'
];

const DESIGN_SYSTEM_REQUIREMENTS = [
  'Define and use explicit design tokens in CSS variables for spacing, typography, layout width, and radius.',
  'Map token usage consistently (8px spacing rhythm, semantic type scale, shared container widths, consistent radii).',
  'Use a modern 2025 SaaS/editorial hybrid aesthetic (Linear/Vercel/Notion/Stripe quality bar).',
  'Use Tailwind CSS classes (CDN acceptable for single-file builds) and an intentional, restrained color system.',
  'Use Inter or Geist for primary typography with explicit hero/title/body/label hierarchy.',
  'Use an app shell: top nav + PageContainer + PageHeader, or sidebar + top bar for dashboard style apps.',
  'Use section-based layout architecture. Group related modules into clear sections; avoid random card stacking.',
  'Each page should render 3-4 meaningful sections max with clear purpose and hierarchy.',
  'Follow consistent radius, border, shadow, and spacing rhythm based on 8px increments with generous section padding.',
  'Define hover, focus-visible, active, disabled, and loading states for controls.',
  'Style forms, cards, tables, badges, tabs, and alerts as cohesive components with depth and clear hierarchy.',
  'Use consistent vertical rhythm between sections (Tailwind: space-y-6 or equivalent tokenized spacing).',
  'Select a page archetype per route (dashboard, list, landing, form, settings) and compose layout from that archetype.',
  'Avoid default-browser visuals and generic template aesthetics.'
];

const CONTENT_REALISM_REQUIREMENTS = [
  'Never ship hollow placeholder shells (hero-only cards, empty dashboards, decorative rectangles).',
  'First render must feel like a real product with structured, visible content above the fold.',
  'Use realistic seed data matching app type (names, owners, dates, statuses, priorities, tags, progress, metadata).',
  'Render real modules (metrics, tables, activity, cards, charts/progress, filters/search, quick actions), not blank containers.',
  'Replace placeholder labels with meaningful product copy and realistic field names.',
  'Never render implementation notes, changelogs, markdown, or builder commentary inside the live UI.',
  'If backend data is unavailable, provide rich local seed data with loading/empty/populated/error states.',
  'For list-based products, render at least 8 meaningful default items on first load.',
  'Ensure first viewport contains 3-4 distinct functional sections with strong hierarchy and minimal dead space.',
  'Project-management defaults should include metrics, 6-8+ projects/tasks, assignees, deadlines, progress, activity, and quick actions.'
];

const extractJsonBlock = (text: string): string | null => {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced?.[1]) return fenced[1].trim();
  const firstBrace = text.indexOf('{');
  const lastBrace = text.lastIndexOf('}');
  if (firstBrace >= 0 && lastBrace > firstBrace) return text.slice(firstBrace, lastBrace + 1);
  return null;
};

export const inferAppCategory = (prompt: string): AppCategory => {
  const p = prompt.toLowerCase();
  if (/game|leaderboard|score|player|arcade/.test(p)) return 'game';
  if (/marketplace|listing|buyer|seller|inventory/.test(p)) return 'marketplace';
  if (/community|social|feed|follow|group|chat/.test(p)) return 'social';
  if (/dashboard|analytics|kpi|admin|internal/.test(p)) return 'dashboard';
  if (/saas|subscription|workspace|crm|billing/.test(p)) return 'saas';
  if (/landing page|waitlist|marketing/.test(p)) return 'landing';
  return 'tool';
};

const mapLegacyCategoryToBuildSpec = (category: AppCategory): BuildSpec['appCategory'] => {
  if (category === 'marketplace') return 'marketplace';
  if (category === 'landing') return 'landing_plus_demo';
  if (category === 'dashboard') return 'internal_tool';
  if (category === 'saas') return 'saas_dashboard';
  if (category === 'social') return 'community';
  if (category === 'game') return 'game';
  return 'internal_tool';
};

export const selectScaffoldFamily = (prompt: string): ScaffoldFamily => {
  const lowerPrompt = prompt.toLowerCase();
  if (/\bcrm\b|pipeline|deals|opportunit/.test(lowerPrompt)) return 'crm_pipeline';
  if (/\bai\b|prompt|assistant|copilot/.test(lowerPrompt)) return 'ai_workspace';
  if (/marketplace|listing|seller|buyer/.test(lowerPrompt)) return 'marketplace';
  if (/landing|waitlist|demo/.test(lowerPrompt)) return 'landing_plus_demo';
  const inferred = inferMissingSpecFields({
    summary: prompt,
    appCategory: mapLegacyCategoryToBuildSpec(inferAppCategory(prompt)),
  });
  return selectScaffold(inferred).family;
};

const fallbackSpec = (prompt: string, category: AppCategory): AppSpec => ({
  appName: 'Yacht Labs Generated App',
  oneSentencePitch: prompt.slice(0, 140),
  targetUser: 'Primary end user described in the prompt',
  primaryJobToBeDone: 'Complete the core workflow with clear stateful feedback',
  productSummary: prompt.slice(0, 280),
  appType: category,
  ui: {
    designMode: 'default',
  },
  primaryUser: 'Primary end user described in the prompt',
  primaryUseCase: 'Complete core task quickly with clear feedback',
  targetUsers: ['End users described in the prompt'],
  requiredFeatures: ['Core workflow', 'Primary CTA flow', 'Data listing and detail interactions'],
  workflows: [
    { name: 'Primary workflow', steps: ['Open app', 'Provide required input', 'Submit action', 'Review output state'] }
  ],
  routes: [
    { path: '/', purpose: 'Primary app experience' },
    { path: '/settings', purpose: 'Preferences and account controls' }
  ],
  components: ['Top navigation', 'Primary content panel', 'Form controls', 'State feedback banners', 'Empty states'],
  actions: ['Create item', 'Update item', 'Filter content', 'Persist state locally'],
  entities: [{ name: category === 'marketplace' ? 'Listing' : 'Record', purpose: 'Primary user-managed object', relationships: ['Belongs to user/account'] }],
  dataModel: [{ entity: category === 'marketplace' ? 'Listing' : 'Record', fields: ['id', 'title', 'status', 'createdAt'], relationships: ['userId -> User.id'] }],
  frontendState: ['Active route', 'Form values', 'Loading and error flags', 'Current filters'],
  backendNeeds: ['Optional auth', 'Optional persistence API'],
  backendRequirements: ['CRUD persistence for primary entity', 'Validation and auth checks where relevant'],
  apiRequirements: [
    { name: 'List records', method: 'GET', path: '/api/records', purpose: 'Fetch records for list views' },
    { name: 'Create record', method: 'POST', path: '/api/records', purpose: 'Create a new record from form submission' }
  ],
  integrations: [],
  uiStates: ['loading', 'empty', 'error', 'success', 'validation error'],
  seedDataNeeds: ['3-5 realistic sample records for first-run preview'],
  monetization: 'Free preview with upgrade CTA if applicable',
  deploymentAssumptions: ['Runs as a static web app in modern browsers'],
  fallbackBehavior: ['If backend is unavailable, simulate with safe storage wrappers and disclose limitations in UI'],
  risks: ['Prompt ambiguity can create over-scoped requirements'],
  assumptions: ['Single-tenant preview mode unless multi-tenant requirement is explicit'],
  coreUserFlows: [
    { name: 'Primary workflow', steps: ['Open app', 'Provide required input', 'Submit action', 'Review output state'], successDefinition: 'User completes a full action loop with state changes and visible result.' }
  ],
  pages: [
    { route: '/', name: 'Home', purpose: 'Primary working screen' },
    { route: '/settings', name: 'Settings', purpose: 'Configuration and preferences' }
  ],
  optionalFeatures: ['Search and sorting enhancements', 'Role-based controls if required'],
  constraints: ['Keep scope buildable in a single generated app', 'No fake backend behavior'],
  designIntent: ['Product workspace feel', 'Clear hierarchy and dense but readable information'],
  qualityBar: ['No dead controls', 'Reusable components', 'Loading/empty/error states'],
  explicitAvoids: ['Investor decks', 'Marketing launch pages', 'Fake or dead UI controls']
});

const fallbackPlan = (category: AppCategory): ImplementationPlan => ({
  appShell: ['Topbar', 'Sidebar navigation', 'Main content region'],
  routes: [
    { path: '/', page: 'Home' },
    { path: '/settings', page: 'Settings' }
  ],
  navigationModel: ['Persistent global navigation with route-aware active state'],
  pageBlueprints: [
    { page: 'Home', route: '/', sections: ['Overview', 'Primary workflow', 'Data view'], primaryActions: ['Create', 'Update', 'Filter'] },
    { page: 'Settings', route: '/settings', sections: ['Preferences', 'Integrations'], primaryActions: ['Save settings'] }
  ],
  entities: [{ name: 'Record', description: 'Primary item users create and manage.' }],
  dataModel: [{ entity: 'Record', fields: ['id', 'title', 'status', 'createdAt'] }],
  stateModel: ['Route state', 'Form state', 'Mutation/loading/error status'],
  backendPlan: ['Start frontend-first with mock persistence', 'Use API handlers when plan requires shared data'],
  apiPlan: [{ name: 'List records', method: 'GET', path: '/api/records', purpose: 'Fetch records' }],
  componentLibraryPlan: ['App shell components', 'Forms', 'Tables/lists', 'Status chips'],
  visualSystem: ['Dark product workspace', 'Layered surfaces', 'Subtle borders'],
  interactionRequirements: ['All buttons wired', 'Tabs/filters update state', 'Forms validate inputs'],
  loadingStates: ['Initial data load skeleton', 'Action pending state'],
  emptyStates: ['No records created', 'No filtered results'],
  errorStates: ['API unavailable', 'Validation error'],
  acceptanceCriteria: ['At least one end-to-end workflow works on first render', 'No dead interactive controls'],
  buildConstraints: ['Maintainable file structure', 'No single giant component'],
  appCategory: category,
  capabilities: ['Interactive UI controls', 'Data/state updates', 'Preview-ready HTML output'],
  pages: ['Home', 'Settings'],
  userFlows: ['User completes primary task in under 3 interactions'],
  edgeCases: ['Empty data', 'Validation errors', 'Unavailable backend'],
  templateFamily: TEMPLATE_GUIDANCE[category],
  qualityDefaults: [...BASELINE_QUALITY_DEFAULTS, ...DESIGN_SYSTEM_REQUIREMENTS],
  executionSteps: [
    { step: 'Finalize information architecture and UI states', owner: 'design', deliverable: 'Page-level wireframe + component map' },
    { step: 'Implement shell, routes, and interactive components', owner: 'frontend', deliverable: 'Functional responsive UI with state handling' },
    { step: 'Define schema + persistence strategy', owner: 'database', deliverable: 'Entity schema and migration notes' },
    { step: 'Implement service logic and validation', owner: 'backend', deliverable: 'Backend endpoints or local fallback service' },
    { step: 'Document and validate API contracts', owner: 'api', deliverable: 'Endpoint contract with request/response examples' }
  ],
  subagents: [
    { agent: 'Synthesis Agent', mission: 'Finalize implementation blueprint and constraints', outputs: ['App concept', 'Workflow map', 'Risk log'] },
    { agent: 'UX/UI Design Agent', mission: 'Define visual system and interaction hierarchy', outputs: ['Design direction', 'Component standards'] },
    { agent: 'Frontend Agent', mission: 'Implement screens and stateful UI', outputs: ['Responsive views', 'State/error/loading handling'] },
    { agent: 'Backend Agent', mission: 'Implement business logic modules', outputs: ['Services', 'Validation', 'State transitions'] },
    { agent: 'Database Agent', mission: 'Define schema and constraints', outputs: ['Entity schema', 'Relationships', 'Defaults'] },
    { agent: 'API Agent', mission: 'Implement typed endpoints', outputs: ['Route handlers', 'Request/response contracts'] },
    { agent: 'Seed Data Agent', mission: 'Provide realistic initial dataset', outputs: ['Seed records', 'Edge-case fixtures'] },
    { agent: 'QA and Repair Agent', mission: 'Run integration checks and repair defects', outputs: ['Issue report', 'Applied fixes'] }
  ],
  stackRecommendation: ['TypeScript web frontend', 'Node-compatible API handlers', 'SQL-style relational schema + seed data']
});

const sanitizeTitle = (value: string): string => {
  const compact = (value || '').replace(/\s+/g, ' ').trim();
  if (!compact) return 'Yacht Labs App';
  return compact.slice(0, 64);
};

const buildGuaranteedWorkspaceTemplate = (title: string, originalPrompt: string): ParsedFile[] => {
  const safeTitle = sanitizeTitle(title);
  const promptPreview = (originalPrompt || '').trim().slice(0, 180) || 'Generated workspace';
  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeTitle}</title>
  <style>
    :root { --bg:#f4f6fb; --surface:#fff; --text:#0f172a; --muted:#64748b; --primary:#4f46e5; --border:#e2e8f0; }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: Inter, system-ui, -apple-system, Segoe UI, sans-serif; background: radial-gradient(900px 420px at 8% -10%, #e0e7ff 0%, transparent 50%), var(--bg); color: var(--text); }
    .shell { max-width: 1100px; margin: 0 auto; padding: 24px; display: grid; gap: 16px; }
    .card { background: var(--surface); border: 1px solid var(--border); border-radius: 16px; box-shadow: 0 12px 30px rgba(15,23,42,.06); padding: 18px; }
    .grid { display:grid; grid-template-columns: 1.2fr .8fr; gap: 16px; }
    .row { display:flex; gap: 10px; flex-wrap: wrap; }
    input, select, textarea, button { font: inherit; border-radius: 10px; }
    input, select, textarea { border: 1px solid var(--border); background: #f8fafc; padding: 10px 12px; width: 100%; }
    button { border: 0; background: var(--primary); color: #fff; padding: 10px 14px; font-weight: 600; cursor: pointer; }
    button.secondary { background: #e2e8f0; color: #334155; }
    .muted { color: var(--muted); font-size: .92rem; }
    .items { margin: 0; padding: 0; list-style: none; display: grid; gap: 8px; }
    .item { border: 1px solid var(--border); border-radius: 12px; padding: 10px 12px; display:flex; justify-content: space-between; gap: 10px; align-items: center; }
    .pill { padding: 3px 8px; border-radius: 999px; font-size: .75rem; background: #e0e7ff; color: #3730a3; font-weight: 700; }
    .empty { border: 1px dashed var(--border); border-radius: 12px; padding: 14px; color: var(--muted); text-align: center; }
    @media (max-width: 900px){ .grid { grid-template-columns: 1fr; } }
  </style>
</head>
<body>
  <main class="shell">
    <section class="card">
      <h1>${safeTitle}</h1>
      <p class="muted">Interactive fallback build generated to guarantee Ship rendering.</p>
      <p class="muted"><strong>Prompt context:</strong> ${promptPreview}</p>
    </section>
    <section class="grid">
      <article class="card">
        <h2>Intake</h2>
        <form id="itemForm">
          <div class="row">
            <input id="itemTitle" placeholder="Enter a task, feature, or request" required />
          </div>
          <div class="row">
            <select id="itemPriority">
              <option value="High">High priority</option>
              <option value="Medium" selected>Medium priority</option>
              <option value="Low">Low priority</option>
            </select>
            <button type="submit">Add to workspace</button>
          </div>
        </form>
        <p class="muted" id="status">Ready. Add an item to begin.</p>
      </article>
      <aside class="card">
        <h2>Summary</h2>
        <p><strong id="totalCount">0</strong> total items</p>
        <p><strong id="highCount">0</strong> high-priority</p>
        <div class="row">
          <button id="filterAll" class="secondary" type="button">All</button>
          <button id="filterHigh" class="secondary" type="button">High</button>
          <button id="clearAll" class="secondary" type="button">Clear</button>
        </div>
      </aside>
    </section>
    <section class="card">
      <h2>Output</h2>
      <ul id="itemList" class="items"></ul>
      <div id="emptyState" class="empty">No items yet. Use the intake form to create your first entry.</div>
    </section>
  </main>
  <script>
    const state = { items: [], filter: 'all' };
    const itemForm = document.getElementById('itemForm');
    const itemTitle = document.getElementById('itemTitle');
    const itemPriority = document.getElementById('itemPriority');
    const itemList = document.getElementById('itemList');
    const emptyState = document.getElementById('emptyState');
    const status = document.getElementById('status');
    const totalCount = document.getElementById('totalCount');
    const highCount = document.getElementById('highCount');
    const filterAll = document.getElementById('filterAll');
    const filterHigh = document.getElementById('filterHigh');
    const clearAll = document.getElementById('clearAll');

    function render() {
      const filtered = state.filter === 'high' ? state.items.filter((item) => item.priority === 'High') : state.items;
      itemList.innerHTML = filtered.map((item, idx) => '<li class="item"><div><strong>' + item.title + '</strong><div class="muted">' + item.createdAt + '</div></div><div class="row"><span class="pill">' + item.priority + '</span><button data-remove="' + idx + '" class="secondary" type="button">Remove</button></div></li>').join('');
      emptyState.style.display = filtered.length ? 'none' : 'block';
      totalCount.textContent = String(state.items.length);
      highCount.textContent = String(state.items.filter((item) => item.priority === 'High').length);
    }

    itemForm.addEventListener('submit', (event) => {
      event.preventDefault();
      const title = itemTitle.value.trim();
      if (!title) return;
      state.items.unshift({ title, priority: itemPriority.value, createdAt: new Date().toLocaleString() });
      status.textContent = 'Saved item: ' + title;
      itemForm.reset();
      render();
    });

    itemList.addEventListener('click', (event) => {
      const target = event.target;
      if (!(target instanceof HTMLElement)) return;
      const removeIndex = target.getAttribute('data-remove');
      if (removeIndex === null) return;
      const filtered = state.filter === 'high' ? state.items.filter((item) => item.priority === 'High') : state.items;
      const itemToRemove = filtered[Number(removeIndex)];
      if (!itemToRemove) return;
      state.items = state.items.filter((item) => item !== itemToRemove);
      status.textContent = 'Removed item: ' + itemToRemove.title;
      render();
    });

    filterAll.addEventListener('click', () => { state.filter = 'all'; status.textContent = 'Showing all items.'; render(); });
    filterHigh.addEventListener('click', () => { state.filter = 'high'; status.textContent = 'Showing high-priority items.'; render(); });
    clearAll.addEventListener('click', () => { state.items = []; status.textContent = 'Workspace cleared.'; render(); });

    render();
  </script>
</body>
</html>`;
  return [{ name: 'index.html', content: html }];
};

const buildBudgetTrackerTemplate = (title: string): ParsedFile[] => {
  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap" rel="stylesheet">
  <style>
    :root {
      --bg: #f4f7ff;
      --surface: #ffffff;
      --text: #0f172a;
      --muted: #64748b;
      --border: #e2e8f0;
      --primary: #2563eb;
      --primary-strong: #1d4ed8;
      --expense: #dc2626;
      --income: #16a34a;
      --radius: 14px;
      --shadow: 0 10px 30px rgba(15, 23, 42, .08);
    }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: Inter, sans-serif; color: var(--text); background: radial-gradient(1000px 450px at 15% -20%, #dbeafe 0%, transparent 50%), var(--bg); }
    .shell { max-width: 1100px; margin: 0 auto; padding: 24px; display: grid; gap: 20px; }
    .header { display: flex; justify-content: space-between; align-items: end; gap: 16px; }
    .title { margin: 0; font-size: clamp(1.6rem, 3vw, 2rem); }
    .muted { margin: 8px 0 0; color: var(--muted); }
    .card { background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius); box-shadow: var(--shadow); padding: 18px; }
    .grid { display: grid; gap: 20px; grid-template-columns: 1fr 1fr; }
    .kpi { display: flex; justify-content: space-between; align-items: center; gap: 16px; }
    .kpi-value { margin: 0; font-size: clamp(1.6rem, 3vw, 2.4rem); font-weight: 800; }
    .kpi-value.positive { color: var(--income); }
    .kpi-value.negative { color: var(--expense); }
    .row { display: grid; gap: 12px; grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .field { display: grid; gap: 6px; }
    label { font-size: .85rem; color: var(--muted); font-weight: 600; }
    input, select { width: 100%; border: 1px solid var(--border); border-radius: 10px; padding: 10px 12px; font: inherit; transition: all .18s ease; }
    input:focus-visible, select:focus-visible { outline: 2px solid #93c5fd; border-color: #60a5fa; }
    button { border: 0; border-radius: 10px; padding: 10px 14px; font-weight: 600; cursor: pointer; transition: all .18s ease; }
    button:hover { transform: translateY(-1px); }
    button:focus-visible { outline: 2px solid #93c5fd; outline-offset: 2px; }
    .btn-primary { background: var(--primary); color: #fff; }
    .btn-primary:hover { background: var(--primary-strong); }
    .btn-danger { background: #fee2e2; color: #991b1b; }
    .btn-danger:hover { background: #fecaca; }
    .filters { display: flex; flex-wrap: wrap; gap: 10px; align-items: end; }
    .tx-list { margin: 0; padding: 0; list-style: none; display: grid; gap: 10px; }
    .tx-item { display: flex; justify-content: space-between; gap: 12px; border: 1px solid var(--border); border-radius: 12px; padding: 12px; }
    .tx-meta { display: grid; gap: 4px; }
    .badge { font-size: .75rem; color: var(--muted); font-weight: 700; text-transform: uppercase; letter-spacing: .06em; }
    .amount.income { color: var(--income); font-weight: 700; }
    .amount.expense { color: var(--expense); font-weight: 700; }
    .empty { border: 1px dashed var(--border); border-radius: 10px; padding: 16px; color: var(--muted); text-align: center; }
    canvas { width: 100%; max-width: 260px; height: auto; display: block; margin: 0 auto; }
    @media (max-width: 900px) { .grid { grid-template-columns: 1fr; } .row { grid-template-columns: 1fr; } }
  </style>
</head>
<body>
  <main class="shell">
    <header class="header">
      <div>
        <h1 class="title">Personal Budget Tracker</h1>
        <p class="muted">Track income and expenses with resilient client-side persistence.</p>
      </div>
    </header>

    <section class="card kpi">
      <div>
        <p class="muted">Running balance</p>
        <p id="balance" class="kpi-value positive">$0.00</p>
      </div>
      <canvas id="donutChart" width="220" height="220" aria-label="Spending breakdown chart"></canvas>
    </section>

    <section class="grid">
      <article class="card">
        <h2>Add transaction</h2>
        <form id="transactionForm">
          <div class="row">
            <div class="field">
              <label for="type">Type</label>
              <select id="type" required>
                <option value="expense">Expense</option>
                <option value="income">Income</option>
              </select>
            </div>
            <div class="field">
              <label for="amount">Amount</label>
              <input id="amount" type="number" min="0.01" step="0.01" required />
            </div>
          </div>
          <div class="row">
            <div class="field">
              <label for="category">Category</label>
              <input id="category" required placeholder="Food, Salary, Rent..." />
            </div>
            <div class="field">
              <label for="description">Description</label>
              <input id="description" required placeholder="Optional details" />
            </div>
          </div>
          <button class="btn-primary" type="submit">Add transaction</button>
        </form>
      </article>

      <article class="card">
        <h2>Filters</h2>
        <div class="filters">
          <div class="field">
            <label for="filterType">Type</label>
            <select id="filterType">
              <option value="all">All</option>
              <option value="income">Income</option>
              <option value="expense">Expense</option>
            </select>
          </div>
          <div class="field">
            <label for="filterCategory">Category</label>
            <input id="filterCategory" placeholder="Filter by category" />
          </div>
        </div>
      </article>
    </section>

    <section class="card">
      <h2>Transactions</h2>
      <ul id="transactionList" class="tx-list"></ul>
      <p id="emptyState" class="empty">No transactions yet. Add your first entry to get started.</p>
    </section>
  </main>

  <script>
    const STORAGE_KEY = 'yacht_budget_transactions_v1';
    const safeStorage = window.__ylSafeStorage?.local || {
      getItem: () => null,
      setItem: () => false
    };
    const form = document.getElementById('transactionForm');
    const balanceEl = document.getElementById('balance');
    const listEl = document.getElementById('transactionList');
    const emptyStateEl = document.getElementById('emptyState');
    const filterTypeEl = document.getElementById('filterType');
    const filterCategoryEl = document.getElementById('filterCategory');
    const ctx = document.getElementById('donutChart').getContext('2d');

    const readTransactions = () => {
      try { return JSON.parse(safeStorage.getItem(STORAGE_KEY) || '[]'); } catch { return []; }
    };
    let transactions = readTransactions();

    const save = () => safeStorage.setItem(STORAGE_KEY, JSON.stringify(transactions));
    const currency = (value) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(value);

    const drawDonut = (expenseByCategory) => {
      const entries = Object.entries(expenseByCategory);
      const total = entries.reduce((sum, [, amount]) => sum + amount, 0);
      const palette = ['#2563eb', '#9333ea', '#16a34a', '#f59e0b', '#dc2626', '#14b8a6'];
      let progress = 0;

      const animate = () => {
        progress = Math.min(progress + 0.06, 1);
        ctx.clearRect(0, 0, 220, 220);
        const center = 110;
        const radius = 72;
        const thickness = 24;
        let start = -Math.PI / 2;

        if (!entries.length || total <= 0) {
          ctx.fillStyle = '#64748b';
          ctx.font = '600 14px Inter';
          ctx.textAlign = 'center';
          ctx.fillText('No expense data', center, center + 5);
          return;
        }

        entries.forEach(([category, amount], index) => {
          const slice = (amount / total) * Math.PI * 2 * progress;
          ctx.beginPath();
          ctx.strokeStyle = palette[index % palette.length];
          ctx.lineWidth = thickness;
          ctx.lineCap = 'round';
          ctx.arc(center, center, radius, start, start + slice);
          ctx.stroke();
          start += (amount / total) * Math.PI * 2;
        });

        ctx.fillStyle = '#0f172a';
        ctx.font = '700 20px Inter';
        ctx.textAlign = 'center';
        ctx.fillText(currency(total), center, center + 8);

        if (progress < 1) requestAnimationFrame(animate);
      };

      animate();
    };

    const render = () => {
      const filterType = filterTypeEl.value;
      const filterCategory = filterCategoryEl.value.trim().toLowerCase();
      const filtered = transactions.filter((tx) => {
        const typeOk = filterType === 'all' || tx.type === filterType;
        const categoryOk = !filterCategory || tx.category.toLowerCase().includes(filterCategory);
        return typeOk && categoryOk;
      });

      listEl.innerHTML = '';
      filtered.forEach((tx) => {
        const item = document.createElement('li');
        item.className = 'tx-item';
        item.innerHTML = \`
          <div class="tx-meta">
            <span class="badge">\${tx.category}</span>
            <strong>\${tx.description}</strong>
            <span class="muted">\${tx.type}</span>
          </div>
          <div class="tx-meta" style="justify-items:end">
            <span class="amount \${tx.type}">\${tx.type === 'income' ? '+' : '-'}\${currency(tx.amount)}</span>
            <button class="btn-danger" type="button" data-id="\${tx.id}">Delete</button>
          </div>\`;
        listEl.appendChild(item);
      });

      emptyStateEl.style.display = filtered.length ? 'none' : 'block';

      const balance = transactions.reduce((sum, tx) => sum + (tx.type === 'income' ? tx.amount : -tx.amount), 0);
      balanceEl.textContent = currency(balance);
      balanceEl.classList.toggle('positive', balance >= 0);
      balanceEl.classList.toggle('negative', balance < 0);

      const expenseByCategory = transactions
        .filter((tx) => tx.type === 'expense')
        .reduce((acc, tx) => {
          acc[tx.category] = (acc[tx.category] || 0) + tx.amount;
          return acc;
        }, {});
      drawDonut(expenseByCategory);
    };

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const type = document.getElementById('type').value;
      const amount = Number(document.getElementById('amount').value);
      const category = document.getElementById('category').value.trim();
      const description = document.getElementById('description').value.trim();
      if (!amount || amount <= 0 || !category || !description) return;

      transactions.unshift({ id: crypto.randomUUID(), type, amount, category, description });
      save();
      form.reset();
      render();
    });

    listEl.addEventListener('click', (event) => {
      const button = event.target.closest('button[data-id]');
      if (!button) return;
      const id = button.getAttribute('data-id');
      transactions = transactions.filter((tx) => tx.id !== id);
      save();
      render();
    });

    filterTypeEl.addEventListener('change', render);
    filterCategoryEl.addEventListener('input', render);
    render();
  </script>
</body>
</html>`;

  return [{ name: 'index.html', content: html }];
};

const parseFileBlocks = (text: string): ParsedFile[] => {
  const files: ParsedFile[] = [];
  const parts = text.split(/\[\s*FILE:\s*(.*?)\s*\]/gi);

  if (parts.length === 1) {
    return [{ name: 'index.html', content: normalizeGeneratedHtml(text) }];
  }

  for (let i = 1; i < parts.length; i += 2) {
    const name = parts[i]?.trim();
    let content = parts[i + 1]?.trim() || '';
    if (!name) continue;

    if (content.startsWith('```')) {
      const lines = content.split('\n');
      if (lines[0].startsWith('```')) lines.shift();
      if (lines[lines.length - 1]?.startsWith('```')) lines.pop();
      content = lines.join('\n').trim();
    }
    files.push({
      name,
      content: name.toLowerCase().endsWith('.html') ? normalizeGeneratedHtml(content) : content
    });
  }

  return files.sort((a, b) => (a.name.toLowerCase() === 'index.html' ? -1 : b.name.toLowerCase() === 'index.html' ? 1 : 0));
};

const parseJsonArtifacts = (text: string): ParsedFile[] => {
  try {
    const parsed = JSON.parse(text) as { files?: Array<{ path?: string; name?: string; content?: string }> };
    if (!parsed || !Array.isArray(parsed.files)) return [];
    const files = parsed.files
      .map((file) => {
        const name = (file.path || file.name || '').trim();
        const content = typeof file.content === 'string' ? file.content : '';
        if (!name) return null;
        return {
          name,
          content: name.toLowerCase().endsWith('.html') ? normalizeGeneratedHtml(content) : content
        } satisfies ParsedFile;
      })
      .filter((file): file is ParsedFile => Boolean(file));
    return files.sort((a, b) => (a.name.toLowerCase() === 'index.html' ? -1 : b.name.toLowerCase() === 'index.html' ? 1 : 0));
  } catch {
    return [];
  }
};

const stripMarkdownFences = (text: string): string => {
  const trimmed = (text || '').trim();
  const fencedMatch = trimmed.match(/^```(?:json|html|txt|text)?\s*([\s\S]*?)\s*```$/i);
  if (fencedMatch) return fencedMatch[1].trim();
  return trimmed
    .replace(/^\s*```(?:json|html|txt|text)?\s*\n?/i, '')
    .replace(/\n?\s*```\s*$/i, '')
    .trim();
};

const stripWrapperHeadings = (text: string): string =>
  text
    .replace(/^\s*(?:#{1,6}\s*(?:changelog|summary|notes?|what changed|changes made|final summary).*?)\s*$/gim, '')
    .replace(/^\s*(?:[-*]\s*)?(?:changelog|summary|notes?|what changed|changes made)\s*:.*$/gim, '')
    .trim();

const detectRawResponseFormat = (text: string): ArtifactRecoveryResult['rawFormat'] => {
  const trimmed = (text || '').trim();
  if (!trimmed) return 'empty';
  if (/^\s*```/i.test(trimmed)) return 'markdown_fenced';
  if (/^\s*\{[\s\S]*"files"\s*:/i.test(trimmed)) return 'json';
  if (trimmed.includes(BUILD_ARTIFACT_START) || trimmed.includes(BUILD_ARTIFACT_END) || /\[\s*FILE:\s*.+?\]/i.test(trimmed)) return 'tagged';
  if (/<!doctype\s+html/i.test(trimmed) || /<html\b/i.test(trimmed)) return 'html';
  return 'unknown';
};

const extractStandaloneHtmlArtifact = (text: string): ParsedFile[] => {
  const source = (text || '').trim();
  if (!source) return [];
  const doctypeIdx = source.search(/<!doctype\s+html/i);
  const htmlIdx = source.search(/<html\b/i);
  const startIdx = doctypeIdx >= 0 ? doctypeIdx : htmlIdx;
  if (startIdx < 0) return [];

  const tail = source.slice(startIdx);
  const closingMatch = tail.match(/<\/html\s*>/i);
  if (!closingMatch || typeof closingMatch.index !== 'number') return [];
  const endIdx = startIdx + closingMatch.index + closingMatch[0].length;
  const before = source.slice(0, startIdx).trim();
  const after = source.slice(endIdx).trim();
  const wrapperNoisePattern = /^(?:[#>*\-\s]*[a-z][\w\s:.,'"`()/-]{0,200})?$/i;
  if ((before && !wrapperNoisePattern.test(before)) || (after && !wrapperNoisePattern.test(after))) return [];

  const html = normalizeGeneratedHtml(source.slice(startIdx, endIdx));
  const looksLikeInterwovenProse = /(here(?:'s| is)\b|summary\b|changelog\b|changes made|explanation\b|i (?:added|updated|fixed))/i.test(html);
  if (looksLikeInterwovenProse) return [];

  return [{ name: 'index.html', content: html }];
};

const recoverArtifactFiles = (raw: string): ArtifactRecoveryResult => {
  const trimmed = (raw || '').trim();
  const rawFormat = detectRawResponseFormat(raw);
  console.info(`[buildEngine] Raw response format detected: ${rawFormat}`);

  if (!trimmed) {
    return { files: [], error: 'Empty model output.', source: 'none', rawFormat, strategy: 'none' };
  }
  if (trimmed.includes(BUILD_ARTIFACT_ERROR)) {
    return { files: [], error: 'Model reported BUILD_ARTIFACT_ERROR.', source: 'none', rawFormat, strategy: 'none' };
  }

  const normalized = stripWrapperHeadings(stripMarkdownFences(trimmed));
  const strictJson = parseJsonArtifacts(normalized);
  if (strictJson.length) return { files: strictJson, source: 'strict_json', rawFormat, strategy: 'strict_json' };

  const startIdx = normalized.indexOf(BUILD_ARTIFACT_START);
  const endIdx = normalized.lastIndexOf(BUILD_ARTIFACT_END);
  if (startIdx >= 0 || endIdx >= 0) {
    if (startIdx < 0 || endIdx < 0 || endIdx <= startIdx) {
      return { files: [], error: 'Malformed BUILD_ARTIFACT markers.', source: 'none', rawFormat, strategy: 'build_artifact_markers' };
    }
    const payload = normalized.slice(startIdx + BUILD_ARTIFACT_START.length, endIdx).trim();
    const taggedFiles = payload.startsWith('{') ? parseJsonArtifacts(payload) : parseFileBlocks(payload);
    if (taggedFiles.length) return { files: taggedFiles, source: 'tagged_artifact', rawFormat, strategy: 'build_artifact_markers' };
    return { files: [], error: 'Artifact payload did not contain valid files.', source: 'none', rawFormat, strategy: 'build_artifact_markers' };
  }

  if (/\[\s*FILE:\s*.+?\]/i.test(normalized)) {
    const tagged = parseFileBlocks(normalized);
    if (tagged.length) return { files: tagged, source: 'tagged_artifact', rawFormat, strategy: 'file_blocks' };
  }

  const standaloneHtml = extractStandaloneHtmlArtifact(normalized);
  if (standaloneHtml.length) return { files: standaloneHtml, source: 'standalone_html', rawFormat, strategy: 'standalone_html' };

  return {
    files: [],
    error: 'Missing recoverable artifact content. Expected structured JSON, tagged artifacts, or a standalone HTML document.',
    source: 'none',
    rawFormat,
    strategy: 'none'
  };
};

export const parseGeneratedArtifactsStrict = (text: string): ArtifactContractParseResult => {
  const recovered = recoverArtifactFiles(text);
  if (recovered.error) return { files: [], error: recovered.error };
  return { files: recovered.files };
};

export const parseGeneratedFiles = (text: string): ParsedFile[] => {
  const strict = parseGeneratedArtifactsStrict(text);
  if (!strict.error && strict.files.length) return strict.files;
  const tagged = parseFileBlocks(text);
  if (tagged.length) return tagged;
  return [{ name: 'index.html', content: normalizeGeneratedHtml(text) }];
};

const ensurePremiumBaseline = (html: string, appTitle: string): string => {
  let output = normalizeGeneratedHtml(html);
  if (!output) return output;

  if (!/<html/i.test(output)) {
    output = `<!doctype html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>${appTitle}</title></head><body>${output}</body></html>`;
  }

  if (!/fonts\.googleapis\.com.*Inter|fonts\.googleapis\.com.*Geist/i.test(output)) {
    output = output.replace(/<head([^>]*)>/i, `<head$1><link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap" rel="stylesheet">`);
  }

  if (!/yacht-premium-baseline/.test(output)) {
    output = output.replace(/<\/head>/i, `${PREMIUM_BASELINE_STYLES}</head>`);
  }

  const bodyMatch = output.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
  if (!bodyMatch) return output;

  let bodyContent = bodyMatch[1];
  if (!/id=["']app["']/i.test(bodyContent)) {
    bodyContent = `<div id="app">${bodyContent}</div>`;
    output = output.replace(bodyMatch[0], `<body>${bodyContent}</body>`);
  }

  const normalizedBodyMatch = output.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
  if (!normalizedBodyMatch) return output;
  const normalizedBodyContent = normalizedBodyMatch[1];
  if (!/<(header|nav|aside|main)\b/i.test(normalizedBodyContent)) {
    const wrapped = `
      <header class="yl-shell-header">
        <strong>${appTitle}</strong>
        <span class="yl-muted">Generated by Yacht Labs</span>
      </header>
      <main class="yl-shell-main">
        <section class="yl-surface">
          ${normalizedBodyContent}
        </section>
      </main>
    `;
    output = output.replace(normalizedBodyMatch[0], `<body><div id="app">${wrapped}</div></body>`);
  }

  if (!new RegExp(SAFE_BOOTSTRAP_MARKER).test(output)) {
    output = output.replace(/<\/body>/i, `${SAFE_BOOTSTRAP_SCRIPT}</body>`);
  }

  return output;
};

export const enforcePremiumBuildBaseline = (files: ParsedFile[], appTitle: string): ParsedFile[] =>
  files.map((file) => {
    if (file.name.toLowerCase() !== 'index.html') return file;
    return {
      ...file,
      content: ensurePremiumBaseline(file.content, appTitle)
    };
  });

export const validateGeneratedApp = (files: ParsedFile[], context: { requireFullStack?: boolean } = {}): BuildValidationIssue[] => {
  const issues: BuildValidationIssue[] = [];
  const indexFile = files.find((f) => f.name.toLowerCase() === 'index.html');

  if (!indexFile) {
    issues.push({
      code: 'missing_index_html',
      severity: 'error',
      message: 'Missing index.html landing page. Output must include runnable HTML entrypoint.'
    });
    return issues;
  }

  const html = indexFile.content;
  if (!/<script[\s>]/i.test(html)) {
    issues.push({ code: 'missing_runtime_logic', severity: 'error', message: 'index.html does not include runtime JavaScript.' });
  }

  const placeholderPattern = /(lorem ipsum|todo|coming soon|placeholder|tbd)/i;
  if (placeholderPattern.test(html)) {
    issues.push({ code: 'placeholder_content', severity: 'warning', message: 'Generated app contains placeholder content.' });
  }
  const leakedNotesPattern = /(in this version|added a click event|simulated a backend call|build-journal|implementation notes|changelog|```|^\s*[-*]\s)/im;
  if (leakedNotesPattern.test(html)) {
    issues.push({ code: 'leaked_builder_notes', severity: 'warning', message: 'Rendered UI appears to include builder/debug/changelog notes.' });
  }

  const hasShell = /<(header|nav|aside|main)\b/i.test(html);
  if (!hasShell) {
    issues.push({ code: 'missing_app_shell', severity: 'warning', message: 'App lacks a clear shell (header/nav/aside/main).' });
  }

  const hasTailwind = /cdn\.tailwindcss\.com|class=["'][^"']*(bg-|text-|p-\d|m-\d|rounded|shadow|border)/i.test(html);
  const hasStrongCss = /<style[\s\S]*?(--|:root|\.btn|\.card|font-family)/i.test(html);
  if (!hasTailwind && !hasStrongCss) {
    issues.push({ code: 'unstyled_ui', severity: 'warning', message: 'UI appears unstyled or browser-default.' });
  }

  const hasInteractiveStates = /(hover:|focus:|focus-visible|active:|disabled:|aria-disabled)/i.test(html) || /:hover|:focus|:active|:disabled/.test(html);
  if (!hasInteractiveStates) {
    issues.push({ code: 'missing_interaction_states', severity: 'warning', message: 'Interactive state styling not detected.' });
  }

  const scriptContent = Array.from(html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/gi)).map((m) => m[1]).join('\n');
  if (/(?:window\.)?(?:localStorage|sessionStorage)\s*\./.test(scriptContent)) {
    issues.push({
      code: 'direct_storage_access',
      severity: 'error',
      message: 'Direct localStorage/sessionStorage access detected. Use safe storage wrappers.'
    });
  }
  if (/(?:window\.)?location\.(?:replace|assign)\s*\(|(?:window\.)?location\s*=/.test(scriptContent)) {
    issues.push({
      code: 'unsafe_location_navigation',
      severity: 'error',
      message: 'Unsafe location replacement/assignment detected in runtime code.'
    });
  }
  if (/<script[\s\S]*?>[\s\S]*<\/script>/i.test(html)) {
    const hasGlobalErrorGuards = /addEventListener\(\s*['"]error['"]/.test(scriptContent) && /addEventListener\(\s*['"]unhandledrejection['"]/.test(scriptContent);
    if (!hasGlobalErrorGuards) {
      issues.push({
        code: 'unguarded_runtime_boot',
        severity: 'error',
        message: 'Runtime boot code is missing global error/unhandledrejection guards.'
      });
    }
  }
  const unresolvedLoadingPattern = />\s*(loading|loading\.\.\.|loading…)\s*</i;
  if (unresolvedLoadingPattern.test(html) && !/(settimeout|fetch|async|await|addEventListener|DOMContentLoaded|Promise)/i.test(scriptContent)) {
    issues.push({
      code: 'unresolved_loading_state',
      severity: 'warning',
      message: 'Unresolved loading UI detected without supporting runtime transitions.'
    });
  }
  const anchorRegex = /<a\b([^>]*)>/gi;
  let anchorMatch: RegExpExecArray | null;
  while ((anchorMatch = anchorRegex.exec(html))) {
    const attrs = anchorMatch[1] || '';
    const hrefMatch = attrs.match(/href=["']([^"']+)["']/i);
    const href = hrefMatch?.[1];
    if (!href || /^https?:\/\//i.test(href) || href.startsWith('mailto:') || href.startsWith('tel:') || href === '#') continue;
    if (href.startsWith('#')) continue;
    if (!/data-route=/i.test(attrs) && !/target=["']_blank["']/i.test(attrs)) {
      issues.push({
        code: 'unsafe_anchor_navigation',
        severity: 'error',
        message: `Anchor "${href}" is missing safe routing metadata.`
      });
    }
    const dataRouteMatch = attrs.match(/data-route=["']([^"']+)["']/i);
    const targetRoute = dataRouteMatch?.[1] || href;
    const safeRoute = targetRoute.replace(/^#/, '');
    const hasPageDestination = new RegExp(`data-page=["']${safeRoute.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}["']`, 'i').test(html);
    const routedByScript = new RegExp(`(safeNavigate|navigate|router|routes|data-page|location\\.hash|pushState)`, 'i').test(scriptContent);
    if (!hasPageDestination && !routedByScript) {
      issues.push({
        code: 'missing_route_destination',
        severity: 'warning',
        message: `Route "${targetRoute}" does not appear to resolve to a page destination.`
      });
    }
  }

  const navItems = (html.match(/<(a|button)\b[^>]*\b(data-route|href=|aria-controls=|role=["']tab["'])/gi) || []).length;
  if (navItems > 0 && !/(addEventListener\(['"]click['"]|safeNavigate|location\.hash|pushState|popstate|hashchange)/i.test(scriptContent)) {
    issues.push({
      code: 'unbound_navigation',
      severity: 'warning',
      message: 'Navigation controls detected without route/state binding logic.'
    });
  }

  const buttonRegex = /<button\b([^>]*)>/gi;
  let buttonMatch: RegExpExecArray | null;
  while ((buttonMatch = buttonRegex.exec(html))) {
    const attrs = buttonMatch[1] || '';
    const idMatch = attrs.match(/id=["']([^"']+)["']/i);
    const typeMatch = attrs.match(/type=["']([^"']+)["']/i);
    const hasInlineHandler = /on(click|submit|change)=/i.test(attrs);
    const typeValue = typeMatch?.[1]?.toLowerCase();
    const id = idMatch?.[1];
    const idReferenced = id ? new RegExp(`getElementById\\(['\"]${id}['\"]\\)|querySelector\\(['\"][^'\"]*#${id}[^'\"]*['\"]\\)`).test(scriptContent) : false;
    if (!hasInlineHandler && !idReferenced && typeValue !== 'submit') {
      issues.push({ code: 'dead_button', severity: 'warning', message: `Potential dead button${id ? ` (#${id})` : ''} without handler.` });
    }
  }

  const formRegex = /<form\b([^>]*)>/gi;
  let formMatch: RegExpExecArray | null;
  while ((formMatch = formRegex.exec(html))) {
    const attrs = formMatch[1] || '';
    const idMatch = attrs.match(/id=["']([^"']+)["']/i);
    const hasInlineSubmit = /onsubmit=/i.test(attrs);
    const hasAction = /action=/i.test(attrs);
    const id = idMatch?.[1];
    const referenced = id ? new RegExp(`getElementById\\(['\"]${id}['\"]\\)|querySelector\\(['\"][^'\"]*#${id}[^'\"]*['\"]\\)`).test(scriptContent) : false;
    if (!hasInlineSubmit && !hasAction && !referenced) {
      issues.push({ code: 'dead_form', severity: 'warning', message: `Form${id ? ` #${id}` : ''} may not be wired to submission logic.` });
    }
  }

  const hasTextInputSurface =
    /<textarea\b/i.test(html) ||
    /<input\b[^>]*(type=["']?(text|search|email|url|tel)?["']?)?[^>]*>/i.test(html);
  if (!hasTextInputSurface) {
    issues.push({
      code: 'missing_text_input_surface',
      severity: 'warning',
      message: 'App should include at least one user text input surface (input or textarea).'
    });
  }

  const hasOutputFeedbackSurface =
    /<(output|pre)\b/i.test(html) ||
    /\baria-live=["'](polite|assertive)["']/i.test(html) ||
    /\b(id|class|data-role)=["'][^"']*(result|output|response|preview|feedback)[^"']*["']/i.test(html);
  if (!hasOutputFeedbackSurface) {
    issues.push({
      code: 'missing_output_feedback_surface',
      severity: 'warning',
      message: 'App should expose a visible output/feedback surface for generated results.'
    });
  }

  if (!/<html/i.test(html) || !/<body/i.test(html)) {
    issues.push({ code: 'deploy_blocker', severity: 'error', message: 'index.html appears malformed (missing html/body).' });
  }

  const functionalSectionCount = (html.match(/<(section|article|table|ul|ol|aside|main)\b/gi) || []).length;
  const dataItemCount = (html.match(/<(tr|li)\b/gi) || []).length;
  const moduleHintCount = (html.match(/(kpi|metric|activity|timeline|deadline|assignee|status|priority|notification|chart|progress|filter|search|quick action)/gi) || []).length;
  if (functionalSectionCount < 3 || (dataItemCount < 8 && moduleHintCount < 8)) {
    issues.push({
      code: 'low_content_density',
      severity: 'warning',
      message: 'App appears sparse. Expected multiple functional sections and realistic seeded content on first render.'
    });
  }
  const dataSurfaceCount = (html.match(/<(table|tbody|ul|ol|canvas)\b/gi) || []).length;
  if (dataSurfaceCount > 0 && dataItemCount === 0 && !/(seed|localStorage|mock|sample|dataset|records|rows|items)/i.test(scriptContent)) {
    issues.push({
      code: 'missing_data_backing',
      severity: 'warning',
      message: 'Data-oriented UI surfaces found without obvious seeded/default data source.'
    });
  }

  if (!/(seed|localstorage|sample data|default data|initial data|fixture)/i.test(html + scriptContent)) {
    issues.push({
      code: 'missing_seed_data',
      severity: 'warning',
      message: 'No seeded/default data strategy detected for first-run experience.'
    });
  }

  const routeDestinations = (html.match(/data-page=["'][^"']+["']/gi) || []).length;
  if (routeDestinations === 0) {
    issues.push({
      code: 'missing_routes',
      severity: 'warning',
      message: 'No explicit route destinations detected (data-page markers missing).'
    });
  }

  const ctaRegex = /<(a|button)\b[^>]*>([^<]*(start|launch|get started|run|submit|create|save|continue)[^<]*)<\/\1>/gi;
  const ctaCount = [...html.matchAll(ctaRegex)].length;
  const clickBindings = (scriptContent.match(/addEventListener\(\s*['"]click['"]/gi) || []).length;
  if (ctaCount > 0 && clickBindings === 0) {
    issues.push({
      code: 'dead_cta',
      severity: 'warning',
      message: 'Primary CTA copy exists but click handlers were not detected.'
    });
  }

  const hasSuccessSignal = /(success|completed|saved|updated)/i.test(html + scriptContent);
  const hasErrorSignal = /(error|failed|unable|retry)/i.test(html + scriptContent);
  if (!hasSuccessSignal || !hasErrorSignal) {
    issues.push({
      code: 'broken_primary_workflow',
      severity: 'warning',
      message: 'Could not detect a complete primary workflow with success/error state signals.'
    });
  }

  if (context.requireFullStack) {
    const hasBackendArtifact = files.some((file) =>
      /api|server|backend|schema|db|database|seed/i.test(file.name) || /\.(sql|prisma)$/i.test(file.name)
    );
    if (files.length < 3 || !hasBackendArtifact) {
      issues.push({
        code: 'shallow_fullstack',
        severity: 'warning',
        message: 'Build appears frontend-only. Expected backend/API/schema/seed artifacts for this prompt.'
      });
    }
  }

  return issues;
};

const validateArtifactContract = (raw: string): BuildValidationIssue[] => {
  const issues: BuildValidationIssue[] = [];
  const recovered = recoverArtifactFiles(raw);
  console.info(`[buildEngine] Extraction strategy used: ${recovered.strategy}`);
  if (recovered.error) {
    console.warn(`[buildEngine] Validation failure reason: ${recovered.error}`);
    issues.push({
      code: 'artifact_contract_violation',
      severity: 'error',
      message: recovered.error
    });
    return issues;
  }
  return issues;
};

const buildSpecPrompt = (prompt: string, category: AppCategory, systemPrompt: string) => `
${systemPrompt}

Context:
- User idea: ${prompt}
- App category guess: ${category}

Return strict JSON for ProductSpec schema.
`;

const buildPlanPrompt = (spec: AppSpec, category: AppCategory, systemPrompt: string, qualityBar: string) => `
${systemPrompt}

Shared quality bar:
${qualityBar}

Category: ${category}
Product spec JSON:
${JSON.stringify(spec, null, 2)}

Design profile constraints:
${buildDesignModeGuidance(spec)}

Return strict JSON for ImplementationPlan schema.
`;

const buildCodePrompt = (spec: AppSpec, plan: ImplementationPlan, systemPrompt: string, qualityBar: string) => `
${systemPrompt}

Shared quality bar:
${qualityBar}

Build a deployable interactive web app as code files.

Source of truth specification:\n${JSON.stringify(spec, null, 2)}

Implementation plan:\n${JSON.stringify(plan, null, 2)}

Design profile constraints:\n${buildDesignModeGuidance(spec)}

Treat the spec and plan above as a mandatory pre-coding blueprint.
Do not invent scope that conflicts with the blueprint.
Follow this deterministic pipeline:
1) validate spec
2) select scaffold
3) generate implementation plan
4) fill scaffold slots
5) run UI polish
6) run static validation
7) repair only targeted failures

Output format rules:
- Return ONLY one of:
  1) BUILD_ARTIFACT_START ... BUILD_ARTIFACT_END containing [FILE: filename] sections, OR
  2) strict JSON: {"files":[{"path":"index.html","content":"..."}]}.
- NEVER include markdown fences, explanations, summaries, changelog notes, or prose outside the artifact payload.
- On generation failure, return exactly: BUILD_ARTIFACT_ERROR
- MUST include index.html in artifact files.
- Include [FILE: build-journal.md] with headings: Planning, Architecture, Design, Backend, Database, API, Seed Data, Integration, QA, UI Polish, Final Summary.
- Build a polished, responsive, functional app. No fake controls.
- Treat this as an interactive app generator: deliver meaningful user input, state transitions, and output feedback loops.
- Always include a primary text input (input or textarea) as the main user entry point, and a clearly visible output/result region that updates from user actions.
- The app must feel like a Replit-quality prototype: multi-section layout, strong visual hierarchy, refined micro-interactions, and production-grade polish.
- Build quality target: launch-ready modern SaaS UI, never raw browser-default styling.
- Must include static-hosting-safe client routing:
  - resolve unknown paths and "/index.html" to "/"
  - use client-side navigation interception for internal routes
  - support back/forward navigation without blank screens
- Every major button/form/tab/filter must have real behavior, explicit disabled reason, or be omitted.
- If backend is unavailable, simulate with safe storage wrappers/mock state and explicitly label this in UI copy.
- Include realistic empty/loading/error states.
- Build a minimum complete product: at least one end-to-end user workflow must work on first launch without code edits.
- Include at least 3 distinct interactive modules (e.g., intake form, data view, detail/edit panel, chart, simulator, workflow board).
- All visible tabs/nav links/dropdowns/buttons must be wired to real state transitions, route changes, or data actions.
- Include explicit backend artifacts for frontend data dependencies: schema, seed data, API routes, and service/state modules.
- Route map must be complete: no broken links, no blank routes, no dead destinations.
- Keep imports internal or CDN-only if absolutely needed.
- For full-stack prompts, include backend/database/API artifacts (e.g., service modules, schema, seed data, route handlers), not frontend-only output.
- Apply this design system baseline and quality constraints:
${[...DESIGN_SYSTEM_REQUIREMENTS, ...CONTENT_REALISM_REQUIREMENTS].map((r) => `  - ${r}`).join('\n')}
- No explanatory prose, only files.
`;

const buildPolishPrompt = (output: string, spec: AppSpec, plan: ImplementationPlan, systemPrompt: string, qualityBar: string) => `
${systemPrompt}

Shared quality bar:
${qualityBar}

Perform a critic-first polish pass while preserving functionality.

Current output:\n${output}

Spec:\n${JSON.stringify(spec, null, 2)}

Plan:\n${JSON.stringify(plan, null, 2)}

Design profile constraints:\n${buildDesignModeGuidance(spec)}

Polish requirements:
- Repair weak hierarchy, sparse layouts, dead controls, and inconsistent spacing.
- Improve dense workspace composition and maintain coherent architecture.
- Run a layout critique pass before final output: detect unstructured stacking, empty sections, token drift, and hierarchy issues, then auto-improve.
- Enforce section grouping and consistent section spacing rhythm (space-y-6 or equivalent).
- Preserve all real functionality.

Return only [FILE: ...] sections.
Wrap your final output in BUILD_ARTIFACT_START / BUILD_ARTIFACT_END and include no other text. If you cannot comply, return BUILD_ARTIFACT_ERROR.
`;

const buildVisualSystemPrompt = (output: string) => `
Apply a visual-system-only polish pass to this generated app while preserving exact behavior.

Current output:
${output}

Design directives:
- UI must feel like a modern premium SaaS/editorial hybrid.
- No generic stock photos or external placeholder images.
- Add reusable abstract visuals using CSS gradients and/or inline SVG patterns.
- Every major section should include a cohesive visual element embedded in cards/hero/feature blocks.
- Visuals must match palette, radius, spacing, and component language.
- Keep visuals calm and supportive (not noisy or overpowering).
- Upgrade spacing, hierarchy, component depth, and consistency.
- Do not alter app logic, data flow, event handlers, or routing behavior.
- Return output only as BUILD_ARTIFACT_START ... BUILD_ARTIFACT_END with [FILE: ...] sections.
- No markdown, no summaries, no surrounding prose. If blocked, return BUILD_ARTIFACT_ERROR.

Return only deployable artifact content.
`;

const buildRepairPrompt = (output: string, issues: BuildValidationIssue[]) => `
Repair this generated web app output.

Current output:\n${output}

Detected issues:\n${issues.map((i) => `- [${i.severity}] ${i.code}: ${i.message}`).join('\n')}

Repair rules:
- Fix dead or unbound controls, missing submit handlers, broken navigation, and unresolved loading placeholders.
- Ensure every visible data module has a real data source (seeded/default/empty with message).
- Ensure core workflow works immediately on first launch.
- Preserve product intent while improving UX polish.
- Return only BUILD_ARTIFACT_START ... BUILD_ARTIFACT_END payload (or strict JSON files schema). No prose.
- On repair failure, return BUILD_ARTIFACT_ERROR.

Return corrected files in [FILE: ...] format.
`;

const buildStructuredOutputCorrectionPrompt = (output: string) => `
Your previous response could not be recovered into a clean deployable artifact.

Previous response:
${output}

Return ONLY a complete standalone index.html document.

Hard constraints:
- Response must begin with <!doctype html> (or <html>) and end with </html>
- Include all CSS/JS inline inside this single document
- No markdown fences
- No commentary, summaries, changelogs, or freeform prose
- No text before or after the HTML document
- Return BUILD_ARTIFACT_ERROR if you cannot comply
`;

const buildRefinementPrompt = (output: string, issues: BuildValidationIssue[], spec: AppSpec) => `
Perform a second dedicated visual refinement pass for this app preview.

Current output:
${output}

Quality issues to fix:
${issues.map((i) => `- ${i.code}: ${i.message}`).join('\n')}

Product summary:
${spec.productSummary}

Requirements:
- Make the preview look production-ready, premium, and coherent.
- Improve hierarchy, spacing, typography, card composition, and CTA clarity.
- Ensure app shell structure is obvious.
- Ensure form/input/button styles are cohesive and not browser-default.
- Increase information density with realistic, structured data and functional modules.
- Remove builder/debug/changelog prose from rendered UI.
- Keep all existing functionality intact.

Return only [FILE: ...] output.
Wrap your final output in BUILD_ARTIFACT_START / BUILD_ARTIFACT_END and include no other text. If you cannot comply, return BUILD_ARTIFACT_ERROR.
`;

const buildIterativeImprovementPrompt = (
  output: string,
  spec: AppSpec,
  iteration: BuildQualityIteration,
  maxIterations: number
) => `
You are running Yacht Labs iterative production-quality loop.
This is iteration ${iteration.iteration} of max ${maxIterations}.

Current output:
${output}

AppSpec source of truth:
${JSON.stringify(spec, null, 2)}

Structured critique:
- scores (0-10): ${JSON.stringify(iteration.scores)}
- average: ${iteration.average}
- issues:
${iteration.issues.map((issue) => `  - ${issue}`).join('\n')}
- required improvements:
${iteration.improvements.map((item) => `  - ${item}`).join('\n')}

Improve according to these rules:
- Fix empty or low-content pages.
- Add realistic mock data.
- Enforce spacing and layout consistency.
- Improve CTA hierarchy.
- Ensure navigation clarity.
- Ensure all flows are usable.

Hard constraints:
- Do not introduce build errors.
- Do not remove working features.
- Maintain AppSpec consistency.
- Preserve architecture and routes unless they are currently broken.

Return only BUILD_ARTIFACT_START ... BUILD_ARTIFACT_END with [FILE: ...] sections.
No markdown, no explanations, no changelog prose. If blocked, return BUILD_ARTIFACT_ERROR.
`;

const buildSchemaRetryPrompt = (stage: 'product-spec' | 'architect', raw: string, errors: string[]): string => `
Your previous ${stage} output failed schema validation.

Validation errors:
${errors.map((error) => `- ${error}`).join('\n')}

Previous output:
${raw}

Return corrected strict JSON only. No markdown. No prose.
`;

const mapSpecIntoLegacyShape = (base: AppSpec, candidate: ProductSpec): AppSpec => ({
  ...base,
  appName: candidate.appName,
  oneSentencePitch: candidate.oneSentencePitch,
  targetUser: candidate.targetUser,
  primaryJobToBeDone: candidate.primaryJobToBeDone,
  appType: (candidate.appType as AppCategory) || base.appType,
  ui: candidate.ui,
  requiredFeatures: candidate.requiredFeatures,
  optionalFeatures: candidate.optionalFeatures,
  constraints: candidate.constraints,
  designIntent: candidate.designIntent,
  qualityBar: candidate.qualityBar,
  explicitAvoids: candidate.explicitAvoids,
  coreUserFlows: candidate.coreUserFlows,
  pages: candidate.pages,
  productSummary: candidate.oneSentencePitch,
  primaryUser: candidate.targetUser,
  primaryUseCase: candidate.primaryJobToBeDone,
  workflows: candidate.coreUserFlows.map((flow) => ({ name: flow.name, steps: flow.steps })),
  routes: candidate.pages.map((page) => ({ path: page.route, purpose: page.purpose }))
});

const mapPlanIntoLegacyShape = (base: ImplementationPlan, candidate: StructuredImplementationPlan): ImplementationPlan => ({
  ...base,
  appShell: candidate.appShell,
  routes: candidate.routes,
  navigationModel: candidate.navigationModel,
  pageBlueprints: candidate.pageBlueprints,
  entities: candidate.entities,
  dataModel: candidate.dataModel,
  stateModel: candidate.stateModel,
  backendPlan: candidate.backendPlan,
  apiPlan: candidate.apiPlan,
  componentLibraryPlan: candidate.componentLibraryPlan,
  visualSystem: candidate.visualSystem,
  interactionRequirements: candidate.interactionRequirements,
  loadingStates: candidate.loadingStates,
  emptyStates: candidate.emptyStates,
  errorStates: candidate.errorStates,
  acceptanceCriteria: candidate.acceptanceCriteria,
  buildConstraints: candidate.buildConstraints,
  pages: candidate.pageBlueprints.map((page) => page.page)
});

const projectLegacySpecToSchema = (spec: AppSpec): ProductSpec => ({
  appName: spec.appName,
  oneSentencePitch: spec.oneSentencePitch,
  targetUser: spec.targetUser,
  primaryJobToBeDone: spec.primaryJobToBeDone,
  appType: spec.appType,
  ui: spec.ui,
  coreUserFlows: spec.coreUserFlows,
  pages: spec.pages,
  requiredFeatures: spec.requiredFeatures,
  optionalFeatures: spec.optionalFeatures,
  constraints: spec.constraints,
  designIntent: spec.designIntent,
  qualityBar: spec.qualityBar,
  explicitAvoids: spec.explicitAvoids
});

const projectLegacyPlanToSchema = (plan: ImplementationPlan): StructuredImplementationPlan => ({
  appShell: plan.appShell,
  routes: plan.routes,
  navigationModel: plan.navigationModel,
  pageBlueprints: plan.pageBlueprints,
  entities: plan.entities,
  dataModel: plan.dataModel,
  stateModel: plan.stateModel,
  backendPlan: plan.backendPlan,
  apiPlan: plan.apiPlan,
  componentLibraryPlan: plan.componentLibraryPlan,
  visualSystem: plan.visualSystem,
  interactionRequirements: plan.interactionRequirements,
  loadingStates: plan.loadingStates,
  emptyStates: plan.emptyStates,
  errorStates: plan.errorStates,
  acceptanceCriteria: plan.acceptanceCriteria,
  buildConstraints: plan.buildConstraints
});

const summarizeBuildQuality = (files: ParsedFile[], plan: ImplementationPlan, issues: BuildValidationIssue[]): BuildValidationEnvelope => {
  const html = files.find((file) => file.name.toLowerCase() === 'index.html')?.content.toLowerCase() || '';
  const requiredPages = plan.routes.length >= 2 || plan.pageBlueprints.length >= 2;
  const summary = {
    hasNavigation: !issues.some((issue) => issue.code === 'missing_app_shell' || issue.code === 'unbound_navigation'),
    hasRequiredPageDepth: requiredPages ? plan.routes.length >= 2 || /data-route|router|navigate|history\.pushstate/.test(html) : true,
    hasReusableComponents: /component|class=|function\s+[A-Z]/i.test(html),
    hasInteractiveControls: !issues.some((issue) => issue.code === 'dead_button' || issue.code === 'dead_form'),
    hasStatefulFlow: !issues.some((issue) => issue.code === 'missing_data_backing' || issue.code === 'missing_output_feedback_surface'),
    hasLoadingEmptyErrorStates: !issues.some((issue) => issue.code === 'unresolved_loading_state'),
    hasDesignConsistencySignals: !issues.some((issue) => issue.code === 'unstyled_ui' || issue.code === 'low_content_density')
  };
  const errors: string[] = [];
  if (!summary.hasNavigation) errors.push('Missing or unbound navigation.');
  if (!summary.hasRequiredPageDepth) errors.push('Multiple pages required but shallow single-page output detected.');
  if (!summary.hasInteractiveControls) errors.push('Dead controls detected.');
  if (!summary.hasStatefulFlow) errors.push('Stateful workflow is missing or incomplete.');
  if (!summary.hasLoadingEmptyErrorStates) errors.push('Loading/empty/error states are incomplete.');
  if (!summary.hasDesignConsistencySignals) errors.push('Design consistency and density checks failed.');
  return {
    valid: errors.length === 0,
    summary,
    errors
  };
};

const DEFAULT_STAGE_TIMEOUTS_MS: Required<NonNullable<RunBuildPipelineOptions['timeoutsMs']>> = {
  validation: 12_000,
  planning: 90_000,
  generating: 180_000,
  polishing: 90_000,
  packaging: 30_000,
};

const withTimeout = async <T>(promise: Promise<T>, timeoutMs: number, stage: string): Promise<T> => {
  let timeoutRef: ReturnType<typeof setTimeout> | null = null;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timeoutRef = setTimeout(() => reject(new Error(`Stage timeout: ${stage} exceeded ${timeoutMs}ms`)), timeoutMs);
  });
  try {
    return await Promise.race([promise, timeoutPromise]);
  } finally {
    if (timeoutRef) clearTimeout(timeoutRef);
  }
};

export const runBuildPipeline = async (prompt: string, options?: RunBuildPipelineOptions): Promise<BuildPipelineResult> => {
  const stageTimeouts = { ...DEFAULT_STAGE_TIMEOUTS_MS, ...(options?.timeoutsMs ?? {}) };
  const emit = (event: BuildPipelineStageEvent) => options?.onStageEvent?.(event);
  emit({ stage: 'spec_loaded', message: 'Build prompt received and scaffold selected.' });
  const category = inferAppCategory(prompt);
  const draftBuildSpec = inferMissingSpecFields({
    summary: prompt,
    appCategory: mapLegacyCategoryToBuildSpec(category),
  });
  const normalizedBuildSpec = validateBuildSpec(draftBuildSpec).data ?? draftBuildSpec;
  const scaffold = selectScaffold(normalizedBuildSpec);
  const isBudgetTracker = isBudgetTrackerPrompt(prompt);
  const stageErrors: Array<{ stage: 'product-spec' | 'architect' | 'builder'; errors: string[] }> = [];
  const stageRetries: Record<'product-spec' | 'architect' | 'builder', number> = {
    'product-spec': 0,
    architect: 0,
    builder: 0
  };

  let spec = fallbackSpec(prompt, category);
  if (isBudgetTracker) {
    spec = {
      ...spec,
      productSummary: 'Personal budget tracker with local persistence and visual spending analytics.',
      requiredFeatures: [
        'Add income and expense transactions',
        'Display running balance with positive/negative color states',
        'Filter transactions by type and category',
        'Render animated canvas donut chart for expenses',
        'Persist and delete transactions using localStorage'
      ]
    };
  }
  let plan = fallbackPlan(category);
  plan.templateFamily = scaffold.family;
  plan.routes = scaffold.routeStructure.map((path, index) => ({
    path,
    page: path === '/' ? 'Home' : path.replace(/[\/[\]]/g, ' ').trim() || `Route ${index + 1}`,
  }));
  plan.componentLibraryPlan = [...new Set([...plan.componentLibraryPlan, ...scaffold.sharedComponents])];
  plan.loadingStates = [...new Set([...plan.loadingStates, 'Loading seeded data for first render'])];
  plan.emptyStates = [...new Set([...plan.emptyStates, 'No records yet, use primary action to create one'])];
  plan.errorStates = [...new Set([...plan.errorStates, 'Primary workflow failed, show recovery CTA'])];
  if (isBudgetTracker) {
    plan = {
      ...plan,
      appCategory: 'dashboard',
      templateFamily: 'dashboard/internal tool',
      capabilities: [
        'Transaction CRUD',
        'Running balance calculations',
        'Interactive filters',
        'Animated canvas data visualization',
        'localStorage persistence'
      ]
    };
  }

  if (isBudgetTracker) {
    const files = enforcePremiumBuildBaseline(buildBudgetTrackerTemplate('Personal Budget Tracker'), 'Personal Budget Tracker');
    const issues = validateGeneratedApp(files);
    const buildChecks = summarizeBuildQuality(files, plan, issues);
    const qualityIteration = buildQualityIteration(1, issues);
    return {
      spec,
      plan,
      files,
      rawOutput: files.map((file) => `[FILE: ${file.name}]\n${file.content}`).join('\n\n'),
      validation: {
        passed: issues.every((i) => i.severity !== 'error'),
        issues,
        attemptedRepair: false,
        stageErrors,
        stageRetries,
        buildChecks,
        qualityLoop: {
          iterations: 1,
          maxIterations: 3,
          history: [qualityIteration],
          finalAverage: qualityIteration.average
        }
      }
    };
  }

  emit({ stage: 'validation_started', message: 'Structured validation started.' });
  const validationStartedAt = Date.now();
  try {
    const productSpecPrompt = await getPrompt('product-spec');
    const specRaw = await withTimeout(
      chatWithLlm([{ role: 'user', content: buildSpecPrompt(prompt, category, productSpecPrompt) }], 'You are a product spec compiler. Output strict JSON only.'),
      stageTimeouts.validation,
      'product-spec generation',
    );
    const specJson = extractJsonBlock(specRaw || '');
    if (specJson) {
      const parsedSpec = JSON.parse(specJson) as ProductSpec;
      let validation = validateProductSpec(parsedSpec);
      let latestRaw = specRaw;
      if (!validation.valid) {
        stageRetries['product-spec'] += 1;
        const retryRaw = await chatWithLlm([{ role: 'user', content: buildSchemaRetryPrompt('product-spec', latestRaw || '', validation.errors) }], 'You are a strict JSON repair engine.');
        latestRaw = retryRaw || latestRaw;
        const retryJson = extractJsonBlock(latestRaw || '');
        if (retryJson) {
          validation = validateProductSpec(JSON.parse(retryJson));
        }
      }
      if (validation.valid) {
        spec = mapSpecIntoLegacyShape(spec, validation.data);
      } else {
        stageErrors.push({ stage: 'product-spec', errors: validation.errors });
      }
    } else {
      stageErrors.push({ stage: 'product-spec', errors: ['Model did not return parseable JSON for Product Spec stage.'] });
    }
  } catch (error) {
    console.warn('Spec generation fallback triggered:', error);
    stageErrors.push({ stage: 'product-spec', errors: ['Product Spec stage threw an exception before producing valid JSON.'] });
  }
  emit({ stage: 'validation_completed', message: 'Structured validation completed.', durationMs: Date.now() - validationStartedAt });

  emit({ stage: 'plan_generation_started', message: 'Architect planning started.' });
  const planningStartedAt = Date.now();
  try {
    const [architectPrompt, qualityBar] = await Promise.all([getPrompt('architect'), getPrompt('shared-quality-bar')]);
    const planRaw = await withTimeout(
      chatWithLlm([{ role: 'user', content: buildPlanPrompt(spec, category, architectPrompt, qualityBar) }], 'You are an engineering planning assistant. Output strict JSON only.'),
      stageTimeouts.planning,
      'architect planning',
    );
    const planJson = extractJsonBlock(planRaw || '');
    if (planJson) {
      const parsedPlan = JSON.parse(planJson) as StructuredImplementationPlan;
      let validation = validateImplementationPlan(parsedPlan);
      let latestRaw = planRaw;
      if (!validation.valid) {
        stageRetries.architect += 1;
        const retryRaw = await chatWithLlm([{ role: 'user', content: buildSchemaRetryPrompt('architect', latestRaw || '', validation.errors) }], 'You are a strict JSON repair engine.');
        latestRaw = retryRaw || latestRaw;
        const retryJson = extractJsonBlock(latestRaw || '');
        if (retryJson) {
          validation = validateImplementationPlan(JSON.parse(retryJson));
        }
      }
      if (validation.valid) {
        plan = mapPlanIntoLegacyShape(plan, validation.data);
      } else {
        stageErrors.push({ stage: 'architect', errors: validation.errors });
      }
    } else {
      stageErrors.push({ stage: 'architect', errors: ['Model did not return parseable JSON for Architect stage.'] });
    }
  } catch (error) {
    console.warn('Plan generation fallback triggered:', error);
    stageErrors.push({ stage: 'architect', errors: ['Architect stage threw an exception before producing valid JSON.'] });
  }
  emit({ stage: 'plan_generation_completed', message: 'Architect planning completed.', durationMs: Date.now() - planningStartedAt });

  const finalSpecValidation = validateProductSpec(projectLegacySpecToSchema(spec));
  const finalPlanValidation = validateImplementationPlan(projectLegacyPlanToSchema(plan));
  if (!finalSpecValidation.valid) {
    stageErrors.push({ stage: 'product-spec', errors: finalSpecValidation.errors });
  }
  if (!finalPlanValidation.valid) {
    stageErrors.push({ stage: 'architect', errors: finalPlanValidation.errors });
  }

  if (stageErrors.length > 0) {
    const failedIssues: BuildValidationIssue[] = [
      {
        code: 'stage_validation_failed',
        severity: 'error',
        message: 'Structured stage handoff validation failed. Builder was not executed.'
      }
    ];
    const qualityIteration = buildQualityIteration(1, failedIssues);
    return {
      spec,
      plan,
      files: [],
      rawOutput: '',
      validation: {
        passed: false,
        issues: failedIssues,
        attemptedRepair: false,
        stageErrors,
        stageRetries,
        qualityLoop: {
          iterations: 1,
          maxIterations: 3,
          history: [qualityIteration],
          finalAverage: qualityIteration.average
        }
      }
    };
  }

  const [builderPrompt, criticPrompt, qualityBar] = await Promise.all([
    getPrompt('builder'),
    getPrompt('critic'),
    getPrompt('shared-quality-bar'),
  ]);

  let rawOutput = '';
  emit({ stage: 'code_generation_started', message: 'Builder code generation started.' });
  const generationStartedAt = Date.now();
  try {
    rawOutput = await withTimeout(
      chatWithLlm([
        { role: 'user', content: buildCodePrompt(spec, plan, builderPrompt, qualityBar) }
      ], 'You are a senior full-stack web engineer. Build functional, honest, polished apps with real interactions.'),
      stageTimeouts.generating,
      'builder code generation',
    );
    emit({ stage: 'code_generation_completed', message: 'Builder code generation completed.', durationMs: Date.now() - generationStartedAt });

    emit({ stage: 'ui_polish_started', message: 'Critic polish started.' });
    const polishStartedAt = Date.now();
    const polishedOutput = await withTimeout(
      chatWithLlm([
        { role: 'user', content: buildPolishPrompt(rawOutput || '', spec, plan, criticPrompt, qualityBar) }
      ], 'You are the frontend quality gate. Return launch-ready polished UI while preserving behavior.'),
      stageTimeouts.polishing,
      'critic polish',
    );
    if (polishedOutput) {
      rawOutput = polishedOutput;
    }

    const visualSystemOutput = await withTimeout(
      chatWithLlm([
        { role: 'user', content: buildVisualSystemPrompt(rawOutput || '') }
      ], 'You are the Yacht Labs UI/UX design agent. Preserve functionality and significantly improve visual quality.'),
      stageTimeouts.polishing,
      'visual polish',
    );
    if (visualSystemOutput) {
      rawOutput = visualSystemOutput;
    }
    emit({ stage: 'ui_polish_completed', message: 'Critic polish completed.', durationMs: Date.now() - polishStartedAt });
  } catch (error) {
    emit({
      stage: error instanceof Error && error.message.includes('Stage timeout') ? 'timeout' : 'failure',
      message: 'Builder stage failed, falling back to guaranteed workspace template.',
      error: error instanceof Error ? error.message : String(error),
    });
    console.warn('Code generation fallback triggered:', error);
    const fallbackFiles = enforcePremiumBuildBaseline(
      buildGuaranteedWorkspaceTemplate(plan.templateFamily || 'Yacht Labs Workspace', prompt),
      plan.templateFamily || 'Yacht Labs Workspace'
    );
    const issues = validateGeneratedApp(fallbackFiles, { requireFullStack: shouldRequireFullStack(prompt) });
    const qualityIteration = buildQualityIteration(1, issues);
    return {
      spec,
      plan,
      files: fallbackFiles,
      rawOutput: fallbackFiles.map((file) => `[FILE: ${file.name}]\n${file.content}`).join('\n\n'),
      validation: {
        passed: issues.every((i) => i.severity !== 'error'),
        issues,
        attemptedRepair: true,
        qualityLoop: {
          iterations: 1,
          maxIterations: 3,
          history: [qualityIteration],
          finalAverage: qualityIteration.average
        }
      }
    };
  }

  const requireFullStack = shouldRequireFullStack(prompt);
  emit({ stage: 'packaging_started', message: 'Artifact packaging and validation started.' });
  const packagingStartedAt = Date.now();
  let contractIssues = validateArtifactContract(rawOutput || '');
  let strictParsed = parseGeneratedArtifactsStrict(rawOutput || '');
  let files = enforcePremiumBuildBaseline(strictParsed.files, plan.templateFamily || 'Yacht Labs App');
  let issues = [...contractIssues, ...validateGeneratedApp(files, { requireFullStack })];
  let attemptedRepair = false;
  const qualityIterations: BuildQualityIteration[] = [];

  const hasExtractionOrDeployValidationFailure = (): boolean =>
    Boolean(strictParsed.error) || issues.some((issue) => issue.code === 'artifact_contract_violation' || issue.code === 'deploy_blocker');

  if (hasExtractionOrDeployValidationFailure()) {
    attemptedRepair = true;
    stageRetries.builder += 1;
    const corrected = await chatWithLlm([
      { role: 'user', content: buildStructuredOutputCorrectionPrompt(rawOutput || '') }
    ], 'You are a strict HTML correction engine. Return only a complete standalone index.html document.');
    if (corrected) {
      rawOutput = corrected;
      contractIssues = validateArtifactContract(corrected);
      strictParsed = parseGeneratedArtifactsStrict(corrected);
      files = enforcePremiumBuildBaseline(strictParsed.files, plan.templateFamily || 'Yacht Labs App');
      issues = [...contractIssues, ...validateGeneratedApp(files, { requireFullStack })];
      const retrySucceeded = !hasExtractionOrDeployValidationFailure();
      console.info(`[buildEngine] Retry succeeded: ${retrySucceeded ? 'yes' : 'no'}`);
      if (!retrySucceeded) {
        const firstFailure = issues.find((issue) => issue.code === 'artifact_contract_violation' || issue.code === 'deploy_blocker');
        if (firstFailure) {
          console.warn(`[buildEngine] Validation failure reason: ${firstFailure.message}`);
        }
      }
    } else {
      console.info('[buildEngine] Retry succeeded: no (empty retry response)');
    }
  }

  const uiIssues = issues.filter((issue) => UI_QUALITY_CODES.includes(issue.code));
  if (uiIssues.length > 0) {
    const refined = await chatWithLlm([
      { role: 'user', content: buildRefinementPrompt(rawOutput || '', uiIssues, spec) }
    ], 'You are a principal product designer and frontend engineer. Keep behavior, elevate visual quality.');
    if (refined) {
      rawOutput = refined;
      contractIssues = validateArtifactContract(refined);
      strictParsed = parseGeneratedArtifactsStrict(refined);
      files = enforcePremiumBuildBaseline(strictParsed.files, plan.templateFamily || 'Yacht Labs App');
      issues = [...contractIssues, ...validateGeneratedApp(files, { requireFullStack })];
    }
  }

  if (issues.some((i) =>
    i.severity === 'error' ||
    i.code === 'dead_button' ||
    i.code === 'dead_form' ||
    i.code === 'missing_route_destination' ||
    i.code === 'unbound_navigation' ||
    i.code === 'missing_data_backing' ||
    i.code === 'missing_seed_data' ||
    i.code === 'unresolved_loading_state' ||
    i.code === 'unstyled_ui' ||
    i.code === 'missing_interaction_states'
  )) {
    attemptedRepair = true;
    stageRetries.builder += 1;
    const repaired = await chatWithLlm([{ role: 'user', content: buildRepairPrompt(rawOutput || '', issues) }], 'You are a code repair engine for generated web apps.');
    if (repaired) {
      rawOutput = repaired;
      contractIssues = validateArtifactContract(repaired);
      strictParsed = parseGeneratedArtifactsStrict(repaired);
      files = enforcePremiumBuildBaseline(strictParsed.files, plan.templateFamily || 'Yacht Labs App');
      issues = [...contractIssues, ...validateGeneratedApp(files, { requireFullStack })];
    }
  }

  const MAX_QUALITY_ITERATIONS = 3;
  for (let iteration = 1; iteration <= MAX_QUALITY_ITERATIONS; iteration += 1) {
    const critique = buildQualityIteration(iteration, issues);
    qualityIterations.push(critique);
    if (critique.average >= 8) break;
    attemptedRepair = true;
    stageRetries.builder += 1;
    const improvedOutput = await chatWithLlm(
      [{ role: 'user', content: buildIterativeImprovementPrompt(rawOutput || '', spec, critique, MAX_QUALITY_ITERATIONS) }],
      'You are a production-quality improvement engine. Preserve behavior and return corrected artifacts only.'
    );
    if (!improvedOutput) break;
    rawOutput = improvedOutput;
    contractIssues = validateArtifactContract(rawOutput);
    strictParsed = parseGeneratedArtifactsStrict(rawOutput);
    files = enforcePremiumBuildBaseline(strictParsed.files, plan.templateFamily || 'Yacht Labs App');
    issues = [...contractIssues, ...validateGeneratedApp(files, { requireFullStack })];
  }

  if (!files.length || issues.some((i) => i.severity === 'error')) {
    files = enforcePremiumBuildBaseline(
      buildGuaranteedWorkspaceTemplate(plan.templateFamily || 'Yacht Labs Workspace', prompt),
      plan.templateFamily || 'Yacht Labs Workspace'
    );
    issues = validateGeneratedApp(files, { requireFullStack: false });
    attemptedRepair = true;
    if (qualityIterations.length === 0) {
      qualityIterations.push(buildQualityIteration(1, issues));
    }
  }

  const safeRawOutput = files.map((file) => `[FILE: ${file.name}]\n${file.content}`).join('\n\n');
  const buildChecks = summarizeBuildQuality(files, plan, issues);
  emit({ stage: 'packaging_completed', message: 'Artifact packaging and validation completed.', durationMs: Date.now() - packagingStartedAt });
  emit({ stage: 'success', message: 'Build pipeline completed successfully.' });
  if (!buildChecks.valid) {
    stageErrors.push({ stage: 'builder', errors: buildChecks.errors });
  }

  return {
    spec,
    plan,
    files,
    rawOutput: safeRawOutput,
    validation: {
      passed: issues.every((i) => i.severity !== 'error'),
      issues,
      attemptedRepair,
      stageErrors,
      stageRetries,
      buildChecks,
      qualityLoop: {
        iterations: qualityIterations.length,
        maxIterations: 3,
        history: qualityIterations,
        finalAverage: qualityIterations.length ? qualityIterations[qualityIterations.length - 1].average : 0
      }
    }
  };
};
