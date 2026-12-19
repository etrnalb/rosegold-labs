import type { MetadataRoute } from "next";
import { absUrl } from "@/lib/seo";
import { basePath } from "@/lib/preview";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: `${basePath}/`,
      disallow: ["admin", "account", "checkout", "api", "login", "signup"].map((p) => `${basePath}/${p}`),
    },
    sitemap: absUrl("/sitemap.xml"),
  };
}
