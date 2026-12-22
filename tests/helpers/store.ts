import { spawn, type ChildProcess } from "node:child_process";
import { appendFileSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { PrismaClient, type User } from "@prisma/client";
import bcrypt from "bcryptjs";
import { SignJWT } from "jose";
import { chromium, type Browser, type BrowserContextOptions, type Page } from "playwright-core";
import Stripe from "stripe";

// Runs the store as it runs in production (a finished build, clock set to UTC like Cloudflare's), with a
// fresh database made from migrations/*.sql and stand-ins for Stripe and email. `pnpm test:store` builds it.

export const root = path.resolve(import.meta.dirname, "../..");
export const url = `http://localhost:${process.env.TEST_PORT ?? 3990}`;
export const password = "correct horse battery";
const authSecret = "test-only-secret-test-only-secret-test-only";
const webhookSecret = "whsec_test_only";

type State = {
  stripeError?: string;
  emailError?: string;
  sessions?: Record<string, object>;
  customers?: Record<string, object>;
  invoicePayments?: Record<string, string>;
};
export type Call = { service: "stripe" | "email"; method: string; path: string; headers: Record<string, string>; body: Record<string, string> };

export function applyMigrations(file: string, from = 0) {
  const db = new DatabaseSync(file);
  db.exec("PRAGMA foreign_keys = ON"); // D1 always enforces them
  for (const name of readdirSync(path.join(root, "migrations")).sort().slice(from)) db.exec(readFileSync(path.join(root, "migrations", name), "utf8"));
  db.close();
}

export async function startStore(env: Record<string, string> = {}) {
  const dir = mkdtempSync(path.join(tmpdir(), "rgl-store-"));
  const files = { db: path.join(dir, "store.db"), calls: path.join(dir, "calls.jsonl"), state: path.join(dir, "state.json"), log: path.join(dir, "server.log") };
  applyMigrations(files.db);
  writeFileSync(files.calls, "");
  writeFileSync(files.log, "");
  writeFileSync(files.state, "{}");

  const db = new PrismaClient({ datasourceUrl: `file:${files.db}` });
  const catalog = await seed(db);

  // Everything .env could set is set here, so nothing from a real .env is ever used.
  const server: ChildProcess = spawn(process.execPath, [path.join(root, "node_modules/next/dist/bin/next"), "start", "-p", new URL(url).port], {
    cwd: root,
    env: {
      PATH: process.env.PATH, HOME: process.env.HOME, NODE_ENV: "production", TZ: "UTC", NEXT_TELEMETRY_DISABLED: "1", NEXT_DIST_DIR: ".next-test",
      NODE_OPTIONS: `--require ${path.join(root, "tests/helpers/fake-services.cjs")}`, TEST_CALLS_FILE: files.calls, TEST_STATE_FILE: files.state,
      DATABASE_URL: `file:${files.db}`, AUTH_SECRET: authSecret, NEXT_PUBLIC_SITE_URL: url, NEXT_PUBLIC_CF_ANALYTICS_TOKEN: "",
      STRIPE_SECRET_KEY: "sk_test_only", STRIPE_WEBHOOK_SECRET: webhookSecret, STRIPE_AUTOMATIC_TAX: "false",
      RESEND_API_KEY: "re_test_only", EMAIL_FROM: "Rose Gold Labs <orders@example.test>", OWNER_EMAIL: "owner@example.test", ADMIN_EMAIL: "", ADMIN_PASSWORD: "",
      ...env,
    },
  });
  for (const out of [server.stdout, server.stderr]) out?.on("data", (d) => appendFileSync(files.log, d));
  const log = () => readFileSync(files.log, "utf8");
  for (let i = 0; ; i++) {
    if (await fetch(`${url}/robots.txt`).then((r) => r.ok, () => false)) break;
    if (i > 150 || server.exitCode !== null) throw new Error(`The store didn't start. Run "pnpm test:store", which builds it first.\n${log()}`);
    await new Promise((r) => setTimeout(r, 200));
  }

  let browser: Browser | null = null;
  let made = 0;
  const stripe = new Stripe("sk_test_only");
  let events = 0;

  const calls = (service?: Call["service"]) =>
    readFileSync(files.calls, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l) as Call).filter((c) => !service || c.service === service);
  const cookie = async (user: User) =>
    `rgl_session=${await new SignJWT({ uid: user.id, v: user.sessionVersion }).setProtectedHeader({ alg: "HS256" }).setIssuedAt().setExpirationTime("1h").sign(new TextEncoder().encode(authSecret))}`;

  return {
    db, catalog, log, calls, cookie,
    /** What the stand-ins for Stripe and email answer from now on. */
    answers: (state: State) => writeFileSync(files.state, JSON.stringify(state)),
    forgetCalls: () => writeFileSync(files.calls, ""),
    async user(data: { name?: string; email?: string; isAdmin?: boolean; stripeCustomerId?: string } = {}) {
      made += 1;
      return db.user.create({ data: { name: "Jane Q. Doe", email: `customer${made}@example.test`, passwordHash: await bcrypt.hash(password, 4), ...data } });
    },
    /** Sends a Stripe event with a real signature; the store's answer. */
    async event(type: string, object: object) {
      events += 1;
      const payload = JSON.stringify({ id: `evt_test_${events}`, object: "event", type, data: { object } });
      return fetch(`${url}/api/webhooks/stripe`, { method: "POST", body: payload, headers: { "stripe-signature": stripe.webhooks.generateTestHeaderString({ payload, secret: webhookSecret }) } });
    },
    /** A page's visible words. */
    async text(pathname: string, user?: User) {
      const res = await fetch(url + pathname, { headers: user ? { cookie: await cookie(user) } : {} });
      return words(await res.text());
    },
    /**
     * Opens a new visitor's browser, logged in if a user is given. `before` runs in every page before anything
     * else. It's text because the test runner rewrites functions in a way that breaks them inside a browser.
     */
    async visitor(options: BrowserContextOptions & { user?: User; before?: string } = {}): Promise<Page> {
      browser ??= await chromium.launch({ executablePath: process.env.CHROME_PATH ?? (process.env.CI ? "/usr/bin/google-chrome" : "/usr/bin/chromium") });
      const { user, before, ...rest } = options;
      const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, ...rest });
      if (before) await context.addInitScript({ content: before });
      if (user) {
        const [name, value] = (await cookie(user)).split("=");
        await context.addCookies([{ name, value, url }]);
      }
      const page = await context.newPage();
      page.setDefaultTimeout(10_000);
      return page;
    },
    async stop() {
      await browser?.close();
      server.kill();
      await db.$disconnect();
      rmSync(dir, { recursive: true, force: true });
    },
  };
}

