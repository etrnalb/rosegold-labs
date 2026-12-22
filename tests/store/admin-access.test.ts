import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { after, before, test } from "node:test";
import { root, startStore, url, type Store } from "../helpers/store";

let store: Store;
before(async () => {
  store = await startStore();
  await store.db.order.create({
    data: { email: "zebedee@example.test", subtotalCents: 1500, shippingCents: 695, taxCents: 0, totalCents: 2195, shippingName: "Zebedee Customer", shippingAddress: JSON.stringify({ line1: "77 Zebedee Lane", city: "Conroe", state: "TX", postal_code: "77301" }), items: { create: [{ name: "Rose", quantity: 1, unitCents: 1500 }] } },
  });
  await store.db.wholesaleInquiry.create({ data: { name: "Zebedee Buyer", business: "Zebedee Shop", email: "zebedee-shop@example.test", interest: "wholesale", quantity: "24" } });
  const user = await store.user({ name: "Zebedee Reviewer" });
  await store.db.review.create({ data: { productId: store.catalog.rose.id, userId: user.id, rating: 1, title: "Zebedee title", body: "Zebedee words" } });
});
after(() => store.stop());

/** Every address under /admin, from the files, so a new page is covered the day it's added. */
function adminFiles(dir = "src/app/admin"): string[] {
  return readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? adminFiles(`${dir}/${f.name}`) : /^(page|route)\.tsx?$/.test(f.name) ? [`${dir}/${f.name}`] : []));
}
const addresses = () => adminFiles().map((f) => path.dirname(f).replace("src/app", "").replace("[id]", String(store.catalog.rose.id)));

// Next.js skips layouts the browser says it already has. Anyone can say so.
function skipLayouts(segments: string[]) {
  const tree = [...segments, "__PAGE__"].reduceRight<unknown>((children, segment) => [segment, children ? { children } : {}], null);
  return { RSC: "1", "Next-Router-State-Tree": encodeURIComponent(JSON.stringify(["", { children: tree }])) };
}

test("no admin page tells a stranger or a customer anything, however it's asked for", async () => {
  const pages = addresses();
  assert.ok(pages.length >= 8, String(pages));
  const customer = await store.cookie(await store.user());
  for (const page of pages) {
    const parts = page.split("/").filter(Boolean);
    const ways: [string, Record<string, string>][] = [
      ["a plain visit", {}],
      ["as if coming from another admin page", skipLayouts(["admin", parts[1] === "orders" ? "sales" : "orders"])],
      ["as if coming from /admin", skipLayouts(["admin"])],
      ["as if already there", skipLayouts(parts)],
    ];
    for (const [how, headers] of ways)
      for (const cookie of ["", customer]) {
        const res = await fetch(url + page, { headers: { ...headers, cookie } });
        const body = await res.text();
        const leak = /zebedee|orders to ship|stock for|sales for taxes|create product/i.exec(body)?.[0];
        assert.equal(leak, undefined, `${page}, ${how}, ${cookie ? "customer" : "stranger"}`);
      }
  }
});

test("the owner does see them", async () => {
  const owner = await store.user({ isAdmin: true });
  assert.match(await store.text("/admin/orders", owner), /77 Zebedee Lane/);
  assert.match(await store.text("/admin/inquiries", owner), /Zebedee Shop/);
  assert.match(await store.text("/admin/reviews", owner), /Zebedee words/);
});

test("every admin page, route and action checks the login itself", () => {
  for (const file of adminFiles()) assert.match(readFileSync(path.join(root, file), "utf8"), /export (default )?async function \w+\([^]*?\) \{\n {2}await requireAdmin\(\);/, file);
  const actions = readFileSync(path.join(root, "src/app/admin/actions.ts"), "utf8").split(/^export async function /m).slice(1);
  assert.ok(actions.length >= 10);
  for (const action of actions) assert.match(action, /^\w+\([^]*?\{\n {2}await requireAdmin\(\);/, action.split("(")[0]);
});
