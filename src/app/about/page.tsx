import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import Link from "next/link";
import { store } from "@/lib/config";
import { asset } from "@/lib/preview";

export const metadata: Metadata = pageMeta({
  title: "Our story",
  description: `How ${store.name} started: solid lotion bars for skin and nails, handcrafted in ${store.location}.`,
  path: "/about",
});

// Draft based on the founder's consultation. Have Rachel approve before launch.
export default function About() {
  return (
    <section className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
      <p className="text-xs font-semibold tracking-[0.25em] text-rose-deep uppercase">Our story</p>
      <h1 className="mt-2 font-display text-5xl leading-tight">It started with dry hands at home.</h1>
      {/* eslint-disable-next-line @next/next/no-img-element -- local photo */}
      <img src={asset("/images/rose.webp")} alt="Rose lotion bar tin with fresh roses on marble" className="mt-10 aspect-[16/10] w-full rounded-[2rem] object-cover" />
      <div className="prose-policy mt-10">
        <p>
          Rose Gold Labs began with a simple question from our founder, Rachel King: how do I make my family&apos;s
          hands softer? Her mother&apos;s hands, her kids&apos; hands, her own. Everyone around her was dealing with dry skin.
        </p>
        <p>
          She started blending the oils and butters she trusted: shea butter, beeswax, jojoba, sweet almond oil and
          vitamin E, with essential oils like lavender. The result was a solid lotion bar that melts at skin
          temperature and leaves hands soft without a greasy film.
        </p>
        <h2>Why a bar?</h2>
        <p>
          Because lotion bottles leak. A bar in a tin goes in your purse, your car, your carry-on or your desk drawer, and
          it stays put. It&apos;s also concentrated, so a small tin lasts a long time.
        </p>
        <h2>Still made by hand</h2>
        <p>
          Every bar is still poured by hand, in small batches, in {store.location}. Rose Gold Labs is woman-owned, and the
          bars are sold online and in a handful of Texas boutiques.
        </p>
      </div>
      <div className="mt-10 flex flex-wrap gap-3">
        <Link href="/shop" className="btn-primary">Shop lotion bars</Link>
        <Link href="/where-to-buy" className="btn-outline">Find us in a shop</Link>
      </div>
    </section>
  );
}