export type Store = Awaited<ReturnType<typeof startStore>>;

/** The visible words of a page's HTML. */
export function words(html: string) {
  return html
    .replace(/<(script|style|template)\b.*?<\/\1>/gs, " ")
    .replace(/<!--.*?-->/g, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&").replace(/&#x27;|&#39;|&apos;/g, "'").replace(/&quot;/g, '"')
    .replace(/\s+/g, " ");
}

/** Three scents and the lip balm. */
async function seed(db: PrismaClient) {
  const bar = (slug: string, name: string, sortOrder: number) =>
    db.product.create({
      data: {
        slug, name, sortOrder, tagline: `${name} bar`, description: `${name} lotion bar`, ingredients: "Shea butter, almond oil",
        variants: { create: [{ label: "2 oz", priceCents: 1500, stock: 20, bundleEligible: true }, { label: "4 oz", priceCents: 2200, stock: 12, sortOrder: 1 }] },
      },
      include: { variants: { orderBy: { sortOrder: "asc" } } },
    });
  const rose = await bar("rose", "Rose", 0);
  const lavender = await bar("lavender", "Lavender", 1);
  const bare = await bar("bare", "Bare (fragrance-free)", 2);
  const balm = await db.product.create({
    data: { slug: "lip-balm", name: "Nourishing Lip Balm", category: "lip-balm", sortOrder: 9, tagline: "Lip balm", description: "Lip balm", variants: { create: [{ label: "Tin", priceCents: 500, stock: 30 }] } },
    include: { variants: true },
  });
  return { rose, lavender, bare, balm };
}
