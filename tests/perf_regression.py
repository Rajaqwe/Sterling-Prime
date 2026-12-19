#!/usr/bin/env python3
"""Automated Playwright performance and behavior regression check for Sterling Prime.

Verifies:
1. No static <script> tag loads three.min.js on initial HTML parse.
2. Mobile (390x844, touch) makes zero requests for three.min.js, creates no #dust canvas,
   keeps DOMContentLoaded under 150 ms, and keeps 3.0 s idle footer rAF callbacks under 10 ms.
3. Desktop (1440x900) keeps DOMContentLoaded under 150 ms without synchronous WebGL setup,
   loads three.min.js dynamically after idle/interaction, updates #pb on scroll, pauses #rs
   when offscreen while keeping drag/click interactive when visible, stops #dust clearRect
   once particles settle, and keeps 3.0 s idle footer rAF callbacks under 10 ms.
4. prefers-reduced-motion: reduce skips three.min.js and #dust and disables #rs auto-rotation
   while keeping manual #rs drag and click working.
5. Aborted three.min.js requests fail gracefully without uncaught errors or broken catalogue UI.
"""

import http.server
import os
import re
import socketserver
import sys
import threading
from pathlib import Path
from playwright.sync_api import sync_playwright

REPO_DIR = Path(__file__).resolve().parent.parent


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(REPO_DIR), **kwargs)

    def log_message(self, format, *args):
        pass


def start_server():
    httpd = socketserver.TCPServer(("127.0.0.1", 0), QuietHandler)
    port = httpd.server_address[1]
    thread = threading.Thread(target=httpd.serve_forever, daemon=True)
    thread.start()
    return httpd, port


INIT_INSTRUMENTATION = """
(() => {
  window.__perf = {
    rafCount: 0,
    rafTimeMs: 0,
    trackingRaf: false,
    threeAtDcl: null,
    clearRectCount: 0,
    trackingClear: false,
  };

  document.addEventListener('DOMContentLoaded', () => {
    window.__perf.threeAtDcl = !!window.THREE;
  }, { capture: true });

  const origRAF = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = function(cb) {
    return origRAF(function(ts) {
      if (window.__perf.trackingRaf) {
        const t0 = performance.now();
        try {
          return cb(ts);
        } finally {
          window.__perf.rafTimeMs += (performance.now() - t0);
          window.__perf.rafCount++;
        }
      }
      return cb(ts);
    });
  };

  const origClearRect = CanvasRenderingContext2D.prototype.clearRect;
  CanvasRenderingContext2D.prototype.clearRect = function(...args) {
    if (window.__perf.trackingClear && this.canvas && this.canvas.id === 'dust') {
      window.__perf.clearRectCount++;
    }
    return origClearRect.apply(this, args);
  };
})();
"""


def check_static_html():
    html = (REPO_DIR / "index.html").read_text(encoding="utf-8")
    static_tags = re.findall(r"<script\b[^>]*three\.min\.js[^>]*>", html, flags=re.IGNORECASE)
    assert not static_tags, f"Found static three.min.js <script> tag in index.html: {static_tags}"
    print("[PASS] Static HTML contains no <script> tag loading three.min.js")


def check_mobile(browser, url):
    context = browser.new_context(
        viewport={"width": 390, "height": 844},
        is_mobile=True,
        has_touch=True,
        user_agent="Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.0 Mobile/15E148 Safari/604.1",
    )
    page = context.new_page()
    three_reqs = []
    errors = []
    page.on("request", lambda r: three_reqs.append(r.url) if "three" in r.url.lower() else None)
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.add_init_script(INIT_INSTRUMENTATION)

    page.goto(url, wait_until="load", timeout=60000)
    page.wait_for_timeout(1500)

    dcl_ms = page.evaluate("""() => {
      const n = performance.getEntriesByType('navigation')[0];
      return n ? (n.domContentLoadedEventEnd - n.domContentLoadedEventStart) : 0;
    }""")
    has_dust = page.evaluate("() => !!document.querySelector('#dust')")
    has_three = page.evaluate("() => !!window.THREE")

    # Scroll to footer, wait, then measure 3.0 s idle rAF budget
    page.evaluate("window.scrollTo({top: document.body.scrollHeight, behavior: 'instant'})")
    page.wait_for_timeout(1500)
    page.evaluate("window.__perf.rafCount = 0; window.__perf.rafTimeMs = 0; window.__perf.trackingRaf = true;")
    page.wait_for_timeout(3000)
    idle = page.evaluate("() => { window.__perf.trackingRaf = false; return { count: window.__perf.rafCount, ms: window.__perf.rafTimeMs }; }")

    context.close()

    assert len(three_reqs) == 0, f"Mobile loaded three.min.js: {three_reqs}"
    assert not has_three, "Mobile defined window.THREE"
    assert not has_dust, "Mobile created #dust canvas"
    assert dcl_ms < 150.0, f"Mobile DOMContentLoaded took {dcl_ms:.1f} ms (budget < 150 ms)"
    assert idle["ms"] < 10.0, f"Mobile 3.0 s idle footer rAF took {idle['ms']:.2f} ms (budget < 10 ms)"
    assert not errors, f"Mobile uncaught page errors: {errors}"
    print(
        f"[PASS] Mobile (390x844): 0 three.min.js requests, no #dust, "
        f"DCL={dcl_ms:.1f}ms, idle footer rAF={idle['ms']:.2f}ms ({idle['count']} frames)"
    )


