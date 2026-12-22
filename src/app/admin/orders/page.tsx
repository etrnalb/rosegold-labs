import type { Order, OrderItem } from "@prisma/client";
import { requireAdmin } from "@/lib/auth";
import { carriers, tracking } from "@/lib/carriers";
import { formatMoney } from "@/lib/config";
import { formatDay, formatDayTime } from "@/lib/dates";
import { db } from "@/lib/db";
import { emailReady } from "@/lib/email";
import { addressLines } from "@/lib/email-templates";
import { stripePage } from "@/lib/stripe";
import { OrderStatus } from "@/components/order-status";
import { SubmitButton } from "@/components/submit-button";
import { resendConfirmation, setOrderStatus, shipOrder } from "../actions";

const small = "rounded-full border border-ink/15 px-3 py-1.5 text-xs font-semibold hover:border-ink";

export default async function AdminOrders() {
  await requireAdmin();
  const orders = await db.order.findMany({ orderBy: { createdAt: "desc" }, take: 200, include: { items: true } });
  if (!orders.length) return <p className="text-muted">No orders yet. They appear here after Stripe confirms payment.</p>;
  const emails = emailReady();
  return (
    <>
      {!emails && <p className="mb-4 rounded-2xl bg-amber-50 p-4 text-sm text-amber-900">Emails aren&apos;t set up yet, so customers don&apos;t get a confirmation or tracking. See docs/go-live.md.</p>}
      <ul className="space-y-4">
        {orders.map((o) => <OrderCard key={o.id} order={o} emails={emails} />)}
      </ul>
    </>
  );
}

function OrderCard({ order: o, emails }: { order: Order & { items: OrderItem[] }; emails: boolean }) {
  const [name, ...address] = addressLines(o);
  const t = tracking(o);
  const stripeUrl = stripePage(o);
  const toShip = o.status === "paid" || o.status === "needs_attention";
  return (
    <li className="rounded-2xl border border-ink/10 bg-white p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="font-semibold wrap-anywhere">
            #{o.id} · {o.email} {o.isSubscription && <span className="ml-1 text-xs text-rose-deep">Subscription</span>}
          </p>
          <p className="text-xs text-muted">{formatDayTime(o.createdAt)}</p>
        </div>
        <OrderStatus status={o.status} admin />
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
          <p className="font-semibold text-ink">{name}</p>
          {address.map((line) => <p key={line}>{line}</p>)}
          <p className="mt-2 text-xs">
            Ship {formatMoney(o.shippingCents)} · Tax {formatMoney(o.taxCents)} · <strong className="text-ink">Total {formatMoney(o.totalCents)}</strong>
          </p>
          {o.refundedCents > 0 && (
            <p className="text-xs">
              Refunded {formatMoney(o.refundedCents)}{o.refundedAt && ` on ${formatDay(o.refundedAt)}`}. Stock isn&apos;t put back by itself.
            </p>
          )}
        </div>
      </div>

      <div className="mt-4 space-y-3 border-t border-ink/10 pt-4 text-sm">
        {toShip && <ShipForm order={o} button={emails ? "Mark shipped and email customer" : "Mark shipped"} />}
        {o.status === "fulfilled" && (
          <>
            <p>
              Shipped{o.shippedAt && ` ${formatDay(o.shippedAt)}`}{t.name && ` with ${t.name}`}
              {t.number && <>: {t.url ? <a href={t.url} target="_blank" rel="noopener noreferrer" className="text-rose-deep underline">{t.number}</a> : t.number}</>}.{" "}
              <span className="text-muted">{o.shippedEmailSentAt ? `Customer emailed ${formatDayTime(o.shippedEmailSentAt)}.` : "The customer hasn't been emailed about it."}</span>
            </p>
            <details>
              <summary className="cursor-pointer text-xs text-muted">Change the tracking or email it again</summary>
              <div className="mt-3"><ShipForm order={o} button={emails ? "Save and email customer" : "Save"} /></div>
            </details>
          </>
        )}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted">
          {o.confirmationSentAt ? (
            <span>Confirmation emailed {formatDayTime(o.confirmationSentAt)}</span>
          ) : (
            emails && (
              <form action={resendConfirmation} className="flex items-center gap-2">
                <input type="hidden" name="id" value={o.id} />
                <span className="text-red-700">The confirmation email didn&apos;t go out.</span>
                <SubmitButton className={small} busy="Sending…">Send it</SubmitButton>
              </form>
            )
          )}
          {stripeUrl && <a href={stripeUrl} target="_blank" rel="noopener noreferrer" className="underline">Open or refund in Stripe</a>}
          <details>
            <summary className="cursor-pointer">Change the status by hand</summary>
            <form action={setOrderStatus} className="mt-2 flex flex-wrap items-center gap-2">
              <input type="hidden" name="id" value={o.id} />
              {/* React puts a menu back to its first choice after saving; the key makes it start again from the new one. */}
              <select key={o.status} name="status" defaultValue={o.status} className="input w-auto py-1.5 text-xs" aria-label={`Status of order ${o.id}`}>
                <option value="paid">Processing</option>
                <option value="needs_attention">Needs attention</option>
                <option value="fulfilled">Shipped (no email)</option>
                <option value="refunded">Refunded (label only)</option>
              </select>
              <SubmitButton className={small}>Update</SubmitButton>
              <span>This only changes the label. To send money back, refund it in Stripe and the order updates by itself.</span>
            </form>
          </details>
        </div>
      </div>
    </li>
  );
}

function ShipForm({ order: o, button }: { order: Order; button: string }) {
  return (
    <form key={`${o.carrier}-${o.trackingNumber}`} action={shipOrder} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="id" value={o.id} />
      <select name="carrier" defaultValue={o.carrier ?? "usps"} className="input w-auto py-2 text-xs" aria-label={`Carrier for order ${o.id}`}>
        {Object.entries(carriers).map(([id, c]) => <option key={id} value={id}>{c.name}</option>)}
      </select>
      <input
        name="trackingNumber" defaultValue={o.trackingNumber ?? ""} maxLength={60} pattern="[A-Za-z0-9 \-]*" title="Letters, numbers, spaces and dashes"
        className="input w-56 py-2 text-xs" placeholder="Tracking number" aria-label={`Tracking number for order ${o.id}`} autoComplete="off"
      />
      <SubmitButton className="btn-primary px-4 py-2 text-xs">{button}</SubmitButton>
    </form>
  );
}
