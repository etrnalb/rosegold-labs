"use client";

import { useCart } from "./providers";
import { ProductCard } from "./product-card";

export function RecentlyViewed({ excludeId }: { excludeId?: number }) {
  const { recentIds, byId } = useCart();
  const items = recentIds
    .filter((id) => id !== excludeId)
    .map((id) => byId.get(id))
    .filter((p) => p !== undefined)
    .slice(0, 4);
  if (!items.length) return null;
  return (
    <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
      <h2 className="font-display text-3xl">Recently viewed</h2>
      <div className="mt-8 grid grid-cols-2 gap-x-5 gap-y-10 lg:grid-cols-4">
        {items.map((p) => (
          <ProductCard key={p.id} product={p} />
        ))}
      </div>
    </section>
  );
}
