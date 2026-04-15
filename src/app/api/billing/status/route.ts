import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth-guards';
import { getUserPlan } from '@/lib/subscription';

export async function GET() {
  const guard = await requireUser();
  if ('error' in guard) return guard.error;

  const plan = await getUserPlan(guard.userId);

  return NextResponse.json({
    plan: plan.plan,
    status: plan.status,
    nextRenewalDate: plan.currentPeriodEnd,
    cancelAtPeriodEnd: plan.cancelAtPeriodEnd,
  });
}
