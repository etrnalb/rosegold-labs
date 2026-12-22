import Link from "next/link";
import type { Metadata } from "next";
import { getCatalog } from "@/lib/catalog";

export const metadata: Metadata = { title: "Page not found" };

export default async function NotFound() {
  const bars = (await getCatalog()).filter((p) => p.category === "lotion-bar").slice(0, 4);
  return (
    <section className="mx-auto max-w-2xl px-4 py-24 text-center sm:px-6">
      <p className="rosegold-text font-display text-7xl">404</p>
      <h1 className="mt-4 font-display text-4xl">We couldn&apos;t find that page.</h1>
      <p className="mt-4 text-muted">The link may be old, or the page may have moved. Try one of these instead.</p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link href="/shop" className="btn-primary">Shop lotion bars</Link>
        <Link href="/" className="btn-outline">Home</Link>
        <Link href="/contact" className="btn-outline">Contact us</Link>
      </div>
      {bars.length > 0 && (
        <div className="mt-12">
          <p className="label">Our scents</p>
          <ul className="mt-3 flex flex-wrap justify-center gap-2">
            {bars.map((p) => (
              <li key={p.id}>
                <Link href={`/products/${p.slug}`} className="inline-block rounded-full bg-blush px-4 py-2 text-sm font-medium hover:bg-petal">{p.name}</Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
