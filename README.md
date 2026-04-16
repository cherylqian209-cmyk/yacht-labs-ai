# Yacht Labs App Generator (Next.js + Supabase + Stripe)

This project provides a production-focused AI app generator with Plan → Playground → Build → Deploy workflow, plus authenticated API key management, billing, and usage tracking.

## Stack

- Next.js App Router
- Supabase (Postgres + Auth + RLS) + Prisma server utilities
- NextAuth (OAuth)
- Stripe Billing Portal + Webhooks

## Environment variables

Use `.env.example` as a template.

Required vars:

- `DATABASE_URL`
- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- `SUPABASE_DB_URL`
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

## Supabase setup (required for project/build persistence)

Apply schema and RLS:

```bash
./scripts/setup-supabase.sql.sh
```

This runs `supabase/schema.sql`, which creates:

- `projects`
- `builds`
- `subscriptions`
- `ai_message_usage`

And ownership policies so users can only CRUD their own project/build/subscription records.

## Stripe webhook local development

```bash
./scripts/stripe-webhook-listen.sh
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
