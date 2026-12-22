import assert from "node:assert/strict";
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, before, test } from "node:test";
import bcrypt from "bcryptjs";
import { SignJWT } from "jose";
import { chromium, type Browser } from "playwright-core";
import Stripe from "stripe";
import { createTestHarness } from "wrangler";
import { password, root, words, type Call } from "../helpers/store";

// The parts of the store that could behave differently on Cloudflare than on Node, tried on Cloudflare's own
// engine (workerd) with its database (D1): the migrations, writes, time zone, crypto, emails and rate limits.
// `pnpm test:cloudflare` builds it first.

const dir = mkdtempSync(path.join(tmpdir(), "rgl-worker-"));
const files = { calls: path.join(dir, "calls.jsonl"), state: path.join(dir, "state.json") };
const secrets = { AUTH_SECRET: "test-only-secret-test-only-secret-test-only", STRIPE_SECRET_KEY: "sk_test_only", STRIPE_WEBHOOK_SECRET: "whsec_test_only", RESEND_API_KEY: "re_test_only" };
const server = createTestHarness({ root, workers: [{ configPath: "wrangler.jsonc", secrets, vars: { EMAIL_FROM: "Rose Gold Labs <orders@example.test>", OWNER_EMAIL: "owner@example.test", STRIPE_AUTOMATIC_TAX: "false" } }] });
let db: D1Database;
let url: string;
let browser: Browser;

const calls = () => readFileSync(files.calls, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l) as Call);
const one = async <T>(sql: string, ...values: unknown[]) => (await db.prepare(sql).bind(...values).first()) as T;
const cookie = async (id: number, v = 0) => `rgl_session=${await new SignJWT({ uid: id, v }).setProtectedHeader({ alg: "HS256" }).setExpirationTime("1h").sign(new TextEncoder().encode(secrets.AUTH_SECRET))}`;
const get = (address: string, headers: Record<string, string> = {}) => fetch(url + address, { headers, redirect: "manual" });

before(async () => {
  writeFileSync(files.calls, "");
  writeFileSync(files.state, "{}");
  Object.assign(process.env, { TEST_CALLS_FILE: files.calls, TEST_STATE_FILE: files.state });
  createRequire(import.meta.url)("../helpers/fake-services.cjs"); // the Worker's calls to other sites go through this process
  url = (await server.listen()).url.origin.replace("127.0.0.1", "localhost");
  db = (await server.getWorker<CloudflareEnv>().getEnv()).DB;
  for (const file of readdirSync(path.join(root, "migrations")).sort()) {
    const statements = readFileSync(path.join(root, "migrations", file), "utf8").replace(/^--.*$/gm, "").split(";").map((s) => s.trim()).filter(Boolean);
    await db.batch(statements.map((s) => db.prepare(s)));
  }
  const hash = await bcrypt.hash(password, 4);
  await db.batch([
    db.prepare(`INSERT INTO "User" ("id", "email", "name", "passwordHash", "isAdmin") VALUES (1, 'owner@example.test', 'Owner', ?, 1), (2, 'jane@example.test', 'Jane Doe', ?, 0)`).bind(hash, hash),
    db.prepare(`INSERT INTO "Product" ("id", "slug", "name", "tagline", "description", "updatedAt") VALUES (1, 'rose', 'Rose', 'Rose bar', 'A bar', '2026-12-01T00:00:00.000Z')`),
    db.prepare(`INSERT INTO "Variant" ("id", "productId", "label", "priceCents", "stock", "bundleEligible") VALUES (1, 1, '2 oz', 1500, 20, 1), (2, 1, '4 oz', 2200, 12, 0)`),
  ]);
  browser = await chromium.launch({ executablePath: process.env.CHROME_PATH ?? (process.env.CI ? "/usr/bin/google-chrome" : "/usr/bin/chromium") });
});
after(async () => {
  await browser?.close();
  await server.close();
  rmSync(dir, { recursive: true, force: true });
});

test("a payment becomes an order, with stock and both emails", async () => {
  const payload = JSON.stringify({
    id: "evt_1", object: "event", type: "checkout.session.completed",
    data: { object: { id: "cs_1", mode: "payment", payment_status: "paid", payment_intent: "pi_1", metadata: { cart: "v1x2@1500", userId: "2" }, customer_details: { email: "jane@example.test" }, collected_information: { shipping_details: { name: "Jane Doe", address: { line1: "1 Test St", city: "Conroe", state: "TX", postal_code: "77301" } } }, amount_subtotal: 3000, amount_total: 3695, total_details: { amount_shipping: 695 } } },
  });
  const signature = new Stripe("sk_test_only").webhooks.generateTestHeaderString({ payload, secret: secrets.STRIPE_WEBHOOK_SECRET });
  for (let i = 0; i < 2; i++) assert.equal((await fetch(`${url}/api/webhooks/stripe`, { method: "POST", body: payload, headers: { "stripe-signature": signature } })).status, 200);
  const order = await one<{ n: number; status: string; sent: string | null }>(`SELECT COUNT(*) AS n, "status", "confirmationSentAt" AS sent FROM "Order"`);
  assert.deepEqual([order.n, order.status, Boolean(order.sent)], [1, "paid", true], JSON.stringify(server.getLogs().slice(-3)));
  assert.equal((await one<{ stock: number }>(`SELECT "stock" FROM "Variant" WHERE "id" = 1`)).stock, 18);
  const emails = calls().filter((c) => c.service === "email").sort((a) => (a.body.to[0] === "jane@example.test" ? -1 : 1)); // sent at the same time
  assert.deepEqual(emails.map((e) => e.body.subject), ["[Test store] Order #1 confirmed", "[Test store] New order #1, $36.95"]);
  assert.equal(emails[0].headers["user-agent"], "rose-gold-labs-store");
});

