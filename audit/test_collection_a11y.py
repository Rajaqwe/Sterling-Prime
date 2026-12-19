#!/usr/bin/env python3
"""Automated Playwright accessibility tests for the #collection 3D showcase."""

from __future__ import annotations

import functools
import http.server
import os
import re
import socketserver
import sys
import threading
from pathlib import Path
from playwright.sync_api import sync_playwright

REPO_ROOT = Path(__file__).resolve().parent.parent
AXE_CDN_URL = "https://cdnjs.cloudflare.com/ajax/libs/axe-core/4.10.2/axe.min.js"


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, format: str, *args: object) -> None:
        pass


class ReusableTCPServer(socketserver.TCPServer):
    allow_reuse_address = True


def start_static_server(root: Path) -> tuple[ReusableTCPServer, int]:
    handler = functools.partial(QuietHandler, directory=str(root))
    httpd = ReusableTCPServer(("127.0.0.1", 0), handler)
    port = httpd.server_address[1]
    thread = threading.Thread(target=httpd.serve_forever, daemon=True)
    thread.start()
    return httpd, port


def parse_rotate_y(transform_str: str) -> float:
    m = re.search(r"rotateY\((-?\d+(?:\.\d+)?)deg\)", transform_str or "")
    assert m, f"Expected rotateY(...) in transform, got: {transform_str!r}"
    return float(m.group(1))


def run_axe_on_collection(page) -> list[dict]:
    axe_path = os.environ.get("AXE_CORE_PATH")
    if axe_path and Path(axe_path).is_file():
        page.add_script_tag(path=axe_path)
    else:
        page.add_script_tag(url=AXE_CDN_URL)
    result = page.evaluate(
        """async () => {
            const res = await axe.run('#collection');
            const ctrlsRes = await axe.run('#collection .ring-ctrls', {
                runOnly: {
                    type: 'tag',
                    values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']
                }
            });
            const combined = [...res.violations, ...ctrlsRes.violations];
            return combined.map(v => ({
                id: v.id,
                impact: v.impact,
                help: v.help,
                nodes: v.nodes.map(n => n.html)
            }));
        }"""
    )
    return result


