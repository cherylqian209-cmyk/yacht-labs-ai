/**
 * POST /api/settings/billing/manage
 *
 * Creates a Stripe Customer Portal session so the user can manage their
 * subscription, payment methods, and invoices.
 *
 * Accepts `userId` from the request body (Firebase uid). A proper
 * server-side token verification step should be added once Firebase Admin
 * SDK is integrated.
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
    select: { stripeCustomerId: true },
  });

  if (!subscription?.stripeCustomerId) {
    return NextResponse.json(
      { error: 'No Stripe customer found — complete a checkout first' },
      { status: 404 },
    );
  }

  const baseUrl =
    request.headers.get('origin') ||
    process.env.NEXTAUTH_URL ||
    'http://localhost:3000';

  try {
    const session = await stripe.billingPortal.sessions.create({
      customer: subscription.stripeCustomerId,
      return_url: `${baseUrl}/studio/settings?tab=billing`,
    });
    return NextResponse.json({ url: session.url });
  } catch (err) {
    console.error('[settings/billing/manage] Stripe error:', err);
    return NextResponse.json({ error: 'Failed to open billing portal' }, { status: 500 });
  }
}
