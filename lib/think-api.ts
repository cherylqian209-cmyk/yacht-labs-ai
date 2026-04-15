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

export const requestChatCompletion = async (params: {
  messages: Array<{ role: 'assistant' | 'user'; content: string }>;
  systemInstruction?: string;
}) => {
  const config = resolveLlmConfig();
  const openai = new OpenAI({ apiKey: config.apiKey, baseURL: config.baseURL });
  const completion = await openai.chat.completions.create({
    model: config.model,
    messages: [
      ...(params.systemInstruction ? [{ role: 'system' as const, content: params.systemInstruction }] : []),
      ...params.messages,
    ],
    temperature: 0.7,
    max_tokens: 4096,
  });

  const content = completion.choices[0]?.message?.content;
  if (!content) throw new Error('LLM returned empty content');
  return content;
};
