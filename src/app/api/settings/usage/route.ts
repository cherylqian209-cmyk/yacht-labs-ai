/**
 * GET /api/settings/usage?userId=<uid>
 *
 * Returns aggregated usage stats for the user.
 */
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const userId = searchParams.get('userId');

  if (!userId) {
    return NextResponse.json({ error: 'userId query param is required' }, { status: 400 });
  }

  try {
    const usageAgg = await prisma.usageEvent.aggregate({
      where: { userId },
      _count: true,
      _sum: { tokensUsed: true },
    });

    return NextResponse.json({
      usage: {
        projects: 0,
        deployments: 0,
        acousticsEvents: 0,
        supportTickets: 0,
        requests: usageAgg._count,
        tokensUsed: usageAgg._sum.tokensUsed ?? 0,
      },
    });
  } catch (err) {
    console.error('[settings/usage] DB error:', err);
    return NextResponse.json({ error: 'Failed to fetch usage data' }, { status: 500 });
  }
}
