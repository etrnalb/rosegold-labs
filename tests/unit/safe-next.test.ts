import assert from "node:assert/strict";
import test from "node:test";
import { safeNext } from "@/lib/safe-next";

test("after logging in, people only ever go to a page on this site", () => {
  for (const page of ["/shop", "/account", "/products/rose?size=2#reviews", "/login/"]) assert.equal(safeNext(page), page);
  const elsewhere = ["//evil.com", "/\\evil.com", "\\\\evil.com", "/\t/evil.com", "/\n/evil.com", "/..//evil.com", "/.//evil.com", "https://evil.com", "javascript:alert(1)", "evil.com", "", null, undefined, ["/shop"]];
  for (const next of elsewhere) assert.equal(safeNext(next), "/account", JSON.stringify(next));
});

test("whatever comes out is still safe when it goes in again", () => {
  for (const next of ["/a/..//b", "/%2F%2Fevil.com", "/%5Cevil.com", "/./x"]) assert.equal(safeNext(safeNext(next)), safeNext(next));
});
