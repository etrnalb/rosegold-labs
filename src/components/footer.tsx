import Link from "next/link";
import { store } from "@/lib/config";
import { asset, isPreview } from "@/lib/preview";

export function Footer({ lipBalm }: { lipBalm?: string }) {
  return (
    <footer className="mt-24 bg-ink text-cream/80">
      <div className="mx-auto grid max-w-6xl gap-10 px-6 py-14 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <div className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element -- small static SVG */}
            <img src={asset("/brand/rgl-badge-pink.svg")} alt="" width={48} height={48} className="h-12 w-12" />
            <p className="font-display text-2xl text-cream">Rose Gold Labs</p>
          </div>
          <p className="mt-4 text-sm leading-relaxed">{store.tagline}</p>
          <p className="mt-2 text-xs text-cream/60">Handcrafted · essential oils · woman-owned · {store.location}</p>
        </div>
        <div>
          <p className="mb-3 text-xs font-semibold tracking-widest text-gold uppercase">Shop</p>
          <ul className="space-y-2 text-sm">
            <li><Link href="/shop" className="hover:text-white">Lotion bars</Link></li>
            {lipBalm && <li><Link href={`/products/${lipBalm}`} className="hover:text-white">Lip balm</Link></li>}
            <li><Link href="/bundle" className="hover:text-white">Try 3 Set</Link></li>
            <li><Link href="/subscribe" className="hover:text-white">Subscribe &amp; save</Link></li>
            <li><Link href="/wholesale" className="hover:text-white">Wholesale &amp; private label</Link></li>
          </ul>
        </div>
        <div>
          <p className="mb-3 text-xs font-semibold tracking-widest text-gold uppercase">Help</p>
          <ul className="space-y-2 text-sm">
            <li><Link href="/policies/shipping" className="hover:text-white">Shipping</Link></li>
            <li><Link href="/policies/refund" className="hover:text-white">Refunds &amp; returns</Link></li>
            <li><Link href="/where-to-buy" className="hover:text-white">Where to buy</Link></li>
            <li><Link href="/contact" className="hover:text-white">Contact us</Link></li>
            {!isPreview && <li><Link href="/account" className="hover:text-white">My account</Link></li>}
            <li><a href={`mailto:${store.supportEmail}`} className="hover:text-white">{store.supportEmail}</a></li>
          </ul>
        </div>
        <div>
          <p className="mb-3 text-xs font-semibold tracking-widest text-gold uppercase">Legal</p>
          <ul className="space-y-2 text-sm">
            <li><Link href="/policies/terms" className="hover:text-white">Terms of service</Link></li>
            <li><Link href="/policies/privacy" className="hover:text-white">Privacy policy</Link></li>
            <li><Link href="/policies/refund" className="hover:text-white">Refund policy</Link></li>
            <li><Link href="/policies/cancellation" className="hover:text-white">Cancellation policy</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10 py-6 text-center text-xs text-cream/50">
        © {new Date().getFullYear()} {store.name}. All rights reserved.
      </div>
    </footer>
  );
}
