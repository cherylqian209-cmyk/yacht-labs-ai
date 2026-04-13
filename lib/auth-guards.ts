import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { enforceUserRateLimit } from '@/lib/rate-limit';
import { prisma } from '@/lib/prisma';

export async function requireUser() {
  const session = await auth();
  const userId = session?.user?.id;

  if (!userId) {
    return { error: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) };
  }

  await prisma.user.upsert({
    where: { id: userId },
    update: {
      email: session.user?.email ?? undefined,
      name: session.user?.name ?? undefined,
    },
    create: {
      id: userId,
      email: session.user?.email,
      name: session.user?.name,
    },
  });

  if (!enforceUserRateLimit(userId)) {
    return { error: NextResponse.json({ error: 'Rate limit exceeded for user' }, { status: 429 }) };
  }

  return { userId, session };
}
