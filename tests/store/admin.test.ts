import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import type { User } from "@prisma/client";
import type { Page } from "playwright-core";
import { startStore, url, type Store } from "../helpers/store";

let store: Store;
let owner: User;
before(async () => {
  store = await startStore();
  owner = await store.user({ name: "Owner", isAdmin: true });
});
after(() => store.stop());

const order = (over: object = {}) =>
  store.db.order.create({
    data: {
      email: "guest@example.test", subtotalCents: 1500, shippingCents: 695, taxCents: 0, totalCents: 2195, shippingName: "Guest Person",
      shippingAddress: JSON.stringify({ line1: "1 Test St", city: "Conroe", state: "TX", postal_code: "77301" }), items: { create: [{ name: "Rose · 2 oz", quantity: 1, unitCents: 1500 }] }, ...over,
    },
  });
const card = (page: Page, id: number) => page.locator("li", { hasText: `#${id} ·` });

test("shipping an order emails the tracking link, and it stays shipped", async () => {
  const { id } = await order();
  const page = await store.visitor({ user: owner });
  await page.goto(`${url}/admin/orders`);
  store.forgetCalls();
  await card(page, id).getByLabel(/^Carrier/).selectOption("ups");
  await card(page, id).getByLabel(/^Tracking number/).fill("1Z 999 AA1");
  await card(page, id).getByRole("button", { name: "Mark shipped and email customer" }).click();
  await card(page, id).getByText(/Customer emailed/).waitFor();
  const [email] = store.calls("email");
  assert.deepEqual([email.body.to, email.body.subject], [["guest@example.test"], `Order #${id} is on its way`]);
  assert.match(email.body.html, /https:\/\/www\.ups\.com\/track\?tracknum=1Z999AA1/);

  // The menu used to jump back to "Processing", so pressing Update again un-shipped the order.
  await card(page, id).getByText("Change the status by hand").click();
  const menu = card(page, id).getByLabel(`Status of order ${id}`);
  assert.equal(await menu.inputValue(), "fulfilled");
  await menu.selectOption("needs_attention");
  await card(page, id).getByRole("button", { name: "Update" }).click();
  await card(page, id).locator("span", { hasText: /^Needs attention$/ }).waitFor();
  assert.equal(await menu.inputValue(), "needs_attention");
  await card(page, id).getByRole("button", { name: "Update" }).click();
  await page.waitForTimeout(600);
  assert.equal((await store.db.order.findUniqueOrThrow({ where: { id } })).status, "needs_attention");
  assert.equal(store.calls("email").length, 1, "changing the label doesn't email anyone");
  await card(page, id).getByText(/only changes the label.*refund it in Stripe/).waitFor();
});

test("the customer sees the tracking link in their account", async () => {
  const user = await store.user();
  await order({ userId: user.id, status: "fulfilled", carrier: "usps", trackingNumber: "9400" });
  const page = await store.visitor({ user });
  await page.goto(`${url}/account`);
  assert.equal(await page.getByRole("link", { name: "9400" }).getAttribute("href"), "https://tools.usps.com/go/TrackConfirmAction?tLabels=9400");
});

test("order dates are Texas dates", async () => {
  const user = await store.user();
  const { id } = await order({ userId: user.id, createdAt: new Date("2026-12-21T02:30:00Z") });
  const page = await store.visitor({ user: owner });
  await page.goto(`${url}/admin/orders`);
  assert.match(await card(page, id).innerText(), /Dec 20, 2026, 8:30\sPM/);
  assert.match(await store.text("/account", user), /Dec 20, 2026/);
});

