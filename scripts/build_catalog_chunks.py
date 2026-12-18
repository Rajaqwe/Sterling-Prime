#!/usr/bin/env python3
"""Split catalog_data.js into per-category JSON chunks and a compact search index.

Outputs:
  - catalog/index.json: category counts, brand counts, and compact lookup table
    ([id, sku, name, cat_idx, brand_idx, price]) for all catalog items.
  - catalog/cats/<slug>.json: compact per-category item records without unread
    category/category_slug keys or repeated path prefixes.
"""

from __future__ import annotations

import collections
import gzip
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CATALOG_JS = ROOT / "catalog_data.js"
INDEX_HTML = ROOT / "index.html"
OUT_DIR = ROOT / "catalog"
CATS_DIR = OUT_DIR / "cats"

DEFAULT_CAT_ORDER = [
    "Festive & Corporate Gift Hampers",
    "Dry Fruits, Chocolates & Gourmet Foods",
    "Executive Combo Gift Sets",
    "Employee Onboarding Kits",
    "Gift Hampers Packaging & Baskets",
    "Smartwatches & Fitness Wearables",
    "Smart Tech & Computer Accessories",
    "Audio & Bluetooth Speakers",
    "Power & Charging Gadgets",
    "Home & Desk Lighting",
    "Eco-Friendly Bamboo, Cork & Sustainable Gifts",
    "Bottles, Sippers & Flasks",
    "Mugs, Cups & Glassware",
    "Electrical Home & Kitchen Appliances",
    "Cookware & Kitchen Tools",
    "Dining Sets & Lunch Boxes",
    "Diaries, Notebooks & Planners",
    "Pens & Luxury Writing",
    "Desk Organizers & Stands",
    "Keychains, Lanyards & Giveaways",
    "Backpacks & Laptop Bags",
    "Luggage, Trolleys & Duffels",
    "Wallets, Cardholders & Pouches",
    "Car & Travel Accessories",
    "Umbrellas & Outdoor",
    "Home Decor, Frames & Planters",
    "Candles & Aroma Diffusers",
    "Perfumes, Grooming & Personal Care",
    "Wellness & Massagers",
    "Corporate Apparel & Wearables",
    "Clocks, Watches & Timepieces",
    "Trophies, Awards & Medals",
    "Divine Idols & Pooja Gifts",
    "Silver, Brass & Copper Artifacts",
    "Barware & Cocktail Sets",
    "Healthcare & Medical Communication",
]

THUMBS_PREFIX = "products/thumbs/"
FULL_PREFIX = "products/full/"


def load_catalog_data(path: Path) -> list[dict]:
    raw = path.read_text(encoding="utf-8")
    prefix = "window.CATALOG_DATA = "
    if not raw.startswith(prefix):
        raise SystemExit(f"Unexpected header in {path}")
    body = raw[len(prefix) :].strip()
    if body.endswith(";"):
        body = body[:-1].strip()
    data = json.loads(body)
    if not isinstance(data, list) or not data:
        raise SystemExit(f"Expected non-empty JSON array in {path}")
    return data


def read_html_constants(path: Path) -> tuple[list[str], set[str]]:
    if not path.is_file():
        return list(DEFAULT_CAT_ORDER), set()
    html = path.read_text(encoding="utf-8")

    cat_order = list(DEFAULT_CAT_ORDER)
    m_order = re.search(r"const CAT_ORDER=(\[[^\n]+\]);", html)
    if m_order:
        cat_order = json.loads(m_order.group(1).replace("'", '"'))

    removed: set[str] = set()
    m_removed = re.search(r"const REMOVED_PRODUCT_IMAGE_NAMES = new Set\((\[.*?\])\);", html)
    if m_removed:
        removed = set(json.loads(m_removed.group(1)))

    return cat_order, removed


def is_removed_image(item: dict, removed: set[str]) -> bool:
    img = str(item.get("image") or "")
    if not img:
        return False
    base = img.split("/")[-1].split("?")[0].split("#")[0]
    return base in removed


