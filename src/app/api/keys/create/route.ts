import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { requireUser } from '@/lib/auth-guards';
import { generateRawApiKey, getApiKeyPrefix, hashApiKey } from '@/lib/api-key';
import { getUserPlan } from '@/lib/subscription';
import { writeAuditLog } from '@/lib/audit';

const schema = z.object({
  name: z.string().min(2).max(64),
  mode: z.enum(['live', 'test']).default('live'),
  expiresAt: z.string().datetime().optional(),
});

export async function POST(request: Request) {
  const guard = await requireUser();
  if ('error' in guard) return guard.error;

  const body = await request.json();
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid payload', details: parsed.error.flatten() }, { status: 400 });
  }

  const { userId } = guard;
  const plan = await getUserPlan(userId);
  const activeCount = await prisma.apiKey.count({
    where: { userId, revokedAt: null },
  });

  if (activeCount >= plan.keyLimit) {
    return NextResponse.json({ error: `Key limit reached for ${plan.plan.toLowerCase()} plan` }, { status: 403 });
  }

  const rawKey = generateRawApiKey(parsed.data.mode === 'live');
  const prefix = getApiKeyPrefix(rawKey);
  const hashedKey = await hashApiKey(rawKey);

  const created = await prisma.apiKey.create({
    data: {
      userId,
      name: parsed.data.name,
      prefix,
      hashedKey,
      expiresAt: parsed.data.expiresAt ? new Date(parsed.data.expiresAt) : null,
    },
    select: {
      id: true,
      name: true,
      prefix: true,
      createdAt: true,
      expiresAt: true,
    },
  });

  await writeAuditLog(userId, 'api_key.created', { apiKeyId: created.id, name: created.name, prefix: created.prefix });

  return NextResponse.json({ ...created, key: rawKey }, { status: 201 });
}
