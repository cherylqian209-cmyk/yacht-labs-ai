import test from 'node:test';
import assert from 'node:assert/strict';
import { buildCheckoutSessionParams, resolveStripeEnvironment, shouldAllowPromotionCodes } from './checkoutConfig';

test('pro plan checkout sessions enable promotion codes', () => {
  const params = buildCheckoutSessionParams({
    finalPriceId: 'price_123',
    userId: 'user_123',
    plan: 'pro',
    origin: 'https://example.com',
  });

  assert.equal(params.allow_promotion_codes, true);
  assert.equal(params.metadata?.plan, 'pro');
});

test('non-pro plan checkout sessions disable promotion codes', () => {
  const params = buildCheckoutSessionParams({
    finalPriceId: 'price_123',
    userId: 'user_123',
    plan: 'free',
    origin: 'https://example.com',
  });

  assert.equal(params.allow_promotion_codes, false);
});

test('stripe env resolver detects test and live keys', () => {
  assert.equal(resolveStripeEnvironment('sk_test_abc'), 'test');
  assert.equal(resolveStripeEnvironment('sk_live_abc'), 'live');
  assert.equal(resolveStripeEnvironment(undefined), 'unknown');
});

test('promotion codes are expected for pro only', () => {
  assert.equal(shouldAllowPromotionCodes('pro'), true);
  assert.equal(shouldAllowPromotionCodes('free'), false);
});
