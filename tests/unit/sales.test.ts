import assert from "node:assert/strict";
import test from "node:test";
import { commonPeriods, readPeriod, salesCsv, totals, type Sale } from "@/lib/sales";

const sale = (over: Partial<Sale> = {}): Sale => ({
  id: 1, day: "2026-12-20", type: "One-time", status: "Shipped", items: "1 x Rose · 2 oz", itemsCents: 1500, discountCents: 0, shippingCents: 695, taxCents: 181, totalCents: 2376,
  refundedCents: 0, refundedOn: "", city: "Conroe", state: "TX", zip: "77301", stripe: "pi_1", ...over,
});

test("tax periods are whole months, quarters and years", () => {
  const at = (day: string) => Object.fromEntries(commonPeriods(day).map((p) => [p.label, `${p.from} ${p.to}`]));
  assert.deepEqual(at("2026-12-21"), {
    "This month": "2026-12-01 2026-12-31", "Last month": "2026-11-01 2026-11-30", "This quarter": "2026-10-01 2026-12-31",
    "Last quarter": "2026-07-01 2026-09-30", "This year": "2026-01-01 2026-12-31", "Last year": "2025-01-01 2025-12-31",
  });
  const january = at("2027-01-05");
  assert.equal(january["Last month"], "2026-12-01 2026-12-31");
  assert.equal(january["Last quarter"], "2026-10-01 2026-12-31");
  assert.equal(at("2028-03-01")["Last month"], "2028-02-01 2028-02-29");
});

test("a period that makes no sense becomes this month, and a backwards one is turned around", () => {
  const month = { from: "2026-12-01", to: "2026-12-31" };
  for (const bad of [{}, { from: "2026-02-30", to: "2026-03-01" }, { from: "yesterday", to: "today" }, { from: "2026-01-01" }, { from: ["2026-01-01"], to: "2026-01-02" }]) assert.deepEqual(readPeriod(bad, "2026-12-21"), month);
  assert.deepEqual(readPeriod({ from: "2026-03-31", to: "2026-01-01" }, "2026-12-21"), { from: "2026-01-01", to: "2026-03-31" });
});

test("totals add up, for each state and for all", () => {
  const { all, byState } = totals([sale(), sale({ id: 2, state: "LA", taxCents: 0, totalCents: 2195 }), sale({ id: 3, refundedCents: 1000 }), sale({ id: 4, state: "" })]);
  assert.equal(all.orders, 4);
  assert.equal(all.taxCents, 181 * 3);
  assert.equal(all.refundedCents, 1000);
  assert.deepEqual(byState.map(([state, t]) => [state, t.orders, t.totalCents]), [["TX", 2, 4752], ["Unknown", 1, 2376], ["LA", 1, 2195]]);
});

test("the spreadsheet opens cleanly and can't run anything a customer typed", () => {
  const csv = salesCsv([sale({ refundedCents: 376, refundedOn: "2026-12-22", items: '1 x Try 3 Set (Rose, "Lavender")' }), sale({ id: 2, city: '=HYPERLINK("http://evil.test")', state: "+1", zip: "-2", stripe: "@x" })]);
  const [head, one, two, end] = csv.split("\r\n");
  assert.equal(head, "\uFEFFOrder,Date,Type,Status,Items,Items total,Discount,Shipping,Sales tax,Total paid,Refunded,Refunded on,Kept,City,State,ZIP,Stripe reference");
  assert.equal(one, '1,2026-12-20,One-time,Shipped,"1 x Try 3 Set (Rose, ""Lavender"")",15.00,0.00,6.95,1.81,23.76,3.76,2026-12-22,20.00,Conroe,TX,77301,pi_1');
  assert.ok(two.endsWith(`"'=HYPERLINK(""http://evil.test"")",'+1,'-2,'@x`), two);
  assert.equal(end, "");
});
