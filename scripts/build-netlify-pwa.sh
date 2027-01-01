#!/usr/bin/env bash
set -euo pipefail

npm install
mkdir -p dist/assets dist/fonts www
npm run build:css
cp www/tailwind.css dist/tailwind.css
cp correct-source.html dist/index.html

# iPhone/PWA-only clearance: lift the bottom navigation above Netlify's badge.
# This is injected into dist only; the shared Android source remains unchanged.
python3 - <<'PY'
from pathlib import Path

target = Path("dist/index.html")
html = target.read_text(encoding="utf-8")
style = """
<style id="nasaq-iphone-netlify-nav-clearance">
@media (max-width: 767px) {
  #nasaq-mobile-nav {
    bottom: 40px !important;
  }
  #main-app-shell > main {
    padding-bottom: calc(140px + env(safe-area-inset-bottom, 0px)) !important;
    scroll-padding-bottom: calc(140px + env(safe-area-inset-bottom, 0px)) !important;
  }
  #main-app-shell {
    padding-bottom: calc(132px + env(safe-area-inset-bottom, 0px)) !important;
  }
}
</style>
"""
import re
match = re.search(r"</body\\s*>", html, flags=re.IGNORECASE)
if match:
    html = html[:match.start()] + style + chr(10) + html[match.start():]
else:
    # Some source builds intentionally omit closing body/html tags; append CSS safely.
    html = html.rstrip() + chr(10) + style + chr(10)
target.write_text(html, encoding="utf-8")
print("iPhone/PWA navigation clearance injected into dist/index.html only.")
PY
cp motion-config.js dist/motion-config.js
cp service-worker.js dist/service-worker.js
cp manifest.webmanifest dist/manifest.webmanifest
cp assets/nasaq-logo-new.svg dist/assets/nutriassist-logo.svg
cp assets/nasaq-logo-new.svg dist/assets/nasaq-pwa-source.svg
cp assets/wafaa-hand-portion.webp dist/assets/wafaa-hand-portion.webp

for weight in 400 500 600 700 800 900; do
  cp "node_modules/@fontsource/cairo/files/cairo-arabic-${weight}-normal.woff2" "dist/fonts/cairo-arabic-${weight}-normal.woff2"
done

cp node_modules/lucide/dist/umd/lucide.js dist/lucide.js

python3 -m pip install --quiet pillow cairosvg
python3 - <<'PY'
from pathlib import Path
from PIL import Image
import cairosvg

source = Path("dist/assets/nasaq-pwa-source.svg")
rendered = Path("dist/assets/logo-rendered.png")
cairosvg.svg2png(url=str(source), write_to=str(rendered), output_width=512, output_height=512)
mark = Image.open(rendered).convert("RGBA")
bbox = mark.getbbox()
if not bbox:
    raise SystemExit("Nasaq logo SVG rendered empty")
mark = mark.crop(bbox)
white = Image.new("RGBA", mark.size, (255, 255, 255, 0))
white.putalpha(mark.getchannel("A"))
white.save(Path("dist/assets/nutriassist-mark-white.png"), optimize=True)

for name, size, pad in [("icon-192.png", 192, 28), ("icon-512.png", 512, 76), ("apple-touch-icon.png", 180, 24)]:
    canvas = Image.new("RGBA", (size, size), (16, 49, 60, 255))
    available = size - 2 * pad
    ratio = min(available / mark.width, available / mark.height)
    logo = mark.resize((max(1, round(mark.width * ratio)), max(1, round(mark.height * ratio))), Image.Resampling.LANCZOS)
    canvas.alpha_composite(logo, ((size - logo.width) // 2, (size - logo.height) // 2))
    canvas.convert("RGB").save(Path("dist/assets") / name, optimize=True)

rendered.unlink(missing_ok=True)
PY

node scripts/test-pwa-device-identity.cjs

python3 - <<'PY'
import json
from pathlib import Path

root = Path("dist")
html = (root / "index.html").read_text(encoding="utf-8")
manifest = json.loads((root / "manifest.webmanifest").read_text(encoding="utf-8"))
required = [
    "manifest.webmanifest",
    "service-worker.js",
    "assets/apple-touch-icon.png",
    "assets/icon-192.png",
    "assets/icon-512.png",
    "motion-config.js",
    "tailwind.css",
    "lucide.js",
]
missing = [path for path in required if not (root / path).is_file()]
if missing:
    raise SystemExit("Missing PWA files: " + ", ".join(missing))
for token in ['rel="manifest"', "apple-mobile-web-app-capable", "serviceWorker.register"]:
    if token not in html:
        raise SystemExit("Missing PWA HTML integration: " + token)
if manifest.get("display") != "standalone" or manifest.get("lang") != "ar":
    raise SystemExit("Manifest configuration invalid")
print("PWA package structure and metadata validated.")
PY
