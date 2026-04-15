import { headers } from 'next/headers';
import { NextResponse } from 'next/server';
import type Stripe from 'stripe';
import { stripe } from '@/lib/stripe';
import { prisma } from '@/lib/prisma';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function mapStatus(status: Stripe.Subscription.Status): string {
  switch (status) {
    case 'active':           return 'ACTIVE';
    case 'trialing':         return 'TRIALING';
    case 'past_due':         return 'PAST_DUE';
    case 'canceled':         return 'CANCELED';
    case 'unpaid':           return 'UNPAID';
    case 'paused':           return 'PAUSED';
    case 'incomplete':       return 'INCOMPLETE';
    default:                 return 'INCOMPLETE_EXPIRED';
  }
}

function resolveCurrentPeriodEnd(subscription: Stripe.Subscription): Date | null {
  const periodEnd = subscription.items.data
    .map((item) => item.current_period_end)
    .filter((v): v is number => typeof v === 'number')
    .sort((a, b) => b - a)[0];
  return typeof periodEnd === 'number' ? new Date(periodEnd * 1000) : null;
}

function isPaidStatus(status: Stripe.Subscription.Status): boolean {
  return status === 'active' || status === 'trialing';
}

// ---------------------------------------------------------------------------
// Subscription upsert — shared between multiple event types
// ---------------------------------------------------------------------------

async function upsertSubscription(
  subscription: Stripe.Subscription,
  userId: string,
): Promise<void> {
  const currentPeriodEnd = resolveCurrentPeriodEnd(subscription);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const status = mapStatus(subscription.status) as any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const plan: any = isPaidStatus(subscription.status) ? 'PRO' : 'FREE';

  await prisma.subscription.upsert({
    where: { userId },
    update: {
      stripeCustomerId: String(subscription.customer),
      stripeSubscriptionId: subscription.id,
      status,
      plan,
      currentPeriodEnd,
      cancelAtPeriodEnd: subscription.cancel_at_period_end,
    },
    create: {
      userId,
      stripeCustomerId: String(subscription.customer),
      stripeSubscriptionId: subscription.id,
      status,
      plan,
      currentPeriodEnd,
      cancelAtPeriodEnd: subscription.cancel_at_period_end,
    },
  });

  console.info(
    `[stripe-webhook] subscription upserted for user ${userId}: ` +
    `status=${subscription.status} plan=${plan} cancelAtPeriodEnd=${subscription.cancel_at_period_end}`,
  );
}

// ---------------------------------------------------------------------------
// POST handler
// ---------------------------------------------------------------------------

export async function POST(request: Request) {
  const body = await request.text();
  const signature = (await headers()).get('stripe-signature');

  if (!signature || !process.env.STRIPE_WEBHOOK_SECRET) {
    console.error('[stripe-webhook] Missing signature or STRIPE_WEBHOOK_SECRET');
    return NextResponse.json({ error: 'Missing Stripe signature or webhook secret' }, { status: 400 });
  }

  let event: Stripe.Event;

  try {
    event = stripe.webhooks.constructEvent(body, signature, process.env.STRIPE_WEBHOOK_SECRET);
  } catch (err) {
    console.error('[stripe-webhook] Signature verification failed:', err);
    return NextResponse.json({ error: 'Invalid webhook signature' }, { status: 400 });
  }

  console.info(`[stripe-webhook] received event: ${event.type} (${event.id})`);

  try {
    switch (event.type) {
      // ------------------------------------------------------------------
      // checkout.session.completed — user successfully paid on Stripe's
      // hosted checkout page.  The subscription object may not be fully
      // active yet, but we record the customer link so subsequent
      // subscription events can find the user.
      // ------------------------------------------------------------------
      case 'checkout.session.completed': {
        const session = event.data.object as Stripe.Checkout.Session;
        const userId = session.metadata?.userId ?? session.client_reference_id;

        if (!userId) {
          console.warn('[stripe-webhook] checkout.session.completed: no userId in metadata');
          break;
        }

        // Ensure the user row exists in our DB.
        await prisma.user.upsert({
          where: { id: userId },
          update: {},
          create: { id: userId },
        });

        if (session.subscription) {
          const sub = await stripe.subscriptions.retrieve(String(session.subscription));
          await upsertSubscription(sub, userId);
        } else if (session.customer) {
          // Store the customer ID even if subscription isn't live yet.
          await prisma.subscription.upsert({
            where: { userId },
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            update: { stripeCustomerId: String(session.customer) },
            create: {
              userId,
              stripeCustomerId: String(session.customer),
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              status: 'INCOMPLETE' as any,
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              plan: 'FREE' as any,
            },
          });
        }
        break;
      }

      // ------------------------------------------------------------------
      // Subscription lifecycle events
      // ------------------------------------------------------------------
      case 'customer.subscription.created':
      case 'customer.subscription.updated': {
        const subscription = event.data.object as Stripe.Subscription;
        const userId = subscription.metadata?.userId;

        if (!userId) {
          console.warn(
            `[stripe-webhook] ${event.type}: no userId in subscription metadata (${subscription.id})`,
          );
          break;
        }

        await upsertSubscription(subscription, userId);
        break;
      }

      case 'customer.subscription.deleted': {
        const subscription = event.data.object as Stripe.Subscription;
        const userId = subscription.metadata?.userId;

        if (!userId) {
          console.warn(
            `[stripe-webhook] customer.subscription.deleted: no userId in metadata (${subscription.id})`,
          );
          break;
        }

        // Downgrade to FREE on hard deletion.
        await prisma.subscription.update({
          where: { userId },
          data: {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            status: 'CANCELED' as any,
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            plan: 'FREE' as any,
            cancelAtPeriodEnd: false,
          },
        });

        console.info(`[stripe-webhook] subscription deleted for user ${userId} — downgraded to FREE`);
        break;
      }

      // ------------------------------------------------------------------
      // Invoice events — keep subscription state in sync with payments
      // ------------------------------------------------------------------
      case 'invoice.payment_succeeded': {
        const invoice = event.data.object as Stripe.Invoice;
        const subId = invoice.parent?.subscription_details?.subscription
          ? String(invoice.parent.subscription_details.subscription)
          : null;

        if (subId) {
          const sub = await stripe.subscriptions.retrieve(subId);
          const userId = sub.metadata?.userId;
          if (userId) {
            await upsertSubscription(sub, userId);
          }
        }
        break;
      }

      case 'invoice.payment_failed': {
        const invoice = event.data.object as Stripe.Invoice;
        const subId = invoice.parent?.subscription_details?.subscription
          ? String(invoice.parent.subscription_details.subscription)
          : null;

        if (subId) {
          const sub = await stripe.subscriptions.retrieve(subId);
          const userId = sub.metadata?.userId;
          if (userId) {
            // Reflect the past_due / unpaid state without clearing the plan yet.
            await upsertSubscription(sub, userId);
            console.warn(
              `[stripe-webhook] invoice.payment_failed for user ${userId} — sub ${subId}`,
            );
          }
        }
        break;
      }

      default:
        // Silently acknowledge events we don't handle.
        break;
    }
  } catch (err) {
    console.error(`[stripe-webhook] Error processing event ${event.type}:`, err);
    // Return 200 to prevent Stripe from retrying events that fail due to
    // our own errors (e.g. DB transient).  Log and alert instead.
    return NextResponse.json({ received: true, warning: 'Handler error — check logs' });
  }

  return NextResponse.json({ received: true });
}
