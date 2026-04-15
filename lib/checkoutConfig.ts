export type StripeEnvironment = 'test' | 'live' | 'unknown';

export function resolveStripeEnvironment(secretKey?: string): StripeEnvironment {
  if (!secretKey) return 'unknown';
  if (secretKey.startsWith('sk_test_')) return 'test';
  if (secretKey.startsWith('sk_live_')) return 'live';
  return 'unknown';
}

export function resolvePlan(plan?: string): string {
  return plan || 'pro';
}

export function shouldAllowPromotionCodes(plan?: string): boolean {
  return resolvePlan(plan) === 'pro';
}

type BuildCheckoutSessionInput = {
  finalPriceId: string;
  userId: string;
  plan?: string;
  origin: string;
};

export function buildCheckoutSessionParams({
  finalPriceId,
  userId,
  plan,
  origin,
}: BuildCheckoutSessionInput) {
  const resolvedPlan = resolvePlan(plan);

  return {
    line_items: [
      {
        price: finalPriceId,
        quantity: 1,
      },
    ],
    mode: 'subscription' as const,
    allow_promotion_codes: shouldAllowPromotionCodes(resolvedPlan),
    success_url: `${origin}/studio/success?plan=${resolvedPlan}&session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${origin}/studio`,
    client_reference_id: userId,
    metadata: {
      userId,
      plan: resolvedPlan,
    },
  };
}
