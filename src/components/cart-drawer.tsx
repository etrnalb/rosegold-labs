"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useCart, type VariantRef } from "./providers";
import { FormError } from "./form-error";
import { ProductArt } from "./product-art";
import { formatMoney, store } from "@/lib/config";
import type { CartLine } from "@/lib/cart-types";
import { isPreview } from "@/lib/preview";

/** The most of a line someone can order: what's in stock, up to what checkout accepts. */
function lineLimit(line: CartLine, variantById: Map<number, VariantRef>) {
  const stock = (id: number) => variantById.get(id)?.variant.stock ?? 0;
  if (line.type === "item") return Math.min(store.maxItemQuantity, stock(line.variantId));
  const perSet = (id: number) => line.picks.filter((p) => p === id).length;
  return Math.min(store.maxSetQuantity, ...line.picks.map((id) => Math.floor(stock(id) / perSet(id))));
}

export function CartDrawer({ signedIn }: { signedIn: boolean }) {
  const { lines, variantById, open, setOpen, setQuantity } = useCart();
  const [subscribe, setSubscribe] = useState(false);
  const [interval, setInterval] = useState<number>(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // A native modal dialog: the browser moves the keyboard into it, keeps it there, closes it on Escape
  // and puts the keyboard back where it was.
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = dialog.current;
    if (open && !d?.open) d?.showModal();
    if (!open && d?.open) d.close();
  }, [open]);

  // Coming back from Stripe with the browser's Back button can bring this page back exactly as it was left.
  useEffect(() => {
    const onShow = (e: PageTransitionEvent) => e.persisted && setBusy(false);
    window.addEventListener("pageshow", onShow);
    return () => window.removeEventListener("pageshow", onShow);
  }, []);

  const priced = lines.map((l) => {
    const limit = lineLimit(l, variantById);
    if (l.type === "item") {
      const { product: p, variant: v } = variantById.get(l.variantId)!;
      const sized = p.variants.length > 1;
      return { line: l, limit, name: p.name, sub: sized ? v.label : p.tagline, unit: v.priceCents, color: p.color, imageUrl: p.imageUrl };
    }
    const first = variantById.get(l.picks[0]);
    return {
      line: l,
      limit,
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
  const schedule = store.subscriptionIntervals.find((i) => i.months === interval)?.label ?? "";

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
    <dialog
      ref={dialog}
      aria-label="Shopping cart"
      onClose={() => setOpen(false)}
      onClick={(e) => e.target === e.currentTarget && setOpen(false)}
      className="cart-drawer fixed inset-y-0 right-0 left-auto m-0 h-dvh max-h-none w-full max-w-md bg-cream text-ink shadow-2xl"
    >
      <div className="flex h-full flex-col">
        <div className="flex items-center justify-between border-b border-ink/10 px-6 py-5">
          <h2 className="font-display text-2xl">Your cart</h2>
          <button onClick={() => setOpen(false)} aria-label="Close cart" className="-m-2 p-2 text-2xl leading-none">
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
              {priced.map(({ line, limit, name, sub, unit, color, imageUrl }) => (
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
                        <button className="px-3 py-1" onClick={() => setQuantity(line.key, line.quantity - 1)} aria-label={`One less ${name}`}>−</button>
                        <span className="w-6 text-center">{line.quantity}</span>
                        <button className="px-3 py-1 disabled:opacity-30" onClick={() => setQuantity(line.key, line.quantity + 1)} disabled={line.quantity >= limit} aria-label={`One more ${name}`}>+</button>
                      </div>
                      <button onClick={() => setQuantity(line.key, 0)} className="text-xs text-muted underline" aria-label={`Remove ${name}`}>
                        Remove
                      </button>
                    </div>
                    {line.quantity >= limit && (
                      <p className="mt-2 text-xs text-rose-deep">{limit > 0 ? `${limit} is the most we can send right now.` : "Sold out. Please remove it to check out."}</p>
                    )}
                  </div>
                </li>
              ))}
            </ul>

            <div className="space-y-4 border-t border-ink/10 px-6 py-5">
              <fieldset className="space-y-2">
                <legend className="sr-only">Purchase type</legend>
                <label className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 text-sm ${!subscribe ? "border-rose bg-white" : "border-ink/10"}`}>
                  <input type="radio" name="purchase" checked={!subscribe} onChange={() => setSubscribe(false)} className="accent-rose" />
                  One-time purchase
                </label>
                <label className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 text-sm ${subscribe ? "border-rose bg-white" : "border-ink/10"}`}>
                  <input type="radio" name="purchase" checked={subscribe} onChange={() => setSubscribe(true)} className="mt-0.5 accent-rose" />
                  <span className="flex-1">
                    <span className="font-semibold">Subscribe &amp; save {store.subscribeDiscountPercent}%</span>
                    <span className="block text-xs text-muted">Renews by itself. Cancel anytime{isPreview ? "" : " from your account"}.</span>
                  </span>
                </label>
                {subscribe && (
                  <select aria-label="How often" value={interval} onChange={(e) => setInterval(Number(e.target.value))} className="input py-2">
                    {store.subscriptionIntervals.map((i) => (
                      <option key={i.months} value={i.months}>{i.label}</option>
                    ))}
                  </select>
                )}
              </fieldset>

              <div className="space-y-1 text-sm">
                <div className="flex justify-between"><span>Subtotal</span><span>{formatMoney(subtotal)}</span></div>
                {discount > 0 && (
                  <div className="flex justify-between text-rose-deep"><span>Subscription savings</span><span>−{formatMoney(discount)}</span></div>
                )}
                <div className="flex justify-between text-muted">
                  <span>Shipping &amp; tax</span><span>Calculated at checkout</span>
                </div>
                {subscribe && !isPreview && (
                  <p className="pt-1 text-xs text-muted">
                    You&apos;ll be charged {formatMoney(afterDiscount)} plus shipping and tax today, then {schedule.toLowerCase()} until you cancel.
                  </p>
                )}
              </div>

              {isPreview ? (
                <a
                  href={`mailto:${store.supportEmail}?subject=${encodeURIComponent("Order request")}&body=${encodeURIComponent(
                    `Hi! I'd like to order:\n\n${priced.map((p) => `${p.line.quantity} x ${p.name} (${p.sub})`).join("\n")}\n\n${subscribe ? `As a subscription, ${schedule}\n\n` : ""}Name:\nShipping address:\n`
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
              <FormError className="text-center">{error}</FormError>
              <p className="text-center text-xs text-muted">
                {isPreview ? "Online checkout is opening soon. Until then, email us and we'll send an invoice." : "Card, Apple Pay, Google Pay, Link and more via Stripe"}
              </p>
            </div>
          </>
        )}
      </div>
    </dialog>
  );
}
