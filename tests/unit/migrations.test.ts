import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";
import { applyMigrations, root } from "../helpers/store";

const dir = mkdtempSync(path.join(tmpdir(), "rgl-migrations-"));
test.after(() => rmSync(dir, { recursive: true, force: true }));

test("migrations/*.sql builds the same database as prisma/schema.prisma", () => {
  const file = path.join(dir, "fresh.db");
  applyMigrations(file);
  // Exits with an error when they differ. Change one, change the other.
  execFileSync(path.join(root, "node_modules/.bin/prisma"), ["migrate", "diff", "--from-url", `file:${file}`, "--to-schema-datamodel", "prisma/schema.prisma", "--exit-code"], { cwd: root, env: { ...process.env, DATABASE_URL: `file:${file}` }, stdio: "pipe" });
});

test("upgrading a store that's in use keeps its orders, items, reviews and accounts", () => {
  const file = path.join(dir, "used.db");
  const db = new DatabaseSync(file);
  db.exec("PRAGMA foreign_keys = ON");
  db.exec(execFileSync("cat", [path.join(root, "migrations/0001_init.sql")], { encoding: "utf8" }));
  db.exec(`INSERT INTO "User" ("id", "email", "passwordHash") VALUES (1, 'a@example.test', 'x');
    INSERT INTO "Product" ("id", "slug", "name", "tagline", "description", "updatedAt") VALUES (1, 'rose', 'Rose', 't', 'd', '2026-01-01');
    INSERT INTO "Order" ("id", "userId", "email", "subtotalCents", "shippingCents", "taxCents", "totalCents") VALUES (1, 1, 'a@example.test', 1500, 695, 0, 2195);
    INSERT INTO "OrderItem" ("orderId", "name", "quantity", "unitCents") VALUES (1, 'Rose', 1, 1500);
    INSERT INTO "Review" ("productId", "userId", "rating", "title", "body") VALUES (1, 1, 5, 't', 'b');`);
  db.close();
  applyMigrations(file, 1);
  const after = new DatabaseSync(file);
  const one = (sql: string) => Object.values(after.prepare(sql).get()!)[0];
  assert.equal(one('SELECT COUNT(*) FROM "OrderItem"'), 1);
  assert.equal(one('SELECT "userId" FROM "Order"'), 1);
  assert.equal(one('SELECT COUNT(*) FROM "Review"'), 1);
  after.close();
});
