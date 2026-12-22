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

async function findVariants(cart: CartLine[]) {
  const ids = new Set(cart.flatMap((l) => (l.type === "item" ? [l.variantId] : l.picks)));
  const variants = await db.variant.findMany({ where: { id: { in: [...ids] } }, include: { product: true } });
  return new Map(variants.map((v) => [v.id, v]));
}

type FoundVariant = Awaited<ReturnType<typeof findVariants>> extends Map<number, infer V> ? V : never;

const label = (v: FoundVariant) => (v.product.category === "lip-balm" ? v.product.name : `${v.product.name} · ${v.label}`);
const times = (name: string, n: number) => (n > 1 ? `${name} ×${n}` : name);

function countPicks(picks: number[]) {
  const counts = new Map<number, number>();
  for (const id of picks) counts.set(id, (counts.get(id) ?? 0) + 1);
  return counts;
}

const itemLine = (v: FoundVariant, quantity: number, unitCents: number): PricedLine => ({
  name: label(v),
  description: v.product.tagline,
  unitCents,
  quantity,
  productId: v.productId,
  variantId: v.id,
  consumes: [{ variantId: v.id, units: 1 }],
});

/** What one unit costs, after the subscription discount if there is one. */
export const unitPrice = (cents: number, subscribe: boolean) => (subscribe ? Math.round((cents * (100 - store.subscribeDiscountPercent)) / 100) : cents);

/** Prices a cart that is about to be bought. Never trust prices sent by the browser. */
export async function priceCart(cart: CartLine[]): Promise<PricedCart> {
  const byId = await findVariants(cart);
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
      lines.push(itemLine(v, l.quantity, v.priceCents));
      need.set(v.id, (need.get(v.id) ?? 0) + l.quantity);
    } else {
      const counts = countPicks(l.picks);
      const parts: string[] = [];
      let ok = true;
      for (const [id, n] of counts) {
        const v = byId.get(id);
        if (!v || !v.product.active || !v.bundleEligible) {
          ok = false;
          break;
        }
        parts.push(times(v.product.name, n));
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

/**
 * The cart as saved in Stripe metadata (500 characters at most): "v4x1@1980,b1.3.5x2@3600" is one of
 * size 4 at $19.80 and two sets of sizes 1, 3 and 5 at $36. `unitCents` has the price paid for each line.
 */
export function encodeCart(cart: CartLine[], unitCents: number[]) {
  return cart
    .map((l, i) => `${l.type === "item" ? `v${l.variantId}` : `b${l.picks.join(".")}`}x${l.quantity}@${unitCents[i]}`)
    .join(",");
}

export type PaidLine = CartLine & { paidCents: number };

export function decodeCart(text: string): PaidLine[] {
  return text
    .split(",")
    .filter(Boolean)
    .flatMap((part, i): PaidLine[] => {
      const m = /^([vb])(\d+(?:\.\d+)*)x(\d+)@(\d+)$/.exec(part);
      if (!m) return [];
      const ids = m[2].split(".").map(Number);
      const line = { key: `${i}`, quantity: Number(m[3]), paidCents: Number(m[4]) };
      return [m[1] === "v" ? { type: "item", variantId: ids[0], ...line } : { type: "bundle", picks: ids, ...line }];
    });
}

/**
 * The lines of an order that has been paid for. Subscriptions can outlive what they sell, so unlike
 * priceCart nothing is ever dropped: hidden scents count as usual, deleted ones get a placeholder, prices
 * are the ones paid, and `problems` tells the owner what needs a look.
 */
export async function paidCart(text: string): Promise<{ lines: PricedLine[]; problems: string[] }> {
  const cart = decodeCart(text);
  const byId = await findVariants(cart);
  const problems = new Set<string>();
  if (cart.length < text.split(",").filter(Boolean).length) problems.add("Part of this order couldn't be read.");

  const find = (id: number) => {
    const v = byId.get(id);
    if (!v) problems.add(`Size #${id} was paid for, but it has been deleted from the store.`);
    else if (!v.product.active) problems.add(`${label(v)} was paid for, but it is hidden in the store.`);
    return v;
  };

  const lines = cart.map((l): PricedLine => {
    if (l.type === "item") {
      const v = find(l.variantId);
      return v ? itemLine(v, l.quantity, l.paidCents) : { name: "Item no longer in the store", description: `Size #${l.variantId}`, unitCents: l.paidCents, quantity: l.quantity, consumes: [] };
    }
    const picks = [...countPicks(l.picks)].map(([id, units]) => ({ id, units, v: find(id) }));
    return {
      name: store.bundle.name,
      description: picks.map((p) => times(p.v ? p.v.product.name : `a scent no longer in the store (size #${p.id})`, p.units)).join(", "),
      unitCents: l.paidCents,
      quantity: l.quantity,
      consumes: picks.filter((p) => p.v).map((p) => ({ variantId: p.id, units: p.units })),
    };
  });
  return { lines, problems: [...problems] };
}
