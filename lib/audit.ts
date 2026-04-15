import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';

export async function writeAuditLog(userId: string, action: string, metadata: Record<string, unknown>) {
  await prisma.auditLog.create({
    data: {
      userId,
      action,
      metadata: metadata as Prisma.InputJsonValue,
    },
  });
}
