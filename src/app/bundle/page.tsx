import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import { BundleBuilder } from "./builder";
import { formatMoney, store } from "@/lib/config";

export const metadata: Metadata = pageMeta({
  title: store.bundle.name,
  description: `Try ${store.bundle.size} scents: pick any ${store.bundle.size} solid lotion bars in 2 oz for ${formatMoney(store.bundle.priceCents)}.`,
  path: "/bundle",
});

export default function BundlePage() {
  return (
    <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
      <p className="text-xs font-semibold tracking-[0.25em] text-rose-deep uppercase">{store.bundle.name}</p>
      <h1 className="mt-2 font-display text-5xl">Pick any {store.bundle.size} scents</h1>
      <p className="mt-3 max-w-xl text-muted">
        Three 2 oz bars for {formatMoney(store.bundle.priceCents)}. Mix scents or double up on a favorite. It makes an easy gift.
      </p>
      <BundleBuilder />
    </section>
  );
}
