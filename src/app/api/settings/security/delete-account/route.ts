/**
 * POST /api/settings/security/delete-account
 *
 * Logs an account deletion request.  Full deletion is handled
 * asynchronously (GDPR-compliant purge pipeline).
 */
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { writeAuditLog } from '@/lib/audit';

const schema = z.object({
  userId: z.string().min(1),
  email: z.string().email().optional().nullable(),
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
    return NextResponse.json({ error: 'userId is required' }, { status: 400 });
  }

  const { userId, email } = parsed.data;

  try {
    await writeAuditLog(userId, 'account.deletion_requested', { email });
    console.warn(`[delete-account] Deletion requested for user ${userId} (${email ?? 'no email'})`);

    // Cancel any active Stripe subscription so they are not billed after deletion.
    const sub = await prisma.subscription
      .findUnique({ where: { userId }, select: { stripeSubscriptionId: true } })
      .catch(() => null);

    if (sub?.stripeSubscriptionId) {
      // Dynamically import stripe to avoid issues if key is not set.
      const { stripe } = await import('@/lib/stripe');
      await stripe.subscriptions
        .cancel(sub.stripeSubscriptionId)
        .catch((err) =>
          console.error(`[delete-account] Failed to cancel subscription: ${err.message}`),
        );
    }

    return NextResponse.json({
      ok: true,
      message:
        'Your deletion request has been received. Your account and data will be removed within 30 days.',
    });
  } catch (err) {
    console.error('[delete-account] Error:', err);
    return NextResponse.json({ error: 'Failed to process deletion request' }, { status: 500 });
  }
}
