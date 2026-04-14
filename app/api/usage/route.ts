import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireUser } from '@/lib/auth-guards';

export async function GET() {
  const guard = await requireUser();
  if ('error' in guard) return guard.error;

  const [recentEvents, totalTokens] = await Promise.all([
    prisma.usageEvent.findMany({
      where: { userId: guard.userId },
      orderBy: { createdAt: 'desc' },
      take: 100,
      select: { id: true, endpoint: true, tokensUsed: true, createdAt: true, projectId: true },
    }),
    prisma.usageEvent.aggregate({
      where: { userId: guard.userId },
      _sum: { tokensUsed: true },
      _count: true,
    }),
  ]);

  return NextResponse.json({
    summary: {
      requests: totalTokens._count,
      tokensUsed: totalTokens._sum.tokensUsed ?? 0,
    },
    events: recentEvents,
  });
}
