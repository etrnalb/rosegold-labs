import "server-only";
import type { Product } from "@prisma/client";
import { db } from "./db";
import { store } from "./config";
import type { CartLine } from "./cart-types";

export type PricedLine = {
  name: string;
  description?: string;
  unitCents: number;
  quantity: number;
  // Product id and units consumed, for stock checks and decrements.
  consumes: { productId: number; units: number }[];
  productId?: number;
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
    if (l.type === "product") ids.add(l.productId);
    else l.picks.forEach((p) => ids.add(p));
  }
  const products = await db.product.findMany({ where: { id: { in: [...ids] } } });
  const byId = new Map<number, Product>(products.map((p) => [p.id, p]));

  const problems: string[] = [];
  const lines: PricedLine[] = [];
  const need = new Map<number, number>();

  for (const l of cart) {
    if (l.type === "product") {
      const p = byId.get(l.productId);
      if (!p || !p.active) {
        problems.push("An item in your cart is no longer available.");
        continue;
      }
      lines.push({
        name: p.name,
        description: p.tagline,
        unitCents: p.priceCents,
        quantity: l.quantity,
        productId: p.id,
        consumes: [{ productId: p.id, units: 1 }],
      });
      need.set(p.id, (need.get(p.id) ?? 0) + l.quantity);
    } else {
      const counts = new Map<number, number>();
      l.picks.forEach((id) => counts.set(id, (counts.get(id) ?? 0) + 1));
      const parts: string[] = [];
      let ok = true;
      for (const [id, n] of counts) {
        const p = byId.get(id);
        if (!p || !p.active) {
          ok = false;
          break;
        }
        parts.push(n > 1 ? `${p.name} ×${n}` : p.name);
        need.set(id, (need.get(id) ?? 0) + n * l.quantity);
      }
      if (!ok) {
        problems.push("A scent in your bundle is no longer available.");
        continue;
      }
      lines.push({
        name: store.bundle.name,
        description: parts.join(", "),
        unitCents: store.bundle.priceCents,
        quantity: l.quantity,
        consumes: [...counts].map(([productId, units]) => ({ productId, units })),
      });
    }
  }

  for (const [id, units] of need) {
    const p = byId.get(id);
    if (p && p.stock < units) {
      problems.push(
        p.stock <= 0
          ? `${p.name} is out of stock.`
          : `Only ${p.stock} of ${p.name} left in stock.`,
      );
    }
  }

  const subtotalCents = lines.reduce((s, l) => s + l.unitCents * l.quantity, 0);
  return { lines, subtotalCents, problems };
}

export function shippingFor(subtotalCents: number) {
  return subtotalCents >= store.freeShippingThresholdCents ? 0 : store.standardShippingCents;
}

/** Compact cart encoding that fits in Stripe metadata (500 chars per value). */
export function encodeCart(cart: CartLine[]) {
  return cart
    .map((l) => (l.type === "product" ? `p${l.productId}x${l.quantity}` : `b${l.picks.join(".")}x${l.quantity}`))
    .join(",");
}

export function decodeCart(s: string): CartLine[] {
  return s
    .split(",")
    .filter(Boolean)
    .map((part, i) => {
      const [body, qty] = part.slice(1).split("x");
      const quantity = Number(qty);
      if (part[0] === "p") return { type: "product", key: `${i}`, productId: Number(body), quantity };
      return { type: "bundle", key: `${i}`, picks: body.split(".").map(Number), quantity };
    });
}
