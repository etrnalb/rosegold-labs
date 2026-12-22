import assert from "node:assert/strict";
import test from "node:test";
import { browserStore } from "@/lib/browser-store";
import { readCart, withItem, withQuantity, withSet } from "@/lib/cart-store";
import { cartSchema, type CartLine } from "@/lib/cart-types";
import { store } from "@/lib/config";

test("whatever is saved in the browser, the cart it gives is one checkout accepts", () => {
  const good = [{ type: "item", key: "v-1", variantId: 1, quantity: 2 }, { type: "bundle", key: "b-1.1.3", picks: [1, 1, 3], quantity: 1 }];
  assert.deepEqual(readCart(good), good);
  const damaged = [
    null, undefined, "cart", 7, {}, [null], ["x"], [{}], [{ type: "item", key: "v-1", variantId: "1", quantity: 1 }], [{ type: "item", key: "v-1", variantId: 1, quantity: -2 }],
    [{ type: "item", key: "v-1", variantId: 1, quantity: 1.5 }], [{ type: "bundle", key: "b", picks: [1, 2], quantity: 1 }], [{ type: "bundle", key: "b", picks: null, quantity: 1 }], [{ type: "gift", key: "g", quantity: 1 }],
  ];
  for (const saved of damaged) assert.deepEqual(readCart(saved), [], JSON.stringify(saved));
  const mixed = readCart([...damaged.flat(), ...good, { type: "item", key: "v-2", variantId: 2, quantity: 9999 }]);
  assert.equal(mixed.length, 3);
  assert.ok(cartSchema.safeParse(mixed).success);
});

test("a cart line never goes past what checkout accepts", () => {
  let sets: CartLine[] = [];
  for (let i = 0; i < 25; i++) sets = withSet(sets, [3, 1, 1]);
  assert.deepEqual(sets, [{ type: "bundle", key: "b-1.1.3", picks: [1, 1, 3], quantity: store.maxSetQuantity }]);
  const items = withItem(withItem([], 1, 40), 1, 40);
  assert.equal(items[0].quantity, store.maxItemQuantity);
  assert.ok(cartSchema.safeParse([...sets, ...items]).success);
  assert.deepEqual(withQuantity(items, "v-1", 0), []);
});

// A stand-in for the browser: storage shared by "tabs", each with its own copy of the page.
function browser(storage: { getItem(k: string): string | null; setItem(k: string, v: string): void }) {
  const g = globalThis as Record<string, unknown>;
  Object.defineProperty(g, "localStorage", { configurable: true, get: () => storage });
  g.window = { addEventListener() {}, removeEventListener() {} };
}

test("two tabs add to the same cart instead of overwriting each other", () => {
  const saved = new Map<string, string>();
  browser({ getItem: (k) => saved.get(k) ?? null, setItem: (k, v) => void saved.set(k, v) });
  const tab = () => browserStore<number[]>("n", [], (v) => v as number[]);
  const [one, two] = [tab(), tab()];
  assert.deepEqual([one.get(), two.get()], [[], []]);
  one.set((n) => [...n, 1]);
  two.set((n) => [...n, 2]);
  assert.deepEqual(one.get(), [1, 2]);
  assert.equal(one.get(), one.get(), "the same object until something changes, or React would redraw forever");
});

test("the cart still works when the browser blocks or runs out of storage", () => {
  const blocked = () => { throw new DOMException("blocked", "SecurityError"); };
  browser({ getItem: blocked, setItem: blocked });
  const a = browserStore<number[]>("n", [], (v) => v as number[]);
  a.set((n) => [...n, 1]);
  assert.deepEqual(a.get(), [1]);

  browser({ getItem: () => null, setItem: blocked }); // readable but full
  const b = browserStore<number[]>("n", [], (v) => v as number[]);
  b.set((n) => [...n, 1]);
  b.set((n) => [...n, 2]);
  assert.deepEqual(b.get(), [1, 2]);
});
