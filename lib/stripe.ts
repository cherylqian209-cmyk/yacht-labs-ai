import Stripe from 'stripe';

if (!process.env.STRIPE_SECRET_KEY) {
  // Warn loudly at module load time so missing config surfaces immediately in logs.
  console.error('[stripe] STRIPE_SECRET_KEY is not set — Stripe calls will fail at runtime.');
}

// Stripe SDK v22+ throws if the key is empty, so we defer real initialization
// to request-time when the env var is available (e.g. on Vercel at runtime).
// During build, a proxy is returned so module evaluation does not throw.
export const stripe: Stripe = process.env.STRIPE_SECRET_KEY
  ? new Stripe(process.env.STRIPE_SECRET_KEY, { apiVersion: '2025-03-31.basil' })
  : (new Proxy({} as Stripe, {
      get(_target, prop) {
        throw new Error(
          `[stripe] Cannot call stripe.${String(prop)}() — STRIPE_SECRET_KEY is not set.`,
        );
      },
    }));
