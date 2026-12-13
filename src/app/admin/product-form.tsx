"use client";

import { useActionState, useState } from "react";
import type { Product } from "@prisma/client";
import { saveProduct, type FormState } from "./actions";
import { SoapArt } from "@/components/soap-art";

export function ProductForm({ product }: { product?: Product }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveProduct.bind(null, product?.id ?? null), {});
  const [color, setColor] = useState(product?.color ?? "#e7a9a1");
  const [name, setName] = useState(product?.name ?? "");
  const [slug, setSlug] = useState(product?.slug ?? "");
  const [imageUrl, setImageUrl] = useState(product?.imageUrl ?? "");

  return (
    <form action={action} className="grid gap-8 md:grid-cols-[1fr_280px]">
      <div className="space-y-5">
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="name">Name</label>
            <input
              id="name" name="name" className="input" required value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (!product) setSlug(e.target.value.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""));
              }}
            />
          </div>
          <div>
            <label className="label" htmlFor="slug">URL slug</label>
            <input id="slug" name="slug" className="input" required value={slug} onChange={(e) => setSlug(e.target.value)} />
          </div>
        </div>
        <div>
          <label className="label" htmlFor="tagline">Tagline</label>
          <input id="tagline" name="tagline" className="input" required maxLength={140} defaultValue={product?.tagline} />
        </div>
        <div>
          <label className="label" htmlFor="description">Description</label>
          <textarea id="description" name="description" rows={5} className="input" required defaultValue={product?.description} />
        </div>
        <div>
          <label className="label" htmlFor="notes">Scent notes (comma-separated)</label>
          <input id="notes" name="notes" className="input" defaultValue={product?.notes} placeholder="rose, honey, pink clay" />
        </div>
        <div className="grid gap-5 sm:grid-cols-3">
          <div>
            <label className="label" htmlFor="price">Price (USD)</label>
            <input id="price" name="price" type="number" step="0.01" min="0.5" className="input" required defaultValue={product ? (product.priceCents / 100).toFixed(2) : "9.00"} />
          </div>
          <div>
            <label className="label" htmlFor="stock">Stock</label>
            <input id="stock" name="stock" type="number" min="0" className="input" required defaultValue={product?.stock ?? 0} />
          </div>
          <div>
            <label className="label" htmlFor="sortOrder">Sort order</label>
            <input id="sortOrder" name="sortOrder" type="number" className="input" defaultValue={product?.sortOrder ?? 0} />
          </div>
        </div>
        <div>
          <label className="label" htmlFor="imageUrl">Photo URL (optional, https)</label>
          <input id="imageUrl" name="imageUrl" type="url" className="input" value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} placeholder="https://…" />
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="active" defaultChecked={product?.active ?? true} className="accent-rose" /> Show in store
        </label>
        {state.error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{state.error}</p>}
        <button disabled={pending} className="btn-primary">{pending ? "Saving…" : product ? "Save changes" : "Create product"}</button>
      </div>
      <div>
        <p className="label">Preview</p>
        <div className="aspect-square overflow-hidden rounded-3xl bg-blush">
          <SoapArt color={color} name={name || "New soap"} imageUrl={imageUrl || null} />
        </div>
        <label className="label mt-4" htmlFor="color">Bar color (used when there&apos;s no photo)</label>
        <input id="color" name="color" type="color" value={color} onChange={(e) => setColor(e.target.value)} className="h-12 w-full cursor-pointer rounded-xl" />
      </div>
    </form>
  );
}
