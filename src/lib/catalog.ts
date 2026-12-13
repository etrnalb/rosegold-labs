import "server-only";
import { db } from "./db";
import type { CatalogProduct } from "@/components/providers";

export async function getCatalog(): Promise<CatalogProduct[]> {
  const [products, ratings] = await Promise.all([
    db.product.findMany({ where: { active: true }, orderBy: [{ sortOrder: "asc" }, { id: "asc" }] }),
    db.review.groupBy({ by: ["productId"], _avg: { rating: true }, _count: true }),
  ]);
  const r = new Map(ratings.map((x) => [x.productId, x]));
  return products.map((p) => ({
    id: p.id,
    slug: p.slug,
    name: p.name,
    tagline: p.tagline,
    priceCents: p.priceCents,
    stock: p.stock,
    color: p.color,
    imageUrl: p.imageUrl,
    rating: r.get(p.id)?._avg.rating ?? null,
    reviewCount: r.get(p.id)?._count ?? 0,
  }));
}
