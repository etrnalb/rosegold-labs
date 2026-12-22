import { browserStore } from "./browser-store";
import { store } from "./config";
import type { CartLine } from "./cart-types";

const isId = (v: unknown): v is number => typeof v === "number" && Number.isInteger(v) && v > 0;
const cap = (type: CartLine["type"], quantity: number) => Math.min(quantity, type === "bundle" ? store.maxSetQuantity : store.maxItemQuantity);

/** Keeps the saved lines that checkout would accept (see cartLineSchema) and drops the rest. */
export function readCart(saved: unknown): CartLine[] {
  if (!Array.isArray(saved)) return [];
  return saved.flatMap((l): CartLine[] => {
    if (!l || typeof l !== "object" || typeof l.key !== "string" || !isId(l.quantity)) return [];
    if (l.type === "item" && isId(l.variantId)) return [{ type: "item", key: l.key, variantId: l.variantId, quantity: cap("item", l.quantity) }];
    if (l.type === "bundle" && Array.isArray(l.picks) && l.picks.length === store.bundle.size && l.picks.every(isId))
      return [{ type: "bundle", key: l.key, picks: l.picks, quantity: cap("bundle", l.quantity) }];
    return [];
  });
}

export function withItem(lines: CartLine[], variantId: number, quantity: number): CartLine[] {
  const existing = lines.find((l) => l.type === "item" && l.variantId === variantId);
  if (existing) return withQuantity(lines, existing.key, existing.quantity + quantity);
  return [...lines, { type: "item", key: `v-${variantId}`, variantId, quantity: cap("item", quantity) }];
}

export function withSet(lines: CartLine[], picks: number[]): CartLine[] {
  const sorted = [...picks].sort((a, b) => a - b);
  const key = `b-${sorted.join(".")}`;
  const existing = lines.find((l) => l.key === key);
  if (existing) return withQuantity(lines, key, existing.quantity + 1);
  return [...lines, { type: "bundle", key, picks: sorted, quantity: 1 }];
}

/** Sets a line's quantity; zero removes the line. */
export function withQuantity(lines: CartLine[], key: string, quantity: number): CartLine[] {
  if (quantity <= 0) return lines.filter((l) => l.key !== key);
  return lines.map((l) => (l.key === key ? { ...l, quantity: cap(l.type, quantity) } : l));
}

export const cart = browserStore<CartLine[]>("rgl_cart_v2", [], readCart);

const RECENT = 8;
export const recentlyViewed = browserStore<number[]>("rgl_recent_v1", [], (saved) => (Array.isArray(saved) ? saved.filter(isId).slice(0, RECENT) : []));
export const viewed = (id: number) => recentlyViewed.set((ids) => [id, ...ids.filter((x) => x !== id)].slice(0, RECENT));
