#!/bin/sh
# Builds the store the way it's deployed, for tests/store, into .next-test. Nothing from .env is used.
cd "$(dirname "$0")/.." || exit 1
export NEXT_DIST_DIR=.next-test NEXT_TELEMETRY_DISABLED=1 NEXT_PUBLIC_SITE_URL="http://localhost:${TEST_PORT:-3990}"
export NEXT_PUBLIC_BASE_PATH="" NEXT_PUBLIC_PREVIEW="" NEXT_PUBLIC_STAGING="" NEXT_PUBLIC_CF_ANALYTICS_TOKEN=""
export DATABASE_URL="file:/dev/null" STRIPE_SECRET_KEY="" STRIPE_WEBHOOK_SECRET="" RESEND_API_KEY="" AUTH_SECRET=""
log=$(mktemp) && trap 'rm -f "$log"' EXIT
node_modules/.bin/next build >"$log" 2>&1 || { cat "$log"; exit 1; }
