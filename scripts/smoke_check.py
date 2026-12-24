#!/usr/bin/env python3
"""Dependency-free smoke checks for the EquaAI mobile preview."""
from html.parser import HTMLParser
import json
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

page = ROOT / "mobile/index.html"
if not page.is_file():
    errors.append("Missing mobile/index.html")
else:
    parser = PageParser()
    parser.feed(page.read_text(encoding="utf-8"))
    duplicates = sorted({item for item in parser.ids if parser.ids.count(item) > 1})
    if duplicates:
        errors.append("Duplicate HTML ids: " + ", ".join(duplicates))
    for asset in parser.local_assets:
        if asset.startswith(("/", "./")):
            candidate = (page.parent / asset).resolve()
            if not candidate.is_file():
                errors.append(f"Missing local asset referenced by mobile/index.html: {asset}")

for filename in ("mobile/manifest.webmanifest", "docs/technology-catalog.json"):
    try:
        json.loads((ROOT / filename).read_text(encoding="utf-8"))
    except Exception as exc:
        errors.append(f"Invalid JSON in {filename}: {exc}")

if errors:
    print("\n".join("ERROR: " + item for item in errors))
    sys.exit(1)
print("EquaAI smoke checks passed: HTML IDs, local assets and JSON files.")
