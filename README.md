# Yacht Labs Settings Backend (Next.js + Prisma + Stripe)

This project provides a production-focused settings surface for Yacht Labs with authenticated API key management, billing, and usage tracking.

## Stack

- Next.js App Router
- PostgreSQL + Prisma
- NextAuth (OAuth)
- Stripe Billing Portal + Webhooks

## Environment variables

Use `.env.example` as a template.

Required vars:

- `DATABASE_URL`
- `NEXTAUTH_URL`
- `NEXTAUTH_SECRET`
- `GITHUB_ID`
- `GITHUB_SECRET`
- `STRIPE_SECRET_KEY`
- `STRIPE_WEBHOOK_SECRET`
- `STRIPE_PRICE_PRO_MONTHLY`

## Prisma migration steps

```bash
npm install
npx prisma generate
npx prisma migrate dev --name init_settings_backend
```

For production deployment:

```bash
npx prisma migrate deploy
```

## API routes

- `POST /api/keys/create`
- `GET /api/keys`
- `POST /api/keys/revoke`
- `POST /api/keys/rotate`
- `GET /api/billing/portal`
- `GET /api/billing/status`
- `POST /api/webhooks/stripe`
- `GET /api/usage`
- `GET /api/settings/bootstrap`

## Security behavior

- API keys generated server-side only.
- Raw key shown once on create/rotate.
- Database stores only `prefix` + `hashedKey`.
- Revoke is soft revoke (`revokedAt`).
- Free plan: max 1 active key.
- Pro plan: max 10 active keys.
- Audit logs for key create/revoke/rotate.
- In-memory rate limiting by user and key prefix.

## Architecture summary

- Route handlers enforce authentication and plan/rate constraints.
- Shared server utilities in `lib/*` centralize auth, key security, Stripe, usage, and audit logic.
- Prisma schema models ownership, subscriptions, usage telemetry, and audit trails.
- Settings UI in `app/settings/page.tsx` provides a full, responsive, tabbed management experience wired directly to API routes.
