import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireUser } from '@/lib/auth-guards';

export async function GET() {
  const guard = await requireUser();
  if ('error' in guard) return guard.error;

  const keys = await prisma.apiKey.findMany({
    where: { userId: guard.userId },
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      name: true,
      prefix: true,
      createdAt: true,
      lastUsedAt: true,
      revokedAt: true,
      expiresAt: true,
    },
  });

  return NextResponse.json({ keys });
}
