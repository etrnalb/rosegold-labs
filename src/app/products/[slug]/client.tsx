"use client";

import { useActionState, useEffect, useState } from "react";
import { useCart } from "@/components/providers";
import { submitReview } from "./actions";
import { formatMoney } from "@/lib/config";

export function TrackView({ id }: { id: number }) {
  const { markViewed } = useCart();
  useEffect(() => markViewed(id), [id, markViewed]);
  return null;
}

type V = { id: number; label: string; priceCents: number; stock: number };

export function AddToCart({ variants }: { variants: V[] }) {
  const { addItem } = useCart();
  const [qty, setQty] = useState(1);
  const [id, setId] = useState((variants.find((v) => v.stock > 0) ?? variants[0]).id);
  const v = variants.find((x) => x.id === id) ?? variants[0];
  return (
    <div>
      {variants.length > 1 && (
        <div className="mb-4">
          <p className="label">Size</p>
          <div className="flex gap-3" role="radiogroup" aria-label="Size">
            {variants.map((x) => (
              <button
                key={x.id}
                role="radio"
                aria-checked={x.id === id}
                onClick={() => {
                  setId(x.id);
                  setQty(1);
                }}
                className={`flex-1 rounded-2xl border px-4 py-3 text-left transition ${x.id === id ? "border-ink bg-white ring-2 ring-ink" : "border-ink/15 hover:border-ink/40"} ${x.stock <= 0 ? "opacity-50" : ""}`}
              >
                <span className="block font-semibold">{x.label}</span>
                <span className="text-sm text-muted">{x.stock <= 0 ? "Sold out" : formatMoney(x.priceCents)}</span>
              </button>
            ))}
          </div>
        </div>
      )}
      {v.stock <= 0 ? (
        <button disabled className="btn-primary w-full py-4">Sold out</button>
      ) : (
        <div className="flex gap-3">
          <div className="flex items-center rounded-full border border-ink/20">
            <button className="px-4 py-3" onClick={() => setQty(Math.max(1, qty - 1))} aria-label="Decrease">−</button>
            <span className="w-8 text-center">{qty}</span>
            <button className="px-4 py-3" onClick={() => setQty(Math.min(v.stock, qty + 1))} aria-label="Increase">+</button>
          </div>
          <button onClick={() => addItem(v.id, qty)} className="btn-primary flex-1 py-4">Add to cart · {formatMoney(v.priceCents * qty)}</button>
        </div>
      )}
      {v.stock > 0 && v.stock <= 5 && <p className="mt-3 text-sm text-rose-deep">Only {v.stock} left in this size.</p>}
    </div>
  );
}

export function ReviewForm({ productId }: { productId: number }) {
  const [state, action, pending] = useActionState(submitReview, {});
  const [rating, setRating] = useState(0);
  if (state.ok) return <p className="rounded-2xl bg-blush px-5 py-4 text-sm">Thanks! Your review is posted.</p>;
  return (
    <form action={action} className="space-y-4 rounded-3xl border border-ink/10 bg-white/70 p-6">
      <p className="font-display text-xl">Write a review</p>
      <input type="hidden" name="productId" value={productId} />
      <input type="hidden" name="rating" value={rating} />
      <div className="flex gap-1" role="radiogroup" aria-label="Rating">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            type="button"
            key={n}
            role="radio"
            aria-checked={rating === n}
            aria-label={`${n} star${n > 1 ? "s" : ""}`}
            onClick={() => setRating(n)}
            className={`text-2xl ${n <= rating ? "text-gold" : "text-ink/20"}`}
          >
            ★
          </button>
        ))}
      </div>
      <div>
        <label className="label" htmlFor="title">Title</label>
        <input id="title" name="title" className="input" maxLength={80} required />
      </div>
      <div>
        <label className="label" htmlFor="body">Review</label>
        <textarea id="body" name="body" rows={4} className="input" maxLength={2000} required />
      </div>
      {state.error && <p className="text-sm text-red-700">{state.error}</p>}
      <button disabled={pending} className="btn-primary">{pending ? "Posting…" : "Post review"}</button>
    </form>
  );
}
