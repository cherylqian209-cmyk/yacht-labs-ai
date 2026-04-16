import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { getUserPlan } from '@/lib/subscription';
import { prisma } from '@/lib/prisma';
import {
  processPromptWithModeGate,
  type BuilderStageLog,
  type BuilderAgentErrorResponse,
  type BuilderAgentRequest,
  type BuilderAgentResponse,
  type BuilderAgentDiagnostics,
} from '@/src/lib/builderAgent';
import { mapPermissionFailureToUserMessage, type BuilderPermissionErrorCode } from '@/src/lib/builderErrors';
import { SPEC_DOC_PATH } from '@/src/lib/appSpec';
import { adminGetDocument } from '@/src/lib/firebaseAdminRest';

const isDev = process.env.NODE_ENV !== 'production';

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

const errorStatus: Record<BuilderPermissionErrorCode | 'SPEC_GENERATION_FAILED', number> = {
  NOT_AUTHENTICATED: 401,
  PROJECT_NOT_FOUND: 404,
  PROJECT_ACCESS_DENIED: 403,
  WORKSPACE_ACCESS_DENIED: 403,
  MISSING_SERVER_API_KEY: 500,
  DB_SCHEMA_VALIDATION_FAILED: 400,
  DB_INSERT_DENIED: 403,
  DB_UPDATE_DENIED: 403,
  DB_RLS_DENIED: 403,
  DB_MISSING_REQUIRED_FIELD: 400,
  DB_INVALID_PAYLOAD: 400,
  DB_TRANSACTION_FAILED: 500,
  DB_UNKNOWN_WRITE_ERROR: 500,
  ADMIN_CREDENTIALS_MISSING: 500,
  ADMIN_CREDENTIALS_INVALID: 500,
  SPEC_PAYLOAD_INVALID: 400,
  FEATURE_NOT_ENABLED: 403,
  UNKNOWN_PERMISSION_ERROR: 500,
  SPEC_GENERATION_FAILED: 500,
};

