#!/usr/bin/env bash
# Loads the catalog from prisma/dev.db and a NEW admin login into the test store's D1 database.
# Usage: scripts/cf-seed.sh --local | --remote
# The admin email comes from ADMIN_EMAIL in .env; a random password is written to .cf-test-admin.txt
# (gitignored). Refuses to run once the database has orders, so it can't wipe a store in use.
set -euo pipefail
export WRANGLER_HIDE_BANNER=true
cd "$(dirname "$0")/.."
WHERE="${1:?use --local or --remote}"
DB=rosegold-labs-test
W="corepack pnpm@10 exec wrangler"
ORDERS=$($W d1 execute "$DB" "$WHERE" --json --command 'SELECT COUNT(*) AS n FROM "Order"' 2>/dev/null | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>console.log(JSON.parse(s)[0].results[0].n))')
[ "$ORDERS" = "0" ] || { echo "Database already has $ORDERS orders; not reseeding." >&2; exit 1; }

EMAIL="$(grep -E '^ADMIN_EMAIL=' .env | cut -d= -f2- | tr -d '"' | tr 'A-Z' 'a-z')"
PASS="$(openssl rand -base64 18 | tr -d '/+=')"
HASH="$(PASS="$PASS" node -e 'console.log(require("bcryptjs").hashSync(process.env.PASS, 12))')"
TMP="$(mktemp)"; trap 'rm -f "$TMP"' EXIT
python3 scripts/cf-seed.py prisma/dev.db "$EMAIL" "$HASH" > "$TMP"
$W d1 execute "$DB" "$WHERE" --file "$TMP" >/dev/null
printf 'Test store admin (%s D1)\nemail: %s\npassword: %s\n' "${WHERE#--}" "$EMAIL" "$PASS" > .cf-test-admin.txt
chmod 600 .cf-test-admin.txt
echo "Loaded $(grep -c '^INSERT INTO "Product"' "$TMP") products, $(grep -c '^INSERT INTO "Variant"' "$TMP") sizes and the admin login (see .cf-test-admin.txt)."
