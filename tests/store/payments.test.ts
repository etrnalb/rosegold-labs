import assert from "node:assert/strict";
import { after, afterEach, before, test } from "node:test";
import { startStore, url, words, type Store } from "../helpers/store";

let store: Store;
before(async () => void (store = await startStore()));
after(() => store.stop());
afterEach(() => store.answers({}));

const address = { line1: "1 Test St", line2: null, city: "Conroe", state: "TX", postal_code: "77301", country: "US" };
let made = 0;

/** A finished one-time checkout, as Stripe sends it. */
const session = (cart: string | undefined, over: object = {}) => {
  made += 1;
  return {
    id: `cs_test_${made}`, object: "checkout.session", mode: "payment", payment_status: "paid", payment_intent: `pi_${made}`, metadata: cart ? { cart, userId: "" } : {},
    customer_details: { email: "guest@example.test" }, collected_information: { shipping_details: { name: "Guest Person", address } },
    amount_subtotal: 1500, amount_total: 2195, total_details: { amount_discount: 0, amount_shipping: 695, amount_tax: 0 }, ...over,
  };
};
/** A paid subscription invoice, as Stripe sends it. */
const invoice = (cart: string, over: object = {}) => {
  made += 1;
  return {
    id: `in_test_${made}`, object: "invoice", customer: "cus_1", customer_email: "sub@example.test", customer_shipping: { name: "Sub Scriber", address }, subtotal: 2675, total: 2675, total_taxes: [],
    lines: { data: [{ description: "1 × Lavender · 4 oz (subscribe & save 10%) (at $19.80 / month)", amount: 1980 }, { description: "1 × Shipping (at $6.95 / month)", amount: 695 }] },
    parent: { subscription_details: { metadata: { cart, userId: "" }, subscription: "sub_1" } }, ...over,
  };
};
const paid = async (type: string, object: { id: string }) => {
  assert.equal((await store.event(type, object)).status, 200);
  return store.db.order.findFirst({ where: { OR: [{ stripeSessionId: object.id }, { stripeInvoiceId: object.id }] }, include: { items: true } });
};
const stock = async (id: number) => (await store.db.variant.findUniqueOrThrow({ where: { id } })).stock;
const buy = (body: object, cookie = "") => fetch(`${url}/api/checkout`, { method: "POST", headers: { "Content-Type": "application/json", cookie }, body: JSON.stringify(body) });

test("a paid checkout becomes an order, takes stock once, and emails the customer and the owner", async () => {
  const [small] = store.catalog.rose.variants;
  const before = await stock(small.id);
  store.forgetCalls();
  const event = session(`v${small.id}x2@1500`);
  const order = await paid("checkout.session.completed", event);
  assert.equal(order?.status, "paid");
  assert.equal(order?.note, null);
  assert.deepEqual(order?.items.map((i) => [i.quantity, i.name, i.unitCents]), [[2, "Rose · 2 oz", 1500]]);
  assert.ok(order?.confirmationSentAt);

  await paid("checkout.session.completed", event); // Stripe sometimes sends the same event again
  assert.equal(await store.db.order.count({ where: { stripeSessionId: event.id } }), 1);
  assert.equal(await stock(small.id), before - 2);

  const emails = store.calls("email").sort((a) => (a.body.to[0] === "guest@example.test" ? -1 : 1)); // sent at the same time
  assert.deepEqual(emails.map((e) => [e.body.to, e.body.subject]), [[["guest@example.test"], `Order #${order!.id} confirmed`], [["owner@example.test"], `New order #${order!.id}, $21.95`]]);
  assert.equal(emails[1].body.reply_to, "guest@example.test");
  assert.match(emails[0].body.text, /1 Test St\nConroe, TX 77301/);
});

test("a hidden scent stays on the order of someone who paid for it", async () => {
  const { lavender, rose } = store.catalog;
  await store.db.product.update({ where: { id: lavender.id }, data: { active: false } });
  const before = await stock(lavender.variants[1].id);

  const renewal = await paid("invoice.paid", invoice(`v${lavender.variants[1].id}x1@1980`));
  assert.deepEqual(renewal?.items.map((i) => [i.name, i.unitCents]), [["Lavender · 4 oz", 1980]]);
  assert.equal(renewal?.status, "needs_attention");
  assert.match(renewal?.note ?? "", /Lavender · 4 oz was paid for, but it is hidden in the store\. Stripe lists: 1 × Lavender/);
  assert.equal(await stock(lavender.variants[1].id), before - 1);

  const mixed = await paid("checkout.session.completed", session(`v${rose.variants[0].id}x1@1500,v${lavender.variants[0].id}x1@1500`));
  assert.deepEqual(mixed?.items.map((i) => i.name), ["Rose · 2 oz", "Lavender · 2 oz"]);
  assert.equal(mixed?.status, "needs_attention");
  await store.db.product.update({ where: { id: lavender.id }, data: { active: true } });
});

