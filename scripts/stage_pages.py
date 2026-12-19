#!/usr/bin/env python3
"""Stage and verify static assets for Cloudflare Pages deployment."""

from __future__ import annotations

import argparse
import os
import re
import shutil
import sys
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlsplit

REQUIRED_FILES = (
    "index.html",
    "_headers",
    "favicon.png",
    "catalog_data.js",
    "product_descriptions.js",
)
PRODUCT_REF_SOURCES = (
    "index.html",
    "catalog_data.js",
)
PRODUCT_IMAGE_PATTERN = re.compile(r"""products/(?:full|thumbs)/[^"'\r\n<>?\\|]+""")

WARNING_FILE_LIMIT = 18_000
MAX_FILE_LIMIT = 20_000


class _LocalRefParser(HTMLParser):
    """Collect href and src attribute values from HTML elements."""

    def __init__(self) -> None:
        super().__init__()
        self.refs: list[str] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        for name, value in attrs:
            if name in ("href", "src") and value is not None:
                self.refs.append(value)

    def handle_startendtag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        self.handle_starttag(tag, attrs)


def extract_local_refs(html_text: str) -> list[str]:
    """Return normalized local file paths referenced by href/src attributes in HTML."""
    parser = _LocalRefParser()
    parser.feed(html_text)
    parser.close()

    local_refs: list[str] = []
    for raw in parser.refs:
        value = raw.strip()
        if not value or value.startswith("#"):
            continue
        parsed = urlsplit(value)
        if parsed.scheme or parsed.netloc:
            continue
        path = unquote(parsed.path).lstrip("/")
        if not path or path == ".":
            path = "index.html"
        local_refs.append(path)
    return local_refs


def verify_local_refs(output_dir: Path) -> list[str]:
    """Verify every local href/src in staged index.html exists inside output_dir."""
    index_path = output_dir / "index.html"
    html_text = index_path.read_text(encoding="utf-8", errors="ignore")
    out_root = output_dir.resolve()

    missing: list[str] = []
    seen: set[str] = set()
    for rel in extract_local_refs(html_text):
        if rel in seen:
            continue
        seen.add(rel)
        candidate = (out_root / rel).resolve()
        if not candidate.is_relative_to(out_root) or not candidate.is_file():
            missing.append(rel)
    return missing


def stage_pages(
    source_dir: Path = Path("."),
    output_dir: Path = Path(".cloudflare-pages"),
    *,
    warning_limit: int = WARNING_FILE_LIMIT,
    max_limit: int = MAX_FILE_LIMIT,
) -> tuple[int, int]:
    """Stage site files into output_dir and validate links and file-count limits.

    Returns a tuple of (copied_product_images, total_staged_files).
    """
    src_root = Path(source_dir)
    out = Path(output_dir)

    if out.exists():
        shutil.rmtree(out)
    out.mkdir(parents=True, exist_ok=True)

    # Copy required root website files.
    for name in REQUIRED_FILES:
        src = src_root / name
        if not src.is_file():
            raise SystemExit(f"Missing required deploy file: {name}")
        shutil.copy2(src, out / name)

    cname = src_root / "CNAME"
    if cname.is_file():
        shutil.copy2(cname, out / "CNAME")

    assets_dir = src_root / "assets"
    if assets_dir.is_dir():
        shutil.copytree(assets_dir, out / "assets")

    # Collect only referenced product images (thumbs & full) so we stay below Cloudflare's 20,000-file limit.
    refs: set[str] = set()
    for name in PRODUCT_REF_SOURCES:
        text = (src_root / name).read_text(encoding="utf-8", errors="ignore")
        for match in PRODUCT_IMAGE_PATTERN.findall(text):
            refs.add(unquote(match).lstrip("./"))

    copied = 0
    for rel in sorted(refs):
        src = src_root / rel
        if src.is_file():
            dst = out / rel
            dst.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(src, dst)
            copied += 1

    # Verify all local href/src references in index.html exist in staged output.
    missing_refs = verify_local_refs(out)
    if missing_refs:
        missing_list = ", ".join(missing_refs)
        raise SystemExit(f"Missing local asset(s) referenced in index.html: {missing_list}")

    total_files = sum(1 for p in out.rglob("*") if p.is_file())
    print(f"Prepared {out}: {copied} product images, {total_files} total files")

    if total_files >= max_limit:
        raise SystemExit(f"Too many files for Cloudflare Pages ({total_files} >= {max_limit})")

    if total_files >= warning_limit:
        pct = (total_files / max_limit) * 100
        message = (
            f"Approaching Cloudflare Pages file limit: {total_files}/{max_limit} "
            f"staged files ({pct:.1f}%)"
        )
        if os.environ.get("GITHUB_ACTIONS") == "true":
            print(f"::warning::{message}")
        else:
            print(f"WARNING: {message}")

    return copied, total_files


def parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Stage and verify static files for Cloudflare Pages deployment."
    )
    parser.add_argument(
        "--source-dir",
        type=Path,
        default=Path("."),
        help="Repository root containing site files (default: .)",
    )
    parser.add_argument(
        "--output-dir",
        type=Path,
        default=Path(".cloudflare-pages"),
        help="Output staging directory (default: .cloudflare-pages)",
    )
    return parser.parse_args(argv)


def main(argv: list[str] | None = None) -> int:
    args = parse_args(argv)
    stage_pages(source_dir=args.source_dir, output_dir=args.output_dir)
    return 0


if __name__ == "__main__":
    sys.exit(main())
