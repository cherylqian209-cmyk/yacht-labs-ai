import { headers } from 'next/headers';
import { NextResponse } from 'next/server';
import type Stripe from 'stripe';
import { stripe } from '@/lib/stripe';
import { prisma } from '@/lib/prisma';

function mapStatus(status: Stripe.Subscription.Status) {
  switch (status) {
    case 'active':
      return 'ACTIVE';
    case 'trialing':
      return 'TRIALING';
    case 'past_due':
      return 'PAST_DUE';
    case 'canceled':
      return 'CANCELED';
    case 'unpaid':
      return 'UNPAID';
    case 'paused':
      return 'PAUSED';
    case 'incomplete':
      return 'INCOMPLETE';
    default:
      return 'INCOMPLETE_EXPIRED';
  }
}

function resolveCurrentPeriodEnd(subscription: Stripe.Subscription) {
  const periodEnd = subscription.items.data
    .map((item) => item.current_period_end)
    .filter((value): value is number => typeof value === 'number')
    .sort((a, b) => b - a)[0];

  return typeof periodEnd === 'number' ? new Date(periodEnd * 1000) : null;
}

export async function POST(request: Request) {
  const body = await request.text();
  const signature = (await headers()).get('stripe-signature');

  if (!signature || !process.env.STRIPE_WEBHOOK_SECRET) {
    return NextResponse.json({ error: 'Missing Stripe signature/secret' }, { status: 400 });
  }

  let event: Stripe.Event;

  try {
    event = stripe.webhooks.constructEvent(body, signature, process.env.STRIPE_WEBHOOK_SECRET);
  } catch {
    return NextResponse.json({ error: 'Invalid signature' }, { status: 400 });
  }

  if (event.type === 'customer.subscription.created' || event.type === 'customer.subscription.updated' || event.type === 'customer.subscription.deleted') {
    const subscription = event.data.object as Stripe.Subscription;
    const userId = subscription.metadata.userId;
    const currentPeriodEnd = resolveCurrentPeriodEnd(subscription);

    if (userId) {
      await prisma.subscription.upsert({
        where: { userId },
        update: {
          stripeCustomerId: String(subscription.customer),
          stripeSubscriptionId: subscription.id,
          status: mapStatus(subscription.status) as any,
          plan: subscription.status === 'active' || subscription.status === 'trialing' ? 'PRO' : 'FREE',
          currentPeriodEnd,
          cancelAtPeriodEnd: subscription.cancel_at_period_end,
        },
        create: {
          userId,
          stripeCustomerId: String(subscription.customer),
          stripeSubscriptionId: subscription.id,
          status: mapStatus(subscription.status) as any,
          plan: subscription.status === 'active' || subscription.status === 'trialing' ? 'PRO' : 'FREE',
          currentPeriodEnd,
          cancelAtPeriodEnd: subscription.cancel_at_period_end,
        },
      });
    }
  }

  return NextResponse.json({ received: true });
}
