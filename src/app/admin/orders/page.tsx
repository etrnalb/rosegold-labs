import { db } from "@/lib/db";
import { formatMoney } from "@/lib/config";
import { OrderStatus } from "@/components/order-status";
import { setOrderStatus } from "../actions";

type Addr = { line1?: string; line2?: string; city?: string; state?: string; postal_code?: string; country?: string };

export default async function AdminOrders() {
  const orders = await db.order.findMany({ orderBy: { createdAt: "desc" }, take: 200, include: { items: true } });
  if (!orders.length) return <p className="text-muted">No orders yet. They appear here after Stripe confirms payment.</p>;
  return (
    <ul className="space-y-4">
      {orders.map((o) => {
        const a: Addr = o.shippingAddress ? JSON.parse(o.shippingAddress) : {};
        return (
          <li key={o.id} className="rounded-2xl border border-ink/10 bg-white p-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="font-semibold">
                  #{o.id} · {o.email} {o.isSubscription && <span className="ml-1 text-xs text-rose-deep">Subscription</span>}
                </p>
                <p className="text-xs text-muted">{o.createdAt.toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })}</p>
              </div>
              <div className="flex items-center gap-3">
                <OrderStatus status={o.status} admin />
                <form action={setOrderStatus} className="flex gap-2">
                  <input type="hidden" name="id" value={o.id} />
                  <select name="status" defaultValue={o.status} className="input w-auto py-1.5 text-xs" aria-label="Order status">
                    <option value="paid">Processing</option>
                    <option value="fulfilled">Shipped</option>
                    <option value="refunded">Refunded</option>
                    <option value="needs_attention">Needs attention</option>
                  </select>
                  <button className="rounded-full border border-ink/15 px-3 text-xs font-semibold hover:border-ink">Update</button>
                </form>
              </div>
            </div>
            {o.note && <p className="mt-3 rounded-lg bg-amber-50 p-2 text-xs text-amber-900">{o.note}</p>}
            <div className="mt-4 grid gap-4 text-sm sm:grid-cols-3">
              <ul className="space-y-1 sm:col-span-2">
                {o.items.map((i) => (
                  <li key={i.id}>
                    {i.quantity} × <strong>{i.name}</strong>
                    {i.details && i.details !== i.name && <span className="text-muted">: {i.details}</span>}
                  </li>
                ))}
              </ul>
              <div className="text-muted">
                <p className="font-semibold text-ink">{o.shippingName}</p>
                <p>{a.line1}{a.line2 ? `, ${a.line2}` : ""}</p>
                <p>{[a.city, a.state, a.postal_code].filter(Boolean).join(", ")}</p>
                <p className="mt-2 text-xs">
                  Ship {formatMoney(o.shippingCents)} · Tax {formatMoney(o.taxCents)} · <strong className="text-ink">Total {formatMoney(o.totalCents)}</strong>
                </p>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
