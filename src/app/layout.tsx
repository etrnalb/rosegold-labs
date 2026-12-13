import type { Metadata } from "next";
import { Fraunces, Inter } from "next/font/google";
import "./globals.css";
import { Providers } from "@/components/providers";
import { Header } from "@/components/header";
import { Footer } from "@/components/footer";
import { CartDrawer } from "@/components/cart-drawer";
import { getCatalog } from "@/lib/catalog";
import { currentUser } from "@/lib/auth";
import { store, formatMoney } from "@/lib/config";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const fraunces = Fraunces({ variable: "--font-fraunces", subsets: ["latin"], axes: ["SOFT", "opsz"] });

export const metadata: Metadata = {
  title: { default: `${store.name}: solid lotion bars for skin & nails`, template: `%s · ${store.name}` },
  description: "Handcrafted solid lotion bars and lip balms made in Conroe, Texas with shea butter, beeswax, jojoba and essential oils.",
};

export const dynamic = "force-dynamic";

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const [catalog, user] = await Promise.all([getCatalog(), currentUser()]);
  return (
    <html lang="en" className={`${inter.variable} ${fraunces.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
        <Providers catalog={catalog}>
          <div className="rosegold-bg px-4 py-2 text-center text-xs font-semibold tracking-wider text-white uppercase">
            Free U.S. shipping on orders over {formatMoney(store.freeShippingThresholdCents)} · Subscribe &amp; save{" "}
            {store.subscribeDiscountPercent}%
          </div>
          <Header user={user ? { name: user.name, isAdmin: user.isAdmin } : null} />
          <main className="flex-1">{children}</main>
          <Footer />
          <CartDrawer signedIn={!!user} />
        </Providers>
      </body>
    </html>
  );
}
