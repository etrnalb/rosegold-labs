import type { Metadata } from "next";
import { Fraunces, Inter } from "next/font/google";
import "./globals.css";
import { Providers } from "@/components/providers";
import { Header } from "@/components/header";
import { Footer } from "@/components/footer";
import { CartDrawer } from "@/components/cart-drawer";
import { getCatalog } from "@/lib/catalog";
import { currentUser } from "@/lib/auth";
import { store, formatMoney, siteUrl } from "@/lib/config";
import { asset } from "@/lib/preview";
import { analyticsToken, isStaging, pageMeta, siteDescription } from "@/lib/seo";
import Script from "next/script";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const fraunces = Fraunces({ variable: "--font-fraunces", subsets: ["latin"], axes: ["SOFT", "opsz"] });

export const metadata: Metadata = {
  ...pageMeta({ description: siteDescription }),
  metadataBase: new URL(`${siteUrl()}/`),
  title: { default: `${store.name}: solid lotion bars for skin & nails`, template: `%s · ${store.name}` },
  applicationName: store.name,
  icons: {
    icon: [
      { url: asset("/favicon.ico"), sizes: "48x48" },
      { url: asset("/icon.svg"), type: "image/svg+xml" },
    ],
    apple: { url: asset("/apple-touch-icon.png"), sizes: "180x180" },
  },
  manifest: asset("/site.webmanifest"),
  twitter: { card: "summary_large_image" },
  ...(isStaging && { robots: { index: false, follow: false } }),
};

export const viewport = { themeColor: "#fbf6f1" };

export const dynamic = "force-dynamic";

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const [catalog, user] = await Promise.all([getCatalog(), currentUser()]);
  return (
    <html lang="en" className={`${inter.variable} ${fraunces.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
        <Providers catalog={catalog}>
          {isStaging && (
            <div className="bg-ink px-4 py-2 text-center text-xs font-semibold text-cream">
              Test store: payments use Stripe test mode, so no real orders are placed or charged.
            </div>
          )}
          <aside aria-label="Offers" className="rosegold-bg px-4 py-2 text-center text-xs font-semibold tracking-wider text-white uppercase">
            Free U.S. shipping on orders over {formatMoney(store.freeShippingThresholdCents)} · Subscribe &amp; save{" "}
            {store.subscribeDiscountPercent}%
          </aside>
          <Header user={user ? { name: user.name, isAdmin: user.isAdmin } : null} />
          <main className="flex-1">{children}</main>
          <Footer lipBalm={catalog.find((p) => p.category === "lip-balm")?.slug} />
          <CartDrawer signedIn={!!user} />
        </Providers>
        {analyticsToken && (
          <Script
            src="https://static.cloudflareinsights.com/beacon.min.js"
            data-cf-beacon={JSON.stringify({ token: analyticsToken })}
            strategy="afterInteractive"
          />
        )}
      </body>
    </html>
  );
}
