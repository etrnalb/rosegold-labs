"use client";

import { createContext, useCallback, useContext, useMemo, useState, useSyncExternalStore } from "react";
import type { CartLine } from "@/lib/cart-types";
import { cart, recentlyViewed, withItem, withQuantity, withSet } from "@/lib/cart-store";

export type CatalogVariant = { id: number; label: string; priceCents: number; stock: number; bundleEligible: boolean };

export type CatalogProduct = {
  id: number;
  slug: string;
  name: string;
  category: string;
  tagline: string;
  color: string;
  imageUrl: string | null;
  variants: CatalogVariant[];
  rating: number | null;
  reviewCount: number;
};

export type VariantRef = { product: CatalogProduct; variant: CatalogVariant };

type Ctx = {
  catalog: CatalogProduct[];
  byId: Map<number, CatalogProduct>;
  variantById: Map<number, VariantRef>;
  lines: CartLine[];
  addItem: (variantId: number, qty?: number) => void;
  addBundle: (picks: number[]) => void;
  setQuantity: (key: string, qty: number) => void;
  open: boolean;
  setOpen: (o: boolean) => void;
  recentIds: number[];
};

const CartContext = createContext<Ctx | null>(null);

export function Providers({ catalog, children }: { catalog: CatalogProduct[]; children: React.ReactNode }) {
  const saved = useSyncExternalStore(cart.subscribe, cart.get, cart.getServer);
  const recentIds = useSyncExternalStore(recentlyViewed.subscribe, recentlyViewed.get, recentlyViewed.getServer);
  const [open, setOpen] = useState(false);

  const byId = useMemo(() => new Map(catalog.map((p) => [p.id, p])), [catalog]);
  const variantById = useMemo(
    () => new Map(catalog.flatMap((product) => product.variants.map((variant) => [variant.id, { product, variant }] as const))),
    [catalog],
  );

  const addItem = useCallback((variantId: number, qty = 1) => {
    cart.set((ls) => withItem(ls, variantId, qty));
    setOpen(true);
  }, []);
  const addBundle = useCallback((picks: number[]) => {
    cart.set((ls) => withSet(ls, picks));
    setOpen(true);
  }, []);
  const setQuantity = useCallback((key: string, qty: number) => cart.set((ls) => withQuantity(ls, key, qty)), []);

  // Leave out lines whose products are no longer in the catalog.
  const lines = useMemo(
    () => saved.filter((l) => (l.type === "item" ? variantById.has(l.variantId) : l.picks.every((p) => variantById.has(p)))),
    [saved, variantById],
  );

  return (
    <CartContext.Provider value={{ catalog, byId, variantById, lines, addItem, addBundle, setQuantity, open, setOpen, recentIds }}>
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used inside <Providers>");
  return ctx;
}
