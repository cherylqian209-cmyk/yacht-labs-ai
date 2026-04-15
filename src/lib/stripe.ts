/**
 * Create a Stripe checkout session and redirect the user to the Stripe-hosted
 * payment page.
 *
 * @param userId  Firebase uid of the authenticated user.
 * @param plan    Target plan name (default: 'pro').
 * @param priceId Optional Stripe price ID.  When omitted the server falls back
 *                to STRIPE_PRICE_PRO_MONTHLY.
 */
export async function createCheckoutSession(
  userId: string,
  plan: string = 'pro',
  priceId: string = '',
): Promise<void> {
  const response = await fetch('/api/create-checkout-session', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userId, plan, priceId }),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data?.error || `Checkout failed (${response.status})`);
  }

  if (data.url) {
    window.location.href = data.url;
  } else {
    throw new Error('No checkout URL returned from server');
  }
}
