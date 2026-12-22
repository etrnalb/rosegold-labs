import Link from "next/link";
import type { Metadata } from "next";
import { pageMeta, siteDescription } from "@/lib/seo";
import { getCatalog } from "@/lib/catalog";
import { db } from "@/lib/db";
import { ProductCard } from "@/components/product-card";
import { RecentlyViewed } from "@/components/recently-viewed";
import { Stars } from "@/components/stars";
import { formatMoney, store } from "@/lib/config";
import { publicName } from "@/lib/public-name";
import { lowestPrice, sizePrices } from "@/lib/size-prices";
import { asset } from "@/lib/preview";

export const metadata: Metadata = pageMeta({ description: siteDescription, path: "/" });

export default async function Home() {
  const catalog = await getCatalog();
  const reviews = await db.review.findMany({
    where: { approved: true, rating: { gte: 4 } },
    orderBy: { createdAt: "desc" },
    take: 3,
    include: { product: { select: { name: true } }, user: { select: { name: true } } },
  });
  const bars = catalog.filter((p) => p.category === "lotion-bar");
  const balm = catalog.find((p) => p.category === "lip-balm");
  const from = lowestPrice(bars);
  const stockists = store.stockists;

  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute -top-24 right-[10%] h-[28rem] w-[28rem] rounded-full bg-petal/40 blur-3xl" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 py-14 sm:px-6 md:grid-cols-2 md:py-20">
          <div>
            <p className="text-xs font-semibold tracking-[0.25em] text-rose-deep uppercase">Skin &amp; nail nourishment bars</p>
            <h1 className="mt-4 font-display text-5xl leading-[1.05] tracking-tight sm:text-6xl">
              Soft hands, <em className="rosegold-text not-italic">no pump bottle</em> required.
            </h1>
            <p className="mt-6 max-w-md text-lg text-muted">
              Solid lotion bars made by hand in Texas with shea butter, beeswax, jojoba, almond oil and vitamin E. Warm one in
              your palms and it melts right in. The tin won&apos;t leak in your purse.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/shop" className="btn-primary">Shop lotion bars{from !== null && ` · from ${formatMoney(from)}`}</Link>
              <Link href="/wholesale" className="btn-outline">For shops &amp; spas</Link>
            </div>
            <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted">
              <li>✓ Handcrafted in small batches</li>
              <li>✓ Woman-owned · {store.location}</li>
              <li>✓ Free shipping over {formatMoney(store.freeShippingThresholdCents)}</li>
            </ul>
          </div>
          <div className="relative">
            {/* eslint-disable-next-line @next/next/no-img-element -- local photo */}
            <img src={asset("/images/bare.webp")} alt="Rose Gold Labs lotion bar tins with shea butter and almonds" className="aspect-square w-full rounded-[2rem] object-cover shadow-sm" />
            {/* eslint-disable-next-line @next/next/no-img-element -- small static SVG */}
            <img src={asset("/brand/rgl-badge-rosegold.svg")} alt="" className="absolute -bottom-6 -left-6 hidden h-28 w-28 drop-shadow-md sm:block" />
          </div>
        </div>
      </section>

      {/* How to use */}
      <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="grid gap-4 md:grid-cols-3">
          {[
            { n: "1", t: "Warm", b: "Hold the bar in your palms for a few seconds. Body heat softens the surface." },
            { n: "2", t: "Glide", b: "Smooth it over hands, cuticles, elbows, heels, anywhere that feels dry." },
            { n: "3", t: "Toss it in your bag", b: "The tin closes tight and won't leak, so it travels anywhere." },
          ].map((x) => (
            <div key={x.n} className="rounded-3xl border border-ink/10 bg-white/70 p-7">
              <p className="rosegold-text font-display text-4xl">{x.n}</p>
              <p className="mt-2 font-display text-2xl">{x.t}</p>
              <p className="mt-2 text-sm text-muted">{x.b}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Product grid */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold tracking-[0.25em] text-rose-deep uppercase">The scents</p>
            <h2 className="mt-2 font-display text-4xl">Pick your bar</h2>
            <p className="mt-2 text-muted">{[...sizePrices(bars)].map(([size, price]) => `${size} ${price}`).join(" · ")}</p>
          </div>
          <Link href="/shop" className="hidden text-sm font-semibold underline sm:block">Shop all</Link>
        </div>
        <div className="mt-10 grid grid-cols-2 gap-x-5 gap-y-12 lg:grid-cols-3">
          {bars.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      </section>

      {/* Offers */}
      <section className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="grid gap-4 md:grid-cols-3">
          <Link href="/bundle" className="group rounded-3xl bg-ink p-7 text-cream transition hover:bg-rose-deep">
            <p className="font-display text-2xl">{store.bundle.name}</p>
            <p className="mt-2 text-sm text-cream/75">Any {store.bundle.size} scents in 2 oz for {formatMoney(store.bundle.priceCents)}. Great for gifts or finding your favorite.</p>
            <p className="mt-5 text-sm font-semibold group-hover:underline">Build your set →</p>
          </Link>
          <Link href="/subscribe" className="group rounded-3xl border border-ink/10 bg-white/70 p-7 transition hover:border-rose">
            <p className="font-display text-2xl">Subscribe &amp; save {store.subscribeDiscountPercent}%</p>
            <p className="mt-2 text-sm text-muted">Your bars on a schedule. Cancel anytime.</p>
            <p className="mt-5 text-sm font-semibold text-rose-deep group-hover:underline">How it works →</p>
          </Link>
          {balm && (
            <Link href={`/products/${balm.slug}`} className="group rounded-3xl border border-ink/10 bg-white/70 p-7 transition hover:border-rose">
              <p className="font-display text-2xl">{balm.name}</p>
              <p className="mt-2 text-sm text-muted">{balm.tagline} {formatMoney(balm.variants[0].priceCents)}.</p>
              <p className="mt-5 text-sm font-semibold text-rose-deep group-hover:underline">Shop lip balm →</p>
            </Link>
          )}
        </div>
      </section>

      {/* Story */}
      <section className="mt-20 bg-blush/60">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-20 sm:px-6 md:grid-cols-2">
          {/* eslint-disable-next-line @next/next/no-img-element -- local photo */}
          <img src={asset("/images/orange-vanilla.webp")} alt="Orange + Vanilla lotion bar with magnolia and orange" className="aspect-square w-full rounded-[2rem] object-cover" />
          <div>
            <p className="text-xs font-semibold tracking-[0.25em] text-rose-deep uppercase">Our story</p>
            <h2 className="mt-2 font-display text-4xl">Made for the dry hands in our own family</h2>
            <p className="mt-4 leading-relaxed text-muted">
              Rose Gold Labs started in a Texas kitchen, making something for the dry hands of the people we love. We
              wanted a lotion you could carry anywhere that wouldn&apos;t leak in a purse and was made from oils and butters
              we trust. Every bar is still poured by hand in small batches.
            </p>
            <Link href="/about" className="btn-outline mt-6">Read our story</Link>
          </div>
        </div>
      </section>

      {/* Reviews */}
      {reviews.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
          <h2 className="font-display text-4xl">Some of our favorite reviews</h2>
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {reviews.map((r) => (
              <figure key={r.id} className="rounded-3xl border border-ink/10 bg-white/70 p-7">
                <Stars rating={r.rating} />
                <p className="mt-3 font-semibold">{r.title}</p>
                <blockquote className="mt-2 text-sm leading-relaxed text-muted">{r.body}</blockquote>
                <figcaption className="mt-4 text-xs text-muted">{publicName(r.user.name)} · {r.product.name}</figcaption>
              </figure>
            ))}
          </div>
        </section>
      )}

      {/* Where to buy + wholesale */}
      <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
        <div className="grid gap-6 md:grid-cols-2">
          <div className="rounded-3xl border border-ink/10 bg-white/70 p-8">
            <p className="text-xs font-semibold tracking-[0.25em] text-rose-deep uppercase">Find us in person</p>
            <h2 className="mt-2 font-display text-3xl">Where to buy</h2>
            <ul className="mt-5 space-y-3">
              {stockists.map((s) => (
                <li key={s.name} className="flex justify-between border-b border-ink/10 pb-3 text-sm">
                  <span className="font-semibold">{s.name}</span>
                  <span className="text-muted">{s.city}</span>
                </li>
              ))}
            </ul>
            <Link href="/where-to-buy" className="mt-5 inline-block text-sm font-semibold text-rose-deep underline">All locations →</Link>
          </div>
          <div className="rosegold-bg rounded-3xl p-8 text-white">
            <p className="text-xs font-semibold tracking-[0.25em] uppercase">Boutiques, spas &amp; salons</p>
            <h2 className="mt-2 font-display text-3xl">Carry Rose Gold Labs</h2>
            <p className="mt-3 text-sm leading-relaxed">
              Wholesale pricing from {formatMoney(store.wholesale.base[0].priceCents)} a bar, mixed scents welcome, and custom
              private labels for your shop or spa.
            </p>
            <Link href="/wholesale" className="btn mt-6 bg-white text-rose-deep hover:bg-cream">Wholesale &amp; private label →</Link>
          </div>
        </div>
      </section>

      <RecentlyViewed />
    </>
  );
}
