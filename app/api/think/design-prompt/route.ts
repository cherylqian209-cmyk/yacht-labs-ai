import { NextResponse } from 'next/server';
import { requestChatCompletion } from '@/lib/think-api';

export async function POST(req: Request) {
  try {
    const { target, context } = await req.json();
    if (!context || typeof context !== 'string') {
      return NextResponse.json({ ok: false, error: { code: 'INVALID_REQUEST', message: 'context is required' } }, { status: 400 });
    }

    const prompt = `Build a polished ${target || 'web app'} concept and return only one complete [FILE: index.html] with inline CSS/JS. Idea: ${context}`;
    const content = await requestChatCompletion({
      messages: [{ role: 'user', content: prompt }],
      systemInstruction: 'You are an expert frontend engineer and product designer. Return only final html.',
    });

    return NextResponse.json({ ok: true, content });
  } catch (error: any) {
    const message = error?.message || 'Failed to generate design prompt';
    return NextResponse.json({ ok: false, error: { code: 'LLM_CALL_FAILED', message } }, { status: 502 });
  }
}
