"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useCart } from "./providers";
import { ProductArt } from "./product-art";
import { formatMoney, store } from "@/lib/config";
import { isPreview } from "@/lib/preview";

export function CartDrawer({ signedIn }: { signedIn: boolean }) {
  const { lines, variantById, open, setOpen, setQuantity, remove } = useCart();
  const [subscribe, setSubscribe] = useState(false);
  const [interval, setInterval] = useState<number>(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setOpen]);

  const priced = lines.map((l) => {
    if (l.type === "item") {
      const { product: p, variant: v } = variantById.get(l.variantId)!;
      const sized = p.variants.length > 1;
      return { line: l, name: p.name, sub: sized ? v.label : p.tagline, unit: v.priceCents, color: p.color, imageUrl: p.imageUrl };
    }
    const first = variantById.get(l.picks[0]);
    return {
      line: l,
      name: store.bundle.name,
      sub: `2 oz · ${l.picks.map((id) => variantById.get(id)?.product.name ?? "?").join(", ")}`,
      unit: store.bundle.priceCents,
      color: first?.product.color ?? "#ecc7bd",
      imageUrl: first?.product.imageUrl ?? null,
    };
  });

  const subtotal = priced.reduce((s, p) => s + p.unit * p.line.quantity, 0);
  const discount = subscribe ? Math.round((subtotal * store.subscribeDiscountPercent) / 100) : 0;
  const afterDiscount = subtotal - discount;
  const remaining = Math.max(0, store.freeShippingThresholdCents - afterDiscount);
  const progress = Math.min(100, (afterDiscount / store.freeShippingThresholdCents) * 100);

  async function checkout() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cart: lines, subscribe, intervalMonths: interval }),
      });
      const data = (await res.json()) as { url?: string; error?: string };
      if (!res.ok) throw new Error(data.error || "Checkout failed");
      if (!data.url) throw new Error("Checkout failed");
      window.location.href = data.url;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Checkout failed");
      setBusy(false);
    }
  }

  return (
    <div className={`fixed inset-0 z-50 ${open ? "" : "pointer-events-none"}`} aria-hidden={!open}>
      <div
        className={`absolute inset-0 bg-ink/40 transition-opacity ${open ? "opacity-100" : "opacity-0"}`}
        onClick={() => setOpen(false)}
      />
      <aside
        role="dialog"
        aria-label="Shopping cart"
        className={`absolute top-0 right-0 flex h-full w-full max-w-md flex-col bg-cream transition-[transform,visibility] duration-300 ${
          open ? "visible translate-x-0 shadow-2xl" : "invisible translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between border-b border-ink/10 px-6 py-5">
          <h2 className="font-display text-2xl">Your cart</h2>
          <button onClick={() => setOpen(false)} aria-label="Close cart" className="text-2xl leading-none">
            ×
          </button>
        </div>

        {lines.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
            <p className="text-muted">Your cart is empty.</p>
            <Link href="/shop" onClick={() => setOpen(false)} className="btn-primary">
              Shop lotion bars
            </Link>
          </div>
        ) : (
          <>
            <div className="border-b border-ink/10 px-6 py-4">
              <p className="text-sm">
                {remaining > 0 ? (
                  <>You&apos;re <strong>{formatMoney(remaining)}</strong> away from free shipping.</>
                ) : (
                  <strong>You&apos;ve unlocked free shipping. 🎉</strong>
                )}
              </p>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-blush">
                <div className="rosegold-bg h-full transition-all" style={{ width: `${progress}%` }} />
              </div>
            </div>

            <ul className="flex-1 divide-y divide-ink/10 overflow-y-auto px-6">
              {priced.map(({ line, name, sub, unit, color, imageUrl }) => (
                <li key={line.key} className="flex gap-4 py-5">
                  <div className="h-20 w-20 shrink-0 overflow-hidden rounded-xl">
                    <ProductArt color={color} name={name} imageUrl={imageUrl} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex justify-between gap-2">
                      <p className="font-semibold">{name}</p>
                      <p className="text-sm">{formatMoney(unit * line.quantity)}</p>
                    </div>
                    <p className="mt-0.5 line-clamp-2 text-xs text-muted">{sub}</p>
                    <div className="mt-3 flex items-center gap-3">
                      <div className="flex items-center rounded-full border border-ink/15 text-sm">
                        <button className="px-3 py-1" onClick={() => setQuantity(line.key, line.quantity - 1)} aria-label="Decrease">−</button>
                        <span className="w-6 text-center">{line.quantity}</span>
                        <button className="px-3 py-1" onClick={() => setQuantity(line.key, line.quantity + 1)} aria-label="Increase">+</button>
                      </div>
                      <button onClick={() => remove(line.key)} className="text-xs text-muted underline">
                        Remove
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>

            <div className="space-y-4 border-t border-ink/10 px-6 py-5">
              <fieldset className="space-y-2">
                <legend className="sr-only">Purchase type</legend>
                <label className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 text-sm ${!subscribe ? "border-rose bg-white" : "border-ink/10"}`}>
                  <input type="radio" checked={!subscribe} onChange={() => setSubscribe(false)} className="accent-rose" />
                  One-time purchase
                </label>
                <label className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 text-sm ${subscribe ? "border-rose bg-white" : "border-ink/10"}`}>
                  <input type="radio" checked={subscribe} onChange={() => setSubscribe(true)} className="mt-0.5 accent-rose" />
                  <span className="flex-1">
                    <span className="font-semibold">Subscribe &amp; save {store.subscribeDiscountPercent}%</span>
                    <span className="block text-xs text-muted">Skip, change or cancel anytime.</span>
                    {subscribe && (
                      <select value={interval} onChange={(e) => setInterval(Number(e.target.value))} className="input mt-2 py-2">
                        {store.subscriptionIntervals.map((i) => (
                          <option key={i.months} value={i.months}>{i.label}</option>
                        ))}
                      </select>
                    )}
                  </span>
                </label>
              </fieldset>

              <div className="space-y-1 text-sm">
                <div className="flex justify-between"><span>Subtotal</span><span>{formatMoney(subtotal)}</span></div>
                {discount > 0 && (
                  <div className="flex justify-between text-rose-deep"><span>Subscription savings</span><span>−{formatMoney(discount)}</span></div>
                )}
                <div className="flex justify-between text-muted">
                  <span>Shipping &amp; tax</span><span>Calculated at checkout</span>
                </div>
              </div>

              {isPreview ? (
                <a
                  href={`mailto:${store.supportEmail}?subject=${encodeURIComponent("Order request")}&body=${encodeURIComponent(
                    `Hi! I'd like to order:\n\n${priced.map((p) => `${p.line.quantity} x ${p.name} (${p.sub})`).join("\n")}\n\n${subscribe ? "As a subscription, " + (store.subscriptionIntervals.find((i) => i.months === interval)?.label ?? "") + "\n\n" : ""}Name:\nShipping address:\n`
                  )}`}
                  className="btn-rose w-full py-4 text-base"
                >
                  Email us to order · {formatMoney(afterDiscount)}
                </a>
              ) : subscribe && !signedIn ? (
                <Link href="/login?next=/shop" onClick={() => setOpen(false)} className="btn-primary w-full">
                  Log in to subscribe
                </Link>
              ) : (
                <button onClick={checkout} disabled={busy} className="btn-rose w-full py-4 text-base">
                  {busy ? "Redirecting…" : `Secure checkout · ${formatMoney(afterDiscount)}`}
                </button>
              )}
              {error && <p className="text-center text-sm text-red-700">{error}</p>}
              <p className="text-center text-xs text-muted">
                {isPreview ? "Online checkout is opening soon. Until then, email us and we'll send an invoice." : "Card, Apple Pay, Google Pay, Link and more via Stripe"}
              </p>
            </div>
          </>
        )}
      </aside>
    </div>
  );
}
