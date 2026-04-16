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
import { applyPatches, type SpecPatch } from '@/src/lib/specPatch';
import { adminGetDocument, adminSetDocument } from '@/src/lib/firebaseAdminRest';

interface PersistSpecRequest {
  projectId?: string;
  mode?: 'create' | 'patch';
  source?: AppSpec['source']['lastModifiedBy'];
  specDocument?: AppSpec;
  patches?: SpecPatch[];
  firebaseAuthUid?: string | null;
}

const nowIso = () => new Date().toISOString();

export async function POST(req: Request) {
  const body = (await req.json()) as PersistSpecRequest;
  const projectId = body.projectId?.trim();
  if (!projectId) {
    return NextResponse.json({ ok: false, error: 'projectId is required' }, { status: 400 });
  }

  const session = await auth();
  const sessionUid = session?.user?.id ?? null;
  const userId = body.firebaseAuthUid ?? sessionUid;
  if (!userId) {
    return NextResponse.json({ ok: false, error: 'Authentication required' }, { status: 401 });
  }

  const projectPath = `projects/${projectId}`;
  const specPath = SPEC_DOC_PATH(projectId);

  const projectHead = (await adminGetDocument(projectPath)) as {
    ownerId?: string;
    currentSpecId?: string;
    currentVersionNumber?: number;
  } | null;

  if (projectHead && projectHead.ownerId && projectHead.ownerId !== userId) {
    return NextResponse.json({ ok: false, error: 'Project access denied' }, { status: 403 });
  }

  const currentSpec = (await adminGetDocument(specPath)) as AppSpec | null;
  const source = body.source ?? 'plan';
  let nextSpec: AppSpec;

  if (body.mode === 'create') {
    if (currentSpec) {
      return NextResponse.json({ ok: false, error: 'Spec already exists' }, { status: 409 });
    }
    if (!body.specDocument) {
      return NextResponse.json({ ok: false, error: 'specDocument is required for create mode' }, { status: 400 });
    }
    nextSpec = normalizeSpec({
      ...body.specDocument,
      projectId,
      version: 1,
      source: {
        createdBy: source,
        lastModifiedBy: source,
      },
      updatedAt: nowIso(),
    } as AppSpec);
  } else {
    if (!currentSpec) {
      return NextResponse.json({ ok: false, error: 'Cannot patch spec: no persisted spec exists for this project yet.' }, { status: 404 });
    }
    const patches = body.patches ?? [];
    if (patches.length === 0) {
      return NextResponse.json({ ok: false, error: 'patches are required for patch mode' }, { status: 400 });
    }
    nextSpec = normalizeSpec(applyPatches(normalizeSpec(currentSpec), patches, source));
  }

  const readiness = computeReadiness(nextSpec);
  const versionId = `v${nextSpec.version}`;
  const versionRecord: ProjectSpecVersion = {
    id: versionId,
    projectId,
    versionNumber: nextSpec.version,
    spec: nextSpec,
    createdAt: nextSpec.updatedAt,
    createdBy: source,
  };

  await adminSetDocument(specPath, nextSpec as unknown as Record<string, unknown>);
  await adminSetDocument(SPEC_VERSION_DOC_PATH(projectId, versionId), versionRecord as unknown as Record<string, unknown>);
  await adminSetDocument(projectPath, {
    ownerId: projectHead?.ownerId ?? userId,
    currentSpecId: nextSpec.id,
    currentSpecPath: specPath,
    currentVersionId: versionId,
    currentVersionNumber: nextSpec.version,
    readiness: readiness.score,
    readinessBlockers: readiness.blockers,
    updatedAt: nowIso(),
  }, 'merge');

  const persistedSpec = (await adminGetDocument(specPath)) as AppSpec | null;

  return NextResponse.json({
    ok: true,
    spec: persistedSpec,
    readiness,
    diagnostics: {
      projectId,
      projectHeadCurrentSpecId: nextSpec.id,
      projectHeadCurrentVersionNumber: nextSpec.version,
      canonicalSpecFound: Boolean(persistedSpec),
      storagePath: specPath,
      versionPath: SPEC_VERSION_DOC_PATH(projectId, versionId),
    },
  });
}
