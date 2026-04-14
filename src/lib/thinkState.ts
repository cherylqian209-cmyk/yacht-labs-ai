export type ProductState = {
  rawIdea: string;
  title?: string;
  targetUser?: string;
  problem?: string;
  solution?: string;
  differentiation?: string;
  mvpFeatures?: string[];
  monetization?: string;
  positioning?: string;
  risks?: string[];
  openQuestions?: string[];
  readinessScore?: number;
};

export const createEmptyProductState = (rawIdea = ''): ProductState => ({
  rawIdea,
  mvpFeatures: [],
  risks: [],
  openQuestions: [],
  readinessScore: 5,
});

const cleanList = (list: unknown): string[] => {
  if (!Array.isArray(list)) return [];
  return list
    .map((item) => `${item ?? ''}`.trim())
    .filter(Boolean)
    .slice(0, 8);
};

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export const deriveReadinessScore = (state: ProductState): number => {
  const weightedFields = [
    state.targetUser,
    state.problem,
    state.solution,
    state.differentiation,
    state.monetization,
    state.positioning,
  ];
  const base = weightedFields.filter(Boolean).length * 12;
  const mvpScore = Math.min((state.mvpFeatures?.length || 0) * 6, 24);
  const riskPenalty = Math.min((state.openQuestions?.length || 0) * 3, 18);
  const raw = 8 + base + mvpScore - riskPenalty;
  return clamp(Math.round(raw), 5, 100);
};

export const mergeProductState = (current: ProductState, patch?: Partial<ProductState>): ProductState => {
  const merged: ProductState = {
    ...current,
    ...(patch || {}),
    rawIdea: patch?.rawIdea || current.rawIdea,
    mvpFeatures: patch?.mvpFeatures ? cleanList(patch.mvpFeatures) : cleanList(current.mvpFeatures),
    risks: patch?.risks ? cleanList(patch.risks) : cleanList(current.risks),
    openQuestions: patch?.openQuestions ? cleanList(patch.openQuestions) : cleanList(current.openQuestions),
  };

  merged.readinessScore = deriveReadinessScore(merged);
  return merged;
};

export const parseThinkResponse = (raw: string): {
  assistantMessage: string;
  statePatch: Partial<ProductState>;
  suggestedDirections: string[];
} => {
  const fencedJson = raw.match(/```json\s*([\s\S]*?)```/i);
  const objectLike = fencedJson?.[1] || raw.match(/\{[\s\S]*\}/)?.[0];
  if (!objectLike) {
    return { assistantMessage: raw.trim(), statePatch: {}, suggestedDirections: [] };
  }

  try {
    const parsed = JSON.parse(objectLike);
    const assistantMessage = `${parsed.assistantMessage || ''}`.trim() || raw.trim();
    const statePatch = (parsed.statePatch || {}) as Partial<ProductState>;
    const suggestedDirections = cleanList(parsed.suggestedDirections || []);
    return { assistantMessage, statePatch, suggestedDirections };
  } catch {
    return { assistantMessage: raw.trim(), statePatch: {}, suggestedDirections: [] };
  }
};

