import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { requireUser } from '@/lib/auth-guards';
import { writeAuditLog } from '@/lib/audit';

const schema = z.object({ keyId: z.string().cuid() });

export async function POST(request: Request) {
  const guard = await requireUser();
  if ('error' in guard) return guard.error;

  const body = await request.json();
  const parsed = schema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid payload' }, { status: 400 });
  }

  const key = await prisma.apiKey.findFirst({
    where: {
      id: parsed.data.keyId,
      userId: guard.userId,
      revokedAt: null,
    },
  });

  if (!key) {
    return NextResponse.json({ error: 'Key not found or already revoked' }, { status: 404 });
  }

  await prisma.apiKey.update({
    where: { id: key.id },
    data: { revokedAt: new Date() },
  });

  await writeAuditLog(guard.userId, 'api_key.revoked', { apiKeyId: key.id, prefix: key.prefix });

  return NextResponse.json({ success: true });
}
