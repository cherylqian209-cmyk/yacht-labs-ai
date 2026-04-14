import OpenAI from 'openai';

export const resolveLlmConfig = () => {
  const openaiKey = process.env.OPENAI_API_KEY;
  if (!openaiKey) throw new Error('OPENAI_API_KEY is required.');
  return {
    apiKey: openaiKey,
    baseURL: process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1',
    model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
  };
};

export const callLlm = async (
  messages: { role: string; content: string }[],
  systemInstruction?: string
) => {
  const config = resolveLlmConfig();
  const openai = new OpenAI({ apiKey: config.apiKey, baseURL: config.baseURL });

  const formattedMessages = [
    ...(systemInstruction ? [{ role: 'system' as const, content: systemInstruction }] : []),
    ...messages.map((m) => ({
      role: (m.role === 'assistant' ? 'assistant' : 'user') as 'assistant' | 'user',
      content: m.content,
    })),
  ];

  const response = await openai.chat.completions.create({
    model: config.model,
    messages: formattedMessages,
    temperature: 0.7,
    max_tokens: 4096,
  });

  const content = response.choices[0]?.message?.content;
  if (!content) throw new Error('LLM returned empty content');
  return content;
};

export const sendError = (res: any, status: number, code: string, message: string, details: Record<string, unknown> = {}) => {
  return res.status(status).json({
    ok: false,
    error: { code, message, details, timestamp: new Date().toISOString() },
  });
};
