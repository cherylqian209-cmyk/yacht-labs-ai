import { NextResponse } from 'next/server';
import { requestChatCompletion } from '@/lib/think-api';

export async function POST(req: Request) {
  try {
    const { messages, systemInstruction } = await req.json();
    if (!Array.isArray(messages) || messages.length === 0) {
      return NextResponse.json({ ok: false, error: { code: 'INVALID_REQUEST', message: 'messages must be a non-empty array' } }, { status: 400 });
    }

    const content = await requestChatCompletion({
      messages: messages.map((message: any) => ({
        role: message.role === 'assistant' ? 'assistant' : 'user',
        content: String(message.content ?? ''),
      })),
      systemInstruction,
    });

    return NextResponse.json({ ok: true, content });
  } catch (error: any) {
    const message = error?.message || 'LLM call failed';
    const status = String(message).toLowerCase().includes('required') ? 500 : 502;
    return NextResponse.json({ ok: false, error: { code: 'LLM_CALL_FAILED', message } }, { status });
  }
}
