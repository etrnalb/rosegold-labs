import type { Metadata } from "next";
import { siteUrl, store } from "@/lib/config";

export const siteDescription =
  "Handcrafted solid lotion bars and lip balms made in Conroe, Texas with shea butter, beeswax, jojoba and essential oils.";

// Share image in /public, 1200x630. Regenerate with scripts/make-brand-images.sh.
export const ogImage = { url: "/og.png", width: 1200, height: 630, alt: `${store.name}: ${store.tagline}` };

// Test deployments (NEXT_PUBLIC_STAGING=1 at build): "test store" banner, hidden from search engines.
export const isStaging = process.env.NEXT_PUBLIC_STAGING === "1";

// Cloudflare Web Analytics (cookie-free, no consent banner needed). Off unless the token is set.
export const analyticsToken = process.env.NEXT_PUBLIC_CF_ANALYTICS_TOKEN || "";

// Absolute URL for a path on this site (siteUrl already includes any base path).
export function absUrl(path: string) {
  return /^https?:\/\//.test(path) ? path : `${siteUrl()}${path.startsWith("/") ? "" : "/"}${path}`;
}

// Title, description, canonical URL and share card for one page.
export function pageMeta({ title, description, path, noindex }: { title?: string; description?: string; path?: string; noindex?: boolean }): Metadata {
  return {
    ...(title && { title }),
    ...(description && { description }),
    ...(path !== undefined && { alternates: { canonical: absUrl(path) } }),
    openGraph: {
      type: "website",
      siteName: store.name,
      locale: "en_US",
      images: [{ ...ogImage, url: absUrl(ogImage.url) }],
      ...(title && { title: `${title} · ${store.name}` }),
      ...(description && { description }),
      ...(path !== undefined && { url: absUrl(path) }),
    },
    ...(noindex && { robots: { index: false, follow: false } }),
  };
}
