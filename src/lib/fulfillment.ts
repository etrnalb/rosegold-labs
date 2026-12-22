import "server-only";
import type Stripe from "stripe";
import { Prisma } from "@prisma/client";
import { db } from "./db";
import { stripe } from "./stripe";
import { paidCart } from "./pricing";
import { emailConfirmation, emailOwner } from "./order-emails";

type Shipping = { name?: string | null; address?: Stripe.Address | null } | null | undefined;

const idOf = (x: string | { id: string } | null | undefined) => (typeof x === "string" ? x : x?.id);

/**
 * Records an order, then takes its stock, then sends the emails. Anything the owner has to sort out
 * (a scent that is hidden or gone, no address, not enough stock) marks the order "needs_attention" and
 * goes in its note: a paid order is never refused and never loses an item quietly.
 *
 * The order row is written FIRST: Stripe retries webhooks, and the unique Stripe session/invoice id
 * makes a repeat fail right there, before any stock moves. This matters on Cloudflare D1, which
 * ignores transactions, so a later failure can't roll back an earlier stock change.
 */
async function recordOrder(input: {
  cart: string; // encodeCart(), from the Stripe metadata
  userId: number | null;
  email: string;
  stripeSessionId?: string;
  stripeInvoiceId?: string;
  stripeSubscriptionId?: string;
  stripePaymentId?: string;
  isSubscription: boolean;
  subtotalCents: number;
  discountCents: number;
  shippingCents: number;
  taxCents: number;
  totalCents: number;
  shipping: Shipping;
  inStripe?: string[]; // Stripe's own description of each line, for when ours is incomplete
}) {
  const { lines, problems } = await paidCart(input.cart);
  if (problems.length && input.inStripe?.length) problems.push(`Stripe lists: ${input.inStripe.join("; ")}.`);
  if (!input.shipping?.address) problems.push("No shipping address came with this payment. Look it up in Stripe.");
  // The account may have been deleted since they paid or subscribed; the order still counts.
  const user = input.userId ? await db.user.findUnique({ where: { id: input.userId }, select: { id: true } }) : null;

  let orderId: number;
  try {
    const order = await db.order.create({
      data: {
        userId: user?.id ?? null,
        email: input.email,
        stripeSessionId: input.stripeSessionId,
        stripeInvoiceId: input.stripeInvoiceId,
        stripeSubscriptionId: input.stripeSubscriptionId,
        stripePaymentId: input.stripePaymentId,
        isSubscription: input.isSubscription,
        status: problems.length ? "needs_attention" : "paid",
        note: problems.join(" ") || null,
        subtotalCents: input.subtotalCents,
        discountCents: input.discountCents,
        shippingCents: input.shippingCents,
        taxCents: input.taxCents,
        totalCents: input.totalCents,
        shippingName: input.shipping?.name ?? null,
        shippingAddress: input.shipping?.address ? JSON.stringify(input.shipping.address) : null,
        items: {
          create: lines.map((l) => ({
            productId: l.productId ?? null,
            variantId: l.variantId ?? null,
            name: l.name,
            quantity: l.quantity,
            unitCents: l.unitCents,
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

  // Stock only goes down when enough is left, so it never goes negative.
  const short: string[] = [];
  const need = new Map<number, number>();
  for (const l of lines) for (const c of l.consumes) need.set(c.variantId, (need.get(c.variantId) ?? 0) + c.units * l.quantity);
  for (const [variantId, units] of need) {
    const res = await db.variant.updateMany({ where: { id: variantId, stock: { gte: units } }, data: { stock: { decrement: units } } });
    if (res.count === 0) {
      const v = await db.variant.findUnique({ where: { id: variantId }, include: { product: true } });
      short.push(`${v ? `${v.product.name} ${v.label}` : `size #${variantId}`} (needs ${units}, ${v?.stock ?? 0} in stock)`);
    }
  }
  if (short.length) {
    problems.push(`Not enough stock when it was paid: ${short.join("; ")}.`);
    await db.order.update({ where: { id: orderId }, data: { status: "needs_attention", note: problems.join(" ") } });
  }

  // Neither of these throws: a failed email must not make Stripe think the order wasn't recorded.
  await Promise.all([emailConfirmation(orderId), emailOwner(orderId)]);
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
  if (session.mode !== "payment" || session.payment_status === "unpaid") return;
  // Only this store's own checkouts carry a cart. Payment links and the like stay in Stripe.
  const { cart, userId } = session.metadata ?? {};
  if (!cart) return;
  const t = session.total_details;
  await recordOrder({
    cart,
    userId: resolveUserId(userId),
    email: session.customer_details?.email ?? "",
    stripeSessionId: session.id,
    stripePaymentId: idOf(session.payment_intent),
    isSubscription: false,
    subtotalCents: session.amount_subtotal ?? 0,
    discountCents: t?.amount_discount ?? 0,
    shippingCents: t?.amount_shipping ?? 0,
    taxCents: t?.amount_tax ?? 0,
    totalCents: session.amount_total ?? 0,
    shipping: session.collected_information?.shipping_details,
  });
}

export async function handleInvoicePaid(invoice: Stripe.Invoice) {
  const details = invoice.parent?.subscription_details;
  const { cart, userId } = details?.metadata ?? {};
  if (!details || !cart) return;
  const shippingLine = invoice.lines.data.find((l) => l.description?.toLowerCase().includes("shipping"));
  await recordOrder({
    cart,
    userId: resolveUserId(userId),
    email: invoice.customer_email ?? "",
    stripeInvoiceId: invoice.id,
    stripeSubscriptionId: idOf(details.subscription),
    isSubscription: true,
    subtotalCents: invoice.subtotal - (shippingLine?.amount ?? 0),
    discountCents: 0,
    shippingCents: shippingLine?.amount ?? 0,
    taxCents: (invoice.total_taxes ?? []).reduce((s, x) => s + x.amount, 0),
    totalCents: invoice.total,
    shipping: await invoiceShipping(invoice),
    inStripe: invoice.lines.data.flatMap((l) => l.description ?? []),
  });
}

/** Where a subscription order goes. A first invoice can be finished before Checkout saves the address on the customer. */
async function invoiceShipping(invoice: Stripe.Invoice): Promise<Shipping> {
  if (invoice.customer_shipping?.address) return invoice.customer_shipping;
  const customerId = idOf(invoice.customer);
  if (!customerId) return null;
  try {
    const customer = await stripe().customers.retrieve(customerId);
    return customer.deleted ? null : customer.shipping;
  } catch (e) {
    console.error("Couldn't look up the shipping address", e);
    return null; // the order is still recorded, marked as missing its address
  }
}

export async function handleRefund(charge: Stripe.Charge) {
  const paymentId = idOf(charge.payment_intent);
  if (!paymentId) return;
  const order = await findOrder(paymentId);
  if (!order) return; // not a payment from this store
  await db.order.update({
    where: { id: order.id },
    data: {
      stripePaymentId: paymentId,
      refundedCents: charge.amount_refunded,
      refundedAt: new Date(),
      ...(charge.refunded && { status: "refunded" }), // true only when all of it went back
    },
  });
}

async function findOrder(paymentId: string) {
  const known = await db.order.findUnique({ where: { stripePaymentId: paymentId }, select: { id: true } });
  if (known) return known;
  // Subscription orders are saved under their invoice, so ask Stripe which invoice this payment was for.
  const payments = await stripe().invoicePayments.list({ payment: { type: "payment_intent", payment_intent: paymentId }, status: "paid", limit: 1 });
  const invoiceId = idOf(payments.data[0]?.invoice);
  return invoiceId ? db.order.findUnique({ where: { stripeInvoiceId: invoiceId }, select: { id: true } }) : null;
}
