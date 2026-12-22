"use client";

import { useState } from "react";
import { useCart } from "@/components/providers";
import { ProductArt } from "@/components/product-art";
import { formatMoney, store } from "@/lib/config";

export function BundleBuilder() {
  const { catalog, variantById, addBundle } = useCart();
  const options = catalog.flatMap((p) => {
    const v = p.variants.find((x) => x.bundleEligible);
    return v ? [{ product: p, variant: v }] : [];
  });
  const [picks, setPicks] = useState<number[]>([]); // variant ids
  const size = store.bundle.size;
  const full = picks.length === size;
  const countOf = (id: number) => picks.filter((p) => p === id).length;
  const retail = picks.reduce((s, id) => s + (variantById.get(id)?.variant.priceCents ?? 0), 0);
  const saves = retail - store.bundle.priceCents;

  function add(id: number) {
    const ref = variantById.get(id);
    if (!ref || full || countOf(id) >= ref.variant.stock) return;
    setPicks([...picks, id]);
  }
  function removeOne(id: number) {
    const i = picks.lastIndexOf(id);
    if (i >= 0) setPicks(picks.filter((_, j) => j !== i));
  }

  return (
    <div className="mt-10 grid gap-10 lg:grid-cols-[1fr_340px]">
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        {options.map(({ product: p, variant: v }) => {
          const n = countOf(v.id);
          const out = v.stock <= 0;
          return (
            <div key={v.id} className={`rounded-3xl border bg-white/70 p-3 transition ${n ? "border-rose" : "border-ink/10"}`}>
              <div className="relative aspect-square overflow-hidden rounded-2xl">
                <ProductArt color={p.color} name={p.name} imageUrl={p.imageUrl} />
                {n > 0 && (
                  <span className="rosegold-bg absolute top-2 right-2 grid h-7 w-7 place-items-center rounded-full text-sm font-bold text-white">{n}</span>
                )}
              </div>
              <p className="mt-3 text-sm font-semibold leading-tight">{p.name}</p>
              <div className="mt-3 flex items-center justify-between">
                {out ? (
                  <span className="text-xs text-muted">Sold out</span>
                ) : (
                  <>
                    <button onClick={() => removeOne(v.id)} disabled={!n} className="grid h-8 w-8 place-items-center rounded-full border border-ink/15 disabled:opacity-30" aria-label={`Remove ${p.name}`}>−</button>
                    <button onClick={() => add(v.id)} disabled={full || n >= v.stock} className="grid h-8 w-8 place-items-center rounded-full bg-ink text-cream disabled:opacity-30" aria-label={`Add ${p.name}`}>+</button>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <aside className="h-fit rounded-3xl border border-ink/10 bg-white p-6 lg:sticky lg:top-24">
        <p className="font-display text-2xl">Your set</p>
        <p className="mt-1 text-sm text-muted">{picks.length} of {size} picked · 2 oz each</p>
        <div className="mt-4 grid grid-cols-3 gap-2">
          {Array.from({ length: size }).map((_, i) => {
            const ref = picks[i] ? variantById.get(picks[i]) : undefined;
            return (
              <div key={i} className="aspect-square overflow-hidden rounded-xl border border-dashed border-ink/20">
                {ref && <ProductArt color={ref.product.color} name={ref.product.name} imageUrl={ref.product.imageUrl} />}
              </div>
            );
          })}
        </div>
        <div className="mt-6 space-y-1 text-sm">
          <div className="flex justify-between font-semibold"><span>Set price</span><span>{formatMoney(store.bundle.priceCents)}</span></div>
          {full && saves > 0 && <p className="text-muted">You save {formatMoney(saves)} compared to buying them one by one.</p>}
        </div>
        <button
          disabled={!full}
          onClick={() => {
            addBundle(picks);
            setPicks([]);
          }}
          className="btn-rose mt-6 w-full py-4"
        >
          {full ? "Add set to cart" : `Pick ${size - picks.length} more`}
        </button>
        {picks.length > 0 && <button onClick={() => setPicks([])} className="mt-3 w-full text-xs text-muted underline">Start over</button>}
      </aside>
    </div>
  );
}
