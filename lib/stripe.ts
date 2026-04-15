import Stripe from 'stripe';

if (!process.env.STRIPE_SECRET_KEY) {
  // Warn loudly at module load time so missing config surfaces immediately in logs.
  console.error('[stripe] STRIPE_SECRET_KEY is not set — Stripe calls will fail at runtime.');
}

export const stripe = new Stripe(process.env.STRIPE_SECRET_KEY ?? '', {
  apiVersion: '2025-03-31.basil',
});
