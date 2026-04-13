import { PlanTier, SubscriptionStatus } from '@prisma/client';
import { prisma } from '@/lib/prisma';

export async function getUserPlan(userId: string) {
  const subscription = await prisma.subscription.findUnique({ where: { userId } });

  if (!subscription) {
    return {
      plan: PlanTier.FREE,
      status: SubscriptionStatus.INCOMPLETE,
      keyLimit: 1,
      currentPeriodEnd: null,
      cancelAtPeriodEnd: false,
    };
  }

  const isPro = subscription.plan === PlanTier.PRO && ['ACTIVE', 'TRIALING', 'PAST_DUE'].includes(subscription.status);

  return {
    plan: isPro ? PlanTier.PRO : PlanTier.FREE,
    status: subscription.status,
    keyLimit: isPro ? 10 : 1,
    currentPeriodEnd: subscription.currentPeriodEnd,
    cancelAtPeriodEnd: subscription.cancelAtPeriodEnd,
  };
}