test("stock: an empty box changes nothing, and bars that sell meanwhile still count", async () => {
  const [small] = store.catalog.rose.variants;
  const stock = async () => (await store.db.variant.findUniqueOrThrow({ where: { id: small.id } })).stock;
  const sell = (units: number) => store.db.variant.update({ where: { id: small.id }, data: { stock: { decrement: units } } });
  const page = await store.visitor({ user: owner });
  const row = page.locator("form", { has: page.getByLabel("Stock for Rose 2 oz") });
  await page.goto(`${url}/admin`);

  // The browser asks for a number, and the server checks again if that is skipped.
  for (const guarded of [true, false]) {
    await row.getByRole("spinbutton").evaluate((box: HTMLInputElement, required) => void (box.required = required), guarded);
    await row.getByRole("spinbutton").fill("");
    await row.getByRole("button").click();
    await page.waitForTimeout(600);
    assert.equal(await stock(), 20);
  }
  await page.reload();

  await sell(4);
  await row.getByRole("spinbutton").fill("35"); // the page still says 20: they made 15 more
  await row.getByRole("button").click();
  await page.waitForFunction(() => (document.querySelector('[aria-label="Stock for Rose 2 oz"]') as HTMLInputElement).value === "31");
  assert.equal(await stock(), 31);

  await page.goto(`${url}/admin/products/${store.catalog.rose.id}`);
  await sell(5);
  await page.getByLabel("Tagline").fill("New words for rose");
  await page.getByRole("button", { name: "Save changes" }).click();
  await page.waitForURL("**/admin");
  assert.equal(await stock(), 26);
  assert.equal((await store.db.product.findUniqueOrThrow({ where: { id: store.catalog.rose.id } })).tagline, "New words for rose");
});

test("a product that can't be saved keeps what was typed", async () => {
  const page = await store.visitor({ user: owner });
  await page.goto(`${url}/admin/products/new`);
  await page.getByLabel("Name").fill("Honey");
  await page.getByLabel("URL slug").fill("rose"); // taken
  await page.getByLabel("Tagline").fill("Sweet");
  await page.getByLabel("Description").fill("A long description that took a while.");
  await page.getByLabel("Type").selectOption("lip-balm");
  await page.getByLabel("Show in store").uncheck();
  await page.getByRole("button", { name: "Create product" }).click();
  await page.getByText("Another product already uses that slug.").waitFor();
  assert.equal(await page.getByLabel("Description").inputValue(), "A long description that took a while.");
  assert.equal(await page.getByLabel("Type").inputValue(), "lip-balm");
  assert.equal(await page.getByLabel("Show in store").isChecked(), false);
  await page.getByLabel("URL slug").fill("honey");
  await page.getByRole("button", { name: "Create product" }).click();
  await page.waitForURL("**/admin");
  const made = await store.db.product.findUniqueOrThrow({ where: { slug: "honey" }, include: { variants: true } });
  assert.deepEqual([made.active, made.category, made.variants.length], [false, "lip-balm", 2]);
});

test("deleting a product asks first", async () => {
  const product = await store.db.product.create({ data: { slug: "old", name: "Old Scent", tagline: "t", description: "d", variants: { create: [{ label: "2 oz", priceCents: 1500 }] } } });
  const exists = async () => Boolean(await store.db.product.findUnique({ where: { id: product.id } }));
  const page = await store.visitor({ user: owner });
  await page.goto(`${url}/admin/products/${product.id}`);
  await page.getByRole("button", { name: "Delete product" }).click();
  await page.getByText("Delete Old Scent for good?").waitFor();
  assert.ok(await exists());
  await page.getByRole("button", { name: "Keep it" }).click();
  await page.getByRole("button", { name: "Delete product" }).click();
  await page.getByRole("button", { name: "Yes, delete" }).click();
  await page.waitForURL("**/admin");
  assert.equal(await exists(), false);
});

