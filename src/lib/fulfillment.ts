import "server-only";
import type Stripe from "stripe";
import { Prisma } from "@prisma/client";
import { db } from "./db";
import { decodeCart, priceCart } from "./pricing";
import { store } from "./config";

type Address = Stripe.Address | null | undefined;

/**
 * Records an order, then decrements stock. Stock is only decremented when enough is left, so it never
 * goes negative; an order that could not be fully reserved is flagged "needs_attention" for the admin.
 *
 * The order row is written FIRST: Stripe retries webhooks, and the unique Stripe session/invoice id
 * makes a repeat fail right there, before any stock moves. This matters on Cloudflare D1, which
 * ignores transactions, so a later failure can't roll back an earlier stock change.
 */
async function recordOrder(input: {
  cartEncoded: string;
  userId: number | null;
  email: string;
  stripeSessionId?: string;
  stripeInvoiceId?: string;
  stripeSubscriptionId?: string;
  isSubscription: boolean;
  subtotalCents: number;
  discountCents: number;
  shippingCents: number;
  taxCents: number;
  totalCents: number;
  shippingName?: string | null;
  shippingAddress?: Address;
}) {
  const cart = decodeCart(input.cartEncoded);
  const priced = await priceCart(cart);

  let orderId: number;
  try {
    const order = await db.order.create({
      data: {
        userId: input.userId,
        email: input.email,
        stripeSessionId: input.stripeSessionId,
        stripeInvoiceId: input.stripeInvoiceId,
        stripeSubscriptionId: input.stripeSubscriptionId,
        isSubscription: input.isSubscription,
        status: "paid",
        subtotalCents: input.subtotalCents,
        discountCents: input.discountCents,
        shippingCents: input.shippingCents,
        taxCents: input.taxCents,
        totalCents: input.totalCents,
        shippingName: input.shippingName ?? null,
        shippingAddress: input.shippingAddress ? JSON.stringify(input.shippingAddress) : null,
        items: {
          create: priced.lines.map((l) => ({
            productId: l.productId ?? null,
            variantId: l.variantId ?? null,
            name: l.name,
            quantity: l.quantity,
            unitCents: input.isSubscription ? Math.round((l.unitCents * (100 - store.subscribeDiscountPercent)) / 100) : l.unitCents,
            details: l.productId ? null : (l.description ?? null),
          })),
        },
      },
      select: { id: true },
    });
    orderId = order.id;
  } catch (e) {
    // A unique-constraint hit means Stripe re-sent an event we already recorded: nothing to do.
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return;
    throw e;
  }

  const shortages: string[] = [];
  const need = new Map<number, number>();
  for (const l of priced.lines) for (const c of l.consumes) need.set(c.variantId, (need.get(c.variantId) ?? 0) + c.units * l.quantity);
  for (const [variantId, units] of need) {
    const res = await db.variant.updateMany({ where: { id: variantId, stock: { gte: units } }, data: { stock: { decrement: units } } });
    if (res.count === 0) shortages.push(`size #${variantId} short by up to ${units}`);
  }
  if (shortages.length) {
    await db.order.update({
      where: { id: orderId },
      data: { status: "needs_attention", note: `Stock shortage at payment time: ${shortages.join("; ")}` },
    });
  }
}

// Orders link to an account only when the customer was logged in at checkout.
// (Matching by email would expose orders to anyone who signs up with that address,
// because sign-up does not verify email ownership.)
function resolveUserId(metaUserId: string | undefined) {
  const n = Number(metaUserId);
  return Number.isInteger(n) && n > 0 ? n : null;
}

export async function handleCheckoutCompleted(session: Stripe.Checkout.Session) {
  // Subscription orders are recorded from invoice.paid so renewals follow the same path.
  if (session.mode !== "payment" || session.payment_status !== "paid") return;
  const meta = session.metadata ?? {};
  const email = session.customer_details?.email ?? "";
  const ship = session.collected_information?.shipping_details;
  const t = session.total_details;
  await recordOrder({
    cartEncoded: meta.cart ?? "",
    userId: resolveUserId(meta.userId),
    email,
    stripeSessionId: session.id,
    isSubscription: false,
    subtotalCents: session.amount_subtotal ?? 0,
    discountCents: t?.amount_discount ?? 0,
    shippingCents: t?.amount_shipping ?? 0,
    taxCents: t?.amount_tax ?? 0,
    totalCents: session.amount_total ?? 0,
    shippingName: ship?.name,
    shippingAddress: ship?.address,
  });
}

export async function handleInvoicePaid(invoice: Stripe.Invoice) {
  const details = invoice.parent?.subscription_details;
  if (!details) return;
  const meta = details.metadata ?? {};
  if (!meta.cart) return;
  const subId = typeof details.subscription === "string" ? details.subscription : details.subscription.id;
  const email = invoice.customer_email ?? "";
  const shippingLine = invoice.lines.data.find((l) => l.description?.toLowerCase().includes("shipping"));
  const tax = (invoice.total_taxes ?? []).reduce((s, x) => s + x.amount, 0);
  await recordOrder({
    cartEncoded: meta.cart,
    userId: resolveUserId(meta.userId),
    email,
    stripeInvoiceId: invoice.id,
    stripeSubscriptionId: subId,
    isSubscription: true,
    subtotalCents: invoice.subtotal - (shippingLine?.amount ?? 0),
    discountCents: 0,
    shippingCents: shippingLine?.amount ?? 0,
    taxCents: tax,
    totalCents: invoice.total,
    shippingName: invoice.customer_shipping?.name,
    shippingAddress: invoice.customer_shipping?.address,
  });
}

export async function handleRefund(charge: Stripe.Charge) {
  const pi = typeof charge.payment_intent === "string" ? charge.payment_intent : charge.payment_intent?.id;
  if (!pi || !charge.refunded) return;
  const { stripe } = await import("./stripe");
  const sessions = await stripe().checkout.sessions.list({ payment_intent: pi, limit: 1 });
  const sid = sessions.data[0]?.id;
  if (sid) await db.order.updateMany({ where: { stripeSessionId: sid }, data: { status: "refunded" } });
}
