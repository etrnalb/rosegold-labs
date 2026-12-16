#!/usr/bin/env bash
# Builds a static, browse-only copy of the store for GitHub Pages into ./preview-out.
# Runs the real app locally against the dev database, then crawls the public pages.
set -euo pipefail
cd "$(dirname "$0")/.."
export NEXT_PUBLIC_PREVIEW=1
export NEXT_PUBLIC_BASE_PATH="${NEXT_PUBLIC_BASE_PATH:-/rosegold-labs}"
export NEXT_PUBLIC_SITE_URL="${NEXT_PUBLIC_SITE_URL:-https://etrnalb.github.io/rosegold-labs}"
PORT=3917
corepack pnpm@10 build
corepack pnpm@10 exec next start -p "$PORT" >/tmp/rgl-preview-server.log 2>&1 &
SERVER=$!
trap 'kill $SERVER 2>/dev/null' EXIT
for _ in $(seq 60); do curl -sf "http://localhost:$PORT$NEXT_PUBLIC_BASE_PATH" >/dev/null && break; sleep 1; done

rm -rf preview-out && mkdir -p preview-out
BASE="http://localhost:$PORT$NEXT_PUBLIC_BASE_PATH"
wget -q -e robots=off --recursive --level=inf --no-host-directories --page-requisites \
  --adjust-extension --cut-dirs="$(tr -cd / <<<"$NEXT_PUBLIC_BASE_PATH" | wc -c)" \
  --reject-regex '/(admin|account|login|signup|checkout|api)(/|\?|$)|\?' \
  --directory-prefix=preview-out "$BASE/" || true

# Next serves chunks referenced only from JS; copy the whole static folder to be safe.
mkdir -p preview-out/_next && cp -r .next/static preview-out/_next/
cp -r public/. preview-out/
cp src/app/icon.svg preview-out/icon.svg
# Pages: index.html.html -> fix, 404 page, no Jekyll.
[ -f preview-out/index.html ] || mv preview-out/rosegold-labs.html preview-out/index.html 2>/dev/null || true
touch preview-out/.nojekyll
echo "Pages: $(find preview-out -name '*.html' | wc -l)"