test("a review waits for the owner, shows a short name, and can be removed", async () => {
  const user = await store.user({ name: "Jane Q. Doe" });
  const customer = await store.visitor({ user });
  const admin = await store.visitor({ user: owner });
  const inStore = async () => /Smells like summer/.test(await store.text("/products/lavender")) || /Smells like summer/.test(await store.text("/"));
  const write = async (title: string) => {
    await customer.goto(`${url}/products/lavender`);
    await customer.getByRole("radio", { name: "5 stars" }).click();
    await customer.getByLabel("Title").fill(title);
    await customer.getByLabel("Review", { exact: true }).fill("It really is lovely.");
    await customer.getByRole("button", { name: "Send review" }).click();
    await customer.getByText(/We read every review and will post yours soon/).waitFor();
  };
  await write("Smells like summer");
  assert.equal(await inStore(), false);
  assert.doesNotMatch(await store.text("/shop"), /\b5\.0\b/);

  await admin.goto(`${url}/admin/reviews`);
  await admin.getByRole("button", { name: "Approve" }).click();
  await admin.getByText("In the store").waitFor();
  const page = await store.text("/products/lavender");
  assert.match(page, /Smells like summer It really is lovely\. Jane D\. ·/);
  assert.doesNotMatch(page, /Jane Q|Doe|example\.test/);
  assert.match(await store.text("/"), /Some of our favorite reviews.*Jane D\. · Lavender/);

  await write("Smells like summer rain"); // a changed review is checked again
  assert.equal(await inStore(), false);
  await admin.reload();
  await admin.getByRole("button", { name: "Remove" }).click();
  await admin.getByRole("button", { name: "Yes, remove" }).click();
  await admin.getByText("No reviews yet.").waitFor();
  assert.equal(await store.db.review.count(), 0);
});

test("the sales page and its spreadsheet cover the right days and leave customers out", async () => {
  await store.db.order.deleteMany();
  const address = (city: string, state: string) => JSON.stringify({ line1: "9 Hidden Lane", city, state, postal_code: "77301" });
  await order({ createdAt: new Date("2026-10-01T04:59:00Z"), totalCents: 99900 }); // 11:59 p.m. on September 30
  const first = await order({ createdAt: new Date("2026-10-01T05:00:00Z"), shippingAddress: address("Conroe", "TX"), taxCents: 181, totalCents: 2376, stripePaymentId: "pi_first" });
  const last = await order({ createdAt: new Date("2027-01-01T05:59:00Z"), shippingAddress: address("Lake Charles", "LA"), isSubscription: true, status: "refunded", refundedCents: 2195, refundedAt: new Date("2027-01-03T18:00:00Z") }); // 11:59 p.m. on December 31
  await order({ createdAt: new Date("2027-01-01T06:00:00Z"), totalCents: 88800 });

  const page = await store.visitor({ user: owner });
  await page.goto(`${url}/admin/sales?from=2026-10-01&to=2026-12-31`);
  await page.getByText("The store isn't collecting sales tax.").waitFor();
  assert.deepEqual((await page.locator("tbody tr").allInnerTexts()).map((r) => r.replace(/\s+/g, " ")), [
    "TX 1 $15.00 $6.95 $1.81 $23.76 $0.00 $23.76",
    "LA 1 $15.00 $6.95 $0.00 $21.95 $21.95 $0.00",
    "All 2 $30.00 $13.90 $1.81 $45.71 $21.95 $23.76",
  ]);
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("link", { name: /Download/ }).click()]);
  assert.equal(download.suggestedFilename(), "rose-gold-labs-sales-2026-10-01-to-2026-12-31.csv");
  const csv = await new Response(await download.createReadStream() as unknown as ReadableStream).text();
  assert.deepEqual(csv.trim().split("\r\n").slice(1), [
    `${first.id},2026-10-01,One-time,Processing,1 x Rose · 2 oz,15.00,0.00,6.95,1.81,23.76,0.00,,23.76,Conroe,TX,77301,pi_first`,
    `${last.id},2026-12-31,Subscription,Refunded,1 x Rose · 2 oz,15.00,0.00,6.95,0.00,21.95,21.95,2027-01-03,0.00,Lake Charles,LA,77301,`,
  ]);
  assert.doesNotMatch(csv, /Guest|example\.test|Hidden Lane/);
});
