import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import {
  SPEC_DOC_PATH,
  SPEC_VERSION_DOC_PATH,
  computeReadiness,
  normalizeSpec,
  type AppSpec,
  type ProjectSpecVersion,
} from '@/src/lib/appSpec';
import {
  SpecPersistenceError,
  mapDatabaseWriteError,
  payloadShapeKeys,
  validateInitialSpecPayload,
  type SpecPersistenceDiagnostics,
} from '@/src/lib/specPersistence';
import { adminGetDocument, adminSetDocument } from '@/src/lib/firebaseAdminRest';

type CreateSpecRequestBody = {
  projectId?: string;
  specDocument?: AppSpec;
  source?: AppSpec['source']['lastModifiedBy'];
  firebaseAuthUid?: string | null;
};

const nowIso = () => new Date().toISOString();

export async function POST(req: Request) {
  const body = (await req.json()) as CreateSpecRequestBody;
  const projectId = body.projectId?.trim();
  if (!projectId) {
    return NextResponse.json({ ok: false, error: { code: 'INVALID_REQUEST', message: 'projectId is required.' } }, { status: 400 });
  }
  if (!body.specDocument) {
    return NextResponse.json({ ok: false, error: { code: 'INVALID_REQUEST', message: 'specDocument is required.' } }, { status: 400 });
  }

  const session = await auth();
  const sessionUid = session?.user?.id ?? null;
  const authUid = body.firebaseAuthUid ?? sessionUid;
  if (!authUid) {
    return NextResponse.json({ ok: false, error: { code: 'NOT_AUTHENTICATED', message: 'Authenticated user is required.' } }, { status: 401 });
  }

  const normalized = normalizeSpec({
    ...body.specDocument,
    id: body.specDocument.id || `spec_${projectId}`,
    projectId,
    version: 1,
    source: {
      createdBy: body.source ?? 'plan',
      lastModifiedBy: body.source ?? 'plan',
    },
  } as AppSpec);

  const projectPath = `projects/${projectId}`;
  const specPath = SPEC_DOC_PATH(projectId);
  const diagnosticsBase = {
    projectId,
    userId: authUid,
    workspaceId: null as string | null,
    runtime: 'server' as const,
    databaseClient: 'firebase-admin-sdk (server credentials)',
  };

  try {
    const project = (await adminGetDocument(projectPath)) as { ownerId?: string; workspaceId?: string | null } | null;
    if (!project) {
      return NextResponse.json({ ok: false, error: { code: 'PROJECT_NOT_FOUND', message: 'Project not found.' } }, { status: 404 });
    }
    const ownerId = project.ownerId ?? null;
    const workspaceId = project.workspaceId ?? null;
    const isOwner = ownerId === authUid;
    let isWorkspaceMember = false;
    if (workspaceId && !isOwner) {
      const membership = await adminGetDocument(`users/${authUid}/ownership/${workspaceId}`);
      isWorkspaceMember = membership !== null;
    }
    if (!isOwner && !isWorkspaceMember) {
      return NextResponse.json({ ok: false, error: { code: 'PROJECT_ACCESS_DENIED', message: 'User lacks project access.' } }, { status: 403 });
    }

    const validated = validateInitialSpecPayload(normalized, { projectId, ownerId, workspaceId });
    const specInsertPayload = {
      ...validated,
      ownerId: authUid,
      project_id: projectId,
      owner_id: ownerId,
      user_id: authUid,
      workspace_id: workspaceId,
      spec_json: validated,
      created_at: validated.createdAt,
      updated_at: validated.updatedAt,
    };
    const versionRecord: ProjectSpecVersion = {
      id: `v${validated.version}`,
      projectId,
      versionNumber: validated.version,
      spec: validated,
      createdAt: validated.updatedAt,
      createdBy: body.source ?? 'plan',
    };
    const readiness = computeReadiness(validated);

    const logWrite = (stage: string, targetPath: string, payload: Record<string, unknown>) => {
      console.info('[builder.spec.persistence.server]', {
        stage,
        executingEnvironment: 'server',
        sdkType: 'firebase-admin-sdk',
        targetPath,
        authUid,
        payloadKeys: payloadShapeKeys(payload),
      });
    };

    logWrite('write_spec_record', specPath, specInsertPayload);
    await adminSetDocument(specPath, specInsertPayload);

    const projectHeadUpdate = {
      currentSpecId: validated.id,
      currentSpecPath: specPath,
      currentVersionId: versionRecord.id,
      currentVersionNumber: versionRecord.versionNumber,
      readiness: readiness.score,
      readinessBlockers: readiness.blockers,
      updatedAt: nowIso(),
    };
    logWrite('update_project_head_current_version', projectPath, projectHeadUpdate);
    await adminSetDocument(projectPath, projectHeadUpdate, 'merge');

    const versionPath = SPEC_VERSION_DOC_PATH(projectId, versionRecord.id);
    logWrite('create_initial_version_record', versionPath, versionRecord as unknown as Record<string, unknown>);
    await adminSetDocument(versionPath, versionRecord as unknown as Record<string, unknown>);

    return NextResponse.json({
      ok: true,
      diagnostic: {
        stage: 'write_spec_record',
        writeEnvironment: 'server',
        sdkType: 'firebase-admin-sdk',
        targetPath: specPath,
        authUid,
        permissionMode: 'server_admin_bypass_rules',
      },
    });
  } catch (error) {
    if (error instanceof SpecPersistenceError) {
      return NextResponse.json({ ok: false, error: { code: error.code, message: error.message, stage: error.stage, hint: error.hint } }, { status: 400 });
    }
    const diagnostics: SpecPersistenceDiagnostics = {
      ...diagnosticsBase,
      workspaceId: null,
      targetWriteDestination: specPath,
      operation: 'insert',
      payloadKeys: payloadShapeKeys(normalized),
      dbErrorCode: String((error as { code?: string })?.code ?? 'unknown'),
      dbErrorMessage: error instanceof Error ? error.message : 'Unknown server persistence failure.',
      failingConstraint: null,
    };
    const code = mapDatabaseWriteError(error, 'insert');
    return NextResponse.json(
      {
        ok: false,
        error: {
          code,
          message: diagnostics.dbErrorMessage,
          stage: 'write_spec_record',
          hint: diagnostics.failingConstraint,
        },
        diagnostics,
      },
      { status: code === 'DB_RLS_DENIED' ? 403 : 500 },
    );
  }
}
