#!/usr/bin/env python3
"""Lightweight regression check for index.html payload and externalized assets."""
import gzip
import re
import sys
from pathlib import Path

MAX_RAW_BYTES = 80_000
MAX_GZIP_BYTES = 25_000


def main() -> int:
    repo_root = Path(__file__).resolve().parent.parent
    index_path = repo_root / "index.html"
    raw = index_path.read_bytes()
    gz = gzip.compress(raw, compresslevel=6)
    text = raw.decode("utf-8")

    errors: list[str] = []

    if len(raw) > MAX_RAW_BYTES:
        errors.append(
            f"index.html raw size {len(raw):,} bytes exceeds {MAX_RAW_BYTES:,} byte budget"
        )
    if len(gz) > MAX_GZIP_BYTES:
        errors.append(
            f"index.html gzip-6 size {len(gz):,} bytes exceeds {MAX_GZIP_BYTES:,} byte budget"
        )
    if "data:image/png;base64" in text:
        errors.append("index.html contains a data:image/png;base64 URI")
    if re.search(r"\bconst\s+RAW\s*=", text):
        errors.append("index.html reintroduces inline `const RAW=` product data")

    style_blocks = re.findall(r"<style\b[^>]*>.*?</style>", text, flags=re.S | re.I)
    if style_blocks:
        errors.append(
            f"index.html contains {len(style_blocks)} inline <style> block(s); keep CSS in assets/css/"
        )

    inline_scripts = [
        m.group(0)
        for m in re.finditer(r"<script\b([^>]*)>(.*?)</script>", text, flags=re.S | re.I)
        if "src=" not in m.group(1) and "application/ld+json" not in m.group(1)
    ]
    if inline_scripts:
        errors.append(
            f"index.html contains {len(inline_scripts)} executable inline <script> block(s); keep JS in assets/js/"
        )

    if errors:
        print("FAILED index.html regression check:", file=sys.stderr)
        for err in errors:
            print(f"  - {err}", file=sys.stderr)
        return 1

    print(
        f"OK: index.html is {len(raw):,} bytes raw ({len(gz):,} bytes gzip-6), "
        "0 base64 PNG URIs, 0 inline RAW arrays, 0 inline <style> blocks, "
        "0 executable inline <script> blocks."
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