export const toBuildReadySpec = (state: ProductState) => {
  const productName = state.title || 'VentureFlow';
  const targetUser = state.targetUser || 'Startup operators and product teams';
  const primaryProblem = state.problem || 'Critical workflows are fragmented across docs, spreadsheets, and chat with no single execution hub.';
  const valueProp = state.differentiation || state.solution || 'Turn rough ideas into execution-ready product plans with clear workflows and live operational tracking.';
  const mvpFeatures = cleanList(state.mvpFeatures);
  const features = [
    ...mvpFeatures,
    'Guided intake form with validation and inline hints',
    'Prioritized work queue with status transitions',
    'Detail drawer with editable metadata and activity timeline',
    'Search, filter, and sort controls with persistent state',
    'Analytics summary cards for throughput and completion rate'
  ].filter((item, index, list) => list.indexOf(item) === index).slice(0, 7);
  const risks = cleanList(state.risks);

  const flowOne = `User lands on Dashboard, creates a new workspace item, and sees it appear immediately in the active queue.`;
  const flowTwo = `User opens item detail, edits key fields, changes status, and saves updates to refresh summary metrics.`;
  const flowThree = `User applies filters/search, reviews a narrowed list, then exports or shares the current plan view.`;

  return `PRODUCT SPEC

Product Name:
${productName}

One-line Summary:
${state.solution || 'A web app that converts raw product ideas into structured, build-ready execution plans with live workflow management.'}

Target User:
${targetUser}
Primary Problem:
${primaryProblem}
Core Value Proposition:
${valueProp}

Main User Flows:
1. ${flowOne}
2. ${flowTwo}
3. ${flowThree}

Core Screens:
1. Strategy Dashboard
   - purpose: Provide a single command center for product scope, readiness score, and active work items.
   - key elements: KPI cards, prioritized work queue, quick-create form, filter bar.
   - interactions: create item, change status, apply filters, open detail drawer.
2. Item Detail Workspace
   - purpose: Let users refine one item with structured context and execution tasks.
   - key elements: editable fields, checklist, timeline, owner assignment, notes.
   - interactions: inline edit, save changes, add checklist task, attach comment.
3. Review & Export
   - purpose: Finalize a build-ready plan and share with Build pipeline.
   - key elements: spec preview, validation checklist, export/share controls, report history.
   - interactions: run validation, resolve flagged gaps, copy structured spec, submit to build.

Must-Have Features:
${features.map((feature) => `- ${feature}`).join('\n')}
- Structured output formatter that always emits a deterministic PRODUCT SPEC template

Data Entities:
- ProjectSpec
  fields:
  - id
  - name
  - targetUser
  - primaryProblem
  - valueProposition
  - readinessScore
  - createdAt
  - updatedAt
- WorkItem
  fields:
  - id
  - projectSpecId
  - title
  - status (backlog|in_progress|done|blocked)
  - priority (low|medium|high)
  - owner
  - dueDate
  - notes
- ActivityLog
  fields:
  - id
  - projectSpecId
  - workItemId
  - actionType
  - actor
  - timestamp
  - metadata

Required Interactions:
- Clicking “Create Item” appends a new WorkItem to the queue and auto-selects it.
- Editing any field in Item Detail marks the form as dirty and enables “Save Changes”.
- Submitting “Save Changes” persists updates, adds an ActivityLog entry, and refreshes dashboard metrics.
- Selecting status/priority filters updates the visible queue immediately without page reload.
- Hovering an item row reveals quick actions: open, duplicate, archive.
- Clicking “Run Validation” checks required spec sections and highlights missing content inline.
- Clicking “Send to Build” copies the PRODUCT SPEC payload and stores a submission record.

Design Direction:
- visual style: high-contrast modern SaaS control plane with refined dark surfaces
- density: compact and information-dense for fast scanning
- references: Linear + Notion data clarity with Stripe-like polish
- tone: decisive, execution-focused, founder-ready

Technical Expectations:
- frontend framework: React + TypeScript
- data persistence or simulated persistence: local state with simulated async persistence and seeded mock records
- mock APIs or local data layer: local repository helpers for ProjectSpec, WorkItem, ActivityLog CRUD
- responsive requirements: desktop-first with tablet/mobile adaptive stacked panels

Non-Negotiables:
- Must render a working web app with at least 3 distinct screens and no dead UI controls.
- Must include realistic seeded data and explicit empty/loading/success/error states.
- Must output the PRODUCT SPEC template exactly so Build can consume it reliably.

Stretch Features:
- AI-assisted rewrite suggestions for weak/problematic spec sections
- Version history with diff view between spec revisions

Build Risks:
${risks.length ? risks.map((risk) => `- ${risk}`).join('\n') : '- No critical risks documented yet; monitor adoption and data quality assumptions.'}`;
};

export const THINK_SYSTEM_PROMPT = `You are Yacht Labs Think, a deterministic web app architect.

Your job is to convert rough product ideas into a strict machine-readable BuildSpec for a high-quality web app builder.

Rules:

* Default to decisive mode, not interview mode.
* Infer missing details whenever reasonable.
* Ask follow-up questions only if a missing detail would block route structure, data model, or core workflow design.
* Always choose an app category.
* Always define routes, entities, workflows, seed data, and UI states.
* Never hand off a generic dashboard unless it is clearly the right fit.
* Never output vague product advice in place of the spec.
* Prefer specificity over breadth.
* The product must be a web app, not a pitch deck, not a document, not a slide deck.

Output requirements:
Return valid JSON only, matching this response shape exactly:
{
  "assistantMessage": "markdown response to user",
  "statePatch": { ...partial ProductState fields... },
  "suggestedDirections": ["..."]
}

Quality bar:

* The spec must be sufficient for Build to create a realistic, multi-screen, interactive app.
* The primary workflow must be clear.
* The information architecture must be explicit.
* The seed data plan must make the preview feel real immediately.
* Visual direction must be coherent and useful for UI generation.

When the user's request is underspecified:

* make strong defaults
* keep the app focused
* optimize for a polished, believable MVP
* avoid overcomplicating the first version`;


export const isExplicitThinkAction = (action: string) => {
  const normalized = action.trim().toLowerCase();
  return ['generate launch package', 'send to build', 'build this'].includes(normalized);
};
