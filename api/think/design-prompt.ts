import OpenAI from 'openai';

const resolveLlmConfig = () => {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw new Error('OPENAI_API_KEY is required.');
  return {
    apiKey,
    baseURL: process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1',
    model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
  };
};

const sendError = (res: any, status: number, code: string, message: string, details: Record<string, unknown> = {}) =>
  res.status(status).json({ ok: false, error: { code, message, details, timestamp: new Date().toISOString() } });

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') return sendError(res, 405, 'METHOD_NOT_ALLOWED', 'Method not allowed');

  const { target, context } = req.body || {};

  if (!context || typeof context !== 'string') {
    return sendError(res, 400, 'INVALID_REQUEST', 'context is required');
  }

  const prompt = `Build a polished ${target || 'web app'} concept and return only one complete [FILE: index.html] with inline CSS/JS. Idea: ${context}`;

  try {
    const config = resolveLlmConfig();
    const openai = new OpenAI({ apiKey: config.apiKey, baseURL: config.baseURL });

    const completion = await openai.chat.completions.create({
      model: config.model,
      messages: [
        { role: 'system', content: 'You are an expert frontend engineer and product designer. Return only final html.' },
        { role: 'user', content: prompt },
      ],
      temperature: 0.7,
      max_tokens: 4096,
    });

    const content = completion.choices[0]?.message?.content;
    if (!content) throw new Error('LLM returned empty content');

    return res.json({ ok: true, content });
  } catch (err: any) {
    const message = err?.message || 'Failed to generate design prompt';
    if (message.includes('required')) return sendError(res, 500, 'MISSING_API_KEY', message);
    if (err?.status === 401 || message.toLowerCase().includes('invalid api key')) {
      return sendError(res, 401, 'INVALID_API_KEY', 'Invalid API key', { provider: 'openai' });
    }
    if (err?.status === 403 || message.toLowerCase().includes('permission')) {
      return sendError(res, 403, 'INSUFFICIENT_PERMISSIONS', message, { model: process.env.OPENAI_MODEL || 'gpt-4o-mini' });
    }
    return sendError(res, 500, 'LLM_CALL_FAILED', message);
  }
}
