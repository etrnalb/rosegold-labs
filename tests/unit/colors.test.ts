import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const css = readFileSync(new URL("../../src/app/globals.css", import.meta.url), "utf8");
const shades = (rule: string) => css.slice(css.indexOf(rule)).split("}")[0].match(/#[0-9a-f]{6}/gi)!;

function light(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const contrast = (a: string, b: string) => {
  const [high, low] = [light(a), light(b)].sort((x, y) => y - x);
  return (high + 0.05) / (low + 0.05);
};

test("white text can be read on every shade of the rose gold buttons", () => {
  assert.equal(shades("@utility rosegold-bg").length, 3);
  for (const shade of shades("@utility rosegold-bg")) assert.ok(contrast(shade, "#ffffff") >= 4.5, `${shade}: ${contrast(shade, "#ffffff").toFixed(2)}`);
});

test("the rose gold headlines can be read on the cream page", () => {
  for (const shade of shades(".rosegold-text {")) assert.ok(contrast(shade, "#fbf6f1") >= 3, `${shade}: ${contrast(shade, "#fbf6f1").toFixed(2)}`);
});
