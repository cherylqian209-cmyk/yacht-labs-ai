/**
 * GET  /api/settings/api-keys?userId=<uid>   — list active API keys
 * POST /api/settings/api-keys               — create a new API key
 *
 * These routes are called from the React SPA Settings view using the
 * Firebase uid.  A proper server-side token verification step should be
 * added once Firebase Admin SDK is integrated.
 */
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { getUserPlan } from '@/lib/subscription';
import { generateRawApiKey, getApiKeyPrefix, hashApiKey } from '@/lib/api-key';
import { writeAuditLog } from '@/lib/audit';

// ---------------------------------------------------------------------------
// GET — list keys
// ---------------------------------------------------------------------------
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const userId = searchParams.get('userId');

  if (!userId) {
    return NextResponse.json({ error: 'userId query param is required' }, { status: 400 });
  }

  const rows = await prisma.apiKey.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      name: true,
      prefix: true,
      createdAt: true,
      lastUsedAt: true,
      revokedAt: true,
    },
  });

  const keys = rows.map((k) => ({
    id: k.id,
    label: k.name,
    prefix: k.prefix,
    createdAt: k.createdAt?.toISOString() ?? null,
    lastUsedAt: k.lastUsedAt?.toISOString() ?? null,
    status: k.revokedAt ? 'revoked' : 'active',
    revokedAt: k.revokedAt?.toISOString() ?? null,
  }));

  return NextResponse.json({ keys });
}

// ---------------------------------------------------------------------------
// POST — create key
// ---------------------------------------------------------------------------
const createSchema = z.object({
  userId: z.string().min(1),
  label: z.string().min(2).max(64),
  mode: z.enum(['live', 'test']).default('live'),
});

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid payload', details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const { userId, label, mode } = parsed.data;

  const plan = await getUserPlan(userId);
  const activeCount = await prisma.apiKey.count({ where: { userId, revokedAt: null } });

  if (activeCount >= plan.keyLimit) {
    return NextResponse.json(
      { error: `Key limit reached for ${plan.plan.toLowerCase()} plan (max ${plan.keyLimit})` },
      { status: 403 },
    );
  }

  const rawKey = generateRawApiKey(mode === 'live');
  const prefix = getApiKeyPrefix(rawKey);
  const hashedKey = await hashApiKey(rawKey);

  const created = await prisma.apiKey.create({
    data: { userId, name: label, prefix, hashedKey },
    select: { id: true, name: true, prefix: true, createdAt: true },
  });

  await writeAuditLog(userId, 'api_key.created', {
    apiKeyId: created.id,
    name: created.name,
    prefix: created.prefix,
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

  console.info(`[settings/api-keys] created key ${created.id} for user ${userId}`);
  return NextResponse.json({ key: rawKey, record }, { status: 201 });
}
