"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { CartLine } from "@/lib/cart-types";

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
  remove: (key: string) => void;
  clear: () => void;
  open: boolean;
  setOpen: (o: boolean) => void;
  recentIds: number[];
  markViewed: (id: number) => void;
};

const CartContext = createContext<Ctx | null>(null);
const CART_KEY = "rgl_cart_v2";
const RECENT_KEY = "rgl_recent_v1";

function load<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function Providers({ catalog, children }: { catalog: CatalogProduct[]; children: React.ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [recentIds, setRecent] = useState<number[]>([]);
  const [open, setOpen] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- hydrate from localStorage once on mount
    setLines(load(CART_KEY, []));
    setRecent(load(RECENT_KEY, []));
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (loaded) localStorage.setItem(CART_KEY, JSON.stringify(lines));
  }, [lines, loaded]);

  const byId = useMemo(() => new Map(catalog.map((p) => [p.id, p])), [catalog]);
  const variantById = useMemo(
    () => new Map(catalog.flatMap((product) => product.variants.map((variant) => [variant.id, { product, variant }] as const))),
    [catalog],
  );

  const addItem = useCallback((variantId: number, qty = 1) => {
    setLines((ls) => {
      const existing = ls.find((l) => l.type === "item" && l.variantId === variantId);
      if (existing) return ls.map((l) => (l === existing ? { ...l, quantity: Math.min(50, l.quantity + qty) } : l));
      return [...ls, { type: "item", key: `v-${variantId}`, variantId, quantity: qty }];
    });
    setOpen(true);
  }, []);

  const addBundle = useCallback((picks: number[]) => {
    const sorted = [...picks].sort((a, b) => a - b);
    const key = `b-${sorted.join(".")}`;
    setLines((ls) => {
      const existing = ls.find((l) => l.key === key);
      if (existing) return ls.map((l) => (l === existing ? { ...l, quantity: l.quantity + 1 } : l));
      return [...ls, { type: "bundle", key, picks: sorted, quantity: 1 }];
    });
    setOpen(true);
  }, []);

  const setQuantity = useCallback((key: string, qty: number) => {
    setLines((ls) => (qty <= 0 ? ls.filter((l) => l.key !== key) : ls.map((l) => (l.key === key ? { ...l, quantity: Math.min(50, qty) } : l))));
  }, []);

  const remove = useCallback((key: string) => setLines((ls) => ls.filter((l) => l.key !== key)), []);
  const clear = useCallback(() => setLines([]), []);

  const markViewed = useCallback((id: number) => {
    setRecent((r) => {
      const next = [id, ...r.filter((x) => x !== id)].slice(0, 8);
      localStorage.setItem(RECENT_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  // Drop lines whose products were removed from the catalog.
  const validLines = useMemo(
    () =>
      lines.filter((l) => (l.type === "item" ? variantById.has(l.variantId) : l.picks.every((p) => variantById.has(p)))),
    [lines, variantById],
  );

  return (
    <CartContext.Provider
      value={{ catalog, byId, variantById, lines: validLines, addItem, addBundle, setQuantity, remove, clear, open, setOpen, recentIds, markViewed }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used inside <Providers>");
  return ctx;
}
