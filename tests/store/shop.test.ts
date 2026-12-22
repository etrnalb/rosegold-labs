import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { after, before, test } from "node:test";
import type { Page } from "playwright-core";
import { root, startStore, url, type Store } from "../helpers/store";

let store: Store;
before(async () => void (store = await startStore()));
after(() => store.stop());

const axe = readFileSync(path.join(root, "node_modules/axe-core/axe.min.js"), "utf8");
const saved = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem("rgl_cart_v2") ?? "[]") as { quantity: number }[]);
const cartButton = (page: Page) => page.getByRole("button", { name: /^Open cart/ });
const add = (page: Page) => page.getByRole("button", { name: /^Add to cart · / }).click();
const done = { status: "complete", payment_status: "paid", customer_details: { email: "guest@example.test" } };

test("paying empties the cart; not paying leaves it", async () => {
  store.answers({ sessions: { cs_test_new: done } });
  const page = await store.visitor();
  await page.goto(`${url}/products/rose`);
  await add(page);
  await page.getByRole("button", { name: /Secure checkout/ }).click();
  await page.getByText("Your order is confirmed.").waitFor();
  assert.deepEqual(await saved(page), []);
  assert.equal(await cartButton(page).getAttribute("aria-label"), "Open cart");

  await page.goto(`${url}/products/rose`);
  assert.equal(await cartButton(page).getAttribute("aria-label"), "Open cart");
  await add(page);
  store.answers({});
  await page.goto(`${url}/checkout/success?session_id=cs_test_new`); // Stripe doesn't know it, so it isn't paid
  await page.getByText(/can't find a finished order/).waitFor();
  assert.equal((await saved(page)).length, 1);
});

test("recently viewed products are remembered from page to page", async () => {
  const page = await store.visitor();
  for (const slug of ["rose", "lavender", "bare"]) {
    await page.goto(`${url}/products/${slug}`);
    await page.waitForFunction((n) => JSON.parse(localStorage.getItem("rgl_recent_v1") ?? "[]").length >= n, slug === "rose" ? 1 : slug === "lavender" ? 2 : 3);
  }
  const section = page.locator("section", { has: page.getByRole("heading", { name: "Recently viewed" }) });
  assert.deepEqual(await section.locator("a.font-display").allInnerTexts(), ["Lavender", "Rose"]);
});

test("two open tabs share one cart", async () => {
  const one = await store.visitor();
  const two = await one.context().newPage();
  await one.goto(`${url}/products/rose`);
  await two.goto(`${url}/products/lavender`);
  await add(one);
  await add(two);
  for (const page of [one, two]) {
    await page.getByRole("dialog").getByText("Rose", { exact: true }).waitFor();
    await page.getByRole("dialog").getByText("Lavender", { exact: true }).waitFor();
  }
});

test("the store works when the browser blocks storage or the saved cart is damaged", async () => {
  const blocked = `Object.defineProperty(window, "localStorage", { get() { throw new DOMException("blocked", "SecurityError"); } })`;
  const damaged = `localStorage.setItem("rgl_cart_v2", '{"oops":')`;
  const strange = `localStorage.setItem("rgl_cart_v2", "null")`;
  for (const before of [blocked, damaged, strange]) {
    const page = await store.visitor({ before });
    await page.goto(`${url}/products/rose`);
    const really = await page.evaluate(() => { try { return localStorage.getItem("rgl_cart_v2"); } catch { return "blocked"; } });
    assert.equal(really, { [blocked]: "blocked", [damaged]: '{"oops":', [strange]: "null" }[before], "the browser is set up as meant");
    await add(page);
    await page.getByRole("button", { name: /Secure checkout · \$15\.00/ }).waitFor();
  }
});

test("a cart stops at what checkout accepts and what's in stock", async () => {
  await store.db.variant.updateMany({ where: { label: "2 oz" }, data: { stock: 500 } });
  await store.db.variant.updateMany({ where: { label: "4 oz" }, data: { stock: 2 } });
  const page = await store.visitor();
  await page.goto(`${url}/bundle`);
  assert.doesNotMatch(await page.locator("main").innerText(), /\$0\.00/);
  for (const name of ["Rose", "Rose", "Lavender"]) await page.getByRole("button", { name: `Add ${name}` }).click();
  await page.getByText("You save $5.00").waitFor();
  await page.getByRole("button", { name: "Add set to cart" }).click();
  const more = page.getByRole("button", { name: "One more Try 3 Set" });
  for (let i = 1; i < 20; i++) await more.click();
  assert.ok(await more.isDisabled());
  store.forgetCalls();
  await page.getByRole("button", { name: /Secure checkout/ }).click();
  await page.waitForURL("**/checkout/success**");
  assert.equal(store.calls("stripe").find((c) => c.path === "/v1/checkout/sessions")?.body["line_items[0][quantity]"], "20");

  await page.goto(`${url}/products/bare`);
  await page.getByRole("radio", { name: /4 oz/ }).click();
  await add(page);
  await page.getByRole("button", { name: /^One more Bare/ }).click();
  assert.ok(await page.getByRole("button", { name: /^One more Bare/ }).isDisabled());
  await page.getByText("2 is the most we can send right now.").waitFor();
});

test("the cart can be used with only a keyboard", async () => {
  const page = await store.visitor();
  await page.goto(`${url}/products/rose`);
  await page.getByRole("button", { name: /^Add to cart · / }).focus();
  await page.keyboard.press("Enter");
  await page.getByRole("dialog").waitFor();
  const inside = () => page.evaluate(() => Boolean(document.activeElement?.closest("dialog")) || document.activeElement === document.body);
  for (let i = 0; i < 14; i++) {
    assert.ok(await inside(), `after ${i} tabs`);
    await page.keyboard.press("Tab");
  }
  await page.keyboard.press("Escape");
  await page.getByRole("dialog").waitFor({ state: "hidden" });
  assert.match(await page.evaluate(() => document.activeElement?.textContent ?? ""), /^Add to cart/);
  assert.equal(await cartButton(page).getAttribute("aria-label"), "Open cart, 1 item");
});

test("the checkout button works again after coming back from Stripe with Back", async () => {
  const page = await store.visitor();
  await page.route("**/api/checkout", () => {}); // never answers, like a page left behind
  await page.goto(`${url}/products/rose`);
  await add(page);
  await page.getByRole("button", { name: /Secure checkout/ }).click();
  await page.getByRole("button", { name: "Redirecting…" }).waitFor();
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true })));
  await page.getByRole("button", { name: /Secure checkout/ }).waitFor();
});