test("a deleted size stays on the order too, with what Stripe says it was", async () => {
  const gone = await store.db.variant.create({ data: { productId: store.catalog.lavender.id, label: "8 oz", priceCents: 4000, stock: 5 } });
  await store.db.variant.delete({ where: { id: gone.id } });
  const [rose] = store.catalog.rose.variants;
  const order = await paid("invoice.paid", invoice(`v${gone.id}x1@3600,b${[rose.id, rose.id, gone.id].join(".")}x1@3600`));
  assert.deepEqual(order?.items.map((i) => [i.name, i.unitCents, i.details]), [["Item no longer in the store", 3600, `Size #${gone.id}`], ["Try 3 Set", 3600, `Rose ×2, a scent no longer in the store (size #${gone.id})`]]);
  assert.match(order?.note ?? "", /deleted from the store\. Stripe lists: 1 × Lavender/);
});

test("a renewal is recorded even when the customer's account was deleted", async () => {
  const user = await store.user();
  const metadata = { cart: `v${store.catalog.rose.variants[0].id}x1@1350`, userId: String(user.id) };
  const parent = { subscription_details: { metadata, subscription: "sub_2" } };
  assert.equal((await paid("invoice.paid", invoice("", { parent })))?.userId, user.id);
  await store.db.user.delete({ where: { id: user.id } });
  const order = await paid("invoice.paid", invoice("", { parent }));
  assert.equal(order?.userId, null);
  assert.equal(order?.items.length, 1);
});

test("the price on an order is the one that was paid, not today's", async () => {
  const [, big] = store.catalog.rose.variants;
  await store.db.variant.update({ where: { id: big.id }, data: { priceCents: 2600 } });
  assert.equal((await paid("invoice.paid", invoice(`v${big.id}x1@1980`)))?.items[0].unitCents, 1980);
  await store.db.variant.update({ where: { id: big.id }, data: { priceCents: 2200 } });
});

test("a first subscription order finds its address on the customer, or asks for a look", async () => {
  const cart = `v${store.catalog.rose.variants[0].id}x1@1350`;
  store.answers({ customers: { cus_1: { shipping: { name: "From Customer", address } } } });
  const found = await paid("invoice.paid", invoice(cart, { customer_shipping: null }));
  assert.equal(found?.shippingName, "From Customer");
  assert.equal(found?.status, "paid");
  store.answers({ stripeError: "down" });
  const missing = await paid("invoice.paid", invoice(cart, { customer_shipping: null }));
  assert.equal(missing?.status, "needs_attention");
  assert.match(missing?.note ?? "", /No shipping address/);
});

test("a payment that didn't come from this store's checkout is left alone", async () => {
  assert.equal(await paid("checkout.session.completed", session(undefined)), null);
  assert.equal(await paid("checkout.session.completed", session(`v${store.catalog.rose.variants[0].id}x1@1500`, { payment_status: "unpaid" })), null);
});

test("an order that sells more than there is says so", async () => {
  const [small] = store.catalog.bare.variants;
  await store.db.variant.update({ where: { id: small.id }, data: { stock: 1 } });
  const order = await paid("checkout.session.completed", session(`v${small.id}x3@1500`));
  assert.equal(order?.status, "needs_attention");
  assert.match(order?.note ?? "", /Not enough stock when it was paid: Bare \(fragrance-free\) 2 oz \(needs 3, 1 in stock\)/);
  assert.equal(await stock(small.id), 1);
  await store.db.variant.update({ where: { id: small.id }, data: { stock: 20 } });
});

test("refunds reach one-time and subscription orders, in full or in part", async () => {
  const refund = (payment_intent: string, amount_refunded: number, refunded: boolean) => store.event("charge.refunded", { id: "ch_1", object: "charge", payment_intent, amount: 2675, amount_refunded, refunded });
  const now = (id: number) => store.db.order.findUniqueOrThrow({ where: { id } });
  const cart = `v${store.catalog.rose.variants[0].id}x1@1500`;

  const once = (await paid("checkout.session.completed", session(cart)))!;
  await refund(once.stripePaymentId!, 500, false);
  assert.deepEqual([(await now(once.id)).status, (await now(once.id)).refundedCents], ["paid", 500]);
  await refund(once.stripePaymentId!, 2195, true);
  assert.deepEqual([(await now(once.id)).status, (await now(once.id)).refundedCents], ["refunded", 2195]);

  const renewal = (await paid("invoice.paid", invoice(cart)))!;
  store.answers({ invoicePayments: { pi_renewal: renewal.stripeInvoiceId! } });
  await refund("pi_renewal", 2675, true);
  assert.equal((await now(renewal.id)).status, "refunded");
  assert.ok((await now(renewal.id)).refundedAt);

  assert.equal((await refund("pi_from_somewhere_else", 100, true)).status, 200);
});

