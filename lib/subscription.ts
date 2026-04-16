import { PlanTier, SubscriptionStatus } from '@prisma/client';
import { prisma } from '@/lib/prisma';

export async function getUserPlan(userId: string) {
  const subscription = await prisma.subscription.findUnique({ where: { userId } });

  if (!subscription) {
    return {
      plan: PlanTier.FREE,
      status: SubscriptionStatus.INCOMPLETE,
      keyLimit: 1,
      projectLimit: 3,
      dailyAiMessageLimit: 10,
      customDomains: false,
      codeExport: false,
      currentPeriodEnd: null,
      cancelAtPeriodEnd: false,
    };
  }

  const isPro = subscription.plan === PlanTier.PRO && ['ACTIVE', 'TRIALING', 'PAST_DUE'].includes(subscription.status);

  return {
    plan: isPro ? PlanTier.PRO : PlanTier.FREE,
    status: subscription.status,
    keyLimit: isPro ? 10 : 1,
    projectLimit: isPro ? null : 3,
    dailyAiMessageLimit: isPro ? null : 10,
    customDomains: isPro,
    codeExport: isPro,
    currentPeriodEnd: subscription.currentPeriodEnd,
    cancelAtPeriodEnd: subscription.cancelAtPeriodEnd,
  };
}
