import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatMoney } from "@/lib/config";
import { OrderStatus } from "@/components/order-status";
import { logout } from "../login/actions";

export const metadata: Metadata = pageMeta({ title: "My account", noindex: true });

export default async function Account() {
  const user = await requireUser("/account");
  const orders = await db.order.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    include: { items: true },
  });
  const hasSub = orders.some((o) => o.isSubscription);

  return (
    <section className="mx-auto max-w-4xl px-4 py-14 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl">Hi{user.name ? `, ${user.name}` : ""}</h1>
          <p className="mt-1 text-muted">{user.email}</p>
        </div>
        <form action={logout}>
          <button className="btn-outline">Log out</button>
        </form>
      </div>

      <div className="mt-10 rounded-3xl border border-ink/10 bg-white/70 p-6">
        <p className="font-display text-2xl">Subscriptions &amp; billing</p>
        <p className="mt-1 text-sm text-muted">
          {hasSub
            ? "Skip a delivery, change your schedule, update your card, or cancel."
            : "You don't have a subscription yet. Choose Subscribe & Save in your cart to save 10% on every order."}
        </p>
        {user.stripeCustomerId && (
          <form action="/api/portal" method="post" className="mt-4">
            <button className="btn-primary">Manage subscriptions &amp; billing</button>
          </form>
        )}
      </div>

      <h2 className="mt-12 font-display text-2xl">Order history</h2>
      {orders.length === 0 ? (
        <p className="mt-4 text-muted">
          No orders yet. <Link href="/shop" className="text-rose-deep underline">Find your first bar →</Link>
        </p>
      ) : (
        <ul className="mt-6 space-y-4">
          {orders.map((o) => (
            <li key={o.id} className="rounded-3xl border border-ink/10 bg-white/70 p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-semibold">Order #{o.id}{o.isSubscription && <span className="ml-2 text-xs text-rose-deep">Subscription</span>}</p>
                  <p className="text-xs text-muted">{o.createdAt.toLocaleDateString("en-US", { dateStyle: "medium" })}</p>
                </div>
                <div className="flex items-center gap-3">
                  <OrderStatus status={o.status} />
                  <span className="font-semibold">{formatMoney(o.totalCents)}</span>
                </div>
              </div>
              <ul className="mt-4 space-y-1 text-sm text-muted">
                {o.items.map((i) => (
                  <li key={i.id}>
                    {i.quantity} × {i.name}
                    {i.details && i.name !== i.details ? <span className="text-xs"> ({i.details})</span> : null}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
