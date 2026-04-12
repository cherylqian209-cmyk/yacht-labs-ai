import { chatWithGemini } from './gemini';

export type AppCategory = 'saas' | 'dashboard' | 'marketplace' | 'social' | 'game' | 'landing' | 'tool';

export interface AppSpec {
  productSummary: string;
  targetUsers: string[];
  requiredFeatures: string[];
  routes: Array<{ path: string; purpose: string }>;
  components: string[];
  actions: string[];
  dataModel: Array<{ entity: string; fields: string[] }>;
  frontendState: string[];
  backendNeeds: string[];
  integrations: string[];
  monetization: string;
  deploymentAssumptions: string[];
  fallbackBehavior: string[];
}

export interface ImplementationPlan {
  appCategory: AppCategory;
  capabilities: string[];
  pages: string[];
  userFlows: string[];
  edgeCases: string[];
  templateFamily: string;
  qualityDefaults: string[];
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
    | 'deploy_blocker';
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
  };
}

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
  'Use Tailwind CSS classes (CDN acceptable for single-file builds) and an intentional color system.',
  'Use Inter or Geist for primary typography with strong heading/body hierarchy.',
  'Use an app shell: top nav + content container, or sidebar + top bar for dashboard style apps.',
  'Follow consistent radius, border, shadow, and spacing rhythm based on 8px increments.',
  'Define hover, focus-visible, active, disabled, and loading states for controls.',
  'Style forms, cards, tables, badges, tabs, and alerts as cohesive components.'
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

const fallbackSpec = (prompt: string, category: AppCategory): AppSpec => ({
  productSummary: prompt.slice(0, 280),
  targetUsers: ['End users described in the prompt'],
  requiredFeatures: ['Core workflow', 'Primary CTA flow', 'Data listing and detail interactions'],
  requiredFeatures: ['Core workflow', 'Primary call-to-action', 'Data listing and detail interaction'],
  routes: [
    { path: '/', purpose: 'Primary app experience' },
    { path: '/settings', purpose: 'Preferences and account controls' }
  ],
  components: ['Top navigation', 'Primary content panel', 'Form controls', 'State feedback banners', 'Empty states'],
  components: ['Top navigation', 'Primary content panel', 'Form controls', 'State feedback banners'],
  actions: ['Create item', 'Update item', 'Filter content', 'Persist state locally'],
  dataModel: [{ entity: category === 'marketplace' ? 'Listing' : 'Record', fields: ['id', 'title', 'status', 'createdAt'] }],
  frontendState: ['Active route', 'Form values', 'Loading and error flags', 'Current filters'],
  backendNeeds: ['Optional auth', 'Optional persistence API'],
  integrations: [],
  monetization: 'Free preview with upgrade CTA if applicable',
  deploymentAssumptions: ['Runs as a static web app in modern browsers'],
  fallbackBehavior: ['If backend is unavailable, simulate with localStorage and disclose limitations in UI']
});

const fallbackPlan = (category: AppCategory): ImplementationPlan => ({
  appCategory: category,
  capabilities: ['Interactive UI controls', 'Data/state updates', 'Preview-ready HTML output'],
  pages: ['Home', 'Settings'],
  userFlows: ['User completes primary task in under 3 interactions'],
  edgeCases: ['Empty data', 'Validation errors', 'Unavailable backend'],
  templateFamily: TEMPLATE_GUIDANCE[category],
  qualityDefaults: [...BASELINE_QUALITY_DEFAULTS, ...DESIGN_SYSTEM_REQUIREMENTS]
  qualityDefaults: BASELINE_QUALITY_DEFAULTS
});

export const parseGeneratedFiles = (text: string): ParsedFile[] => {
  const files: ParsedFile[] = [];
  const parts = text.split(/\[\s*FILE:\s*(.*?)\s*\]/gi);

  if (parts.length === 1) {
    return [{ name: 'index.html', content: text.trim() }];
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
    files.push({ name, content });
  }

  return files.sort((a, b) => (a.name.toLowerCase() === 'index.html' ? -1 : b.name.toLowerCase() === 'index.html' ? 1 : 0));
};

export const validateGeneratedApp = (files: ParsedFile[]): BuildValidationIssue[] => {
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

  if (!/<html/i.test(html) || !/<body/i.test(html)) {
    issues.push({ code: 'deploy_blocker', severity: 'error', message: 'index.html appears malformed (missing html/body).' });
  }

  return issues;
};

const buildSpecPrompt = (prompt: string, category: AppCategory) => `
Convert this app request into a machine-readable JSON product specification.

User prompt:\n${prompt}\n
App category guess: ${category}

Return STRICT JSON with keys:
productSummary, targetUsers, requiredFeatures, routes, components, actions, dataModel, frontendState, backendNeeds, integrations, monetization, deploymentAssumptions, fallbackBehavior.

Requirements:
- routes: array of { path, purpose }
- dataModel: array of { entity, fields }
- Include edge cases and graceful fallback behavior when backend/integrations are unavailable.
- Keep it concise and implementation-ready.
`;

