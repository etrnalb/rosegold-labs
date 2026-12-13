import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Our process" };

export default function About() {
  return (
    <section className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
      <p className="text-xs font-semibold tracking-[0.25em] text-rose-deep uppercase">Our process</p>
      <h1 className="mt-2 font-display text-5xl leading-tight">Made slowly, on purpose.</h1>
      {/* Placeholder story. Replace with the founder's real story. */}
      <div className="prose-policy mt-8">
        <p>
          Rosegold Labs started at a kitchen counter with one simple goal: make a bar of soap that feels as good as it
          smells and is made from ingredients we&apos;d actually want on our skin.
        </p>
        <h2>Cold-process, cured six weeks</h2>
        <p>
          We mix plant oils and butters with lye at low temperatures, pour into molds, cut by hand and let every bar
          cure for about six weeks. The result is a harder, milder bar that lasts longer in your shower.
        </p>
        <h2>What goes in (and what doesn&apos;t)</h2>
        <ul>
          <li>Shea butter, cocoa butter, olive, coconut and castor oils</li>
          <li>Natural clays, oats, botanicals and essential oils</li>
          <li>No sulfates, parabens, synthetic dyes or palm oil</li>
        </ul>
        <h2>Packaging</h2>
        <p>Each bar is wrapped in recyclable paper and shipped in plastic-free boxes.</p>
      </div>
      <Link href="/shop" className="btn-primary mt-10">Shop the collection</Link>
    </section>
  );
}