test("a failed email never loses an order, and the owner can see it and send it again", async () => {
  store.answers({ emailError: "daily_quota_exceeded" });
  const order = await paid("checkout.session.completed", session(`v${store.catalog.rose.variants[0].id}x1@1500`));
  assert.equal(order?.status, "paid");
  assert.equal(order?.confirmationSentAt, null);
  assert.match(store.log(), /Email not sent, 422 daily_quota_exceeded/);
  assert.doesNotMatch(store.log(), /re_test_only|guest@example\.test/, "the log has no keys or customers' addresses");
  store.answers({});

  const page = await store.visitor({ user: await store.user({ isAdmin: true }) });
  await page.goto(`${url}/admin/orders`);
  const card = page.locator("li", { hasText: `#${order!.id} ·` });
  await card.getByRole("button", { name: "Send it" }).click();
  await card.getByText(/Confirmation emailed/).waitFor();
});

test("a forged event is refused", async () => {
  const res = await fetch(`${url}/api/webhooks/stripe`, { method: "POST", headers: { "stripe-signature": "t=1,v1=bad" }, body: "{}" });
  assert.equal(res.status, 400);
});

test("checkout charges the store's prices and saves what was paid", async () => {
  const { rose, lavender, bare } = store.catalog;
  store.forgetCalls();
  const cart = [{ type: "item", key: "a", variantId: rose.variants[1].id, quantity: 2 }, { type: "bundle", key: "b", picks: [rose, lavender, bare].map((p) => p.variants[0].id), quantity: 1 }];
  assert.equal((await buy({ cart })).status, 200);
  const once = store.calls("stripe").at(-1)!.body;
  assert.deepEqual([once["line_items[0][price_data][unit_amount]"], once["line_items[1][price_data][unit_amount]"]], ["2200", "4000"]);
  assert.equal(once["shipping_options[0][shipping_rate_data][fixed_amount][amount]"], "0"); // $84 is over the free shipping line
  assert.equal(once["metadata[cart]"], `v${rose.variants[1].id}x2@2200,b${cart[1].picks!.join(".")}x1@4000`);

  const cookie = await store.cookie(await store.user());
  assert.equal((await buy({ cart: cart.slice(0, 1), subscribe: true, intervalMonths: 2 }, cookie)).status, 200);
  const sub = store.calls("stripe").at(-1)!.body;
  assert.deepEqual([sub["line_items[0][price_data][unit_amount]"], sub["line_items[1][price_data][product_data][name]"], sub["line_items[1][price_data][unit_amount]"]], ["1980", "Shipping", "695"]);
  assert.equal(sub["subscription_data[metadata][cart]"], `v${rose.variants[1].id}x2@1980`);
  assert.equal(sub["line_items[0][price_data][recurring][interval_count]"], "2");
  assert.equal((await buy({ cart, subscribe: true })).status, 401);
});

test("when Stripe refuses a checkout, the shopper gets a kind answer and the log gets the reason", async () => {
  store.answers({ stripeError: "You cannot collect consent to your terms of service unless a URL is set in the Stripe Dashboard." });
  const res = await buy({ cart: [{ type: "item", key: "a", variantId: store.catalog.rose.variants[0].id, quantity: 1 }] });
  assert.equal(res.status, 502);
  assert.match(((await res.json()) as { error: string }).error, /try again/);
  assert.match(store.log(), /unless a URL is set in the Stripe Dashboard/);
});

test("the thank-you page only thanks people whose checkout is finished", async () => {
  const done = { status: "complete", payment_status: "paid", customer_details: { email: "guest@example.test" } };
  store.answers({ sessions: { cs_done: done, cs_bank: { ...done, payment_status: "unpaid" }, cs_open: { status: "open", payment_status: "unpaid" } } });
  const main = async (id?: string, cookie = "") => words((await (await fetch(`${url}/checkout/success${id ? `?session_id=${id}` : ""}`, { headers: { cookie } })).text()).match(/<main.*<\/main>/s)![0]);
  for (const id of [undefined, "cs_open", "cs_unknown", "nonsense"]) {
    assert.match(await main(id), /can't find a finished order/, id);
    assert.doesNotMatch(await main(id), /confirmed|Thank you/, id);
  }
  assert.match(await main("cs_done"), /Your order is confirmed\. A confirmation is on its way to guest@example\.test/);
  assert.match(await main("cs_bank"), /We got your order\. Your bank is still processing/);
  // A guest has no account to look at.
  assert.doesNotMatch(await main("cs_done"), /View my orders/);
  assert.match(await main("cs_done", await store.cookie(await store.user())), /View my orders/);
});
