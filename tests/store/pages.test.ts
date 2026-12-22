import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { after, before, test } from "node:test";
import { root, startStore, url, type Store } from "../helpers/store";

let store: Store;
before(async () => void (store = await startStore()));
after(() => store.stop());

test("a price changed in the admin changes everywhere it's written", async () => {
  assert.match(await store.text("/"), /2 oz \$15\.00 · 4 oz \$22\.00/);
  await store.db.variant.updateMany({ where: { label: "2 oz" }, data: { priceCents: 1700 } });
  assert.match(await store.text("/"), /from \$17\.00.*2 oz \$17\.00 · 4 oz \$22\.00/);
  assert.match(await store.text("/wholesale"), /2 oz bar \$8\.00 \$17\.00/);
  await store.db.variant.updateMany({ where: { label: "2 oz" }, data: { priceCents: 1500 } });
});

test("no page links to something that isn't there, also when the lip balm is hidden", async () => {
  for (const hidden of [false, true]) {
    await store.db.product.update({ where: { id: store.catalog.balm.id }, data: { active: !hidden } });
    const seen = new Set<string>();
    const queue = ["/"];
    while (queue.length) {
      const page = queue.pop()!;
      if (seen.has(page)) continue;
      seen.add(page);
      const res = await fetch(url + page);
      assert.equal(res.status, 200, `${page} (lip balm ${hidden ? "hidden" : "shown"})`);
      const html = await res.text();
      for (const [, link] of html.matchAll(/<a[^>]+href="(\/[^"#?]*)/g)) queue.push(link);
    }
    assert.equal(seen.has("/products/lip-balm"), !hidden);
    assert.ok(seen.size > 15, String([...seen]));
  }
  await store.db.product.update({ where: { id: store.catalog.balm.id }, data: { active: true } });
});

test("the store only promises what customers can really do", async () => {
  const user = await store.user();
  await store.db.order.create({ data: { userId: user.id, email: user.email, isSubscription: true, subtotalCents: 1, shippingCents: 0, taxCents: 0, totalCents: 1 } });
  const pages = { home: await store.text("/"), subscribe: await store.text("/subscribe"), policy: await store.text("/policies/cancellation"), account: await store.text("/account", user) };
  for (const [name, text] of Object.entries(pages)) {
    assert.match(text, /cancel/i, name);
    // Stripe's billing page can cancel a subscription, but not skip or change one that pays for shipping.
    for (const [words] of text.matchAll(/.{0,40}\bskip\b.{0,60}/gi)) assert.match(words, /email/i, `${name}: ${words}`);
  }
  assert.doesNotMatch(await store.text("/policies/refund"), /gift card/i);
  assert.match(await store.text("/policies/privacy"), /Wholesale inquiries: your name, business, email, phone number and message/);
});

test("a product without an ingredient list says so and warns about nuts", async () => {
  assert.match(await store.text("/products/lip-balm"), /still confirming the full list.*almond oil \(a tree nut\).*ask us before you order/);
  assert.match(await store.text("/products/rose"), /Contains almond oil \(tree nut\)/);
});

test("an empty shop doesn't fall over", async () => {
  await store.db.product.updateMany({ data: { active: false } });
  const home = await store.text("/");
  assert.doesNotMatch(home, /∞|NaN|undefined/);
  await store.db.product.updateMany({ data: { active: true } });
});

test("nothing internal is in the code visitors download", () => {
  const dir = path.join(root, ".next-test/static");
  const files = readdirSync(dir, { recursive: true }).map(String).filter((f) => f.endsWith(".js"));
  assert.ok(files.length > 5);
  for (const file of files) {
    const code = readFileSync(path.join(dir, file), "utf8");
    for (const word of [/transcript/i, /name unclear/i, /consultation/i, /STRIPE_SECRET_KEY/, /RESEND_API_KEY/, /passwordHash/]) assert.doesNotMatch(code, word, file);
  }
});
