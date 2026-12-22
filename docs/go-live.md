# Taking the store live

What has to be true before the store with checkout replaces the browse-only site. How to deploy it is in
[cloudflare.md](cloudflare.md). Do all of this once in Stripe's test mode, place test orders, then again live.

## 1. Accounts (owned by the business, not a helper)
- **Cloudflare**: hosting, database and the rosegoldlabs.com domain. Workers Paid, $5 a month.
- **Stripe**: payments. The bank account that gets paid goes here.
- **Resend**: sends the emails. The free plan covers 100 a day and 3,000 a month.

## 2. Stripe settings
Checkout fails until the first one is done.

| Where in the Stripe dashboard | What |
|---|---|
| Settings → Business → Public details | **Terms of service URL** `https://<site>/policies/terms` (checkout asks customers to accept it and Stripe refuses without it), privacy policy URL, support email |
| Settings → Billing → Customer portal | Allow cancelling and updating the card, then **Save**. Until it's saved, customers can't cancel online. Leave "switch plan" off: Stripe can't change subscriptions that include shipping |
| Settings → Billing → Subscriptions and emails | Turn on **Send emails about upcoming renewals** (the cancellation policy promises reminders where the law requires them) and **Send emails when card payments fail** |
| Developers → Webhooks | Add `https://<site>/api/webhooks/stripe` with `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `invoice.paid`, `charge.refunded` |
| Developers → API keys | A **restricted key** (`rk_…`) for the store, not the full secret key: write access to customers, checkout sessions and the customer portal, read access to invoices. Try it in test mode: if a permission is missing, Stripe's error names it |

The store sends its own order confirmations, so Stripe's receipts (Settings → Business → Customer emails) are optional.

## 3. Sales tax
Tax is off until `STRIPE_AUTOMATIC_TAX=true`, and `/admin/sales` says so. Before selling: ask a bookkeeper what has to be
collected, get the Texas sales tax permit if it applies, add the registration in Stripe (Tax → Locations), then turn it on.
**Turning it on without a registration in Stripe collects nothing and shows no error.** Check with a test order to a Texas address.

## 4. Email
1. In Resend, add the domain and create the DNS records it shows, in Cloudflare (set any CNAME to "DNS only").
2. Create an API key with **Sending access** for that domain only: `RESEND_API_KEY`.
3. Set `EMAIL_FROM` (`Rose Gold Labs <orders@rosegoldlabs.com>`) and `OWNER_EMAIL` (where new orders and wholesale inquiries are announced).

| Email | To | When |
|---|---|---|
| Order confirmed | customer | paid, or a subscription renews |
| New order / Needs a look | owner | the same moment |
| On its way, with tracking | customer | the owner marks it shipped in `/admin/orders` |
| Wholesale inquiry | owner | a shop fills in the form (reply answers the shop) |
| Reset your password, password changed | customer | they ask for it, and after it's done |

If one can't be sent, the order is still recorded, the reason is in the log, and `/admin/orders` offers to send the confirmation again.

## 5. Facts only the owner has
- [ ] The story, policies and prices are approved
- [ ] Real stock numbers in `/admin` (the seeded ones are made up)
- [ ] Lip balm ingredients (its page says they're being confirmed)
- [ ] The ingredient list of each scent, checked against its label by someone who knows cosmetics labels. Lavender lists alkanet root powder, which isn't in FDA's list of colors for cosmetics (21 CFR 73, subpart C)
- [ ] "Organic", which is on the logo and the tins: is it certified? FDA says organic claims on cosmetics have to meet USDA's rules
- [ ] Shops that carry the bars (`stockists` in `src/lib/config.ts`)
- [ ] What to do in hot months, when bars can melt on the way

## 6. Test orders before announcing it
- [ ] A normal order: both emails arrive, stock goes down, the cart is empty afterwards
- [ ] A subscription: the first order in `/admin/orders` **has its shipping address**, and it can be cancelled from the account page
- [ ] Mark one shipped: the tracking email arrives and its link works
- [ ] Refund one in Stripe: the order turns "Refunded"
- [ ] Forgot password: the email arrives and the new password works
- [ ] `/admin/sales`: the numbers match Stripe
