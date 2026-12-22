import Link from "next/link";
import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import { formatMoney, store } from "@/lib/config";

export const metadata: Metadata = pageMeta({
  title: "Subscribe & save",
  description: `Never run out. Subscribe and save ${store.subscribeDiscountPercent}% on lotion bars delivered every 1, 2 or 3 months.`,
  path: "/subscribe",
});

export default function Subscribe() {
  return (
    <section className="mx-auto max-w-4xl px-4 py-16 sm:px-6">
      <p className="text-xs font-semibold tracking-[0.25em] text-rose-deep uppercase">Subscribe &amp; save</p>
      <h1 className="mt-2 font-display text-5xl">Never run out. Save {store.subscribeDiscountPercent}% every time.</h1>
      <div className="mt-12 grid gap-6 sm:grid-cols-3">
        {[
          { t: "1. Fill your cart", b: "Add any scents and sizes, or a Try 3 Set." },
          { t: "2. Choose subscribe", b: "In the cart, pick Subscribe & Save and choose every 1, 2 or 3 months." },
          { t: "3. Relax", b: "We ship on schedule until you cancel, which you can do any time from your account." },
        ].map((s) => (
          <div key={s.t} className="rounded-3xl border border-ink/10 bg-white/70 p-6">
            <p className="font-display text-xl">{s.t}</p>
            <p className="mt-2 text-sm text-muted">{s.b}</p>
          </div>
        ))}
      </div>
      <ul className="mt-10 space-y-2 text-muted">
        <li>✓ {store.subscribeDiscountPercent}% off every order, including the first</li>
        <li>✓ Free shipping when your order is over {formatMoney(store.freeShippingThresholdCents)}</li>
        <li>✓ No commitment: cancel before your next renewal and you won&apos;t be charged again</li>
        <li>✓ Need to skip or change a delivery? Email us and we&apos;ll take care of it</li>
      </ul>
      <div className="mt-10 flex gap-3">
        <Link href="/shop" className="btn-primary">Start shopping</Link>
        <Link href="/policies/cancellation" className="btn-outline">Cancellation policy</Link>
      </div>
    </section>
  );
}
