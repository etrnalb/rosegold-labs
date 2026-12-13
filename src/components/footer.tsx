import Link from "next/link";
import { store } from "@/lib/config";

export function Footer() {
  return (
    <footer className="mt-24 bg-ink text-cream/80">
      <div className="mx-auto grid max-w-6xl gap-10 px-6 py-14 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <p className="font-display text-2xl text-cream">
            <span className="rosegold-text">Rosegold</span> Labs
          </p>
          <p className="mt-3 text-sm leading-relaxed">{store.tagline} Made by hand in small batches.</p>
        </div>
        <div>
          <p className="mb-3 text-xs font-semibold tracking-widest text-gold uppercase">Shop</p>
          <ul className="space-y-2 text-sm">
            <li><Link href="/shop" className="hover:text-white">All soap</Link></li>
            <li><Link href="/bundle" className="hover:text-white">Starter bundle</Link></li>
            <li><Link href="/subscribe" className="hover:text-white">Subscribe &amp; save</Link></li>
          </ul>
        </div>
        <div>
          <p className="mb-3 text-xs font-semibold tracking-widest text-gold uppercase">Help</p>
          <ul className="space-y-2 text-sm">
            <li><Link href="/policies/shipping" className="hover:text-white">Shipping</Link></li>
            <li><Link href="/policies/refund" className="hover:text-white">Refunds &amp; returns</Link></li>
            <li><Link href="/account" className="hover:text-white">My account</Link></li>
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