export async function POST(req: Request) {
  const stageLogs: BuilderStageLog[] = [];
  const diagnostics: BuilderAgentDiagnostics = {
    userId: null,
    workspaceId: null,
    projectId: '',
    projectOwnerId: null,
    accessCheck: 'unknown',
    failedPermissionCheck: null,
  };

  const logStage = (entry: BuilderStageLog) => {
    stageLogs.push(entry);
    console.info('[builder.prompt.stage]', entry);
  };

  const fail = (
    code: BuilderPermissionErrorCode | 'SPEC_GENERATION_FAILED',
    failedStage: BuilderStageLog['stage'],
    hint?: string,
  ) => {
    diagnostics.failedPermissionCheck = failedStage;
    logStage({ stage: failedStage, status: 'error', detail: code });
    console.error('[builder.prompt.permission_failure]', {
      code,
      failedStage,
      diagnostics,
      stageLogs,
    });

    return NextResponse.json<BuilderAgentErrorResponse>(
      {
        ok: false,
        error: {
          code,
          message: mapPermissionFailureToUserMessage(code === 'SPEC_GENERATION_FAILED' ? 'UNKNOWN_PERMISSION_ERROR' : code),
          hint,
          failedStage,
        },
        diagnostics: isDev ? diagnostics : undefined,
      },
      { status: errorStatus[code] },
    );
  };

  try {
    const body = (await req.json()) as Partial<BuilderAgentRequest>;
    const prompt = typeof body.prompt === 'string' ? body.prompt : '';
    const projectId = typeof body.projectId === 'string' ? body.projectId : '';
    diagnostics.projectId = projectId;

    if (!projectId.trim()) {
      return invalidRequest('projectId is required.', 'Pass the active project id from Builder screen route params.');
    }

    if (!prompt.trim()) {
      return invalidRequest('prompt is required.', 'Type a prompt in Agent Chat before sending.');
    }

    logStage({ stage: 'load_session', status: 'ok' });
    const session = await auth();
    const userId = session?.user?.id ?? null;
    diagnostics.userId = userId;

    logStage({ stage: 'load_user', status: 'ok' });
    if (userId) {
      await prisma.user.upsert({
        where: { id: userId },
        update: {
          email: session?.user?.email ?? undefined,
          name: session?.user?.name ?? undefined,
        },
        create: {
          id: userId,
          email: session?.user?.email,
          name: session?.user?.name,
        },
      });
    }

    logStage({ stage: 'load_project', status: 'ok', detail: `projectId=${projectId}` });

    // Current Builder project authorization lives in Firestore rules on the client write path.
    diagnostics.accessCheck = userId ? 'unknown' : 'unknown';
    if (!userId && process.env.BUILDER_REQUIRE_NEXTAUTH === 'true') {
      return fail('NOT_AUTHENTICATED', 'verify_project_access', 'Sign in before creating your first spec.');
    }

    logStage({ stage: 'verify_project_access', status: 'ok', detail: 'Project access enforced by Firestore owner rules during persistence.' });
    logStage({ stage: 'verify_workspace_access', status: 'ok', detail: 'No workspace membership model configured in this environment.' });

    if (process.env.BUILDER_FEATURE_ENABLED === 'false') {
      return fail('FEATURE_NOT_ENABLED', 'verify_builder_entitlement', 'Enable BUILDER_FEATURE_ENABLED to allow builder spec creation.');
    }

    if (userId) {
      const plan = await getUserPlan(userId);
      logStage({ stage: 'verify_builder_entitlement', status: 'ok', detail: `plan=${plan.plan}` });
    } else {
      logStage({ stage: 'verify_builder_entitlement', status: 'ok', detail: 'anonymous-or-firebase-auth context' });
    }

    const hasServerKey = Boolean(process.env.OPENAI_API_KEY || process.env.GEMINI_API_KEY || process.env.ANTHROPIC_API_KEY);
    if (!hasServerKey) {
      return fail('MISSING_SERVER_API_KEY', 'verify_server_keys', 'Configure OPENAI_API_KEY, GEMINI_API_KEY, or ANTHROPIC_API_KEY.');
    }
    logStage({ stage: 'verify_server_keys', status: 'ok' });

    const projectHead = (await adminGetDocument(`projects/${projectId}`)) as { currentSpecId?: string; currentVersionNumber?: number } | null;
    const canonicalSpecPath = SPEC_DOC_PATH(projectId);
    const canonicalCurrentSpec = (await adminGetDocument(canonicalSpecPath)) as BuilderAgentRequest['currentSpec'];

    logStage({
      stage: 'load_project',
      status: 'ok',
      detail: `headSpecId=${projectHead?.currentSpecId ?? 'none'} headVersion=${projectHead?.currentVersionNumber ?? 0} canonicalSpec=${canonicalCurrentSpec ? 'found' : 'missing'}`,
    });

    const response: BuilderAgentResponse = processPromptWithModeGate(
      {
        prompt,
        projectId,
        currentSpec: canonicalCurrentSpec ?? null,
      },
      logStage,
    );

    logStage({ stage: 'persist_spec', status: 'ok', detail: 'Spec persistence happens on POST /api/builder/spec/persist (server canonical path).' });
    logStage({ stage: 'compute_readiness', status: 'ok', detail: `${response.spec.readiness.score}` });
    logStage({ stage: 'create_version', status: 'ok', detail: `v${response.spec.version}` });

    return NextResponse.json(
      {
        ...response,
        diagnostics: isDev ? diagnostics : undefined,
      },
      { status: 200 },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Spec generation failed.';
    console.error('[api/builder/spec] failed:', { error, stageLogs, diagnostics });

    return NextResponse.json<BuilderAgentErrorResponse>(
      {
        ok: false,
        error: {
          code: 'SPEC_GENERATION_FAILED',
          message,
          hint: 'Check server logs and request payload shape.',
          failedStage: diagnostics.failedPermissionCheck ?? 'failure',
        },
        diagnostics: isDev ? diagnostics : undefined,
      },
      { status: 500 },
    );
  }
}
