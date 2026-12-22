#!/usr/bin/env bash
# Builds the store for Cloudflare Workers and deploys it (the TEST store in wrangler.jsonc).
#   scripts/cf-deploy.sh https://rosegold-labs-test.<your-subdomain>.workers.dev   build + deploy
#   scripts/cf-deploy.sh http://localhost:8787 --local                            build + run locally
#   scripts/cf-deploy.sh <url> --build-only                                       build only
#
# The adapter copies every .env* file into the Worker bundle, so .env is moved aside during the
# build: secrets live in Cloudflare (wrangler secret put), never in the code.
set -euo pipefail
export WRANGLER_HIDE_BANNER=true
cd "$(dirname "$0")/.."
SITE_URL="${1:?pass the site URL}"
MODE="${2:-deploy}"
case "$MODE" in deploy|--local|--build-only) ;; *) echo "unknown option: $MODE" >&2; exit 2 ;; esac
# The adapter runs `pnpm build`; pnpm comes from corepack here.
if ! command -v pnpm >/dev/null; then
  SHIM="$(mktemp -d)"; printf '#!/bin/sh
exec corepack pnpm@10 "$@"
' > "$SHIM/pnpm"; chmod +x "$SHIM/pnpm"
  export PATH="$SHIM:$PATH"
fi
# (`if`, not `&&`: with set -e, a missing .env would otherwise end the script.)
for f in .env*; do
  if [ -e "$f" ] && [ "$f" != .env.example ]; then mv "$f" "$f.cf-hidden"; fi
done
restore() { for f in .env*.cf-hidden; do if [ -e "$f" ]; then mv "$f" "${f%.cf-hidden}"; fi; done; }
trap restore EXIT

export NEXT_PUBLIC_SITE_URL="$SITE_URL" NEXT_PUBLIC_STAGING=1
unset NEXT_PUBLIC_PREVIEW NEXT_PUBLIC_BASE_PATH
corepack pnpm@10 exec opennextjs-cloudflare build
restore; trap - EXIT
case "$MODE" in
  --local) corepack pnpm@10 exec wrangler dev --port 8787 ;;
  --build-only) echo "Built .open-next/" ;;
  deploy) corepack pnpm@10 exec opennextjs-cloudflare deploy ;;
esac
