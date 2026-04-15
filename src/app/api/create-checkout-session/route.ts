import { NextResponse } from 'next/server';
import { z } from 'zod';
import { stripe } from '@/lib/stripe';
import { buildCheckoutSessionParams } from '@/lib/checkoutConfig';
import { prisma } from '@/lib/prisma';

const schema = z.object({
  userId: z.string().min(1, 'userId is required'),
  plan: z.string().default('pro'),
  // priceId is optional — server falls back to STRIPE_PRICE_PRO_MONTHLY
  priceId: z.string().optional(),
});

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid payload', details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const { userId, plan } = parsed.data;

  // Resolve price ID: prefer explicit value → env var → 400
  const finalPriceId =
    (parsed.data.priceId && parsed.data.priceId.length > 0)
      ? parsed.data.priceId
      : process.env.STRIPE_PRICE_PRO_MONTHLY ?? '';

  if (!finalPriceId) {
    console.error('[create-checkout-session] No price ID available — set STRIPE_PRICE_PRO_MONTHLY');
    return NextResponse.json(
      { error: 'Stripe price ID is not configured. Set STRIPE_PRICE_PRO_MONTHLY.' },
      { status: 500 },
    );
  }

  const origin =
    request.headers.get('origin') ||
    process.env.NEXTAUTH_URL ||
    'http://localhost:3000';

  // Re-use existing Stripe customer when the user has already subscribed before
  const existingSub = await prisma.subscription
    .findUnique({ where: { userId }, select: { stripeCustomerId: true } })
    .catch(() => null);

  const sessionParams = {
    ...buildCheckoutSessionParams({ finalPriceId, userId, plan, origin }),
    ...(existingSub?.stripeCustomerId
      ? { customer: existingSub.stripeCustomerId }
      : {}),
  };

  try {
    const session = await stripe.checkout.sessions.create(sessionParams);
    console.info(`[create-checkout-session] created session ${session.id} for user ${userId}`);
    return NextResponse.json({ url: session.url });
  } catch (err) {
    console.error('[create-checkout-session] Stripe error:', err);
    return NextResponse.json({ error: 'Failed to create checkout session' }, { status: 500 });
  }
}