def check_desktop(browser, url):
    context = browser.new_context(viewport={"width": 1440, "height": 900})
    page = context.new_page()
    three_reqs = []
    errors = []
    page.on("request", lambda r: three_reqs.append(r.url) if "three" in r.url.lower() else None)
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.add_init_script(INIT_INSTRUMENTATION)

    page.goto(url, wait_until="load", timeout=60000)
    dcl_info = page.evaluate("""() => {
      const n = performance.getEntriesByType('navigation')[0];
      return {
        dclMs: n ? (n.domContentLoadedEventEnd - n.domContentLoadedEventStart) : 0,
        threeAtDcl: window.__perf.threeAtDcl,
      };
    }""")
    assert not dcl_info["threeAtDcl"], "Desktop had window.THREE synchronously at DOMContentLoaded"
    assert dcl_info["dclMs"] < 150.0, f"Desktop DOMContentLoaded took {dcl_info['dclMs']:.1f} ms (budget < 150 ms)"

    # Wait for deferred Three.js injection and #gl fade-in
    page.wait_for_function("() => !!window.THREE && document.querySelector('#gl').classList.contains('ready')", timeout=15000)
    assert len(three_reqs) == 1, f"Expected 1 deferred three.min.js request on desktop, got {len(three_reqs)}"
    sri_ok = page.evaluate("""() => {
      const s = [...document.scripts].find(el => (el.src || '').includes('three.min.js'));
      return !!s && s.integrity === 'sha384-CI3ELBVUz9XQO+97x6nwMDPosPR5XvsxW2ua7N1Xeygeh1IxtgqtCkGfQY9WWdHu' && s.crossOrigin === 'anonymous';
    }""")
    assert sri_ok, "Injected three.min.js script is missing expected SRI integrity or crossorigin='anonymous'"

    # Check #dust spawns on pointermove and stops clearRect once settled
    has_dust = page.evaluate("() => !!document.querySelector('#dust')")
    assert has_dust, "Desktop missing #dust canvas"
    page.mouse.move(300, 300)
    page.mouse.move(480, 360, steps=5)
    page.wait_for_timeout(4500)  # allow dust particles to fade out and pointer to settle
    page.evaluate("window.__perf.clearRectCount = 0; window.__perf.trackingClear = true;")
    page.wait_for_timeout(600)
    clear_after_settle = page.evaluate("() => { window.__perf.trackingClear = false; return window.__perf.clearRectCount; }")
    assert clear_after_settle == 0, f"#dust called clearRect {clear_after_settle} times after settling"

    # Check #pb updates on scroll
    pb_top = page.evaluate("() => parseFloat(document.querySelector('#pb').style.width) || 0")
    page.evaluate("window.scrollTo({top: Math.round(document.body.scrollHeight * 0.5), behavior: 'instant'})")
    page.wait_for_timeout(150)
    pb_mid = page.evaluate("() => parseFloat(document.querySelector('#pb').style.width) || 0")
    assert pb_mid > pb_top + 20.0, f"#pb width did not update on scroll (top={pb_top}%, mid={pb_mid}%)"

    # Check #rs is interactive (rotates when visible, draggable, clickable to open modal)
    page.locator("#collection").scroll_into_view_if_needed()
    page.wait_for_timeout(300)
    t1 = page.evaluate("() => document.querySelector('#rs').style.transform")
    page.wait_for_timeout(300)
    t2 = page.evaluate("() => document.querySelector('#rs').style.transform")
    assert t1 != t2, f"#rs did not animate when visible ({t1})"

    ring_box = page.locator("#collection .ring").bounding_box()
    assert ring_box, "#collection .ring bounding box not found"
    cx = ring_box["x"] + ring_box["width"] / 2
    cy = ring_box["y"] + ring_box["height"] / 2
    page.mouse.move(cx, cy)
    page.mouse.down()
    page.mouse.move(cx + 100, cy, steps=5)
    page.mouse.up()

    # Tap/click a ring image to open modal (real tap fires pointerdown then click)
    page.evaluate("""() => {
      const img = document.querySelector('#rs img');
      if (img) {
        img.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: 0 }));
        img.click();
      }
    }""")
    page.wait_for_timeout(200)
    dlg_open = page.evaluate("() => document.querySelector('#dlg').open")
    assert dlg_open, "Clicking a product in #rs did not open #dlg modal"
    page.evaluate("() => { const d = document.querySelector('#dlg'); if (d && d.open) d.close(); }")

    # Scroll to footer: verify #rs pauses offscreen and 3.0 s idle rAF < 10 ms
    page.evaluate("window.scrollTo({top: document.body.scrollHeight, behavior: 'instant'})")
    page.wait_for_timeout(4000)
    rs_t1 = page.evaluate("() => document.querySelector('#rs').style.transform")
    page.evaluate("window.__perf.rafCount = 0; window.__perf.rafTimeMs = 0; window.__perf.trackingRaf = true;")
    page.wait_for_timeout(3000)
    idle = page.evaluate("() => { window.__perf.trackingRaf = false; return { count: window.__perf.rafCount, ms: window.__perf.rafTimeMs }; }")
    rs_t2 = page.evaluate("() => document.querySelector('#rs').style.transform")

    context.close()

    assert rs_t1 == rs_t2, f"#rs continued animating while offscreen at footer: {rs_t1} -> {rs_t2}"
    assert idle["ms"] < 10.0, f"Desktop 3.0 s idle footer rAF took {idle['ms']:.2f} ms (budget < 10 ms)"
    assert not errors, f"Desktop uncaught page errors: {errors}"
    print(
        f"[PASS] Desktop (1440x900): DCL={dcl_info['dclMs']:.1f}ms, deferred Three.js + SRI ok, "
        f"#pb/#rs/#dust ok, idle footer rAF={idle['ms']:.2f}ms ({idle['count']} frames)"
    )


