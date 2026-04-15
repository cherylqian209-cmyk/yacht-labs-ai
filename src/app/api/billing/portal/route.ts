import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireUser } from '@/lib/auth-guards';
import { stripe } from '@/lib/stripe';

export async function GET() {
  const guard = await requireUser();
  if ('error' in guard) return guard.error;

  const subscription = await prisma.subscription.findUnique({ where: { userId: guard.userId } });

  if (!subscription?.stripeCustomerId) {
    return NextResponse.json({ error: 'No Stripe customer found for user' }, { status: 404 });
  }

  const baseUrl = process.env.NEXTAUTH_URL || 'http://localhost:3000';

  const session = await stripe.billingPortal.sessions.create({
    customer: subscription.stripeCustomerId,
    return_url: `${baseUrl}/settings?tab=billing`,
  });

  return NextResponse.json({ url: session.url });
}
