# Rosegold Labs: soap storefront

Next.js 16 (App Router) + Stripe Checkout + Prisma. SQLite locally, Postgres in production.

## Features
- 10 product pages with reviews (logged-in customers), recently viewed, low-stock / sold-out badges
- Slide-out cart with free-shipping progress bar ($70 threshold, set in `src/lib/config.ts`)
- 6-bar build-your-own Starter Bundle ($45)
- Subscribe & Save 10% (every 1/2/3 months), managed through the Stripe customer portal
- Stripe Checkout: cards, Apple Pay, Google Pay, Link, and any other methods enabled in the Stripe dashboard. Shipping address collection, standard/express rates, and Stripe Tax when enabled
- Email + password accounts with order history
- Admin portal (`/admin`): add, edit and hide products, set stock, view orders and update status
- Stock is re-checked at checkout and decremented atomically in the webhook. Out-of-stock items can't be ordered
- Policy pages: terms, privacy, refund, shipping, cancellation (**templates: have them reviewed before launch**)

## Run locally
```bash
corepack pnpm@10 install
cp .env.example .env          # fill AUTH_SECRET, ADMIN_PASSWORD, Stripe test keys
corepack pnpm@10 db:push      # create the SQLite db
corepack pnpm@10 db:seed      # 10 scents + admin account
corepack pnpm@10 dev
```

### Stripe (test mode)
1. Copy the secret key from https://dashboard.stripe.com/test/apikeys into `STRIPE_SECRET_KEY`.
2. Install the Stripe CLI and run `stripe listen --forward-to localhost:3000/api/webhooks/stripe`. Put the printed `whsec_...` in `STRIPE_WEBHOOK_SECRET`.
3. Pay with card `4242 4242 4242 4242`, any future date and any CVC.
4. Enable the Customer Portal (Settings → Billing → Customer portal) so subscribers can skip, change or cancel.
5. Optional: enable Stripe Tax, add your state registration, then set `STRIPE_AUTOMATIC_TAX="true"`.

Production webhook events: `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `invoice.paid`, `charge.refunded`.

## Deploying
Vercel works well. Switch `provider` in `prisma/schema.prisma` to `postgresql`, set `DATABASE_URL` to a hosted Postgres (Neon, Supabase), set every env var, and add the production webhook endpoint in Stripe.

## Known gaps / next steps
- No email verification or password reset yet (needs an email provider such as Resend). Orders only link to an account when the customer was logged in at checkout.
- Shop Pay is Shopify-only and isn't available here. PayPal through Stripe is only available to EU/UK merchants, so a U.S. store would need the PayPal SDK separately.
- Product photos: set a photo URL per product in the admin. Until then, generated bar artwork is shown.
- Shipping confirmation emails and label printing aren't built in.
