#!/usr/bin/env python3
"""Dependency-free smoke checks for the EquaAI mobile preview."""
from html.parser import HTMLParser
import json
import re
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[1]
errors = []

class PageParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.ids = []
        self.local_assets = []

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if "id" in attrs:
            self.ids.append(attrs["id"])
        for key in ("src", "href"):
            value = attrs.get(key, "").strip()
            if value and not value.startswith(("#", "http:", "https:", "data:", "mailto:", "tel:", "javascript:")):
                if tag in ("script", "link", "img") or key == "src":
                    self.local_assets.append(value.split("?", 1)[0].split("#", 1)[0])

for relative_page in ("mobile/index.html", "avatar-lab/index.html"):
    page = ROOT / relative_page
    if not page.is_file():
        errors.append(f"Missing {relative_page}")
        continue
    parser = PageParser()
    parser.feed(page.read_text(encoding="utf-8"))
    duplicates = sorted({item for item in parser.ids if parser.ids.count(item) > 1})
    if duplicates:
        errors.append(f"Duplicate HTML ids in {relative_page}: " + ", ".join(duplicates))
    for asset in parser.local_assets:
        if asset.startswith(("/", "./", "../")):
            candidate = (page.parent / asset).resolve()
            if not candidate.is_file():
                errors.append(f"Missing local asset referenced by {relative_page}: {asset}")


# Mobile Gateway configuration must not ship a localhost default or persist unsafe URLs.
mobile_page = ROOT / "mobile/index.html"
if mobile_page.is_file():
    html = mobile_page.read_text(encoding="utf-8")
    app_js = (ROOT / "mobile/app.js").read_text(encoding="utf-8")
    doctor_js = (ROOT / "mobile/doctor.js").read_text(encoding="utf-8")
    gateway_match = re.search(r'<input[^>]*id="gatewayUrl"[^>]*value="([^"]*)"', html)
    if gateway_match and gateway_match.group(1).strip():
        errors.append("Mobile Gateway URL must not have a prefilled default.")
    if "url.username || url.password || url.search || url.hash" not in app_js:
        errors.append("Mobile chat must reject Gateway URLs with credentials, query or fragment.")
    if "isMobileDevice" not in doctor_js or 'parsed.protocol === "http:" && !isLoopback' not in doctor_js:
        errors.append("Doctor must reject mobile loopback and insecure remote HTTP Gateway endpoints.")
    if "DEFAULT_GATEWAY_URL" in app_js or "https://equai-mobile-gateway.ubiond1988.workers.dev" in app_js:
        errors.append("Mobile chat must not configure a cloud Gateway implicitly.")
    if "localStorage.removeItem('equai.gatewayUrl')" not in html:
        errors.append("Previously stored unsafe Gateway URL must be removed.")

for filename in ("mobile/manifest.webmanifest", "docs/technology-catalog.json"):
    try:
        json.loads((ROOT / filename).read_text(encoding="utf-8"))
    except Exception as exc:
        errors.append(f"Invalid JSON in {filename}: {exc}")

if errors:
    print("\n".join("ERROR: " + item for item in errors))
    sys.exit(1)
print("EquaAI smoke checks passed: mobile and Avatar Lab HTML, assets, Gateway safety and JSON files.")
