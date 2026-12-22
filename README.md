# Rose Gold Labs: lotion bar storefront

Next.js 16 (App Router) + Stripe Checkout + Prisma. SQLite on your computer, Cloudflare Workers + D1 in production.

- **Live now:** a browse-only copy at https://etrnalb.github.io/rosegold-labs/ (orders by email). `scripts/build-preview.sh` builds it into `preview-out/`, which goes on the `gh-pages` branch.
- **Not live yet:** the store with checkout and accounts. What it still needs: [docs/go-live.md](docs/go-live.md). How it's hosted: [docs/cloudflare.md](docs/cloudflare.md).

## Features
- Six lotion bar scents in 2 oz and 4 oz plus a lip balm, with sizes, prices and stock per size, reviews and recently viewed
- Cart with a free-shipping bar ($70, set in `src/lib/config.ts`) and the Try 3 Set: any three 2 oz bars for $40
- Subscribe & Save 10% (every 1, 2 or 3 months). Customers cancel or change their card in Stripe's customer portal; skipping or changing a delivery is by email
- Stripe Checkout: cards, Apple Pay, Google Pay, Link and anything else turned on in Stripe. Standard and express shipping, Stripe Tax when enabled
- Accounts with order history, tracking links and password reset
- Emails: order confirmation, tracking, password reset, and alerts to the owner for orders and wholesale inquiries
- Wholesale & private-label page with an inquiry form
- Admin (`/admin`): products and stock, orders and shipping, inquiries, review approval, and **sales for taxes** with a spreadsheet to download
- Policy pages: terms, privacy, refund, shipping, cancellation (**templates: have them reviewed before launch**)

## Run locally
```bash
corepack pnpm@10 install
cp .env.example .env          # fill AUTH_SECRET, ADMIN_PASSWORD, Stripe test keys
corepack pnpm@10 db:push      # create or update the SQLite db
corepack pnpm@10 db:seed      # the products + the admin account
corepack pnpm@10 dev
```

### Stripe (test mode)
1. Copy the secret key from https://dashboard.stripe.com/test/apikeys into `STRIPE_SECRET_KEY`.
2. Set the terms of service URL and save the customer portal ([docs/go-live.md](docs/go-live.md), step 2). Checkout fails without the first.
3. Install the Stripe CLI and run `stripe listen --forward-to localhost:3000/api/webhooks/stripe`. Put the printed `whsec_...` in `STRIPE_WEBHOOK_SECRET`.
4. Pay with card `4242 4242 4242 4242`, any future date and any CVC.

## Tests
```bash
corepack pnpm@10 test         # everything
corepack pnpm@10 test:unit    # the logic on its own, a few seconds
corepack pnpm@10 test:store   # builds the store and uses it like a customer and like the owner, in Chromium
corepack pnpm@10 test:cloudflare  # the parts that can differ on Cloudflare, on its own engine and database
```
They run the real build with a fresh database and stand-ins for Stripe and the email service, so they never charge a card, send an email or read `.env`. GitHub runs all of it on every pull request.

## How orders work
Stripe tells the store about every payment (`/api/webhooks/stripe`). The store records the order, takes the stock, and emails the customer and the owner. If something is off (a scent that is hidden or deleted, no address, not enough stock) the order is marked "Needs attention" and says why. Payments made outside the store's checkout, like payment links and invoices, stay in Stripe and aren't in `/admin` or the sales export.

## Known gaps
- Email addresses aren't verified at sign-up, so orders only link to an account when the customer was logged in at checkout.
- No discount codes, packing slips, label printing or local pickup.
- Plumeria and Spa-Day have no photos yet (a drawn tin is shown). Add files to `public/images/` and set the photo in the admin.
- PayPal through Stripe is only available to EU/UK merchants, so a U.S. store would need the PayPal SDK separately.
- Raw brand files live in `assets-raw/` (git-ignored, contains private documents).
