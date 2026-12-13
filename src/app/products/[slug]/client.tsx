"use client";

import { useActionState, useEffect, useState } from "react";
import { useCart } from "@/components/providers";
import { submitReview } from "./actions";

export function TrackView({ id }: { id: number }) {
  const { markViewed } = useCart();
  useEffect(() => markViewed(id), [id, markViewed]);
  return null;
}

export function AddToCart({ id, stock }: { id: number; stock: number }) {
  const { addProduct } = useCart();
  const [qty, setQty] = useState(1);
  if (stock <= 0) return <button disabled className="btn-primary w-full py-4">Sold out</button>;
  return (
    <div className="flex gap-3">
      <div className="flex items-center rounded-full border border-ink/20">
        <button className="px-4 py-3" onClick={() => setQty(Math.max(1, qty - 1))} aria-label="Decrease">−</button>
        <span className="w-8 text-center">{qty}</span>
        <button className="px-4 py-3" onClick={() => setQty(Math.min(stock, qty + 1))} aria-label="Increase">+</button>
      </div>
      <button onClick={() => addProduct(id, qty)} className="btn-primary flex-1 py-4">Add to cart</button>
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
