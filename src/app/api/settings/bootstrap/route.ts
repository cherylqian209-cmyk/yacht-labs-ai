import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth-guards';
import { prisma } from '@/lib/prisma';
import { getUserPlan } from '@/lib/subscription';

export async function GET() {
  const guard = await requireUser();
  if ('error' in guard) return guard.error;

  const [keys, plan, usage] = await Promise.all([
    prisma.apiKey.findMany({
      where: { userId: guard.userId },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        name: true,
        prefix: true,
        createdAt: true,
        lastUsedAt: true,
        revokedAt: true,
      },
    }),
    getUserPlan(guard.userId),
    prisma.usageEvent.aggregate({ where: { userId: guard.userId }, _count: true, _sum: { tokensUsed: true } }),
  ]);

  return NextResponse.json({
    user: {
      id: guard.userId,
      email: guard.session?.user?.email,
      name: guard.session?.user?.name,
    },
    billing: plan,
    keys,
    usage: {
      requestCount: usage._count,
      tokensUsed: usage._sum.tokensUsed ?? 0,
    },
  });
}
