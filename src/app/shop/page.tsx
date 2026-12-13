import type { Metadata } from "next";
import { getCatalog } from "@/lib/catalog";
import { ProductCard } from "@/components/product-card";
import { RecentlyViewed } from "@/components/recently-viewed";

export const metadata: Metadata = { title: "Shop soap" };

export default async function Shop({ searchParams }: PageProps<"/shop">) {
  const { canceled } = await searchParams;
  const catalog = await getCatalog();
  return (
    <>
      <section className="mx-auto max-w-6xl px-4 pt-14 sm:px-6">
        {canceled && (
          <p className="mb-6 rounded-2xl bg-blush px-5 py-3 text-sm">Checkout was canceled. Your cart is still saved.</p>
        )}
        <p className="text-xs font-semibold tracking-[0.25em] text-rose-deep uppercase">All soap</p>
        <h1 className="mt-2 font-display text-5xl">Find your scent</h1>
        <p className="mt-3 max-w-xl text-muted">Every bar is about 4.5 oz and lasts 4 to 6 weeks of daily use when kept dry between showers.</p>
        <div className="mt-12 grid grid-cols-2 gap-x-5 gap-y-12 lg:grid-cols-4">
          {catalog.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      </section>
      <RecentlyViewed />
    </>
  );
}