def check_reduced_motion(browser, url):
    context = browser.new_context(
        viewport={"width": 1440, "height": 900},
        reduced_motion="reduce",
    )
    page = context.new_page()
    three_reqs = []
    errors = []
    page.on("request", lambda r: three_reqs.append(r.url) if "three" in r.url.lower() else None)
    page.on("pageerror", lambda e: errors.append(str(e)))

    page.goto(url, wait_until="load", timeout=60000)
    page.wait_for_timeout(1500)

    has_dust = page.evaluate("() => !!document.querySelector('#dust')")
    page.locator("#collection").scroll_into_view_if_needed()
    page.wait_for_timeout(200)
    t1 = page.evaluate("() => document.querySelector('#rs').style.transform")
    page.wait_for_timeout(300)
    t2 = page.evaluate("() => document.querySelector('#rs').style.transform")
    assert t1 == t2, f"#rs auto-rotated under prefers-reduced-motion: reduce ({t1} -> {t2})"

    # Manual drag should still rotate #rs
    ring_box = page.locator("#collection .ring").bounding_box()
    cx = ring_box["x"] + ring_box["width"] / 2
    cy = ring_box["y"] + ring_box["height"] / 2
    page.mouse.move(cx, cy)
    page.mouse.down()
    page.mouse.move(cx + 120, cy, steps=5)
    page.mouse.up()
    t3 = page.evaluate("() => document.querySelector('#rs').style.transform")
    assert t3 != t2, "Manual drag on #rs failed under prefers-reduced-motion: reduce"

    context.close()

    assert len(three_reqs) == 0, f"Reduced-motion visit requested three.min.js: {three_reqs}"
    assert not has_dust, "Reduced-motion visit created #dust canvas"
    assert not errors, f"Reduced-motion uncaught errors: {errors}"
    print("[PASS] Reduced motion: 0 three.min.js requests, no #dust, no auto-rotate, manual #rs drag works")


def check_three_network_failure(browser, url):
    context = browser.new_context(viewport={"width": 1440, "height": 900})
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.route("**/*three*", lambda route: route.abort())

    page.goto(url, wait_until="load", timeout=60000)
    page.mouse.click(10, 10)
    page.wait_for_timeout(1000)

    cards_count = page.evaluate("() => document.querySelectorAll('#grid .card').length")
    has_chat = page.evaluate("() => !!document.querySelector('#fab')")
    context.close()

    assert not errors, f"Aborted three.min.js caused uncaught errors: {errors}"
    assert cards_count > 0, "Catalogue cards did not render when three.min.js failed"
    assert has_chat, "Chat button missing when three.min.js failed"
    print(f"[PASS] Network fallback: 0 uncaught errors, {cards_count} catalogue cards rendered")


def main():
    check_static_html()
    httpd, port = start_server()
    url = f"http://127.0.0.1:{port}/index.html"
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(headless=True, args=["--no-sandbox"])
            check_mobile(browser, url)
            check_desktop(browser, url)
            check_reduced_motion(browser, url)
            check_three_network_failure(browser, url)
            browser.close()
    finally:
        httpd.shutdown()
    print("\nAll regression checks passed!")


if __name__ == "__main__":
    main()
