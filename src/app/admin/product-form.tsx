"use client";

import { useActionState, useState } from "react";
import type { Product, Variant } from "@prisma/client";
import { saveProduct, type FormState } from "./actions";
import { FormError } from "@/components/form-error";
import { ProductArt } from "@/components/product-art";

type Row = { key: string; id?: number; label: string; price: string; stock: string; stockWas: number; bundleEligible: boolean };

const defaults: Row[] = [
  { key: "a", label: "2 oz", price: "15.00", stock: "0", stockWas: 0, bundleEligible: true },
  { key: "b", label: "4 oz", price: "22.00", stock: "0", stockWas: 0, bundleEligible: false },
];

export function ProductForm({ product }: { product?: Product & { variants: Variant[] } }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveProduct.bind(null, product?.id ?? null), {});
  // What the fields start with: what was just typed if saving failed, otherwise what is saved.
  const was = state.typed ?? { ...product, active: (product?.active ?? true) ? "on" : undefined };
  const [color, setColor] = useState(product?.color ?? "#e9a3b4");
  const [name, setName] = useState(product?.name ?? "");
  const [slug, setSlug] = useState(product?.slug ?? "");
  const [imageUrl, setImageUrl] = useState(product?.imageUrl ?? "");
  const [rows, setRows] = useState<Row[]>(
    product?.variants.map((v) => ({
      key: String(v.id),
      id: v.id,
      label: v.label,
      price: (v.priceCents / 100).toFixed(2),
      stock: String(v.stock),
      stockWas: v.stock,
      bundleEligible: v.bundleEligible,
    })) ?? defaults,
  );
  const update = (key: string, patch: Partial<Row>) => setRows(rows.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const variantsJson = JSON.stringify(
    rows.map((r) => ({ id: r.id, label: r.label, price: Number(r.price), stock: Math.max(0, Math.floor(Number(r.stock) || 0)), stockWas: r.stockWas, bundleEligible: r.bundleEligible })),
  );

  return (
    <form action={action} className="grid gap-8 md:grid-cols-[1fr_280px]">
      <input type="hidden" name="variants" value={variantsJson} />
      <div className="space-y-5">
        <div className="grid gap-5 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <label className="label" htmlFor="name">Name</label>
            <input
              id="name" name="name" className="input" required value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (!product) setSlug(e.target.value.toLowerCase().replace(/&|\+/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""));
              }}
            />
          </div>
          <div>
            <label className="label" htmlFor="category">Type</label>
            <select id="category" name="category" className="input" key={was.category} defaultValue={was.category ?? "lotion-bar"}>
              <option value="lotion-bar">Lotion bar</option>
              <option value="lip-balm">Lip balm</option>
            </select>
          </div>
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="slug">URL slug</label>
            <input id="slug" name="slug" className="input" required value={slug} onChange={(e) => setSlug(e.target.value)} />
          </div>
          <div>
            <label className="label" htmlFor="sortOrder">Sort order</label>
            <input id="sortOrder" name="sortOrder" type="number" className="input" defaultValue={was.sortOrder ?? 0} />
          </div>
        </div>
        <div>
          <label className="label" htmlFor="tagline">Tagline</label>
          <input id="tagline" name="tagline" className="input" required maxLength={140} defaultValue={was.tagline} />
        </div>
        <div>
          <label className="label" htmlFor="description">Description</label>
          <textarea id="description" name="description" rows={4} className="input" required defaultValue={was.description} />
          <p className="mt-1 text-xs text-muted">Stick to cosmetic wording like &quot;moisturizes&quot; and &quot;softens&quot;. Avoid &quot;heals&quot;, &quot;treats&quot;, &quot;remedy&quot; and &quot;organic&quot; claims.</p>
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="notes">Scent notes (comma-separated)</label>
            <input id="notes" name="notes" className="input" defaultValue={was.notes} placeholder="rose" />
          </div>
          <div>
            <label className="label" htmlFor="imageUrl">Photo (https URL or /images/file.webp)</label>
            <input id="imageUrl" name="imageUrl" className="input" value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} placeholder="/images/rose.webp" />
          </div>
        </div>
        <div>
          <label className="label" htmlFor="ingredients">Full ingredient list</label>
          <textarea id="ingredients" name="ingredients" rows={2} className="input" defaultValue={was.ingredients} />
        </div>

        <fieldset className="rounded-2xl border border-ink/10 p-4">
          <legend className="label px-1">Sizes, prices &amp; stock</legend>
          <div className="space-y-2">
            {rows.map((r) => (
              <div key={r.key} className="grid grid-cols-[1fr_1fr_1fr_auto_auto] items-center gap-2">
                <input aria-label="Size label" className="input py-2" value={r.label} onChange={(e) => update(r.key, { label: e.target.value })} placeholder="2 oz" />
                <input aria-label="Price" className="input py-2" type="number" step="0.01" min="0.5" value={r.price} onChange={(e) => update(r.key, { price: e.target.value })} />
                <input aria-label="Stock" className="input py-2" type="number" min="0" value={r.stock} onChange={(e) => update(r.key, { stock: e.target.value })} />
                <label className="flex items-center gap-1 text-xs whitespace-nowrap" title="Can be picked in the Try 3 Set">
                  <input type="checkbox" checked={r.bundleEligible} onChange={(e) => update(r.key, { bundleEligible: e.target.checked })} className="accent-rose" /> In set
                </label>
                <button type="button" onClick={() => setRows(rows.filter((x) => x.key !== r.key))} disabled={rows.length === 1} className="px-2 text-lg text-muted disabled:opacity-30" aria-label="Remove size">×</button>
              </div>
            ))}
          </div>
          <p className="mt-2 text-xs text-muted">Label · price (USD) · stock · eligible for the Try 3 Set</p>
          <button type="button" onClick={() => setRows([...rows, { key: crypto.randomUUID(), label: "", price: "15.00", stock: "0", stockWas: 0, bundleEligible: false }])} className="mt-3 text-sm font-semibold text-rose-deep underline">
            + Add size
          </button>
        </fieldset>

        <label className="flex items-center gap-2 text-sm">
          <input key={was.active ?? "off"} type="checkbox" name="active" defaultChecked={was.active === "on"} className="accent-rose" /> Show in store
        </label>
        <FormError className="rounded-xl bg-red-50 p-3">{state.error}</FormError>
        <button disabled={pending} className="btn-primary">{pending ? "Saving…" : product ? "Save changes" : "Create product"}</button>
      </div>
      <div>
        <p className="label">Preview</p>
        <div className="aspect-square overflow-hidden rounded-3xl bg-blush">
          <ProductArt color={color} name={name || "New product"} imageUrl={imageUrl || null} />
        </div>
        <label className="label mt-4" htmlFor="color">Tin color (used when there&apos;s no photo)</label>
        <input id="color" name="color" type="color" value={color} onChange={(e) => setColor(e.target.value)} className="h-12 w-full cursor-pointer rounded-xl" />
      </div>
    </form>
  );
}