test("subscribing says plainly what will be charged and when it stops", async () => {
  const page = await store.visitor({ user: await store.user() });
  await page.goto(`${url}/products/rose`);
  await add(page);
  await page.getByRole("radio", { name: /Subscribe & save/ }).check();
  await page.getByLabel("How often").selectOption("2");
  await page.getByText("You'll be charged $13.50 plus shipping and tax today, then every 2 months until you cancel.").waitFor();
});

test("pages fit a small phone and pass the accessibility check", async () => {
  const pages = ["/", "/shop", "/bundle", "/subscribe", "/wholesale", "/where-to-buy", "/about", "/contact", "/products/rose", "/products/lip-balm", "/policies/privacy", "/login", "/signup", "/forgot-password", "/reset-password?token=x", "/checkout/success", "/no-such-page"];
  // Long names in both columns of the product grid.
  for (const name of ["Frankincense + Sandalwood", "Lemongrass (fragrance-free)"])
    await store.db.product.create({ data: { slug: name.split(/\W/)[0].toLowerCase(), name, sortOrder: 3, tagline: name, description: name, variants: { create: [{ label: "2 oz", priceCents: 1500, stock: 9, bundleEligible: true }] } } });
  const phone = await store.visitor({ viewport: { width: 320, height: 640 } });
  const desk = await store.visitor();
  for (const page of [phone, desk])
    for (const address of pages) {
      await page.goto(url + address);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `${address} scrolls sideways`);
      await page.evaluate(axe);
      assert.deepEqual(await problems(page), [], address);
    }
  await desk.goto(`${url}/products/rose`);
  await add(desk);
  await desk.evaluate(axe);
  assert.deepEqual(await problems(desk), [], "with the cart open");
});

const problems = (page: Page) =>
  page.evaluate(async () => {
    const { axe } = window as unknown as { axe: { run: (d: Document, o: object) => Promise<{ violations: { id: string; nodes: { html: string }[] }[] }> } };
    const { violations } = await axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"] });
    return violations.map((v) => `${v.id}: ${v.nodes[0].html.slice(0, 160)}`);
  });
