import { callLlm, sendError } from '../_llm';

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    return sendError(res, 405, 'METHOD_NOT_ALLOWED', 'Method not allowed');
  }

  const { messages, systemInstruction } = req.body || {};

  if (!Array.isArray(messages) || messages.length === 0) {
    return sendError(res, 400, 'INVALID_REQUEST', 'messages must be a non-empty array');
  }

  try {
    const content = await callLlm(messages, systemInstruction);
    return res.json({ ok: true, content });
  } catch (error: any) {
    const message = error?.message || 'LLM call failed';
    if (message.includes('required')) {
      return sendError(res, 500, 'MISSING_API_KEY', message, { required: 'OPENAI_API_KEY' });
    }
    if (message.includes('401') || message.toLowerCase().includes('invalid api key')) {
      return sendError(res, 401, 'INVALID_API_KEY', 'Invalid API key for configured provider', { provider: 'openai' });
    }
    if (error?.status === 403 || message.toLowerCase().includes('permission')) {
      return sendError(res, 403, 'INSUFFICIENT_PERMISSIONS', `Insufficient permissions for model. model=${process.env.OPENAI_MODEL || 'gpt-4o-mini'}`, { provider: 'openai' });
    }
    return sendError(res, 500, 'LLM_CALL_FAILED', message);
  }
}
