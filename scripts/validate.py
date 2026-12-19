#!/usr/bin/env python3
"""Lightweight static validation and Cloudflare Pages staging dry-run for Sterling Prime.

Uses only preinstalled Python 3 standard library and Node.js (`node --check`).
Exits 0 on success and 1 on the first failed check.
"""

from __future__ import annotations

import argparse
import json
import re
import subprocess
import sys
from pathlib import Path
from urllib.parse import unquote

REQUIRED_BRIEF_HEADING = (
    '<section class="cta brief" id="brief">'
    '<h2 class="rv">Plan your gifting in 30 seconds</h2>'
)

JS_FILES_TO_CHECK = (
    "catalog_data.js",
    "product_descriptions.js",
    "product_images.js",
    "assets/chat/butterfly-dots.js",
)

REQUIRED_DEPLOY_FILES = (
    "index.html",
    "_headers",
    "catalog_data.js",
    "product_descriptions.js",
    "product_images.js",
    "product_images.json",
)

STAGING_REF_SOURCES = (
    "index.html",
    "catalog_data.js",
    "product_images.js",
    "product_images.json",
)

STAGING_IMAGE_RE = re.compile(r"""products/(?:full|thumbs)/[^"'\r\n<>?\\|]+""")
CLOUDFLARE_PAGES_MAX_FILES = 20000


class ValidationError(RuntimeError):
    """Raised when a validation check fails."""


def fail(message: str) -> None:
    raise ValidationError(message)


def resolve_product_path(root: Path, raw_path: str) -> Path:
    decoded = unquote(raw_path).lstrip("./")
    return root / decoded


def check_index_html(root: Path) -> None:
    index_path = root / "index.html"
    if not index_path.is_file():
        fail("index.html is missing.")

    html = index_path.read_text(encoding="utf-8")
    if not html.strip():
        fail("index.html is empty.")

    if "</head>" not in html:
        fail("index.html is missing required closing </head> tag.")

    if "</html>" not in html:
        fail("index.html is missing required closing </html> tag.")

    if REQUIRED_BRIEF_HEADING not in html:
        fail(
            "index.html is missing the required gifting brief heading marker "
            "expected by .github/workflows/deploy.yml."
        )

    print(f"[PASS] index.html: non-empty ({len(html):,} chars), closing tags and deploy markers present.")


def check_javascript_syntax(root: Path) -> None:
    for rel_path in JS_FILES_TO_CHECK:
        file_path = root / rel_path
        if not file_path.is_file():
            fail(f"Required JavaScript file is missing: {rel_path}")

        try:
            result = subprocess.run(
                ["node", "--check", str(file_path)],
                capture_output=True,
                text=True,
                check=False,
            )
        except FileNotFoundError:
            fail("Node.js (`node`) is required for JavaScript syntax checks but was not found in PATH.")

        if result.returncode != 0:
            details = (result.stderr or result.stdout).strip()
            fail(f"JavaScript syntax check failed for {rel_path}:\n{details}")

    print(f"[PASS] JavaScript syntax: node --check succeeded for {len(JS_FILES_TO_CHECK)} files.")


