<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

# Rules for this store

- **Every admin page, route and action starts with `await requireAdmin()`.** A check in `admin/layout.tsx` protects nothing: Next.js can be asked for a page without its layout. `tests/store/admin-access.test.ts` tries it on every address under `/admin`.
- **A paid order is never refused and never loses an item quietly.** Anything odd marks it `needs_attention` with a note (`src/lib/fulfillment.ts`).
- **`src/lib/config.ts` is public.** Every visitor downloads it: no notes, private details or unconfirmed facts.
- **Copy:** cosmetic claims only ("moisturizes", "softens"), never "heals", "treats" or "remedy", and no "organic" until the ingredients are certified. Promise only what the store does: customers can cancel a subscription online, but not skip or change one.
- **Dates** go through `src/lib/dates.ts` (the shop is in Texas, the server's clock is UTC). **Prices** in text come from the products.
- **Database changes:** edit `prisma/schema.prisma`, write `migrations/000N_*.sql` by hand with `ADD COLUMN`, never the script Prisma generates (docs/cloudflare.md).
- **Before committing:** `pnpm lint`, `pnpm typecheck`, `pnpm test`. A bug fix comes with a test that fails without it.
