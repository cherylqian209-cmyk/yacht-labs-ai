import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import {
  SPEC_DOC_PATH,
  SPEC_VERSION_DOC_PATH,
  blankAppSpec,
  computeReadiness,
  normalizeSpec,
  type AppSpec,
  type ProjectSpecVersion,
} from '@/src/lib/appSpec';
import {
  SpecPersistenceError,
  mapDatabaseWriteError,
  payloadShapeKeys,
  stripUndefinedDeep,
  validateSpecInsertPayload,
  validateInitialSpecPayload,
  type SpecPersistenceDiagnostics,
} from '@/src/lib/specPersistence';
import { adminGetDocument, adminSetDocument } from '@/src/lib/firebaseAdminRest';
import { FirebaseAdminInitError, getAdminFirestore } from '@/src/lib/firebaseAdmin';

type CreateSpecRequestBody = {
  projectId?: string;
  specDocument?: AppSpec;
  source?: AppSpec['source']['lastModifiedBy'];
  firebaseAuthUid?: string | null;
  frontendFirebaseProjectId?: string;
  frontendFirestoreDatabaseId?: string;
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

  const baseSpec = blankAppSpec(projectId, body.specDocument.metadata?.name ?? body.specDocument.meta?.name ?? 'Untitled App');
  const normalized = normalizeSpec(stripUndefinedDeep({
    ...baseSpec,
    ...body.specDocument,
    meta: {
      ...baseSpec.meta,
      ...(body.specDocument.meta ?? {}),
    },
    metadata: {
      ...baseSpec.metadata,
      ...(body.specDocument.metadata ?? body.specDocument.meta ?? {}),
    },
    structure: {
      ...baseSpec.structure,
      ...(body.specDocument.structure ?? {}),
      pages: Array.isArray(body.specDocument.structure?.pages) ? body.specDocument.structure.pages : baseSpec.structure.pages,
      routes: Array.isArray(body.specDocument.structure?.routes) ? body.specDocument.structure.routes : baseSpec.structure.routes,
      navigation: body.specDocument.structure?.navigation ?? baseSpec.structure.navigation,
    },
    ui: {
      ...baseSpec.ui,
      ...(body.specDocument.ui ?? {}),
    },
    id: body.specDocument.id || `spec_${projectId}`,
    projectId,
    version: 1,
    source: {
      createdBy: body.source ?? 'plan',
      lastModifiedBy: body.source ?? 'plan',
    },
  } as AppSpec));

  const projectPath = `projects/${projectId}`;
  const specPath = SPEC_DOC_PATH(projectId);
  let adminInitMode: 'adc' | 'service_account_env' | null = null;
  let adminResolvedProjectId: string | null = null;
  const diagnosticsBase = {
    projectId,
    userId: authUid,
    workspaceId: null as string | null,
    runtime: 'server' as const,
    databaseClient: 'firebase-admin-sdk (server credentials)',
  };

  try {
    const admin = await getAdminFirestore();
    adminInitMode = admin.initMode;
    adminResolvedProjectId = admin.projectId;
    console.info('[builder.spec.admin.init]', {
      executingEnvironment: 'server',
      adminInitMode,
      projectIdResolvedByAdminSdk: adminResolvedProjectId,
      firestoreAdminClientInitialized: true,
    });
    console.info('[builder.spec.project.lookup]', {
      projectIdReceivedFromClient: projectId,
      targetPath: projectPath,
      firebaseProjectIdResolved: admin.projectId,
      databaseId: admin.databaseId,
      routeHandlerUsed: 'src/app/api/builder/spec/create/route.ts#POST',
      frontendFirebaseProjectId: body.frontendFirebaseProjectId ?? null,
      frontendFirestoreDatabaseId: body.frontendFirestoreDatabaseId ?? null,
    });

    const project = (await adminGetDocument(projectPath)) as { ownerId?: string; workspaceId?: string | null } | null;
    if (!project) {
      const newProjectDoc = {
        id: projectId,
        name: normalized.metadata?.name ?? normalized.meta?.name ?? 'Untitled Project',
        ownerId: authUid,
        workspaceId: null,
        createdAt: nowIso(),
        updatedAt: nowIso(),
      };
      console.info('[builder.spec.project.lookup]', {
        projectIdReceivedFromClient: projectId,
        targetPath: projectPath,
        action: 'project_missing_autocreate',
      });
      await adminSetDocument(projectPath, newProjectDoc);
    }
    const projectAfterEnsure = (await adminGetDocument(projectPath)) as { ownerId?: string; workspaceId?: string | null } | null;
    if (!projectAfterEnsure) {
      return NextResponse.json({ ok: false, error: { code: 'PROJECT_NOT_FOUND', message: 'Project not found after ensure.' } }, { status: 404 });
    }
    const ownerId = projectAfterEnsure.ownerId ?? null;
    const workspaceId = projectAfterEnsure.workspaceId ?? null;
    const isOwner = ownerId === authUid;
    let isWorkspaceMember = false;
    if (workspaceId && !isOwner) {
      const membership = await adminGetDocument(`users/${authUid}/ownership/${workspaceId}`);
      isWorkspaceMember = membership !== null;
    }
    if (!isOwner && !isWorkspaceMember) {
      return NextResponse.json({ ok: false, error: { code: 'PROJECT_ACCESS_DENIED', message: 'User lacks project access.' } }, { status: 403 });
    }

    const specInsertPayload = {
      ...normalized,
      ownerId: authUid,
      project_id: projectId,
      owner_id: ownerId,
      user_id: authUid,
      workspace_id: workspaceId,
      spec_json: normalized,
      created_at: normalized.createdAt,
      updated_at: normalized.updatedAt,
    };
    const preWriteValidation = validateSpecInsertPayload(specInsertPayload as Record<string, unknown>);
    const preWriteDiagnostics = {
      targetPath: specPath,
      payloadKeys: payloadShapeKeys(specInsertPayload),
      missingRequiredFields: preWriteValidation.missingRequiredFields,
      rejectingValidator: preWriteValidation.ok ? null : 'validateSpecInsertPayload',
      projectId,
      ownerId,
      version: specInsertPayload.version,
      hasSpecJson: Boolean(specInsertPayload.spec_json),
    };
    console.info('[builder.spec.persistence.server.prewrite]', preWriteDiagnostics);
    if (!preWriteValidation.ok) {
      return NextResponse.json(
        {
          ok: false,
          error: {
            code: 'SPEC_PAYLOAD_INVALID',
            message: 'Spec payload is missing required fields.',
            stage: 'write_spec_record',
            hint: `Missing required fields: ${preWriteValidation.missingRequiredFields.join(', ')}`,
          },
          missingRequiredFields: preWriteValidation.missingRequiredFields,
          rejectingValidator: 'validateSpecInsertPayload',
          validationErrorCodes: preWriteValidation.errorCodes,
          diagnostics: preWriteDiagnostics,
        },
        { status: 400 },
      );
    }
    const validated = validateInitialSpecPayload(normalized, { projectId, ownerId, workspaceId });
    const validatedSpecInsertPayload = {
      ...specInsertPayload,
      ...validated,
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

    logWrite('write_spec_record', specPath, validatedSpecInsertPayload);
    await adminSetDocument(specPath, validatedSpecInsertPayload);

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
        adminInitMode,
        projectIdResolvedByAdminSdk: adminResolvedProjectId,
        firestoreAdminClientInitialized: true,
        frontendFirebaseProjectId: body.frontendFirebaseProjectId ?? null,
        frontendFirestoreDatabaseId: body.frontendFirestoreDatabaseId ?? null,
      },
    });
  } catch (error) {
    if (error instanceof FirebaseAdminInitError) {
      return NextResponse.json(
        {
          ok: false,
          error: {
            code: error.code,
            message: error.message,
            stage: 'admin_init',
            hint: 'Configure ADC or FIREBASE_ADMIN_PROJECT_ID/FIREBASE_ADMIN_CLIENT_EMAIL/FIREBASE_ADMIN_PRIVATE_KEY.',
          },
          diagnostics: {
            executingEnvironment: 'server',
            adminInitMode,
            projectIdResolvedByAdminSdk: adminResolvedProjectId,
            firestoreAdminClientInitialized: false,
          },
        },
        { status: 500 },
      );
    }
    if (error instanceof SpecPersistenceError) {
      const missingRequiredFields = error.code === 'DB_MISSING_REQUIRED_FIELD'
        ? [error.message.replace('Missing required initial spec field: ', '').replace(/\.$/, '')]
        : [];
      return NextResponse.json(
        {
          ok: false,
          error: { code: error.code === 'DB_MISSING_REQUIRED_FIELD' ? 'SPEC_PAYLOAD_INVALID' : error.code, message: error.message, stage: error.stage, hint: error.hint },
          missingRequiredFields,
          rejectingValidator: 'validateInitialSpecPayload',
        },
        { status: 400 },
      );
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
    const normalizedCode = code === 'DB_MISSING_REQUIRED_FIELD' ? 'SPEC_PAYLOAD_INVALID' : code;
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: normalizedCode,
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
