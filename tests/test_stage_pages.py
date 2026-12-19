"""Unit tests for scripts/stage_pages.py."""

from __future__ import annotations

import io
import os
import tempfile
import unittest
from contextlib import redirect_stdout
from pathlib import Path
from unittest import mock

from scripts import stage_pages


def _create_minimal_site(
    root: Path,
    *,
    index_html: str | None = None,
    catalog_data: str = "",
    include_favicon: bool = True,
    include_unreferenced_maps: bool = False,
) -> None:
    """Populate a temporary repository layout with minimal required site files."""
    if index_html is None:
        index_html = (
            '<!DOCTYPE html><html><head>'
            '<link rel="icon" href="/favicon.png">'
            '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter">'
            '</head><body>'
            '<a href="#top">Top</a>'
            '<a href="mailto:info@example.com">Mail</a>'
            '<a href="tel:+919054935136">Call</a>'
            '<a href="javascript:void(0)">Noop</a>'
            '<img src="data:image/png;base64,AAAA">'
            '<img src="assets/img/logo.png?v=1">'
            '<script>const card = `<img src="${item.thumb}">`;</script>'
            '</body></html>'
        )

    (root / "index.html").write_text(index_html, encoding="utf-8")
    (root / "_headers").write_text("/*\n  X-Frame-Options: DENY\n", encoding="utf-8")
    (root / "catalog_data.js").write_text(catalog_data, encoding="utf-8")
    (root / "product_descriptions.js").write_text("window.DESC={};", encoding="utf-8")
    if include_favicon:
        (root / "favicon.png").write_bytes(b"\x89PNG\r\n\x1a\n")

    logo = root / "assets" / "img" / "logo.png"
    logo.parent.mkdir(parents=True, exist_ok=True)
    logo.write_bytes(b"logo")

    if include_unreferenced_maps:
        (root / "product_images.js").write_text(
            'const unused = "products/thumbs/only-in-map.webp";',
            encoding="utf-8",
        )
        (root / "product_images.json").write_text(
            '{"unused": "products/full/only-in-json.webp"}',
            encoding="utf-8",
        )
        for rel in ("products/thumbs/only-in-map.webp", "products/full/only-in-json.webp"):
            p = root / rel
            p.parent.mkdir(parents=True, exist_ok=True)
            p.write_bytes(b"webp")


class TestStagePages(unittest.TestCase):
    def test_stages_favicon_and_omits_unreferenced_image_maps(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            src = Path(tmp) / "src"
            out = Path(tmp) / "out"
            src.mkdir()

            catalog_img = src / "products" / "thumbs" / "item-1.webp"
            catalog_img.parent.mkdir(parents=True, exist_ok=True)
            catalog_img.write_bytes(b"webp")

            _create_minimal_site(
                src,
                catalog_data='window.CATALOG=[{thumb:"products/thumbs/item-1.webp"}];',
                include_favicon=True,
                include_unreferenced_maps=True,
            )

            buf = io.StringIO()
            with redirect_stdout(buf):
                copied, total = stage_pages.stage_pages(src, out)

            self.assertEqual(copied, 1)
            self.assertTrue((out / "favicon.png").is_file())
            self.assertTrue((out / "index.html").is_file())
            self.assertTrue((out / "_headers").is_file())
            self.assertTrue((out / "catalog_data.js").is_file())
            self.assertTrue((out / "product_descriptions.js").is_file())
            self.assertTrue((out / "assets" / "img" / "logo.png").is_file())
            self.assertTrue((out / "products" / "thumbs" / "item-1.webp").is_file())

            # Unreferenced image map files and paths only present in them must be omitted.
            self.assertFalse((out / "product_images.js").exists())
            self.assertFalse((out / "product_images.json").exists())
            self.assertFalse((out / "products" / "thumbs" / "only-in-map.webp").exists())
            self.assertFalse((out / "products" / "full" / "only-in-json.webp").exists())
            self.assertEqual(total, 7)

    def test_missing_favicon_fails(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            src = Path(tmp) / "src"
            out = Path(tmp) / "out"
            src.mkdir()
            _create_minimal_site(src, include_favicon=False)

            with self.assertRaises(SystemExit) as ctx:
                stage_pages.stage_pages(src, out)
            self.assertIn("favicon.png", str(ctx.exception))

    def test_missing_local_href_and_src_fail(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            src = Path(tmp) / "src"
            out = Path(tmp) / "out"
            src.mkdir()
            html = (
                '<!DOCTYPE html><html><head>'
                '<link rel="icon" href="/favicon.png">'
                '<link rel="stylesheet" href="/css/missing.css?v=2">'
                '</head><body>'
                '<img src="assets/img/does-not-exist.webp">'
                '</body></html>'
            )
            _create_minimal_site(src, index_html=html)

            with self.assertRaises(SystemExit) as ctx:
                stage_pages.stage_pages(src, out)
            message = str(ctx.exception)
            self.assertIn("css/missing.css", message)
            self.assertIn("assets/img/does-not-exist.webp", message)

    def test_warning_at_18000_files_local_and_github_actions(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            src = Path(tmp) / "src"
            out = Path(tmp) / "out"
            src.mkdir()
            _create_minimal_site(src)

            # Simulate 18,000 staged files by patching rglob to avoid creating 18k files on disk.
            fake_files = [mock.Mock(is_file=mock.Mock(return_value=True))] * 18_000
            with mock.patch.object(Path, "rglob", return_value=fake_files):
                with mock.patch.dict(os.environ, {"GITHUB_ACTIONS": "false"}, clear=False):
                    buf = io.StringIO()
                    with redirect_stdout(buf):
                        _, total = stage_pages.stage_pages(src, out)
                    self.assertEqual(total, 18_000)
                    output = buf.getvalue()
                    self.assertIn("WARNING:", output)
                    self.assertNotIn("::warning::", output)

                with mock.patch.dict(os.environ, {"GITHUB_ACTIONS": "true"}, clear=False):
                    buf = io.StringIO()
                    with redirect_stdout(buf):
                        _, total = stage_pages.stage_pages(src, out)
                    self.assertEqual(total, 18_000)
                    output = buf.getvalue()
                    self.assertIn("::warning::", output)
                    self.assertIn("18000/20000", output)

    def test_fails_at_20000_files(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            src = Path(tmp) / "src"
            out = Path(tmp) / "out"
            src.mkdir()
            _create_minimal_site(src)

            fake_files = [mock.Mock(is_file=mock.Mock(return_value=True))] * 20_000
            with mock.patch.object(Path, "rglob", return_value=fake_files):
                buf = io.StringIO()
                with redirect_stdout(buf):
                    with self.assertRaises(SystemExit) as ctx:
                        stage_pages.stage_pages(src, out)
                self.assertIn("20000", str(ctx.exception))

    def test_cli_output_dir_flag(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            src = Path(tmp) / "src"
            out = Path(tmp) / "custom-out"
            src.mkdir()
            _create_minimal_site(src)

            buf = io.StringIO()
            with redirect_stdout(buf):
                rc = stage_pages.main(["--source-dir", str(src), "--output-dir", str(out)])
            self.assertEqual(rc, 0)
            self.assertTrue((out / "favicon.png").is_file())


if __name__ == "__main__":
    unittest.main()
