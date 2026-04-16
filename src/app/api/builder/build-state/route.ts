import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { BUILD_DOC_PATH, type BuildRecord } from '@/src/lib/appSpec';
import { adminGetDocument, adminSetDocument } from '@/src/lib/firebaseAdminRest';

type BuildPersistRequest = {
  projectId?: string;
  build?: BuildRecord;
};

export async function POST(req: Request) {
  const body = (await req.json()) as BuildPersistRequest;
  const projectId = body.projectId?.trim();
  if (!projectId || !body.build) {
    return NextResponse.json({ ok: false, error: 'projectId and build are required' }, { status: 400 });
  }

  const session = await auth();
  const userId = session?.user?.id ?? null;
  if (!userId) {
    return NextResponse.json({ ok: false, error: 'Authentication required' }, { status: 401 });
  }

  const projectPath = `projects/${projectId}`;
  const project = (await adminGetDocument(projectPath)) as { ownerId?: string } | null;
  if (project?.ownerId && project.ownerId !== userId) {
    return NextResponse.json({ ok: false, error: 'Project access denied' }, { status: 403 });
  }

  const buildPath = BUILD_DOC_PATH(projectId, body.build.id);
  await adminSetDocument(buildPath, body.build as unknown as Record<string, unknown>);
  await adminSetDocument(projectPath, {
    ownerId: project?.ownerId ?? userId,
    build: {
      status: body.build.status,
      lastSuccessfulBuildId: body.build.status === 'succeeded' ? body.build.id : null,
    },
    updatedAt: new Date().toISOString(),
  }, 'merge');

  return NextResponse.json({
    ok: true,
    diagnostics: {
      projectId,
      buildId: body.build.id,
      step: body.build.status,
      permissionMode: 'server_admin',
    },
  });
}
