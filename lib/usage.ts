import { prisma } from '@/lib/prisma';

export async function writeUsageEvent(params: {
  userId: string;
  apiKeyId?: string;
  projectId?: string;
  endpoint: string;
  tokensUsed?: number;
}) {
  await prisma.usageEvent.create({
    data: {
      userId: params.userId,
      apiKeyId: params.apiKeyId,
      projectId: params.projectId,
      endpoint: params.endpoint,
      tokensUsed: params.tokensUsed,
    },
  });
}
