import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { requireUser } from '@/lib/auth-guards';
import { generateRawApiKey, getApiKeyPrefix, hashApiKey } from '@/lib/api-key';
import { writeAuditLog } from '@/lib/audit';

const schema = z.object({
  keyId: z.string().cuid(),
  mode: z.enum(['live', 'test']).default('live'),
});

export async function POST(request: Request) {
  const guard = await requireUser();
  if ('error' in guard) return guard.error;

  const body = await request.json();
  const parsed = schema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid payload' }, { status: 400 });
  }

  const oldKey = await prisma.apiKey.findFirst({
    where: { id: parsed.data.keyId, userId: guard.userId, revokedAt: null },
  });

  if (!oldKey) {
    return NextResponse.json({ error: 'Active key not found' }, { status: 404 });
  }

  const rawKey = generateRawApiKey(parsed.data.mode === 'live');
  const newPrefix = getApiKeyPrefix(rawKey);
  const hashedKey = await hashApiKey(rawKey);

  const created = await prisma.$transaction(async (tx) => {
    await tx.apiKey.update({ where: { id: oldKey.id }, data: { revokedAt: new Date() } });
    return tx.apiKey.create({
      data: {
        userId: guard.userId,
        name: oldKey.name,
        prefix: newPrefix,
        hashedKey,
      },
      select: { id: true, name: true, prefix: true, createdAt: true },
    });
  });

  await writeAuditLog(guard.userId, 'api_key.rotated', {
    oldApiKeyId: oldKey.id,
    newApiKeyId: created.id,
    newPrefix,
  });

  return NextResponse.json({ ...created, key: rawKey });
}
