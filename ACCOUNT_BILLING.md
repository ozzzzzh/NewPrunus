# Accounts, workspace sync, usage quotas and billing

This deployment uses a single Node server with an embedded SQLite database
(`node:sqlite`, available in Node 22.13+). Data is stored in
`data/skilltrail.sqlite` by default. WAL mode, foreign keys and a 5 second busy
timeout are enabled. The module layout keeps SQL access in `server/db.mjs`,
`server/billing.mjs`, `server/usage.mjs` and `server/community-store.mjs` so a
later move to PostgreSQL only touches these modules.

## Server setup

- Node 22.13 or newer is required (`node:sqlite`).
- SQLite database: `SKILLTRAIL_DB` (default `data/skilltrail.sqlite`).
- Sessions: HttpOnly `SameSite=Lax` cookie (`SESSION_COOKIE_NAME`, default
  `st_session`). In HTTPS production set `SESSION_COOKIE_SECURE=true` and
  `APP_ORIGIN=https://your.domain`.
- Passwords use scrypt (N=16384, r=8, p=1) with per-user random salts.
- Email: set `RESEND_API_KEY` and `MAIL_FROM` (a sender on a domain verified in
  Resend, e.g. `Skilltrail <no-reply@example.com>`) to send verification/reset
  links. Without both values, accounts are auto-verified and action links are
  written to the server journal (`journalctl -u skilltrail`) for operators.
- When `REQUIRE_EMAIL_VERIFICATION=1` and email delivery is configured,
  registration creates an unverified account and does **not** create a session:
  the user must open the emailed link before signing in. Login rejects
  unverified accounts and the Auth/Billing screens can resend the verification
  email. Set `MAIL_REPLY_TO=support@example.com` if replies should reach the
  forwarded support mailbox.
- Rate limiting and email verification/login protections are built into the
  account, materials and community APIs.

## Plans and quotas

Plans live in `server/plans.mjs`:

| Plan | Price | Courses/month | Tokens/month | Materials | Community publishing |
| --- | --- | --- | --- | --- | --- |
| Free | ¥0 | 1 | 300,000 | no | no |
| Basic | ¥29 | 10 | 3,000,000 | yes | yes |
| Pro | ¥59 | 30 | 8,000,000 | yes | yes |

Prices can be overridden with `PLAN_BASIC_PRICE_CENTS` and
`PLAN_PRO_PRICE_CENTS`. LLM operations reserve estimated tokens before the
request (and one course credit for `outline`/`generate`), then settle against
the provider's reported `usage` after every request, including JSON repair and
truncation retries. Reservations are released on errors; token usage is still
charged when the provider returned a response. Per-user and global concurrency
limits are enforced (`LLM_MAX_CONCURRENT`, default 12).

## API outline

- `POST /api/auth/register`, `/login`, `/logout`, `/demo`
- `POST /api/auth/verify-email`, `/resend-verification`, `/forgot-password`,
  `/reset-password`, `/delete-account`
- `GET /api/auth/me`, `GET /api/account/overview`
- `GET/PUT /api/data` (optimistic `version`; conflicts return HTTP 409 with the
  current workspace so the client can merge)
- `GET /api/billing/plans`, `POST /api/billing/checkout`,
  `POST /api/billing/mock/complete`, `POST /api/billing/mock/cancel`,
  `POST /api/billing/portal`, `POST /api/billing/webhook`
- All `/api/llm/*` POST endpoints require a session and enforce plan quota.
- `/api/materials/url` and community publish/update/feedback/report require a
  session; community publish/update require the plan's sharing flag.

## Billing modes

- `BILLING_MODE=disabled`: checkout returns 503.
- `BILLING_MODE=mock`: test-only checkout. The UI shows a clearly labelled test
  payment dialog; clicking it activates a 30-day mock subscription. **Do not use
  for real sales.** The deployed demo instance runs in this mode until Stripe
  keys are configured.
- `BILLING_MODE=stripe`: requires `STRIPE_SECRET_KEY`,
  `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_BASIC`, `STRIPE_PRICE_PRO`, and
  `APP_ORIGIN`. Stripe Checkout and the customer portal use the hosted pages;
  webhooks are signature-verified and idempotent (`payment_events` table).
  Point the Stripe webhook at `POST {APP_ORIGIN}/api/billing/webhook` with
  events `checkout.session.completed`, `customer.subscription.*` and
  `invoice.payment_failed`.

## Backups

Back up `data/skilltrail.sqlite` (plus `-wal`/`-shm` during a live copy) with
`sqlite3`:

```bash
sqlite3 /opt/skilltrail/data/skilltrail.sqlite \
  ".backup '/opt/skilltrail/backups/skilltrail-$(date +%F).sqlite'"
```

Keep backups off the application disk. The legacy `data/community.json` file is
imported once into the `community_paths` SQLite table on first use and left in
place as a backup.