def build_chunks() -> None:
    data = load_catalog_data(CATALOG_JS)
    cat_order, removed = read_html_constants(INDEX_HTML)

    filtered = [d for d in data if not is_removed_image(d, removed)]

    cat_slugs: dict[str, str] = {}
    for d in filtered:
        cname = d.get("category_name") or ""
        cslug = d.get("category_slug") or d.get("category") or ""
        if not cname or not cslug:
            raise SystemExit(f"Missing category metadata on item {d.get('id')}")
        if cname in cat_slugs and cat_slugs[cname] != cslug:
            raise SystemExit(
                f"Inconsistent slug for category {cname!r}: {cat_slugs[cname]!r} vs {cslug!r}"
            )
        cat_slugs[cname] = cslug

    all_cats = set(cat_slugs.keys())
    ordered_cats = [c for c in cat_order if c in all_cats] + sorted(all_cats - set(cat_order))
    cat_to_idx = {c: i for i, c in enumerate(ordered_cats)}

    brand_counts: collections.Counter[str] = collections.Counter(
        d.get("brand") or "" for d in filtered
    )
    brands = sorted(brand_counts.keys())
    brand_to_idx = {b: i for i, b in enumerate(brands)}

    by_slug: dict[str, list[dict]] = collections.defaultdict(list)
    index_items: list[list] = []

    for d in filtered:
        ih = 1 if d.get("type") == "inhouse" else 0
        sku = (d.get("model") or d.get("sku") or "") if ih else (d.get("sku") or d.get("model") or "")
        brand = d.get("brand") or ""
        price = "" if ih else (d.get("price") or "")
        cname = d["category_name"]
        cslug = cat_slugs[cname]

        index_items.append([
            d["id"],
            sku,
            d["name"],
            cat_to_idx[cname],
            brand_to_idx[brand],
            price,
        ])

        rec: dict = {
            "id": d["id"],
            "n": d["name"],
            "sku": sku,
        }
        if brand:
            rec["b"] = brand
        if price:
            rec["pr"] = price
        if ih:
            rec["ih"] = 1

        tu = d.get("tu") or ""
        u = d.get("u") or ""
        if (
            tu.startswith(THUMBS_PREFIX)
            and u.startswith(FULL_PREFIX)
            and tu[len(THUMBS_PREFIX) :] == u[len(FULL_PREFIX) :]
        ):
            rec["f"] = u[len(FULL_PREFIX) :]
        else:
            if tu:
                rec["tu"] = tu
            if u:
                rec["u"] = u
            if d.get("image"):
                rec["image"] = d["image"]

        imgs = d.get("imgs")
        if isinstance(imgs, list) and imgs:
            rec["imgs"] = [
                x[len(FULL_PREFIX) :] if isinstance(x, str) and x.startswith(FULL_PREFIX) else x
                for x in imgs
            ]

        by_slug[cslug].append(rec)

    CATS_DIR.mkdir(parents=True, exist_ok=True)
    # Remove any stale category files from prior runs.
    expected_files = {f"{cat_slugs[c]}.json" for c in ordered_cats}
    for existing in CATS_DIR.glob("*.json"):
        if existing.name not in expected_files:
            existing.unlink()

    chunk_raw_sizes: list[int] = []
    chunk_gz_sizes: list[int] = []
    for cname in ordered_cats:
        cslug = cat_slugs[cname]
        payload = {
            "slug": cslug,
            "name": cname,
            "items": by_slug[cslug],
        }
        raw_bytes = json.dumps(payload, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
        (CATS_DIR / f"{cslug}.json").write_bytes(raw_bytes)
        chunk_raw_sizes.append(len(raw_bytes))
        chunk_gz_sizes.append(len(gzip.compress(raw_bytes, compresslevel=6)))

    index_payload = {
        "v": 1,
        "total": len(filtered),
        "categories": [
            {"name": c, "slug": cat_slugs[c], "count": len(by_slug[cat_slugs[c]])}
            for c in ordered_cats
        ],
        "brands": brands,
        "brand_counts": {b: brand_counts[b] for b in brands if b},
        "items": index_items,
    }
    index_bytes = json.dumps(index_payload, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    (OUT_DIR / "index.json").write_bytes(index_bytes)
    index_gz = len(gzip.compress(index_bytes, compresslevel=6))

    chunk_raw_sizes.sort()
    chunk_gz_sizes.sort()
    mid = len(chunk_gz_sizes) // 2
    print(f"Built {len(ordered_cats)} category chunks for {len(filtered)} items.")
    print(f"catalog/index.json: {len(index_bytes)/1024:.1f} KiB raw, {index_gz/1024:.1f} KiB gzip")
    print(
        f"catalog/cats/*.json raw: min={chunk_raw_sizes[0]/1024:.1f} KiB, "
        f"median={chunk_raw_sizes[mid]/1024:.1f} KiB, max={chunk_raw_sizes[-1]/1024:.1f} KiB"
    )
    print(
        f"catalog/cats/*.json gzip: min={chunk_gz_sizes[0]/1024:.1f} KiB, "
        f"median={chunk_gz_sizes[mid]/1024:.1f} KiB, max={chunk_gz_sizes[-1]/1024:.1f} KiB"
    )


if __name__ == "__main__":
    build_chunks()
