import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { db } from "@/lib/db";
import { currentUser } from "@/lib/auth";
import { ProductArt } from "@/components/product-art";
import { Stars } from "@/components/stars";
import { RecentlyViewed } from "@/components/recently-viewed";
import { formatMoney, store } from "@/lib/config";
import { formatDay } from "@/lib/dates";
import { publicName } from "@/lib/public-name";
import { AddToCart, ReviewForm, TrackView } from "./client";
import { isPreview } from "@/lib/preview";
import { absUrl, ogImage, pageMeta } from "@/lib/seo";

async function load(slug: string) {
  return db.product.findFirst({
    where: { slug, active: true },
    include: {
      variants: { orderBy: [{ sortOrder: "asc" }, { id: "asc" }] },
      reviews: { where: { approved: true }, orderBy: { createdAt: "desc" }, include: { user: { select: { name: true } } } },
    },
  });
}

export async function generateMetadata({ params }: PageProps<"/products/[slug]">): Promise<Metadata> {
  const p = await load((await params).slug);
  if (!p) return {};
  const meta = pageMeta({ title: p.name, description: p.tagline, path: `/products/${p.slug}` });
  if (p.imageUrl) meta.openGraph = { ...meta.openGraph, images: [{ url: absUrl(p.imageUrl), alt: p.name }] };
  return meta;
}

