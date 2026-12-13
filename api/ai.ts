// Server-side proxy for OpenAI text generation.
//
// Runs as a Vercel serverless function at POST /api/ai, and is mounted on the
// same path by server.ts for local development. OPENAI_API_KEY stays on the
// server; the browser never sees it.
//
// Request body:
//   {
//     system?: string,
//     messages: { role: 'user' | 'assistant', content: string,
//                 attachments?: { data: string, mimeType: string, name?: string }[] }[],
//     tier?: 'fast' | 'pro',   // picks OPENAI_MODEL or OPENAI_MODEL_PRO
//     json?: boolean,          // ask for a JSON object response
//     maxTokens?: number
//   }
// Response: { text: string } or { error: string } with a non-2xx status.

const DEFAULT_MODEL = 'gpt-5-mini';
const DEFAULT_PRO_MODEL = 'gpt-5';
const MAX_ATTACHMENT_BYTES = 3 * 1024 * 1024;

type Attachment = { data: string; mimeType: string; name?: string };
type InMessage = { role: string; content: string; attachments?: Attachment[] };

const isReasoningModel = (model: string) => /^(gpt-5|o\d)/i.test(model);

function toContentParts(message: InMessage) {
  const attachments = (message.attachments || []).filter(
    (a) => a && typeof a.data === 'string' && a.data.length <= MAX_ATTACHMENT_BYTES * 1.4,
  );
  if (attachments.length === 0) return message.content;

  const parts: any[] = [{ type: 'text', text: message.content }];
  for (const a of attachments) {
    const base64 = a.data.includes(',') ? a.data.split(',')[1] : a.data;
    const dataUrl = `data:${a.mimeType};base64,${base64}`;
    if (a.mimeType.startsWith('image/')) {
      parts.push({ type: 'image_url', image_url: { url: dataUrl } });
    } else if (a.mimeType === 'application/pdf') {
      parts.push({ type: 'file', file: { filename: a.name || 'document.pdf', file_data: dataUrl } });
    } else if (a.mimeType.startsWith('text/') || a.mimeType === 'application/json') {
      const text = Buffer.from(base64, 'base64').toString('utf8');
      parts.push({ type: 'text', text: `\n[Attached file: ${a.name || 'file'}]\n${text}` });
    }
  }
  return parts;
}

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const apiKey = (process.env.OPENAI_API_KEY || '').trim();
  if (!apiKey) {
    res.status(500).json({ error: 'OPENAI_API_KEY is not configured on the server.' });
    return;
  }

  let body = req.body;
  if (typeof body === 'string') {
    try { body = JSON.parse(body); } catch { body = null; }
  }
  const messages: InMessage[] = Array.isArray(body?.messages) ? body.messages : [];
  if (messages.length === 0) {
    res.status(400).json({ error: 'messages is required.' });
    return;
  }

  const model = body.tier === 'pro'
    ? (process.env.OPENAI_MODEL_PRO || DEFAULT_PRO_MODEL)
    : (process.env.OPENAI_MODEL || DEFAULT_MODEL);

  const payload: any = {
    model,
    messages: [
      ...(body.system ? [{ role: 'system', content: String(body.system) }] : []),
      ...messages.map((m) => {
        const role = m.role === 'assistant' || m.role === 'model' ? 'assistant' : 'user';
        // OpenAI only accepts images/files on user messages.
        return { role, content: role === 'user' ? toContentParts(m) : String(m.content) };
      }),
    ],
    max_completion_tokens: Math.min(Number(body.maxTokens) || 16000, 32000),
  };
  if (body.json) payload.response_format = { type: 'json_object' };
  // Keep reasoning models responsive; the prompts already ask for step-by-step output where needed.
  if (isReasoningModel(model)) payload.reasoning_effort = 'low';

  try {
    const upstream = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(payload),
    });

    const data: any = await upstream.json().catch(() => ({}));
    if (!upstream.ok) {
      const message = data?.error?.message || `OpenAI request failed (${upstream.status})`;
      res.status(upstream.status).json({ error: message, status: upstream.status });
      return;
    }

    const choice = data?.choices?.[0];
    const text = choice?.message?.content || '';
    if (!text) {
      const reason = choice?.finish_reason === 'length'
        ? 'The model ran out of output tokens before answering. Try a shorter request.'
        : 'The model returned an empty response.';
      res.status(502).json({ error: reason });
      return;
    }
    res.status(200).json({ text });
  } catch (error: any) {
    console.error('OpenAI proxy error:', error);
    res.status(502).json({ error: error?.message || 'Failed to reach OpenAI.' });
  }
}
