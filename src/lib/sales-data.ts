import "server-only";
import { db } from "./db";
import { addDays, dayStart, shopDate } from "./dates";
import type { Period, Sale } from "./sales";

const statusNames: Record<string, string> = { paid: "Processing", fulfilled: "Shipped", refunded: "Refunded", needs_attention: "Needs attention" };

/** This store's paid orders in a period, oldest first. No names, emails or street addresses. */
export async function salesIn({ from, to }: Period): Promise<Sale[]> {
  const orders = await db.order.findMany({
    where: { createdAt: { gte: dayStart(from), lt: dayStart(addDays(to, 1)) } },
    orderBy: { createdAt: "asc" },
    include: { items: true },
  });
  return orders.map((o) => {
    const a = o.shippingAddress ? (JSON.parse(o.shippingAddress) as { city?: string; state?: string; postal_code?: string }) : {};
    return {
      id: o.id,
      day: shopDate(o.createdAt),
      type: o.isSubscription ? "Subscription" : "One-time",
      status: statusNames[o.status] ?? o.status,
      items: o.items.map((i) => `${i.quantity} x ${i.name}${i.details ? ` (${i.details})` : ""}`).join("; "),
      itemsCents: o.subtotalCents,
      discountCents: o.discountCents,
      shippingCents: o.shippingCents,
      taxCents: o.taxCents,
      totalCents: o.totalCents,
      refundedCents: o.refundedCents,
      refundedOn: o.refundedAt ? shopDate(o.refundedAt) : "",
      city: a.city ?? "",
      state: a.state ?? "",
      zip: a.postal_code ?? "",
      stripe: o.stripePaymentId ?? o.stripeInvoiceId ?? "",
    };
  });
}