export default async function ProductPage({ params }: PageProps<"/products/[slug]">) {
  const { slug } = await params;
  const [product, user] = await Promise.all([load(slug), currentUser()]);
  if (!product) notFound();

  const avg = product.reviews.length ? product.reviews.reduce((s, r) => s + r.rating, 0) / product.reviews.length : null;
  if (!product.variants.length) notFound();
  const minPrice = Math.min(...product.variants.map((v) => v.priceCents));
  const subPrice = Math.round((minPrice * (100 - store.subscribeDiscountPercent)) / 100);
  const isBar = product.category === "lotion-bar";
  // Product details for Google (price, stock, rating). Only facts the page already shows.
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: product.description || product.tagline,
    image: [absUrl(product.imageUrl || ogImage.url)],
    brand: { "@type": "Brand", name: store.name },
    url: absUrl(`/products/${product.slug}`),
    offers: product.variants.map((v) => ({
      "@type": "Offer",
      name: v.label,
      sku: `${product.slug}-${v.id}`,
      price: (v.priceCents / 100).toFixed(2),
      priceCurrency: store.currency.toUpperCase(),
      availability: v.stock > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
      itemCondition: "https://schema.org/NewCondition",
      url: absUrl(`/products/${product.slug}`),
    })),
    ...(avg !== null && {
      aggregateRating: { "@type": "AggregateRating", ratingValue: avg.toFixed(1), reviewCount: product.reviews.length, bestRating: 5, worstRating: 1 },
    }),
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <TrackView id={product.id} />
      <section className="mx-auto grid max-w-6xl gap-12 px-4 py-12 sm:px-6 md:grid-cols-2">
        <div className="aspect-square overflow-hidden rounded-3xl bg-blush">
          <ProductArt color={product.color} name={product.name} imageUrl={product.imageUrl} />
        </div>
        <div className="md:py-6">
          <Link href="/shop" className="text-xs font-semibold tracking-[0.2em] text-rose-deep uppercase">← Shop all</Link>
          <h1 className="mt-3 font-display text-5xl leading-tight">{product.name}</h1>
          {avg !== null && (
            <a href="#reviews" className="mt-3 flex items-center gap-2 text-sm text-muted">
              <Stars rating={avg} size={16} /> {avg.toFixed(1)} · {product.reviews.length} review{product.reviews.length === 1 ? "" : "s"}
            </a>
          )}
          <p className="mt-5 text-2xl">
            {product.variants.length > 1 ? "From " : ""}
            {formatMoney(minPrice)}
          </p>
          <p className="text-sm text-muted">
            or from {formatMoney(subPrice)} with Subscribe &amp; Save (choose in cart)
          </p>
          <p className="mt-6 text-lg">{product.tagline}</p>
          <p className="mt-3 leading-relaxed text-muted">{product.description}</p>
          {product.notes && (
            <div className="mt-6 flex flex-wrap gap-2">
              {product.notes.split(",").map((n) => (
                <span key={n} className="rounded-full bg-blush px-3 py-1 text-xs font-medium">{n.trim()}</span>
              ))}
            </div>
          )}
          <div className="mt-8">
            <AddToCart name={product.name} variants={product.variants.map((v) => ({ id: v.id, label: v.label, priceCents: v.priceCents, stock: v.stock }))} />
          </div>
          <div className="mt-8 divide-y divide-ink/10 rounded-2xl border border-ink/10 text-sm">
            {isBar && (
              <details className="group p-5" open>
                <summary className="cursor-pointer font-semibold">How to use</summary>
                <p className="mt-2 text-muted">Warm the bar between your palms for a few seconds, then apply lavishly to hands, cuticles, elbows and feet. Store below about 80°F; like chocolate, it softens in heat.</p>
              </details>
            )}
            {!product.ingredients && (
              <div className="p-5">
                <strong>Ingredients:</strong> we&apos;re still confirming the full list for this one. Our lotion bars contain almond oil (a tree nut), so if you
                have an allergy, please <a className="text-rose-deep underline" href={`mailto:${store.supportEmail}?subject=${encodeURIComponent(`Ingredients: ${product.name}`)}`}>ask us</a> before you order.
              </div>
            )}
            {product.ingredients && (
              <details className="p-5">
                <summary className="cursor-pointer font-semibold">Ingredients</summary>
                <p className="mt-2 text-muted">{product.ingredients}.</p>
                {/almond/i.test(product.ingredients) && (
                  <p className="mt-2 text-xs font-semibold text-rose-deep">Contains almond oil (tree nut). Check with your doctor if you have a nut allergy.</p>
                )}
              </details>
            )}
            {isBar && (
              <div className="p-5">
                <strong>Try a few scents:</strong> any {store.bundle.size} in 2 oz for {formatMoney(store.bundle.priceCents)}.{" "}
                <Link href="/bundle" className="font-semibold text-rose-deep underline">Build a {store.bundle.name} →</Link>
              </div>
            )}
            <p className="p-5 text-muted">Free shipping over {formatMoney(store.freeShippingThresholdCents)}. Handcrafted in {store.location}.</p>
          </div>
        </div>
      </section>

      <section id="reviews" className="mx-auto max-w-6xl scroll-mt-24 px-4 py-12 sm:px-6">
        <h2 className="font-display text-3xl">Reviews</h2>
        <div className="mt-8 grid gap-10 md:grid-cols-[1fr_380px]">
          <div className="space-y-6">
            {product.reviews.length === 0 && <p className="text-muted">No reviews yet. Be the first!</p>}
            {product.reviews.map((r) => (
              <article key={r.id} className="border-b border-ink/10 pb-6">
                <Stars rating={r.rating} />
                <p className="mt-2 font-semibold">{r.title}</p>
                <p className="mt-1 text-sm leading-relaxed text-muted">{r.body}</p>
                <p className="mt-2 text-xs text-muted">
                  {publicName(r.user.name)} · {formatDay(r.createdAt)}
                </p>
              </article>
            ))}
          </div>
          <div>
            {isPreview ? (
              <div className="rounded-3xl border border-ink/10 bg-white/70 p-6 text-sm">
                <p className="font-display text-xl">Tried it?</p>
                <p className="mt-2 text-muted">
                  We&apos;d love to hear from you: <a className="underline" href={`mailto:${store.supportEmail}?subject=${encodeURIComponent(`Review: ${product.name}`)}`}>email us your review</a>.
                </p>
              </div>
            ) : user ? (
              <ReviewForm productId={product.id} />
            ) : (
              <div className="rounded-3xl border border-ink/10 bg-white/70 p-6 text-sm">
                <p className="font-display text-xl">Tried it?</p>
                <p className="mt-2 text-muted">Log in to leave a review.</p>
                <Link href={`/login?next=/products/${product.slug}`} className="btn-primary mt-4">Log in</Link>
              </div>
            )}
          </div>
        </div>
      </section>

      <RecentlyViewed excludeId={product.id} />
    </>
  );
}
