import "server-only";
import { db } from "./db";
import type { CatalogProduct } from "@/components/providers";

export async function getCatalog(): Promise<CatalogProduct[]> {
  const [products, ratings] = await Promise.all([
    db.product.findMany({
      where: { active: true },
      orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
      include: { variants: { orderBy: [{ sortOrder: "asc" }, { id: "asc" }] } },
    }),
    db.review.groupBy({ by: ["productId"], where: { approved: true }, _avg: { rating: true }, _count: true }),
  ]);
  const r = new Map(ratings.map((x) => [x.productId, x]));
  return products
    .filter((p) => p.variants.length > 0)
    .map((p) => ({
      id: p.id,
      slug: p.slug,
      name: p.name,
      category: p.category,
      tagline: p.tagline,
      color: p.color,
      imageUrl: p.imageUrl,
      variants: p.variants.map((v) => ({ id: v.id, label: v.label, priceCents: v.priceCents, stock: v.stock, bundleEligible: v.bundleEligible })),
      rating: r.get(p.id)?._avg.rating ?? null,
      reviewCount: r.get(p.id)?._count ?? 0,
    }));
}
