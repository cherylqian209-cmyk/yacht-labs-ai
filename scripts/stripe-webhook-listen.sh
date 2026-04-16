#!/usr/bin/env bash
set -euo pipefail

PORT="${PORT:-3000}"

if ! command -v stripe >/dev/null 2>&1; then
  echo "Stripe CLI is required. Install from https://stripe.com/docs/stripe-cli"
  exit 1
fi

stripe listen \
  --events checkout.session.completed,customer.subscription.created,customer.subscription.updated,customer.subscription.deleted \
  --forward-to "http://localhost:${PORT}/api/webhooks/stripe"
