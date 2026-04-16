import { NextResponse } from 'next/server';
import {
  processPromptWithModeGate,
  type BuilderStageLog,
  type BuilderAgentErrorResponse,
  type BuilderAgentRequest,
  type BuilderAgentResponse,
} from '@/src/lib/builderAgent';

const invalidRequest = (message: string, hint?: string) =>
  NextResponse.json<BuilderAgentErrorResponse>(
    {
      ok: false,
      error: {
        code: 'INVALID_REQUEST',
        message,
        hint,
      },
    },
    { status: 400 },
  );

export async function POST(req: Request) {
  const stageLogs: BuilderStageLog[] = [];
  const logStage = (entry: BuilderStageLog) => {
    stageLogs.push(entry);
    console.info('[builder.prompt.stage]', entry);
  };

  try {
    const body = (await req.json()) as Partial<BuilderAgentRequest>;
    const prompt = typeof body.prompt === 'string' ? body.prompt : '';
    const projectId = typeof body.projectId === 'string' ? body.projectId : '';

    if (!projectId.trim()) {
      return invalidRequest('projectId is required.', 'Pass the active project id from Builder screen route params.');
    }

    if (!prompt.trim()) {
      return invalidRequest('prompt is required.', 'Type a prompt in Agent Chat before sending.');
    }

    const response: BuilderAgentResponse = processPromptWithModeGate({
      prompt,
      projectId,
      currentSpec: body.currentSpec ?? null,
    }, logStage);

    return NextResponse.json(response, { status: 200 });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Spec generation failed.';
    console.error('[api/builder/spec] failed:', { error, stageLogs });

    return NextResponse.json<BuilderAgentErrorResponse>(
      {
        ok: false,
        error: {
          code: 'SPEC_GENERATION_FAILED',
          message,
          hint: 'Check server logs and request payload shape.',
        },
      },
      { status: 500 },
    );
  }
}
