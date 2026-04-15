/**
 * POST /api/settings/api-keys/:id/revoke
 *
 * Revokes the specified API key if it belongs to the given user.
 */
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { writeAuditLog } from '@/lib/audit';

const schema = z.object({ userId: z.string().min(1) });

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id: keyId } = await params;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'userId is required' }, { status: 400 });
  }

  const { userId } = parsed.data;

  const key = await prisma.apiKey.findFirst({
    where: { id: keyId, userId, revokedAt: null },
  });

  if (!key) {
    return NextResponse.json({ error: 'Key not found or already revoked' }, { status: 404 });
  }

  await prisma.apiKey.update({
    where: { id: key.id },
    data: { revokedAt: new Date() },
  });

  await writeAuditLog(userId, 'api_key.revoked', { apiKeyId: key.id, prefix: key.prefix });

  console.info(`[settings/api-keys] revoked key ${key.id} for user ${userId}`);
  return NextResponse.json({ ok: true });
}
