import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { startStore, type Store } from "../helpers/store";

// The store before the email service is set up: everything works, and nothing promises an email.
let store: Store;
before(async () => void (store = await startStore({ RESEND_API_KEY: "" })));
after(() => store.stop());

test("orders are still recorded, and no page promises an email that won't come", async () => {
  const session = {
    id: "cs_1", object: "checkout.session", mode: "payment", payment_status: "paid", payment_intent: "pi_1", metadata: { cart: `v${store.catalog.rose.variants[0].id}x1@1500` }, customer_details: { email: "guest@example.test" },
    collected_information: { shipping_details: { name: "Guest", address: { line1: "1 Test St" } } }, amount_subtotal: 1500, amount_total: 2195, total_details: { amount_shipping: 695 },
  };
  assert.equal((await store.event("checkout.session.completed", session)).status, 200);
  assert.equal(await store.db.order.count({ where: { status: "paid" } }), 1);
  assert.deepEqual(store.calls("email"), []);

  store.answers({ sessions: { cs_1: { status: "complete", payment_status: "paid", customer_details: { email: "guest@example.test" } } } });
  const thanks = await store.text("/checkout/success?session_id=cs_1");
  assert.match(thanks, /Your order is confirmed/);
  assert.doesNotMatch(thanks, /on its way to|email you again/);
  assert.match(await store.text("/forgot-password"), /Email us at rgllotionbars@gmail\.com from the address you signed up with/);
  assert.match(await store.text("/admin/orders", await store.user({ isAdmin: true })), /Emails aren't set up yet/);
});
