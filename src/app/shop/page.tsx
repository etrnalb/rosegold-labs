import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import { formatMoney, store } from "@/lib/config";
import { getCatalog } from "@/lib/catalog";
import { ProductCard } from "@/components/product-card";
import { RecentlyViewed } from "@/components/recently-viewed";

export const metadata: Metadata = pageMeta({
  title: "Shop lotion bars",
  description: `Shop handcrafted solid lotion bars and lip balm from ${store.name}, made in ${store.location}. Free U.S. shipping on orders over ${formatMoney(store.freeShippingThresholdCents)}.`,
  path: "/shop",
});

export default async function Shop({ searchParams }: PageProps<"/shop">) {
  const { canceled } = await searchParams;
  const catalog = await getCatalog();
  const bars = catalog.filter((p) => p.category === "lotion-bar");
  const other = catalog.filter((p) => p.category !== "lotion-bar");
  return (
    <>
      <section className="mx-auto max-w-6xl px-4 pt-14 sm:px-6">
        {canceled && <p className="mb-6 rounded-2xl bg-blush px-5 py-3 text-sm">Checkout was canceled. Your cart is still saved.</p>}
        <p className="text-xs font-semibold tracking-[0.25em] text-rose-deep uppercase">Shop</p>
        <h1 className="mt-2 font-display text-5xl">Solid lotion bars</h1>
        <p className="mt-3 max-w-xl text-muted">
          Every scent comes in a 2 oz or 4 oz tin. Warm the bar in your hands and smooth it over dry skin. A little goes a long way.
        </p>
        <div className="mt-12 grid grid-cols-2 gap-x-5 gap-y-12 lg:grid-cols-3">
          {bars.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
        {other.length > 0 && (
          <>
            <h2 className="mt-20 font-display text-3xl">Lip balm</h2>
            <div className="mt-8 grid grid-cols-2 gap-x-5 gap-y-12 lg:grid-cols-3">
              {other.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          </>
        )}
      </section>
      <RecentlyViewed />
    </>
  );
}
