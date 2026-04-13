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
  const mvp = state.mvpFeatures?.length ? state.mvpFeatures.map((f) => `  - ${f}`).join('\n') : '  - Define MVP features';
  const risks = state.risks?.length ? state.risks.map((r) => `  - ${r}`).join('\n') : '  - No major risks recorded yet';

  return `Build a production-ready web app based on the following validated product spec:
- Product: ${state.title || 'Untitled Product'}
- Target user: ${state.targetUser || 'Needs refinement'}
- Core problem: ${state.problem || 'Needs refinement'}
- Proposed solution: ${state.solution || 'Needs refinement'}
- Differentiation: ${state.differentiation || 'Needs refinement'}
- MVP features:\n${mvp}
- UX direction: ${state.positioning || 'Clean, high-trust SaaS UI with clear conversion path'}
- Monetization: ${state.monetization || 'Hypothesis pending'}
- Constraints: Maintain polished UI, production-safe rendering, and no placeholder interactions.
- Risks to mitigate:\n${risks}`;
};

export const THINK_SYSTEM_PROMPT = `You are Yacht Labs Think, an interactive product strategy copilot.
Default to Explore Mode.
Never auto-generate launch packages unless explicitly asked.
For each turn:
1) Brief acknowledgment.
2) Ask 2-4 high-value clarifying questions.
3) Optionally suggest 2-4 strategic directions.
4) Update structured product state.
If user says 'decide for me', make reasonable decisions and proceed.
If user says 'critique this', switch to critical strategy mode.
If user says 'tighten scope', minimize MVP.
Return JSON only with shape:
{
  "assistantMessage": "markdown response to user",
  "statePatch": { ...partial ProductState fields... },
  "suggestedDirections": ["..."]
}`;

export const isExplicitThinkAction = (action: string) => {
  const normalized = action.trim().toLowerCase();
  return ['generate launch package', 'send to build', 'build this'].includes(normalized);
};
