"use client";

import Link from "next/link";
import { useCart, type CatalogProduct } from "./providers";
import { SoapArt } from "./soap-art";
import { Stars } from "./stars";
import { formatMoney } from "@/lib/config";

export function ProductCard({ product }: { product: CatalogProduct }) {
  const { addProduct } = useCart();
  const out = product.stock <= 0;
  return (
    <div className="group flex flex-col">
      <Link href={`/products/${product.slug}`} className="relative block aspect-square overflow-hidden rounded-3xl bg-blush">
        <SoapArt color={product.color} name={product.name} imageUrl={product.imageUrl} className="transition duration-500 group-hover:scale-105" />
        {out ? (
          <span className="absolute top-3 left-3 rounded-full bg-ink px-3 py-1 text-xs font-semibold text-cream">Sold out</span>
        ) : product.stock <= 5 ? (
          <span className="absolute top-3 left-3 rounded-full bg-white px-3 py-1 text-xs font-semibold text-rose-deep">Only {product.stock} left</span>
        ) : null}
      </Link>
      <div className="mt-4 flex flex-1 flex-col">
        <div className="flex items-start justify-between gap-3">
          <Link href={`/products/${product.slug}`} className="font-display text-lg leading-tight hover:text-rose-deep">
            {product.name}
          </Link>
          <span className="text-sm font-semibold">{formatMoney(product.priceCents)}</span>
        </div>
        <p className="mt-1 text-sm text-muted">{product.tagline}</p>
        {product.rating !== null && (
          <p className="mt-2 flex items-center gap-1.5 text-xs text-muted">
            <Stars rating={product.rating} /> {product.reviewCount}
          </p>
        )}
        <button onClick={() => addProduct(product.id)} disabled={out} className="btn-outline mt-4 w-full">
          {out ? "Sold out" : "Add to cart"}
        </button>
      </div>
    </div>
  );
}