def main() -> int:
    capture_dir = Path(os.environ.get("SCREENSHOT_DIR", "/tmp"))
    httpd, port = start_static_server(REPO_ROOT)
    base_url = f"http://127.0.0.1:{port}/index.html"

    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(headless=True, args=["--no-sandbox"])

            # 1. Desktop checks (1280x900)
            ctx = browser.new_context(viewport={"width": 1280, "height": 900})
            page = ctx.new_page()
            page.goto(base_url, wait_until="domcontentloaded")
            page.wait_for_selector("#collection #rs button.rs-item", timeout=15000)
            page.locator("#collection").scroll_into_view_if_needed()
            page.wait_for_timeout(400)

            # Check 20 focusable native product buttons on desktop
            desktop_info = page.evaluate(
                """() => {
                    const btns = [...document.querySelectorAll('#collection #rs button.rs-item')];
                    const imgs = [...document.querySelectorAll('#collection #rs img')];
                    return {
                        buttonCount: btns.length,
                        allTypeButton: btns.every(b => b.type === 'button'),
                        allHaveAriaLabel: btns.every(b => (b.getAttribute('aria-label') || '').startsWith('View ')),
                        allImgsDecorative: imgs.length === btns.length && imgs.every(i => i.getAttribute('alt') === ''),
                        ctrlCount: document.querySelectorAll('#collection .ring-ctrls button').length,
                    };
                }"""
            )
            assert desktop_info["buttonCount"] == 20, f"Expected 20 desktop buttons, got {desktop_info}"
            assert desktop_info["allTypeButton"], "All .rs-item elements must be type='button'"
            assert desktop_info["allHaveAriaLabel"], "All .rs-item buttons must have 'View ...' aria-label"
            assert desktop_info["allImgsDecorative"], "All inner ring images must be decorative (alt='')"
            assert desktop_info["ctrlCount"] == 3, f"Expected 3 control buttons, got {desktop_info['ctrlCount']}"
            print("[PASS] Desktop: 20 native focusable product buttons + 3 showcase controls")

            # Check control button target sizes (>= 24x24 CSS px)
            ctrl_boxes = page.evaluate(
                """() => [...document.querySelectorAll('#collection .ring-ctrls button')].map(b => {
                    const r = b.getBoundingClientRect();
                    return { id: b.id, width: r.width, height: r.height };
                })"""
            )
            for box in ctrl_boxes:
                assert box["width"] >= 24 and box["height"] >= 24, f"Target too small: {box}"
            print(f"[PASS] Control target sizes >= 24x24: {ctrl_boxes}")

            # Pause toggle stops auto-glide
            pause_btn = page.locator("#ringPause")
            assert pause_btn.get_attribute("aria-pressed") == "false"
            pause_btn.click()
            assert pause_btn.get_attribute("aria-pressed") == "true"
            assert pause_btn.inner_text().strip() == "Play"
            page.wait_for_timeout(120)
            y_paused_1 = parse_rotate_y(page.locator("#rs").evaluate("el => el.style.transform"))
            page.wait_for_timeout(350)
            y_paused_2 = parse_rotate_y(page.locator("#rs").evaluate("el => el.style.transform"))
            assert abs(y_paused_2 - y_paused_1) < 0.05, f"Ring still moving while paused: {y_paused_1} -> {y_paused_2}"
            print("[PASS] Pause toggle stops auto-glide and updates aria-pressed/label")

            # Single-pointer Next and Previous rotation + polite live region
            page.locator("#ringNext").click()
            page.wait_for_timeout(120)
            y_after_next = parse_rotate_y(page.locator("#rs").evaluate("el => el.style.transform"))
            assert abs((y_after_next - y_paused_2) - (-18.0)) < 1.0 or abs(y_after_next - y_paused_2) >= 15.0, (
                f"Next button did not step rotation: {y_paused_2} -> {y_after_next}"
            )
            live_after_next = page.locator("#ringLive").inner_text().strip()
            assert live_after_next.startswith("Showing "), f"Expected live announcement, got {live_after_next!r}"

            page.locator("#ringPrev").click()
            page.wait_for_timeout(120)
            y_after_prev = parse_rotate_y(page.locator("#rs").evaluate("el => el.style.transform"))
            assert abs(y_after_prev - y_after_next) >= 15.0, (
                f"Previous button did not step rotation back: {y_after_next} -> {y_after_prev}"
            )
            print(f"[PASS] Previous/Next single-pointer controls rotate ring and announce ({live_after_next!r})")

            # Keyboard focus centers card, ArrowRight steps & moves focus, Enter opens #dlg
            first_btn = page.locator("#rs button.rs-item").nth(0)
            first_btn.focus()
            page.wait_for_timeout(120)
            # Trigger focus-visible via keyboard ArrowRight
            page.keyboard.press("ArrowRight")
            page.wait_for_timeout(150)
            focused_after_arrow = page.evaluate(
                """() => {
                    const el = document.activeElement;
                    return {
                        tag: el ? el.tagName : null,
                        idx: el ? el.dataset.i : null,
                        sku: el ? el.dataset.s : null,
                        label: el ? el.getAttribute('aria-label') : null,
                        transform: document.querySelector('#rs').style.transform
                    };
                }"""
            )
            assert focused_after_arrow["tag"] == "BUTTON" and focused_after_arrow["idx"] == "1", (
                f"Expected ArrowRight to focus item 1, got {focused_after_arrow}"
            )
            y_focused = parse_rotate_y(focused_after_arrow["transform"])
            assert abs(((y_focused + 18.0) % 360)) < 1.0 or abs(((y_focused + 18.0) % 360) - 360) < 1.0, (
                f"Expected focused card 1 to be centered at -18deg, got {y_focused}"
            )

            # Capture desktop screenshot with focused card + controls visible
            page.locator("#collection").screenshot(path=str(capture_dir / "collection_desktop.png"))
            print(f"[INFO] Saved desktop screenshot: {capture_dir / 'collection_desktop.png'}")

            # Keyboard Enter opens #dlg
            page.keyboard.press("Enter")
            page.wait_for_timeout(200)
            dlg_open = page.evaluate("() => document.querySelector('#dlg').open")
            assert dlg_open is True, "Expected Enter on focused .rs-item to open #dlg"
            page.keyboard.press("Escape")
            page.wait_for_timeout(150)
            print("[PASS] Keyboard ArrowRight centers & focuses card; Enter opens #dlg")

            # Resume play via Pause toggle
            pause_btn.click()
            assert pause_btn.get_attribute("aria-pressed") == "false"
            assert pause_btn.inner_text().strip() == "Pause"
            # Move focus out of #rs so auto-glide resumes
            page.locator("#ringNext").focus()
            y_resume_1 = parse_rotate_y(page.locator("#rs").evaluate("el => el.style.transform"))
            page.wait_for_timeout(500)
            y_resume_2 = parse_rotate_y(page.locator("#rs").evaluate("el => el.style.transform"))
            assert abs(y_resume_2 - y_resume_1) > 0.2, f"Expected auto-glide to resume: {y_resume_1} -> {y_resume_2}"
            print("[PASS] Play resumes auto-glide when focus leaves #rs")

            # Breakpoint resize preserves pause state and focus inside #rs
            pause_btn.click()  # pause again
            assert pause_btn.get_attribute("aria-pressed") == "true"
            page.locator("#rs button.rs-item").nth(2).focus()  # even index 2 exists in both desktop & mobile
            sku_before_resize = page.evaluate("() => document.activeElement.dataset.s")
            page.set_viewport_size({"width": 390, "height": 844})
            page.wait_for_timeout(300)
            mobile_after_resize = page.evaluate(
                """() => ({
                    buttonCount: document.querySelectorAll('#collection #rs button.rs-item').length,
                    pausePressed: document.querySelector('#ringPause').getAttribute('aria-pressed'),
                    activeSku: document.activeElement ? document.activeElement.dataset.s : null,
                    activeInRs: document.querySelector('#rs').contains(document.activeElement)
                })"""
            )
            assert mobile_after_resize["buttonCount"] == 10, f"Expected 10 mobile buttons, got {mobile_after_resize}"
            assert mobile_after_resize["pausePressed"] == "true", "Pause state not preserved across breakpoint"
            assert mobile_after_resize["activeInRs"] and mobile_after_resize["activeSku"] == sku_before_resize, (
                f"Focus not restored to SKU {sku_before_resize} across breakpoint: {mobile_after_resize}"
            )
            print("[PASS] Breakpoint resize: 10 mobile buttons, pause state & SKU focus preserved")

            # axe-core check on desktop
            page.set_viewport_size({"width": 1280, "height": 900})
            page.wait_for_timeout(250)
            violations_desktop = run_axe_on_collection(page)
            assert violations_desktop == [], f"Desktop axe-core violations in #collection: {violations_desktop}"
            print("[PASS] axe-core: 0 violations in #collection (desktop)")
            ctx.close()

            # 2. Mobile context check + screenshot + axe-core
            ctx_mob = browser.new_context(viewport={"width": 390, "height": 844})
            page_mob = ctx_mob.new_page()
            page_mob.goto(base_url, wait_until="domcontentloaded")
            page_mob.wait_for_selector("#collection #rs button.rs-item", timeout=15000)
            page_mob.locator("#collection").scroll_into_view_if_needed()
            page_mob.wait_for_timeout(350)
            mob_count = page_mob.locator("#collection #rs button.rs-item").count()
            assert mob_count == 10, f"Expected 10 mobile buttons on fresh load, got {mob_count}"
            page_mob.locator("#collection").screenshot(path=str(capture_dir / "collection_mobile.png"))
            print(f"[INFO] Saved mobile screenshot: {capture_dir / 'collection_mobile.png'}")
            violations_mob = run_axe_on_collection(page_mob)
            assert violations_mob == [], f"Mobile axe-core violations in #collection: {violations_mob}"
            print("[PASS] axe-core: 0 violations in #collection (mobile)")
            ctx_mob.close()

            # 3. prefers-reduced-motion: reduce check
            ctx_rm = browser.new_context(viewport={"width": 1280, "height": 900}, reduced_motion="reduce")
            page_rm = ctx_rm.new_page()
            page_rm.goto(base_url, wait_until="domcontentloaded")
            page_rm.wait_for_selector("#collection #rs button.rs-item", timeout=15000)
            page_rm.wait_for_timeout(200)
            rm_pause = page_rm.locator("#ringPause")
            assert rm_pause.get_attribute("aria-pressed") == "true", "Expected paused state under reduced motion"
            assert rm_pause.inner_text().strip() == "Play", "Expected Play label under reduced motion"
            y_rm_1 = parse_rotate_y(page_rm.locator("#rs").evaluate("el => el.style.transform"))
            page_rm.wait_for_timeout(350)
            y_rm_2 = parse_rotate_y(page_rm.locator("#rs").evaluate("el => el.style.transform"))
            assert abs(y_rm_2 - y_rm_1) < 0.05, f"Ring moved under reduced motion: {y_rm_1} -> {y_rm_2}"
            print("[PASS] prefers-reduced-motion: reduce starts paused with aria-pressed='true'")
            ctx_rm.close()

            browser.close()
    finally:
        httpd.shutdown()
        httpd.server_close()

    print("\nALL #collection ACCESSIBILITY TESTS PASSED.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
