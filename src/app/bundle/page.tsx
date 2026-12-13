import type { Metadata } from "next";
import { BundleBuilder } from "./builder";
import { formatMoney, store } from "@/lib/config";

export const metadata: Metadata = { title: "Build a bundle" };

export default function BundlePage() {
  return (
    <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
      <p className="text-xs font-semibold tracking-[0.25em] text-rose-deep uppercase">{store.bundle.name}</p>
      <h1 className="mt-2 font-display text-5xl">Pick any {store.bundle.size} bars</h1>
      <p className="mt-3 max-w-xl text-muted">
        Mix and match, or double up on a favorite. {store.bundle.size} bars for {formatMoney(store.bundle.priceCents)}, just{" "}
        {formatMoney(store.bundle.priceCents / store.bundle.size)} a bar.
      </p>
      <BundleBuilder />
    </section>
  );
}
