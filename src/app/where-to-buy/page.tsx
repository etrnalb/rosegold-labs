import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import Link from "next/link";
import { store } from "@/lib/config";

export const metadata: Metadata = pageMeta({
  title: "Where to buy",
  description: `Shops that carry ${store.name} solid lotion bars, or order online and we'll ship to you.`,
  path: "/where-to-buy",
});

export default function WhereToBuy() {
  const stockists = store.stockists.filter((s) => s.confirmed);
  return (
    <section className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
      <p className="text-xs font-semibold tracking-[0.25em] text-rose-deep uppercase">Find us in person</p>
      <h1 className="mt-2 font-display text-5xl">Where to buy</h1>
      <p className="mt-3 text-muted">Pick up a bar at these shops, or order online and we&apos;ll ship it to you.</p>
      <ul className="mt-10 divide-y divide-ink/10 rounded-3xl border border-ink/10 bg-white/70">
        {stockists.map((s) => (
          <li key={s.name} className="flex flex-wrap items-center justify-between gap-2 p-6">
            <div>
              <p className="font-display text-xl">{s.name}</p>
              <p className="text-sm text-muted">{s.city}</p>
            </div>
            {s.url && (
              <a href={s.url} target="_blank" rel="noopener noreferrer" className="text-sm font-semibold text-rose-deep underline">
                Visit shop →
              </a>
            )}
          </li>
        ))}
      </ul>
      <div className="mt-10 rounded-3xl bg-blush/60 p-8">
        <p className="font-display text-2xl">Own a boutique, spa or salon?</p>
        <p className="mt-2 text-sm text-muted">We&apos;d love to be on your shelf. Wholesale and private-label options are available.</p>
        <Link href="/wholesale" className="btn-primary mt-5">Wholesale inquiries</Link>
      </div>
    </section>
  );
}
