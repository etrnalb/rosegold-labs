import "server-only";
import { db } from "./db";
import { store } from "./config";
import type { CartLine } from "./cart-types";

export type PricedLine = {
  name: string;
  description?: string;
  unitCents: number;
  quantity: number;
  // Variant ids and units consumed, for stock checks and decrements.
  consumes: { variantId: number; units: number }[];
  productId?: number;
  variantId?: number;
};

export type PricedCart = {
  lines: PricedLine[];
  subtotalCents: number;
  problems: string[];
};

/** Prices a cart from the database. Never trust prices sent by the browser. */
export async function priceCart(cart: CartLine[]): Promise<PricedCart> {
  const ids = new Set<number>();
  for (const l of cart) {
    if (l.type === "item") ids.add(l.variantId);
    else l.picks.forEach((p) => ids.add(p));
  }
  const variants = await db.variant.findMany({ where: { id: { in: [...ids] } }, include: { product: true } });
  const byId = new Map(variants.map((v) => [v.id, v]));
  const label = (v: (typeof variants)[number]) => (v.product.category === "lip-balm" ? v.product.name : `${v.product.name} · ${v.label}`);

  const problems: string[] = [];
  const lines: PricedLine[] = [];
  const need = new Map<number, number>();

  for (const l of cart) {
    if (l.type === "item") {
      const v = byId.get(l.variantId);
      if (!v || !v.product.active) {
        problems.push("An item in your cart is no longer available.");
        continue;
      }
      lines.push({
        name: label(v),
        description: v.product.tagline,
        unitCents: v.priceCents,
        quantity: l.quantity,
        productId: v.productId,
        variantId: v.id,
        consumes: [{ variantId: v.id, units: 1 }],
      });
      need.set(v.id, (need.get(v.id) ?? 0) + l.quantity);
    } else {
      const counts = new Map<number, number>();
      l.picks.forEach((id) => counts.set(id, (counts.get(id) ?? 0) + 1));
      const parts: string[] = [];
      let ok = true;
      for (const [id, n] of counts) {
        const v = byId.get(id);
        if (!v || !v.product.active || !v.bundleEligible) {
          ok = false;
          break;
        }
        parts.push(n > 1 ? `${v.product.name} ×${n}` : v.product.name);
        need.set(id, (need.get(id) ?? 0) + n * l.quantity);
      }
      if (!ok) {
        problems.push("A scent in your set is no longer available.");
        continue;
      }
      lines.push({
        name: store.bundle.name,
        description: parts.join(", "),
        unitCents: store.bundle.priceCents,
        quantity: l.quantity,
        consumes: [...counts].map(([variantId, units]) => ({ variantId, units })),
      });
    }
  }

  for (const [id, units] of need) {
    const v = byId.get(id);
    if (v && v.stock < units) {
      problems.push(v.stock <= 0 ? `${label(v)} is out of stock.` : `Only ${v.stock} of ${label(v)} left in stock.`);
    }
  }

  const subtotalCents = lines.reduce((s, l) => s + l.unitCents * l.quantity, 0);
  return { lines, subtotalCents, problems };
}

/** Compact cart encoding that fits in Stripe metadata (500 chars per value). */
export function encodeCart(cart: CartLine[]) {
  return cart
    .map((l) => (l.type === "item" ? `v${l.variantId}x${l.quantity}` : `b${l.picks.join(".")}x${l.quantity}`))
    .join(",");
}

export function decodeCart(s: string): CartLine[] {
  return s
    .split(",")
    .filter(Boolean)
    .map((part, i) => {
      const [body, qty] = part.slice(1).split("x");
      const quantity = Number(qty);
      if (part[0] === "v") return { type: "item", key: `${i}`, variantId: Number(body), quantity };
      return { type: "bundle", key: `${i}`, picks: body.split(".").map(Number), quantity };
    });
}
