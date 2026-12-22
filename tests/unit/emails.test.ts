import assert from "node:assert/strict";
import test from "node:test";
import { confirmationEmail, inquiryEmail, ownerOrderEmail, resetEmail, shippedEmail, type EmailOrder } from "@/lib/email-templates";

const order: EmailOrder = {
  id: 12, email: "jane@example.test", isSubscription: false, status: "paid", subtotalCents: 5500, discountCents: 0, shippingCents: 695, taxCents: 511, totalCents: 6706,
  shippingName: "Jane Doe", shippingAddress: JSON.stringify({ line1: "1 Test St", line2: null, city: "Conroe", state: "TX", postal_code: "77301" }), carrier: null, trackingNumber: null, note: null,
  items: [{ name: "Rose · 2 oz", quantity: 1, unitCents: 1500, details: null }, { name: "Try 3 Set", quantity: 1, unitCents: 4000, details: "Rose ×2, Lavender" }],
};

test("the confirmation says what was bought, what it cost and where it's going", () => {
  const { subject, text } = confirmationEmail(order);
  assert.equal(subject, "Order #12 confirmed");
  for (const part of ["Thank you, Jane!", "1 × Rose · 2 oz: $15.00", "1 × Try 3 Set (Rose ×2, Lavender): $40.00", "Subtotal: $55.00", "Shipping: $6.95", "Sales tax: $5.11", "Total: $67.06", "Jane Doe\n1 Test St\nConroe, TX 77301"]) assert.ok(text.includes(part), part);
  assert.ok(!/subscription/i.test(text));
  assert.match(confirmationEmail({ ...order, isSubscription: true }).text, /cancel it or change your card any time/);
  assert.match(confirmationEmail({ ...order, shippingCents: 0 }).text, /Shipping: Free/);
});

test("the owner's email has what's needed to pack the order, and says when something is wrong", () => {
  const fine = ownerOrderEmail(order);
  assert.equal(fine.subject, "New order #12, $67.06");
  for (const part of ["1 Test St", "jane@example.test", "/admin/orders"]) assert.ok(fine.text.includes(part), part);
  const wrong = ownerOrderEmail({ ...order, status: "needs_attention", note: "Lavender is hidden in the store." });
  assert.match(wrong.subject, /^Needs a look: order #12/);
  assert.match(wrong.text, /Lavender is hidden/);
});

test("the shipping email links to the carrier, or leaves tracking out when there is none", () => {
  const tracked = shippedEmail({ ...order, carrier: "ups", trackingNumber: "1Z999" });
  assert.match(tracked.text, /on its way with UPS/);
  assert.ok(tracked.html.includes('href="https://www.ups.com/track?tracknum=1Z999"'));
  assert.ok(!/tracking/i.test(shippedEmail({ ...order, carrier: "other" }).text));
});

test("nothing a customer types can become code in an email", () => {
  const nasty = '<img src=x onerror="alert(1)">';
  const emails = [
    inquiryEmail({ name: nasty, business: nasty, email: "a@b.test", phone: nasty, interest: "both", quantity: nasty, scents: nasty, message: nasty }),
    confirmationEmail({ ...order, shippingName: nasty, items: [{ name: nasty, quantity: 1, unitCents: 1, details: nasty }] }),
    ownerOrderEmail({ ...order, email: nasty, status: "needs_attention", note: nasty }),
    resetEmail('https://x.test/"><script>'),
  ];
  for (const { html } of emails) assert.ok(!html.includes("<img") && !html.includes("<script"), html.slice(0, 200));
});
