import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { z } from "zod";
import { cartSchema } from "@/lib/cart-types";
import { priceCart, encodeCart, unitPrice } from "@/lib/pricing";
import { stripe, automaticTax } from "@/lib/stripe";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { store, siteUrl } from "@/lib/config";
import { allowRequest, TOO_MANY } from "@/lib/rate-limit";

const body = z.object({
  cart: cartSchema,
  subscribe: z.boolean().default(false),
  intervalMonths: z.union([z.literal(1), z.literal(2), z.literal(3)]).default(1),
});

const TAX_CODE = "txcd_99999999"; // General tangible goods

export async function POST(req: Request) {
  if (!(await allowRequest("forms"))) return NextResponse.json({ error: TOO_MANY }, { status: 429 });
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Your cart looks invalid. Try refreshing." }, { status: 400 });
  const { cart, subscribe, intervalMonths } = parsed.data;

  const priced = await priceCart(cart);
  if (priced.problems.length) return NextResponse.json({ error: priced.problems.join(" ") }, { status: 409 });

  const user = await currentUser();
  if (subscribe && !user) return NextResponse.json({ error: "Log in to start a subscription." }, { status: 401 });

  if (!process.env.STRIPE_SECRET_KEY) {
    return NextResponse.json({ error: "Payments aren't configured yet (missing STRIPE_SECRET_KEY)." }, { status: 503 });
  }
  const s = stripe();

  // Reuse one Stripe customer per account so orders and subscriptions line up.
  let customer: string | undefined;
  if (user) {
    customer = user.stripeCustomerId ?? undefined;
    if (!customer) {
      const c = await s.customers.create({ email: user.email, name: user.name ?? undefined, metadata: { userId: String(user.id) } });
      customer = c.id;
      await db.user.update({ where: { id: user.id }, data: { stripeCustomerId: customer } });
    }
  }

  const lines = priced.lines.map((l) => ({ ...l, unitCents: unitPrice(l.unitCents, subscribe) }));
  const subtotal = lines.reduce((sum, l) => sum + l.unitCents * l.quantity, 0);
  const freeShipping = subtotal >= store.freeShippingThresholdCents;
  // priceCart gives one line per cart line, in order, when there are no problems.
  const encoded = encodeCart(cart, lines.map((l) => l.unitCents));
  if (encoded.length > 480) {
    return NextResponse.json({ error: "Your cart has too many different items for one order. Split it into two orders." }, { status: 400 });
  }
  const metadata = { cart: encoded, userId: user ? String(user.id) : "", subscribe: String(subscribe) };
  const base = siteUrl();
  const tax = automaticTax();

  const common: Stripe.Checkout.SessionCreateParams = {
    customer,
    customer_creation: !customer && !subscribe ? "always" : undefined,
    customer_update: customer ? { shipping: "auto", address: "auto" } : undefined,
    shipping_address_collection: { allowed_countries: ["US"] },
    phone_number_collection: { enabled: true },
    automatic_tax: { enabled: tax },
    billing_address_collection: "auto",
    success_url: `${base}/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${base}/shop?canceled=1`,
    metadata,
    consent_collection: { terms_of_service: "required" },
    custom_text: {
      terms_of_service_acceptance: {
        message: `I agree to the [Terms of Service](${base}/policies/terms)${subscribe ? ` and [Cancellation Policy](${base}/policies/cancellation)` : ""}.`,
      },
    },
  };

  let session: Stripe.Checkout.Session;
  try {
    if (!subscribe) {
      session = await s.checkout.sessions.create({
        ...common,
        mode: "payment",
        line_items: lines.map((l) => ({
          quantity: l.quantity,
          price_data: {
            currency: store.currency,
            unit_amount: l.unitCents,
            tax_behavior: "exclusive",
            product_data: { name: l.name, description: l.description || undefined, tax_code: TAX_CODE },
          },
        })),
        shipping_options: [
          {
            shipping_rate_data: {
              display_name: freeShipping ? "Free standard shipping" : "Standard shipping",
              type: "fixed_amount",
              fixed_amount: { amount: freeShipping ? 0 : store.standardShippingCents, currency: store.currency },
              tax_behavior: "exclusive",
              delivery_estimate: { minimum: { unit: "business_day", value: 3 }, maximum: { unit: "business_day", value: 7 } },
            },
          },
          {
            shipping_rate_data: {
              display_name: "Express shipping",
              type: "fixed_amount",
              fixed_amount: { amount: store.expressShippingCents, currency: store.currency },
              tax_behavior: "exclusive",
              delivery_estimate: { minimum: { unit: "business_day", value: 1 }, maximum: { unit: "business_day", value: 3 } },
            },
          },
        ],
        payment_intent_data: { metadata },
      });
    } else {
      const recurring = { interval: "month" as const, interval_count: intervalMonths };
      const lineItems: Stripe.Checkout.SessionCreateParams.LineItem[] = lines.map((l) => ({
        quantity: l.quantity,
        price_data: {
          currency: store.currency,
          unit_amount: l.unitCents,
          recurring,
          tax_behavior: "exclusive",
          product_data: { name: `${l.name} (subscribe & save ${store.subscribeDiscountPercent}%)`, tax_code: TAX_CODE },
        },
      }));
      if (!freeShipping) {
        lineItems.push({
          quantity: 1,
          price_data: {
            currency: store.currency,
            unit_amount: store.standardShippingCents,
            recurring,
            tax_behavior: "exclusive",
            product_data: { name: "Shipping", tax_code: "txcd_92010001" },
          },
        });
      }
      session = await s.checkout.sessions.create({
        ...common,
        mode: "subscription",
        line_items: lineItems,
        subscription_data: { metadata: { ...metadata, intervalMonths: String(intervalMonths) } },
      });
    }
  } catch (err) {
    console.error("Stripe checkout error", err);
    return NextResponse.json({ error: "We couldn't start checkout. Please try again." }, { status: 502 });
  }

  return NextResponse.json({ url: session.url });
}
