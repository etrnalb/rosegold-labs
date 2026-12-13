import Link from "next/link";
import { getCatalog } from "@/lib/catalog";
import { db } from "@/lib/db";
import { ProductCard } from "@/components/product-card";
import { RecentlyViewed } from "@/components/recently-viewed";
import { SoapArt } from "@/components/soap-art";
import { Stars } from "@/components/stars";
import { formatMoney, store } from "@/lib/config";

export default async function Home() {
  const catalog = await getCatalog();
  const reviews = await db.review.findMany({
    where: { rating: { gte: 4 } },
    orderBy: { createdAt: "desc" },
    take: 3,
    include: { product: { select: { name: true } }, user: { select: { name: true } } },
  });
  const hero = catalog.slice(0, 3);
  const perBar = store.bundle.priceCents / store.bundle.size;

  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute -top-24 right-[10%] h-[28rem] w-[28rem] rounded-full bg-petal/40 blur-3xl" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 py-16 sm:px-6 md:grid-cols-2 md:py-24">
          <div>
            <p className="text-xs font-semibold tracking-[0.25em] text-rose-deep uppercase">Small-batch · cold-process</p>
            <h1 className="mt-4 font-display text-5xl leading-[1.05] tracking-tight sm:text-6xl">
              Soap worth <em className="rosegold-text not-italic">slowing down</em> for.
            </h1>
            <p className="mt-6 max-w-md text-lg text-muted">
              Real butters, clays and essential oils, cured for six weeks. No synthetic fillers and no shortcuts. Ten
              scents, poured by hand.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/shop" className="btn-primary">Shop all scents</Link>
              <Link href="/bundle" className="btn-outline">Build a 6-bar bundle</Link>
            </div>
            <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted">
              <li>✓ Free shipping over {formatMoney(store.freeShippingThresholdCents)}</li>
              <li>✓ Vegan &amp; cruelty-free</li>
              <li>✓ Plastic-free packaging</li>
            </ul>
          </div>
          <div className="relative grid grid-cols-2 gap-4">
            {hero.map((p, i) => (
              <Link
                key={p.id}
                href={`/products/${p.slug}`}
                className={`overflow-hidden rounded-3xl shadow-sm transition hover:-translate-y-1 ${i === 0 ? "col-span-2 aspect-[2/1]" : "aspect-square"}`}
              >
                <SoapArt color={p.color} name={p.name} imageUrl={p.imageUrl} className="object-cover" />
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Promo tiles */}
      <section className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="grid gap-4 md:grid-cols-3">
          {[
            { href: "/bundle", title: "Starter Bundle", body: `Pick any ${store.bundle.size} bars for ${formatMoney(store.bundle.priceCents)}. That's ${formatMoney(perBar)} a bar.`, cta: "Build yours" },
            { href: "/subscribe", title: `Subscribe & save ${store.subscribeDiscountPercent}%`, body: "Fresh bars on your schedule. Skip or cancel anytime.", cta: "How it works" },
            { href: "/shop", title: "Free shipping", body: `On every order over ${formatMoney(store.freeShippingThresholdCents)}, shipped in recyclable packaging.`, cta: "Start shopping" },
          ].map((t) => (
            <Link key={t.href} href={t.href} className="group rounded-3xl border border-ink/10 bg-white/70 p-7 transition hover:border-rose">
              <p className="font-display text-2xl">{t.title}</p>
              <p className="mt-2 text-sm text-muted">{t.body}</p>
              <p className="mt-5 text-sm font-semibold text-rose-deep group-hover:underline">{t.cta} →</p>
            </Link>
          ))}
        </div>
      </section>

      {/* Product grid */}
      <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold tracking-[0.25em] text-rose-deep uppercase">The collection</p>
            <h2 className="mt-2 font-display text-4xl">Ten bars. Zero filler.</h2>
          </div>
          <Link href="/shop" className="hidden text-sm font-semibold underline sm:block">View all</Link>
        </div>
        <div className="mt-10 grid grid-cols-2 gap-x-5 gap-y-12 lg:grid-cols-4">
          {catalog.slice(0, 8).map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      </section>

      {/* Why */}
      <section className="bg-blush/60">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
          <h2 className="max-w-xl font-display text-4xl">Why people switch to Rosegold Labs</h2>
          <div className="mt-12 grid gap-10 md:grid-cols-3">
            {[
              { n: "01", t: "Cured six weeks, not six hours", b: "Cold-process soap needs time. A long cure gives a harder, longer-lasting bar with a gentler lather." },
              { n: "02", t: "Ingredients you can pronounce", b: "Shea and cocoa butter, olive and coconut oils, clays and botanicals. Scented with essential oils." },
              { n: "03", t: "Made in tiny batches", b: "Every bar is poured, cut and wrapped by hand, so each one is a little different." },
            ].map((x) => (
              <div key={x.n}>
                <p className="rosegold-text font-display text-5xl">{x.n}</p>
                <p className="mt-3 font-display text-xl">{x.t}</p>
                <p className="mt-2 text-sm leading-relaxed text-muted">{x.b}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Reviews */}
      {reviews.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
          <h2 className="font-display text-4xl">From the shower</h2>
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {reviews.map((r) => (
              <figure key={r.id} className="rounded-3xl border border-ink/10 bg-white/70 p-7">
                <Stars rating={r.rating} />
                <p className="mt-3 font-semibold">{r.title}</p>
                <blockquote className="mt-2 text-sm leading-relaxed text-muted">{r.body}</blockquote>
                <figcaption className="mt-4 text-xs text-muted">
                  {r.user.name ?? "Verified customer"} · {r.product.name}
                </figcaption>
              </figure>
            ))}
          </div>
        </section>
      )}

      <RecentlyViewed />
    </>
  );
}
