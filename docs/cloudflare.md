# Hosting on Cloudflare Workers

The store runs on Cloudflare Workers through the OpenNext adapter, with Cloudflare D1 (SQLite) as the
database. `wrangler.jsonc` describes the **test store** (`rosegold-labs-test`): Stripe test mode, a
"Test store" banner and hidden from search engines (`NEXT_PUBLIC_STAGING=1`, set by the deploy script).

Local development is unchanged: `pnpm dev` and the GitHub Pages preview use the SQLite file in
`DATABASE_URL`. `src/lib/db.ts` picks D1 only when running on Cloudflare.

## Commands
| | |
|---|---|
| `pnpm cf:local` | build and run the Worker locally (local D1, secrets from `.dev.vars`) |
| `pnpm cf:deploy https://rosegold-labs-test.<subdomain>.workers.dev` | build and deploy |
| `pnpm cf:migrate --local` / `--remote` | apply `migrations/*.sql` to D1 |
| `pnpm cf:seed --local` / `--remote` | load the catalog from `prisma/dev.db` + a new admin login (refuses once there are orders) |
| `pnpm cf:types` | regenerate `cloudflare-env.d.ts` after editing `wrangler.jsonc` |

## One-time setup (test store)
1. `pnpm exec wrangler login`
2. `pnpm exec wrangler d1 create rosegold-labs-test`, then put the id in `wrangler.jsonc`.
3. `pnpm cf:migrate --remote` and `pnpm cf:seed --remote` (admin login lands in `.cf-test-admin.txt`).
4. Secrets (never in files the build can see; the adapter copies `.env*` into the bundle, which is
   why `scripts/cf-deploy.sh` moves `.env` aside while building):
   `pnpm exec wrangler secret put AUTH_SECRET` (`openssl rand -base64 32`),
   `STRIPE_SECRET_KEY` (test key), `STRIPE_WEBHOOK_SECRET` (from step 6).
5. `pnpm cf:deploy https://rosegold-labs-test.<subdomain>.workers.dev`
6. In Stripe (test mode), add a webhook endpoint `<site>/api/webhooks/stripe` for
   `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `invoice.paid`,
   `charge.refunded`; save its signing secret as `STRIPE_WEBHOOK_SECRET`.

## Things to know
- **D1 ignores transactions.** Code that writes several rows must be safe if it stops halfway.
  `recordOrder` writes the order first (the unique Stripe id stops duplicate webhooks) and only then
  moves stock.
- **Workers Paid plan ($5/month) needed.** Password checks (bcrypt, cost 12) use more CPU than the free
  plan's 10 ms per request.
- **Rate limits:** 5 login/sign-up tries and 10 form posts/checkouts per minute per IP
  (`ratelimits` in `wrangler.jsonc`, `src/lib/rate-limit.ts`).

## Going live (later)
Separate Worker and D1 database for production (copy the config block with a new name and id), live
Stripe keys and webhook, `STRIPE_AUTOMATIC_TAX=true` once Stripe Tax is set up, a custom domain, and a
deploy without `NEXT_PUBLIC_STAGING`.
