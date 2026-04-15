/**
 * POST /api/settings/api-keys/:id/rotate
 *
 * Atomically revokes the old key and creates a replacement with the same name.
 * Returns the new raw key value (shown to the user once).
 */
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { generateRawApiKey, getApiKeyPrefix, hashApiKey } from '@/lib/api-key';
import { writeAuditLog } from '@/lib/audit';

const schema = z.object({
  userId: z.string().min(1),
  label: z.string().min(2).max(64).optional(),
  mode: z.enum(['live', 'test']).default('live'),
});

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

  const { userId, label, mode } = parsed.data;

  const oldKey = await prisma.apiKey.findFirst({
    where: { id: keyId, userId, revokedAt: null },
  });

  if (!oldKey) {
    return NextResponse.json({ error: 'Active key not found' }, { status: 404 });
  }

  const rawKey = generateRawApiKey(mode === 'live');
  const newPrefix = getApiKeyPrefix(rawKey);
  const hashedKey = await hashApiKey(rawKey);
  const newName = label ?? oldKey.name;

  const created = await prisma.$transaction(async (tx) => {
    await tx.apiKey.update({ where: { id: oldKey.id }, data: { revokedAt: new Date() } });
    return tx.apiKey.create({
      data: { userId, name: newName, prefix: newPrefix, hashedKey },
      select: { id: true, name: true, prefix: true, createdAt: true },
    });
  });

  await writeAuditLog(userId, 'api_key.rotated', {
    oldApiKeyId: oldKey.id,
    newApiKeyId: created.id,
    newPrefix,
  });

  const record = {
    id: created.id,
    label: created.name,
    prefix: created.prefix,
    createdAt: created.createdAt?.toISOString() ?? null,
    lastUsedAt: null,
    status: 'active' as const,
    revokedAt: null,
  };

  console.info(`[settings/api-keys] rotated key ${oldKey.id} → ${created.id} for user ${userId}`);
  return NextResponse.json({ key: rawKey, record });
}
