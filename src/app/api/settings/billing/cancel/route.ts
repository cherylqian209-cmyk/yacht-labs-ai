/**
 * POST /api/settings/billing/cancel
 *
 * Schedules the user's active subscription to cancel at the end of the
 * current billing period (cancel_at_period_end = true).  The webhook
 * handler will update the DB when Stripe confirms the cancellation.
 */
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { stripe } from '@/lib/stripe';
import { prisma } from '@/lib/prisma';

const schema = z.object({ userId: z.string().min(1) });

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'userId is required' }, { status: 400 });
  }

  const { userId } = parsed.data;

  const subscription = await prisma.subscription.findUnique({
    where: { userId },
    select: { stripeSubscriptionId: true, cancelAtPeriodEnd: true },
  });

  if (!subscription?.stripeSubscriptionId) {
    return NextResponse.json({ error: 'No active subscription found' }, { status: 404 });
  }

  if (subscription.cancelAtPeriodEnd) {
    return NextResponse.json(
      { ok: true, message: 'Subscription is already scheduled for cancellation.' },
    );
  }

  try {
    await stripe.subscriptions.update(subscription.stripeSubscriptionId, {
      cancel_at_period_end: true,
    });

    // Eagerly update the DB so the UI reflects the change immediately.
    await prisma.subscription.update({
      where: { userId },
      data: { cancelAtPeriodEnd: true },
    });

    console.info(`[settings/billing/cancel] scheduled cancellation for user ${userId}`);
    return NextResponse.json({
      ok: true,
      message: 'Your subscription will cancel at the end of the billing period.',
    });
  } catch (err) {
    console.error('[settings/billing/cancel] Stripe error:', err);
    return NextResponse.json({ error: 'Failed to cancel subscription' }, { status: 500 });
  }
}
