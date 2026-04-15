const PROMPT_BASE_URL = '/prompts';

export type PromptKey = 'product-spec' | 'architect' | 'builder' | 'critic' | 'shared-quality-bar';

const FALLBACK_PROMPTS: Record<PromptKey, string> = {
  'product-spec': 'You are Stage 1 Product Spec Generator. Output strict JSON only.',
  architect: 'You are Stage 2 App Architect. Output strict JSON only.',
  builder: 'You are Stage 3 Builder. Output artifact payload only.',
  critic: 'You are Stage 4 Critic. Output repaired artifact only.',
  'shared-quality-bar': 'Build product-grade software workspace UI with no fake interactivity and no dead controls.'
};

const cache = new Map<PromptKey, string>();

export const getPrompt = async (key: PromptKey): Promise<string> => {
  const cached = cache.get(key);
  if (cached) return cached;

  const fileName = `${key}.system.md`.replace('shared-quality-bar.system.md', 'shared-quality-bar.md');
  const url = `${PROMPT_BASE_URL}/${fileName}`;

  try {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Prompt fetch failed: ${url}`);
    }
    const text = await response.text();
    const prompt = text.trim() || FALLBACK_PROMPTS[key];
    cache.set(key, prompt);
    return prompt;
  } catch (error) {
    console.warn('[promptRegistry] Falling back to inline prompt text.', { key, error });
    const fallback = FALLBACK_PROMPTS[key];
    cache.set(key, fallback);
    return fallback;
  }
};
