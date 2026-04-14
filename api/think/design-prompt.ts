import { callLlm, sendError } from '../_llm';

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    return sendError(res, 405, 'METHOD_NOT_ALLOWED', 'Method not allowed');
  }

  const { target, context } = req.body || {};

  if (!context || typeof context !== 'string') {
    return sendError(res, 400, 'INVALID_REQUEST', 'context is required');
  }

  const prompt = `Build a polished ${target || 'web app'} concept and return only one complete [FILE: index.html] with inline CSS/JS. Idea: ${context}`;

  try {
    const content = await callLlm(
      [{ role: 'user', content: prompt }],
      'You are an expert frontend engineer and product designer. Return only final html.'
    );
    return res.json({ ok: true, content });
  } catch (error: any) {
    return sendError(res, 500, 'LLM_CALL_FAILED', error?.message || 'Failed to generate design prompt');
  }
}
