import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireUser } from '@/lib/auth-guards';
import { stripe } from '@/lib/stripe';

export async function POST() {
  try {
    const guard = await requireUser();
    if ('error' in guard) return guard.error;

    const user = await prisma.user.findUnique({
      where: { id: guard.userId },
      select: { id: true },
    });
    if (!user) {
      return NextResponse.json({ error: 'User profile not found.' }, { status: 404 });
    }

    const subscription = await prisma.subscription.findUnique({
      where: { userId: guard.userId },
      select: { stripeCustomerId: true },
    });

    if (!subscription?.stripeCustomerId) {
      return NextResponse.json(
        { error: 'No Stripe customer found. Complete checkout before managing billing.' },
        { status: 404 },
      );
    }

    const baseUrl = process.env.NEXTAUTH_URL || 'http://localhost:3000';
    const session = await stripe.billingPortal.sessions.create({
      customer: subscription.stripeCustomerId,
      return_url: `${baseUrl}/studio`,
    });

    return NextResponse.json({ url: session.url });
  } catch (error) {
    console.error('[billing/portal] Failed to create billing portal session:', error);
    return NextResponse.json({ error: 'Unable to create billing portal session.' }, { status: 500 });
  }
}
