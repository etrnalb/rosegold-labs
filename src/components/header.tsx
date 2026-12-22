"use client";

import Link from "next/link";
import { useState } from "react";
import { useCart } from "./providers";
import { store } from "@/lib/config";
import { asset, isPreview } from "@/lib/preview";

const nav = [
  { href: "/shop", label: "Shop" },
  { href: "/bundle", label: "Try 3 Set" },
  { href: "/subscribe", label: "Subscribe & save" },
  { href: "/wholesale", label: "Wholesale" },
  { href: "/about", label: "Our story" },
];

export function Header({ user }: { user: { name: string | null; isAdmin: boolean } | null }) {
  const { lines, setOpen } = useCart();
  const [menu, setMenu] = useState(false);
  const count = lines.reduce((n, l) => n + l.quantity, 0);

  return (
    <header className="sticky top-0 z-30 border-b border-ink/5 bg-cream/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <button className="lg:hidden" onClick={() => setMenu(!menu)} aria-label="Menu" aria-expanded={menu} aria-controls="site-menu">
          <svg width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.8">
            <path d={menu ? "M6 6l12 12M18 6L6 18" : "M4 7h16M4 12h16M4 17h16"} />
          </svg>
        </button>
        <Link href="/" className="flex items-center gap-2.5 font-display text-xl font-semibold tracking-tight sm:text-2xl">
          {/* eslint-disable-next-line @next/next/no-img-element -- small static SVG */}
          <img src={asset("/brand/rgl-badge-rosegold.svg")} alt="" width={40} height={40} className="h-9 w-9 sm:h-10 sm:w-10" />
          <span>
            <span className="rosegold-text">Rose Gold</span> Labs
          </span>
        </Link>
        <nav className="hidden items-center gap-6 text-sm font-medium lg:flex">
          {nav.map((n) => (
            <Link key={n.href} href={n.href} className="hover:text-rose-deep">
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-4 text-sm font-medium">
          {user?.isAdmin && (
            <Link href="/admin" className="hidden rounded-full bg-ink px-3 py-1 text-xs text-cream sm:inline">
              Admin
            </Link>
          )}
          {!isPreview && (
            <Link href={user ? "/account" : "/login"} className="hidden hover:text-rose-deep sm:inline">
              {user ? "Account" : "Log in"}
            </Link>
          )}
          <button onClick={() => setOpen(true)} className="relative flex items-center gap-1.5 hover:text-rose-deep" aria-label={count ? `Open cart, ${count} ${count === 1 ? "item" : "items"}` : "Open cart"}>
            <svg width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24">
              <path d="M6 7h12l-1 13H7L6 7zM9 7a3 3 0 016 0" />
            </svg>
            {count > 0 && (
              <span className="absolute -top-1.5 -right-2 grid h-5 min-w-5 place-items-center rounded-full bg-rose px-1 text-[11px] font-bold text-white">
                {count}
              </span>
            )}
          </button>
        </div>
      </div>
      {menu && (
        <nav id="site-menu" className="border-t border-ink/5 px-4 py-4 lg:hidden" aria-label={`${store.name} menu`}>
          {[...nav, ...(isPreview ? [] : [{ href: user ? "/account" : "/login", label: user ? "Account" : "Log in" }]), ...(user?.isAdmin ? [{ href: "/admin", label: "Admin" }] : [])].map((n) => (
            <Link key={n.href} href={n.href} onClick={() => setMenu(false)} className="block py-2.5 font-display text-lg">
              {n.label}
            </Link>
          ))}
        </nav>
      )}
    </header>
  );
}