const buildPlanPrompt = (spec: AppSpec, category: AppCategory) => `
Given this app specification, output STRICT JSON implementation plan with keys:
appCategory, capabilities, pages, userFlows, edgeCases, templateFamily, qualityDefaults.

Category: ${category}
Spec:\n${JSON.stringify(spec, null, 2)}

Use templateFamily aligned to one of: SaaS product, dashboard/internal tool, marketplace, social/community app, game/interactive experience, landing page expandable product.
`;

const buildCodePrompt = (spec: AppSpec, plan: ImplementationPlan, originalPrompt: string) => `
Build a deployable web app as code files.

Original request:\n${originalPrompt}

Source of truth specification:\n${JSON.stringify(spec, null, 2)}

Implementation plan:\n${JSON.stringify(plan, null, 2)}

Output format rules:
- Return files using [FILE: filename] sections.
- MUST include [FILE: index.html].
- Build a polished, responsive, functional app. No fake controls.
- Build quality target: launch-ready modern SaaS UI, never raw browser-default styling.
- Every major button/form/tab/filter must have real behavior, explicit disabled reason, or be omitted.
- If backend is unavailable, simulate with localStorage/mock state and explicitly label this in UI copy.
- Include realistic empty/loading/error states.
- Keep imports internal or CDN-only if absolutely needed.
- Apply this design system baseline:
${DESIGN_SYSTEM_REQUIREMENTS.map((r) => `  - ${r}`).join('\n')}
- No explanatory prose, only files.
`;

const buildPolishPrompt = (output: string, spec: AppSpec, plan: ImplementationPlan) => `
Perform a dedicated UI polish pass on this generated app while preserving functionality.

Current output:\n${output}

Spec:\n${JSON.stringify(spec, null, 2)}

Plan:\n${JSON.stringify(plan, null, 2)}

Polish requirements:
- Upgrade visuals to cohesive, modern, trustworthy SaaS quality.
- Remove default browser-looking controls and raw text dumps.
- Ensure strong spacing, alignment, and section hierarchy.
- Ensure controls have hover/focus-visible/active/disabled/loading states.
- Keep responsive behavior for mobile/tablet/desktop.
- Keep preview honest about simulated backend capabilities.

Return only [FILE: ...] sections.
`;

- No explanatory prose, only files.
`;

const buildRepairPrompt = (output: string, issues: BuildValidationIssue[]) => `
Repair this generated web app output.

Current output:\n${output}

Detected issues:\n${issues.map((i) => `- [${i.severity}] ${i.code}: ${i.message}`).join('\n')}

Return corrected files in [FILE: ...] format. Keep same product intent and improve UX polish.
`;

export const runBuildPipeline = async (prompt: string): Promise<BuildPipelineResult> => {
  const category = inferAppCategory(prompt);

  let spec = fallbackSpec(prompt, category);
  try {
    const specRaw = await chatWithGemini([{ role: 'user', content: buildSpecPrompt(prompt, category) }], 'You are a product spec compiler. Output strict JSON only.');
    const specJson = extractJsonBlock(specRaw || '');
    if (specJson) {
      spec = { ...spec, ...(JSON.parse(specJson) as Partial<AppSpec>) };
    }
  } catch (error) {
    console.warn('Spec generation fallback triggered:', error);
  }

  let plan = fallbackPlan(category);
  try {
    const planRaw = await chatWithGemini([{ role: 'user', content: buildPlanPrompt(spec, category) }], 'You are an engineering planning assistant. Output strict JSON only.');
    const planJson = extractJsonBlock(planRaw || '');
    if (planJson) {
      plan = { ...plan, ...(JSON.parse(planJson) as Partial<ImplementationPlan>) };
    }
  } catch (error) {
    console.warn('Plan generation fallback triggered:', error);
  }

  let rawOutput = await chatWithGemini([
    { role: 'user', content: buildCodePrompt(spec, plan, prompt) }
  ], 'You are a senior full-stack web engineer. Build functional, honest, polished apps with real interactions.');

  const polishedOutput = await chatWithGemini([
    { role: 'user', content: buildPolishPrompt(rawOutput || '', spec, plan) }
  ], 'You are the frontend quality gate. Return launch-ready polished UI while preserving behavior.');
  if (polishedOutput) {
    rawOutput = polishedOutput;
  }

  let files = parseGeneratedFiles(rawOutput || '');
  let issues = validateGeneratedApp(files);
  let attemptedRepair = false;

  if (issues.some((i) =>
    i.severity === 'error' ||
    i.code === 'dead_button' ||
    i.code === 'dead_form' ||
    i.code === 'unstyled_ui' ||
    i.code === 'missing_interaction_states'
  )) {
  if (issues.some((i) => i.severity === 'error' || i.code === 'dead_button' || i.code === 'dead_form')) {
    attemptedRepair = true;
    const repaired = await chatWithGemini([{ role: 'user', content: buildRepairPrompt(rawOutput || '', issues) }], 'You are a code repair engine for generated web apps.');
    if (repaired) {
      rawOutput = repaired;
      files = parseGeneratedFiles(repaired);
      issues = validateGeneratedApp(files);
    }
  }

  return {
    spec,
    plan,
    files,
    rawOutput,
    validation: {
      passed: issues.every((i) => i.severity !== 'error'),
      issues,
      attemptedRepair
    }
  };
};
