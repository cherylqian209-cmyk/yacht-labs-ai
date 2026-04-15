/**
 * GET /api/settings/billing/status?userId=<uid>
 *
 * Returns the user's current billing plan and subscription status.
 */
import { NextResponse } from 'next/server';
import { getUserPlan } from '@/lib/subscription';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const userId = searchParams.get('userId');

  if (!userId) {
    return NextResponse.json({ error: 'userId query param is required' }, { status: 400 });
  }

  try {
    const plan = await getUserPlan(userId);
    return NextResponse.json({
      plan: plan.plan,
      status: plan.status,
      nextRenewalDate: plan.currentPeriodEnd,
      cancelAtPeriodEnd: plan.cancelAtPeriodEnd,
      keyLimit: plan.keyLimit,
    });
  } catch (err) {
    console.error('[settings/billing/status] DB error:', err);
    return NextResponse.json({ error: 'Failed to fetch billing status' }, { status: 500 });
  }
}