test("dates are Texas dates, and the sales file covers the right day", async () => {
  const owner = { cookie: await cookie(1) };
  assert.match(await (await get("/admin/sales/export", owner)).text(), /2 x Rose · 2 oz/, "this month, with the time D1 saved");
  await db.prepare(`UPDATE "Order" SET "createdAt" = '2026-12-21T02:30:00.000Z' WHERE "id" = 1`).run();
  assert.match(words(await (await get("/admin/orders", owner)).text()), /Dec 20, 2026, 8:30\sPM/);
  assert.match(await (await get("/admin/sales/export?from=2026-12-20&to=2026-12-20", owner)).text(), /\r\n1,2026-12-20,One-time,Processing,2 x Rose · 2 oz,30\.00/);
  assert.doesNotMatch(await (await get("/admin/sales/export?from=2026-12-21&to=2026-12-21", owner)).text(), /Rose/);
});

test("strangers and customers can't read the admin pages", async () => {
  const tree = encodeURIComponent(JSON.stringify(["", { children: ["admin", { children: ["__PAGE__", {}] }] }]));
  for (const c of ["", await cookie(2)])
    for (const page of ["/admin/orders", "/admin/sales", "/admin/sales/export", "/admin/reviews"])
      for (const headers of [{}, { RSC: "1", "Next-Router-State-Tree": tree }] as Record<string, string>[]) {
        const res = await fetch(url + page, { headers: { ...headers, cookie: c } });
        assert.doesNotMatch(await res.text(), /1 Test St|jane@example\.test.*Conroe|One-time/, page);
      }
});

test("the owner can edit a product and ship an order", async () => {
  const page = await browser.newPage();
  await page.context().addCookies([{ name: "rgl_session", value: (await cookie(1)).split("=")[1], url }]);
  await page.goto(`${url}/admin/products/1`);
  await page.getByLabel("Tagline").fill("Soft and rosy");
  await page.getByLabel("Stock").first().fill("28"); // ten more than the 18 shown
  await page.getByRole("button", { name: "Save changes" }).click();
  await page.waitForURL("**/admin");
  assert.deepEqual(await one(`SELECT p."tagline", v."stock", (SELECT COUNT(*) FROM "Variant") AS sizes FROM "Product" p JOIN "Variant" v ON v."id" = 1`), { tagline: "Soft and rosy", stock: 28, sizes: 2 });

  await page.goto(`${url}/admin/orders`);
  await page.getByLabel(/^Tracking number/).fill("9400");
  await page.getByRole("button", { name: "Mark shipped and email customer" }).click();
  await page.getByText(/Customer emailed/).waitFor();
  assert.equal(calls().at(-1)?.body.subject, "[Test store] Order #1 is on its way");
});

test("a password can be reset, and guessing is slowed down", async () => {
  const page = await browser.newPage();
  await page.goto(`${url}/forgot-password`);
  await page.getByLabel("Email").fill("jane@example.test");
  await page.getByRole("button", { name: "Email me a link" }).click();
  await page.getByText(/we've sent a link/).waitFor();
  const link = new URL(/http\S+reset-password\?token=\w+/.exec(calls().at(-1)!.body.text)![0]);
  await page.goto(url + link.pathname + link.search);
  await page.getByLabel("New password").fill("a brand new password");
  await page.getByRole("button", { name: "Save new password" }).click();
  await page.getByText("Your password is changed.").waitFor();
  assert.notEqual((await get("/account", { cookie: await cookie(2) })).status, 200, "logins from before the reset stop working");
  assert.equal((await get("/account", { cookie: await cookie(2, 1) })).status, 200);

  for (let i = 0; i < 6; i++) {
    await page.goto(`${url}/login`);
    await page.getByLabel("Email").fill("jane@example.test");
    await page.getByLabel("Password").fill(`guess ${i}`);
    await page.getByRole("button", { name: "Log in" }).click();
    const answer = page.locator("form").getByRole("alert");
    await answer.waitFor();
    if (/Too many attempts/.test(await answer.innerText())) return;
  }
  assert.fail("six wrong passwords in a row were all let through");
});
