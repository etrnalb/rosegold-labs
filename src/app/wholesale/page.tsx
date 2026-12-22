import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import { getCatalog } from "@/lib/catalog";
import { formatMoney, store } from "@/lib/config";
import { sizePrices } from "@/lib/size-prices";
import { InquiryForm } from "./form";
import { asset } from "@/lib/preview";

export const metadata: Metadata = pageMeta({
  title: "Wholesale & private label",
  description: "Carry Rose Gold Labs solid lotion bars in your boutique, spa or salon. Wholesale pricing and custom private labels.",
  path: "/wholesale",
});

export default async function Wholesale() {
  const w = store.wholesale;
  const bars = (await getCatalog()).filter((p) => p.category === "lotion-bar");
  const retail = sizePrices(bars);
  const stockists = store.stockists;
  return (
    <>
      <section className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-14 sm:px-6 md:grid-cols-2">
        <div>
          <p className="text-xs font-semibold tracking-[0.25em] text-rose-deep uppercase">For boutiques, spas &amp; salons</p>
          <h1 className="mt-2 font-display text-5xl leading-tight">Put Rose Gold Labs on your shelf</h1>
          <p className="mt-5 text-lg text-muted">
            Handcrafted solid lotion bars in rose-gold tins. They&apos;re small, giftable, don&apos;t leak, and your customers will
            come back for them.
          </p>
          <ul className="mt-6 space-y-2 text-sm text-muted">
            <li>✓ Handcrafted in small batches in {store.location}</li>
            <li>✓ {bars.length} scents{bars.some((p) => /fragrance-free/i.test(p.name)) && ", fragrance-free included"}, in {[...retail.keys()].join(" and ")}</li>
            <li>✓ Mix scents freely to reach your price break</li>
            <li>✓ Woman-owned small business</li>
          </ul>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element -- local photo */}
        <img src={asset("/images/shea-almond.webp")} alt="Rose Gold Labs tins on linen with shea butter and almonds" className="aspect-square w-full rounded-[2rem] object-cover" />
      </section>

      <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-3xl border border-ink/10 bg-white/70 p-8">
            <p className="font-display text-3xl">Wholesale</p>
            <p className="mt-1 text-sm text-muted">Our Rose Gold Labs label, ready for retail.</p>
            <table className="mt-6 w-full text-sm">
              <thead className="text-left text-xs tracking-wider text-muted uppercase">
                <tr><th className="pb-2">Size</th><th className="pb-2">Wholesale</th><th className="pb-2">Suggested retail</th></tr>
              </thead>
              <tbody className="divide-y divide-ink/10">
                {w.base.map((b) => (
                  <tr key={b.size}>
                    <td className="py-3 font-semibold">{b.size} bar</td>
                    <td className="py-3">{formatMoney(b.priceCents)}</td>
                    <td className="py-3 text-muted">{retail.get(b.size) ?? "Ask us"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="rounded-3xl border border-ink/10 bg-white/70 p-8">
            <p className="font-display text-3xl">Private label</p>
            <p className="mt-1 text-sm text-muted">Your logo on our bars. Popular with spas and salons.</p>
            <table className="mt-6 w-full text-sm">
              <thead className="text-left text-xs tracking-wider text-muted uppercase">
                <tr><th className="pb-2">Quantity</th><th className="pb-2">2 oz</th><th className="pb-2">4 oz</th></tr>
              </thead>
              <tbody className="divide-y divide-ink/10">
                {w.privateLabelTiers.map((t) => (
                  <tr key={t.qty}>
                    <td className="py-3 font-semibold">{t.qty}+ bars</td>
                    <td className="py-3">{formatMoney(t.twoOz)}</td>
                    <td className="py-3">{formatMoney(t.fourOz)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-4 text-xs text-muted">
              Combine scents (not sizes) to reach a tier. Smaller private-label runs: +{formatMoney(w.privateLabelUpchargeCents)} per bar,
              minimum {w.privateLabelMinimum}. About {w.productionWeeks} weeks production. Label artwork is 2.5&quot; round; you can supply it or
              we can design it.
            </p>
          </div>
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-10 px-4 py-14 sm:px-6 lg:grid-cols-[1fr_1.3fr]">
        <div>
          <h2 className="font-display text-4xl">Request a wholesale order</h2>
          <p className="mt-3 text-muted">Tell us a bit about your shop. We&apos;ll reply with availability, samples and next steps.</p>
          {stockists.length > 0 && (
            <div className="mt-8">
              <p className="label">Already carried at</p>
              <ul className="mt-2 space-y-1 text-sm">
                {stockists.map((s) => <li key={s.name}><strong>{s.name}</strong> · {s.city}</li>)}
              </ul>
            </div>
          )}
          <p className="mt-8 text-sm text-muted">
            Prefer email? <a href={`mailto:${store.supportEmail}`} className="text-rose-deep underline">{store.supportEmail}</a>
          </p>
        </div>
        <InquiryForm />
      </section>
    </>
  );
}
