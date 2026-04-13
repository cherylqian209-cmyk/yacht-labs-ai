const MAX_RETRIES = 3;
const INITIAL_RETRY_DELAY = 1000;

type ChatMessage = {
  role: string;
  content: string;
  fileData?: string;
  fileType?: string;
  files?: { url: string; name: string; type: string; data?: string }[];
};

const postJson = async (path: string, body: Record<string, unknown>) => {
  const response = await fetch(path, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const code = (payload as any)?.error?.code;
    const message = (payload as any)?.error?.message || `LLM request failed (HTTP ${response.status})`;
    throw new Error(code ? `${code}: ${message}` : message);
  }

  return payload;
};

export const getGeminiKey = () => '';

export async function callGeminiWithRetry<T>(fn: () => Promise<T>, retries = MAX_RETRIES, delay = INITIAL_RETRY_DELAY): Promise<T> {
  try {
    return await fn();
  } catch (error: any) {
    const message = error?.message || '';
    const isTransientError =
      message.includes('503') ||
      message.includes('Service Unavailable') ||
      message.includes('504') ||
      message.includes('Gateway Timeout') ||
      message.includes('429') ||
      message.includes('Too Many Requests') ||
      message.includes('timed out') ||
      message.includes('fetch failed') ||
      message.includes('Failed to fetch') ||
      message.toLowerCase().includes('network error');

    if (retries > 0 && isTransientError) {
      console.warn(`[llm-client] transient error, retrying in ${delay}ms`, { message });
      await new Promise((resolve) => setTimeout(resolve, delay));
      return callGeminiWithRetry(fn, retries - 1, delay * 2);
    }

    throw error;
  }
}

export const chatWithGemini = async (messages: ChatMessage[], systemInstruction?: string) => {
  const payload = await callGeminiWithRetry(() => postJson('/api/think/chat', {
    messages,
    systemInstruction,
  }));

  return payload.content as string;
};

export const generateDesignPrompt = async (
  target: 'app' | 'game' | 'simulator' | 'dashboard' | 'creative' | 'experience' | 'custom',
  context: string,
  files?: { data: string; type: string }[]
) => {
  const payload = await callGeminiWithRetry(() => postJson('/api/think/design-prompt', {
    target,
    context,
    files,
  }));

  return payload.content as string;
};
