import { PrismaClient } from "@prisma/client";
import { PrismaD1 } from "@prisma/adapter-d1";
import { getCloudflareContext } from "@opennextjs/cloudflare";

// On Cloudflare Workers the database is D1 (binding "DB" in wrangler.jsonc) and a client is made per
// request: Workers don't allow sharing one across requests. Everywhere else (next dev, the GitHub Pages
// preview build) it's the SQLite file in DATABASE_URL, with one shared client.
// Note: D1 ignores transactions, so code that writes several rows must stay correct without one.

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

// One client per request, keyed by the request's ExecutionContext (works in pages, route handlers
// and server actions alike; React's cache() only dedupes inside Server Components).
const perRequest = new WeakMap<object, PrismaClient>();

function cloudflare() {
  try {
    return getCloudflareContext() as unknown as { env: { DB?: D1Database }; ctx: object };
  } catch {
    return undefined; // not running on Cloudflare
  }
}

export function getDb(): PrismaClient {
  const cf = cloudflare();
  if (cf?.env.DB) {
    let client = perRequest.get(cf.ctx);
    if (!client) perRequest.set(cf.ctx, (client = new PrismaClient({ adapter: new PrismaD1(cf.env.DB) })));
    return client;
  }
  return (globalForPrisma.prisma ??= new PrismaClient());
}

// Same `db.product.findMany(...)` API as before; resolves the right client on each use.
export const db = new Proxy({} as PrismaClient, {
  get(_, prop) {
    const client = getDb();
    const value = Reflect.get(client, prop);
    return typeof value === "function" ? value.bind(client) : value;
  },
});
