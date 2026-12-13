import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { db } from "@/lib/db";
import { currentUser } from "@/lib/auth";
import { SoapArt } from "@/components/soap-art";
import { Stars } from "@/components/stars";
import { RecentlyViewed } from "@/components/recently-viewed";
import { formatMoney, store } from "@/lib/config";
import { AddToCart, ReviewForm, TrackView } from "./client";

async function load(slug: string) {
  return db.product.findFirst({
    where: { slug, active: true },
    include: { reviews: { orderBy: { createdAt: "desc" }, include: { user: { select: { name: true } } } } },
  });
}

export async function generateMetadata({ params }: PageProps<"/products/[slug]">): Promise<Metadata> {
  const p = await load((await params).slug);
  return p ? { title: p.name, description: p.tagline } : {};
}

export default async function ProductPage({ params }: PageProps<"/products/[slug]">) {
  const { slug } = await params;
  const [product, user] = await Promise.all([load(slug), currentUser()]);
  if (!product) notFound();

  const avg = product.reviews.length ? product.reviews.reduce((s, r) => s + r.rating, 0) / product.reviews.length : null;
  const subPrice = Math.round((product.priceCents * (100 - store.subscribeDiscountPercent)) / 100);

  return (
    <>
      <TrackView id={product.id} />
      <section className="mx-auto grid max-w-6xl gap-12 px-4 py-12 sm:px-6 md:grid-cols-2">
        <div className="aspect-square overflow-hidden rounded-3xl bg-blush">
          <SoapArt color={product.color} name={product.name} imageUrl={product.imageUrl} />
        </div>
        <div className="md:py-6">
          <Link href="/shop" className="text-xs font-semibold tracking-[0.2em] text-rose-deep uppercase">← All soap</Link>
          <h1 className="mt-3 font-display text-5xl leading-tight">{product.name}</h1>
          {avg !== null && (
            <a href="#reviews" className="mt-3 flex items-center gap-2 text-sm text-muted">
              <Stars rating={avg} size={16} /> {avg.toFixed(1)} · {product.reviews.length} review{product.reviews.length === 1 ? "" : "s"}
            </a>
          )}
          <p className="mt-5 text-2xl">{formatMoney(product.priceCents)}</p>
          <p className="text-sm text-muted">
            or {formatMoney(subPrice)} with Subscribe &amp; Save (choose at checkout)
          </p>
          <p className="mt-6 text-lg">{product.tagline}</p>
          <p className="mt-3 leading-relaxed text-muted">{product.description}</p>
          <div className="mt-6 flex flex-wrap gap-2">
            {product.notes.split(",").map((n) => (
              <span key={n} className="rounded-full bg-blush px-3 py-1 text-xs font-medium">{n.trim()}</span>
            ))}
          </div>
          <div className="mt-8">
            <AddToCart id={product.id} stock={product.stock} />
            {product.stock > 0 && product.stock <= 5 && (
              <p className="mt-3 text-sm text-rose-deep">Only {product.stock} left. This batch is almost gone.</p>
            )}
          </div>
          <div className="mt-8 rounded-2xl border border-ink/10 p-5 text-sm">
            <p>
              <strong>Save with a bundle:</strong> any {store.bundle.size} bars for {formatMoney(store.bundle.priceCents)}.{" "}
              <Link href="/bundle" className="font-semibold text-rose-deep underline">Build one →</Link>
            </p>
            <p className="mt-2 text-muted">Free shipping over {formatMoney(store.freeShippingThresholdCents)}. 30-day happiness guarantee.</p>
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
                  {r.user.name ?? "Customer"} · {r.createdAt.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                </p>
              </article>
            ))}
          </div>
          <div>
            {user ? (
              <ReviewForm productId={product.id} />
            ) : (
              <div className="rounded-3xl border border-ink/10 bg-white/70 p-6 text-sm">
                <p className="font-display text-xl">Tried this bar?</p>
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
