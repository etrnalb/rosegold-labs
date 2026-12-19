#!/usr/bin/env bash
# Regenerates the share image (public/og.png) and the icon set (favicon.ico, apple-touch-icon.png,
# icon-192.png, icon-512.png) from public/brand/rgl-badge-rosegold.svg and a product photo.
# Needs Google Chrome (or Chromium) and ImageMagick. Run after changing the logo or tagline.
set -euo pipefail
cd "$(dirname "$0")/.."
PHOTO="${1:-public/images/rose.webp}"
CHROME="$(command -v google-chrome || command -v chromium)"
TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
ROOT="$(pwd)"
NAME="$(node -e 'const s=require("fs").readFileSync("src/lib/config.ts","utf8");console.log(s.match(/name: "([^"]+)"/)[1])')"
TAGLINE="$(node -e 'const s=require("fs").readFileSync("src/lib/config.ts","utf8");console.log(s.match(/tagline: "([^"]+)"/)[1])')"
LOCATION="$(node -e 'const s=require("fs").readFileSync("src/lib/config.ts","utf8");console.log(s.match(/location: "([^"]+)"/)[1])')"

shot() { # html-file width height out.png [transparent]
  # Headless Chrome's viewport is shorter than its window: render taller, then crop.
  local bg=(); [ "${5:-}" = transparent ] && bg=(--default-background-color=00000000)
  "$CHROME" --headless=new --disable-gpu --hide-scrollbars --no-first-run --virtual-time-budget=8000 \
    "${bg[@]}" --window-size="$2,$(($3 + 300))" --screenshot="$TMP/raw.png" "file://$1" >/dev/null 2>&1
  magick "$TMP/raw.png" -crop "$2x$3+0+0" +repage "$4"
}

cat >"$TMP/og.html" <<HTML
<!doctype html><html><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500&family=Inter:wght@500;600&display=block" rel="stylesheet">
<style>
  *{margin:0;box-sizing:border-box} html,body{width:1200px;height:630px;overflow:hidden}
  body{display:grid;grid-template-columns:640px 560px;background:#fbf6f1;color:#2a1f1d;font-family:Inter,sans-serif}
  .text{padding:72px 56px 64px 72px;display:flex;flex-direction:column}
  .badge{width:96px;height:96px}
  h1{font-family:Fraunces,serif;font-weight:500;font-size:76px;line-height:1.02;letter-spacing:-1.5px;margin-top:36px}
  p{font-size:28px;line-height:1.35;color:#6e5d58;margin-top:22px;max-width:500px}
  .foot{margin-top:auto;font-size:20px;font-weight:600;letter-spacing:3px;text-transform:uppercase;color:#8e4b55}
  .photo{background:url("file://$ROOT/$PHOTO") center/cover}
</style></head><body>
  <div class="text">
    <img class="badge" src="file://$ROOT/public/brand/rgl-badge-rosegold.svg" alt="">
    <h1>$NAME</h1>
    <p>$TAGLINE</p>
    <div class="foot">Handcrafted in $LOCATION</div>
  </div>
  <div class="photo"></div>
</body></html>
HTML
shot "$TMP/og.html" 1200 630 "$TMP/og.png"
magick "$TMP/og.png" -strip -quality 92 public/og.png

icon() { # size out.png background(transparent|#hex) padding%
  cat >"$TMP/icon.html" <<HTML
<!doctype html><html><head><style>*{margin:0}html,body{width:$1px;height:$1px;overflow:hidden;background:$3}
body{display:grid;place-items:center}img{width:calc(100% - $4% * 2);height:auto}</style></head>
<body><img src="file://$ROOT/public/brand/rgl-badge-rosegold.svg" alt=""></body></html>
HTML
  local t=""; [ "$3" = transparent ] && t=transparent
  shot "$TMP/icon.html" "$1" "$1" "$2" $t
}
icon 512 "$TMP/i512.png" transparent 0
magick "$TMP/i512.png" -strip public/icon-512.png
magick "$TMP/i512.png" -resize 192x192 -strip public/icon-192.png
magick "$TMP/i512.png" -define icon:auto-resize=48,32,16 public/favicon.ico
icon 180 "$TMP/apple.png" "#fbf6f1" 10
magick "$TMP/apple.png" -strip public/apple-touch-icon.png
echo "Wrote public/og.png, favicon.ico, apple-touch-icon.png, icon-192.png, icon-512.png"
