"use client";

import Link from "next/link";
import { useState } from "react";
import { useCart, type CatalogProduct } from "./providers";
import { ProductArt } from "./product-art";
import { Stars } from "./stars";
import { formatMoney } from "@/lib/config";

export function ProductCard({ product }: { product: CatalogProduct }) {
  const { addItem } = useCart();
  const firstInStock = product.variants.find((v) => v.stock > 0) ?? product.variants[0];
  const [variantId, setVariantId] = useState(firstInStock.id);
  const variant = product.variants.find((v) => v.id === variantId) ?? firstInStock;
  const allOut = product.variants.every((v) => v.stock <= 0);
  const out = variant.stock <= 0;

  return (
    <div className="group flex flex-col">
      <Link href={`/products/${product.slug}`} className="relative block aspect-square overflow-hidden rounded-3xl bg-blush">
        <ProductArt color={product.color} name={product.name} imageUrl={product.imageUrl} className="transition duration-500 group-hover:scale-105" />
        {allOut ? (
          <span className="absolute top-3 left-3 rounded-full bg-ink px-3 py-1 text-xs font-semibold text-cream">Sold out</span>
        ) : variant.stock > 0 && variant.stock <= 5 ? (
          <span className="absolute top-3 left-3 rounded-full bg-white px-3 py-1 text-xs font-semibold text-rose-deep">Only {variant.stock} left</span>
        ) : null}
      </Link>
      <div className="mt-4 flex flex-1 flex-col">
        <div className="flex items-start justify-between gap-3">
          <Link href={`/products/${product.slug}`} className="min-w-0 font-display text-lg leading-tight wrap-anywhere hover:text-rose-deep">
            {product.name}
          </Link>
          <span className="shrink-0 text-sm font-semibold">{formatMoney(variant.priceCents)}</span>
        </div>
        <p className="mt-1 text-sm text-muted">{product.tagline}</p>
        {product.rating !== null && (
          <p className="mt-2 flex items-center gap-1.5 text-xs text-muted">
            <Stars rating={product.rating} /> {product.reviewCount}
          </p>
        )}
        <div className="mt-auto pt-4">
          {product.variants.length > 1 && (
            <div className="mb-2 flex gap-2" role="radiogroup" aria-label={`${product.name} size`}>
              {product.variants.map((v) => (
                <button
                  key={v.id}
                  role="radio"
                  aria-checked={v.id === variantId}
                  onClick={() => setVariantId(v.id)}
                  className={`flex-1 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                    v.id === variantId ? "border-ink bg-ink text-cream" : "border-ink/15 hover:border-ink/40"
                  } ${v.stock <= 0 ? "line-through opacity-50" : ""}`}
                >
                  {v.label}
                </button>
              ))}
            </div>
          )}
          <button onClick={() => addItem(variant.id)} disabled={out} className="btn-outline w-full">
            {out ? "Sold out" : "Add to cart"}
          </button>
        </div>
      </div>
    </div>
  );
}