def parse_product_images_json(root: Path) -> dict[str, dict]:
    json_path = root / "product_images.json"
    if not json_path.is_file():
        fail("product_images.json is missing.")

    try:
        data = json.loads(json_path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as exc:
        fail(f"product_images.json contains invalid JSON: {exc}")

    if not isinstance(data, dict) or not data:
        fail("product_images.json must be a non-empty JSON object.")

    print(f"[PASS] product_images.json: valid JSON object with {len(data):,} entries.")
    return data


def parse_js_assignment_json(file_path: Path, global_name: str):
    text = file_path.read_text(encoding="utf-8")
    pattern = re.compile(
        rf"^\s*window\.{re.escape(global_name)}\s*=\s*(.+?)\s*;?\s*$",
        re.DOTALL,
    )
    match = pattern.match(text)
    if not match:
        fail(f"{file_path.name} does not match expected `window.{global_name} = ...` assignment.")
    try:
        return json.loads(match.group(1))
    except json.JSONDecodeError as exc:
        fail(f"{file_path.name} payload is not valid JSON: {exc}")


def check_catalogue_integrity(root: Path, product_images: dict[str, dict]) -> None:
    catalog_path = root / "catalog_data.js"
    catalog = parse_js_assignment_json(catalog_path, "CATALOG_DATA")

    if not isinstance(catalog, list) or len(catalog) == 0:
        fail("catalog_data.js must contain a non-empty product array.")

    seen_ids: set[str] = set()
    duplicate_ids: list[str] = []
    missing_thumbs: list[str] = []
    missing_full: list[str] = []

    for idx, item in enumerate(catalog):
        if not isinstance(item, dict):
            fail(f"catalog_data.js entry at index {idx} is not an object.")

        pid = item.get("id")
        if not isinstance(pid, str) or not pid.strip():
            fail(f"catalog_data.js entry at index {idx} is missing a valid string `id`.")

        if pid in seen_ids:
            duplicate_ids.append(pid)
        else:
            seen_ids.add(pid)

        tu = item.get("tu")
        u = item.get("u")
        if not isinstance(tu, str) or not tu.startswith("products/thumbs/"):
            missing_thumbs.append(f"{pid}: invalid thumbnail path {tu!r}")
        elif not resolve_product_path(root, tu).is_file():
            missing_thumbs.append(f"{pid}: {unquote(tu).lstrip('./')}")

        if not isinstance(u, str) or not u.startswith("products/full/"):
            missing_full.append(f"{pid}: invalid full-size path {u!r}")
        elif not resolve_product_path(root, u).is_file():
            missing_full.append(f"{pid}: {unquote(u).lstrip('./')}")

    if duplicate_ids:
        sample = ", ".join(duplicate_ids[:10])
        fail(f"Found {len(duplicate_ids)} duplicate Product ID(s) in catalog_data.js: {sample}")

    if missing_thumbs:
        sample = "; ".join(missing_thumbs[:10])
        fail(f"Missing {len(missing_thumbs)} thumbnail file(s) referenced in catalog_data.js: {sample}")

    if missing_full:
        sample = "; ".join(missing_full[:10])
        fail(f"Missing {len(missing_full)} full-size image file(s) referenced in catalog_data.js: {sample}")

    # Verify product_images.json matches catalog IDs and all image paths exist on disk.
    image_map_ids = set(product_images.keys())
    if seen_ids != image_map_ids:
        only_in_catalog = sorted(seen_ids - image_map_ids)
        only_in_map = sorted(image_map_ids - seen_ids)
        fail(
            "catalog_data.js and product_images.json Product IDs do not match "
            f"(only in catalog: {len(only_in_catalog)} {only_in_catalog[:5]}, "
            f"only in product_images.json: {len(only_in_map)} {only_in_map[:5]})."
        )

    map_missing_images: list[str] = []
    for pid, entry in product_images.items():
        if not isinstance(entry, dict):
            fail(f"product_images.json entry for {pid!r} is not an object.")
        for key, prefix in (("thumbnail", "products/thumbs/"), ("original", "products/full/")):
            rel = entry.get(key)
            if not isinstance(rel, str) or not rel.startswith(prefix):
                map_missing_images.append(f"{pid}.{key}: invalid path {rel!r}")
            elif not resolve_product_path(root, rel).is_file():
                map_missing_images.append(f"{pid}.{key}: {unquote(rel).lstrip('./')}")

    if map_missing_images:
        sample = "; ".join(map_missing_images[:10])
        fail(f"Missing {len(map_missing_images)} image file(s) referenced in product_images.json: {sample}")

    # Verify product_images.js matches product_images.json.
    product_images_js = parse_js_assignment_json(root / "product_images.js", "PRODUCT_IMAGES_BY_ID")
    if not isinstance(product_images_js, dict) or set(product_images_js.keys()) != image_map_ids:
        fail("product_images.js keys do not match product_images.json.")

    print(
        f"[PASS] Catalogue integrity: {len(catalog):,} products, 0 duplicate IDs, "
        "all thumbnail/full images present on disk, image maps in sync."
    )


def check_staging_dry_run(root: Path) -> None:
    staged_paths: set[str] = set()

    for name in REQUIRED_DEPLOY_FILES:
        src = root / name
        if not src.is_file():
            fail(f"Missing required deploy file: {name}")
        staged_paths.add(name)

    if (root / "CNAME").is_file():
        staged_paths.add("CNAME")

    assets_dir = root / "assets"
    if assets_dir.is_dir():
        for asset_file in assets_dir.rglob("*"):
            if asset_file.is_file():
                staged_paths.add(asset_file.relative_to(root).as_posix())

    refs: set[str] = set()
    for name in STAGING_REF_SOURCES:
        text = (root / name).read_text(encoding="utf-8", errors="ignore")
        for match in STAGING_IMAGE_RE.findall(text):
            refs.add(unquote(match).lstrip("./"))

    missing_refs: list[str] = []
    for rel in sorted(refs):
        src = root / rel
        if not src.is_file():
            missing_refs.append(rel)
        else:
            staged_paths.add(rel)

    if missing_refs:
        sample = "; ".join(missing_refs[:10])
        fail(
            f"Staging dry-run found {len(missing_refs)} missing referenced product image(s): {sample}"
        )

    total_files = len(staged_paths)
    if total_files >= CLOUDFLARE_PAGES_MAX_FILES:
        fail(
            f"Too many files for Cloudflare Pages ({total_files:,} >= {CLOUDFLARE_PAGES_MAX_FILES:,})."
        )

    print(
        f"[PASS] Staging dry-run (.cloudflare-pages): {len(refs):,} product images, "
        f"{total_files:,} total staged files (< {CLOUDFLARE_PAGES_MAX_FILES:,} limit)."
    )


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="Validate Sterling Prime static site assets, catalogue integrity, and Cloudflare Pages staging limits."
    )
    parser.add_argument(
        "--root",
        type=Path,
        default=Path(__file__).resolve().parent.parent,
        help="Repository root directory to validate (defaults to the parent of scripts/).",
    )
    args = parser.parse_args(argv)
    root = args.root.resolve()

    try:
        check_index_html(root)
        check_javascript_syntax(root)
        product_images = parse_product_images_json(root)
        check_catalogue_integrity(root, product_images)
        check_staging_dry_run(root)
    except ValidationError as exc:
        print(f"[FAIL] {exc}", file=sys.stderr)
        return 1

    print("[PASS] All validation checks succeeded.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
