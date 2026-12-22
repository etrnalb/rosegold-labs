import assert from "node:assert/strict";
import test from "node:test";
import { publicName } from "@/lib/public-name";
import { lowestPrice, sizePrices } from "@/lib/size-prices";
import { passwordSchema } from "@/lib/passwords";
import { tracking } from "@/lib/carriers";

test("a review shows a first name and an initial, never a full name or an email", () => {
  const names: [string | null, string][] = [["Jane Q. Doe", "Jane D."], ["  maría   lópez ", "maría L."], ["Cher", "Cher"], ["jane@example.com", "Customer"], ["Jane jane@example.com", "Customer"], ["", "Customer"], [null, "Customer"]];
  for (const [full, shown] of names) assert.equal(publicName(full), shown);
});

test("prices in the text come from the products", () => {
  const bar = (small: number, big: number) => ({ variants: [{ label: "2 oz", priceCents: small }, { label: "4 oz", priceCents: big }] });
  assert.deepEqual([...sizePrices([bar(1700, 2200), bar(1700, 2400)])], [["2 oz", "$17.00"], ["4 oz", "from $22.00"]]);
  assert.equal(lowestPrice([bar(1700, 2200)]), 1700);
  assert.equal(lowestPrice([]), null); // not $∞
});

test("passwords: 8 characters or more, and no longer than what is really checked", () => {
  assert.ok(passwordSchema.safeParse("12345678").success);
  assert.ok(!passwordSchema.safeParse("1234567").success);
  assert.ok(!passwordSchema.safeParse("é".repeat(37)).success); // 74 bytes, and bcrypt reads 72
});

test("tracking links go to the right carrier and can't carry anything else", () => {
  assert.equal(tracking({ carrier: "usps", trackingNumber: "9400 1000" }).url, "https://tools.usps.com/go/TrackConfirmAction?tLabels=9400%201000");
  assert.deepEqual(tracking({ carrier: "other", trackingNumber: "X1" }), { name: null, number: "X1", url: null });
  assert.equal(tracking({ carrier: "constructor", trackingNumber: "X1" }).url, null);
  assert.equal(tracking({ carrier: "ups", trackingNumber: null }).url, null);
});
