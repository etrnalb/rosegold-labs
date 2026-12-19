import type { MetadataRoute } from "next";
import { db } from "@/lib/db";
import { policies } from "@/lib/policies";
import { absUrl } from "@/lib/seo";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const products = await db.product.findMany({ where: { active: true }, select: { slug: true, updatedAt: true }, orderBy: { sortOrder: "asc" } });
  const pages = ["/", "/shop", "/bundle", "/subscribe", "/wholesale", "/where-to-buy", "/about", "/contact"];
  return [
    ...pages.map((p) => ({ url: absUrl(p), changeFrequency: "weekly" as const, priority: p === "/" ? 1 : 0.7 })),
    ...products.map((p) => ({ url: absUrl(`/products/${p.slug}`), lastModified: p.updatedAt, changeFrequency: "weekly" as const, priority: 0.9 })),
    ...Object.keys(policies).map((slug) => ({ url: absUrl(`/policies/${slug}`), changeFrequency: "yearly" as const, priority: 0.2 })),
  ];
}
