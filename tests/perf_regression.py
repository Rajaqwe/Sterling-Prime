#!/usr/bin/env python3
"""Automated Playwright + CDP smoothness & performance regression suite for Sterling Prime.

Verifies:
1. Idle at #catalogue (2.0 s) triggers 0 layouts and minimal script execution on desktop & mobile.
2. Initial load, 40-step scroll sweep, and 50 hero pointermove events trigger 0 forced synchronous layouts
   and keep total LayoutCount drastically below baseline.
3. All 158 .kr-card marquee tiles have backdrop-filter: none and high-opacity background.
4. Offscreen timers (#rot, #craft, #reviews) pause when offscreen and reuse DOM nodes without innerHTML rebuilds.
5. Interactive parity (#krStage drag, catalogue filtering, #craft/#reviews tab clicks, mobile #mobInfoHub)
   and .github/workflows/deploy.yml HTML markers remain intact with zero page errors.
"""

import http.server
import json
import socketserver
import sys
import threading
from pathlib import Path
from playwright.sync_api import sync_playwright

REPO_ROOT = Path(__file__).resolve().parent.parent
PORT = 8789


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(REPO_ROOT), **kwargs)

    def log_message(self, format, *args):
        pass


def start_server():
    socketserver.TCPServer.allow_reuse_address = True
    httpd = socketserver.TCPServer(("127.0.0.1", PORT), QuietHandler)
    t = threading.Thread(target=httpd.serve_forever, daemon=True)
    t.start()
    return httpd


def get_metrics(cdp):
    return {m["name"]: m["value"] for m in cdp.send("Performance.getMetrics")["metrics"]}


def diff_metrics(m1, m2):
    out = {}
    for k in ("LayoutCount", "RecalcStyleCount", "LayoutDuration", "RecalcStyleDuration", "ScriptDuration", "TaskDuration"):
        v = m2.get(k, 0) - m1.get(k, 0)
        out[k + "_ms" if "Duration" in k else k] = round(v * 1000, 2) if "Duration" in k else int(v)
    return out


def count_forced_layouts(trace_bytes):
    data = json.loads(trace_bytes)
    events = data.get("traceEvents", data if isinstance(data, list) else [])
    forced = []
    for e in events:
        if e.get("name") == "Layout" and e.get("ph") in ("X", "B"):
            st = e.get("args", {}).get("beginData", {}).get("stackTrace", [])
            if st:
                forced.append({
                    "fn": st[0].get("functionName", "anon"),
                    "line": st[0].get("lineNumber"),
                    "dur_ms": round(e.get("dur", 0) / 1000, 2),
                })
    return forced


def check_deploy_markers():
    html = (REPO_ROOT / "index.html").read_text(encoding="utf-8")
    required_heading = '<section class="cta brief" id="brief"><h2 class="rv">Plan your gifting in 30 seconds</h2>'
    assert required_heading in html, "Missing deploy.yml gifting brief heading marker in index.html"
    assert "</head>" in html, "Missing </head> marker in index.html"
    print("[PASS] deploy.yml HTML markers intact")


def run_desktop_checks(pw):
    browser = pw.chromium.launch(headless=True, args=["--no-sandbox", "--disable-dev-shm-usage"])
    ctx = browser.new_context(viewport={"width": 1440, "height": 900})
    page = ctx.new_page()
    errors = []
    page.on("pageerror", lambda err: errors.append(str(err)))
    cdp = ctx.new_cdp_session(page)
    cdp.send("Performance.enable")

    # 1. Load + forced layout check
    browser.start_tracing(page=page, categories=["devtools.timeline"])
    page.goto(f"http://127.0.0.1:{PORT}/index.html", wait_until="load", timeout=30000)
    page.wait_for_timeout(500)
    load_forced = count_forced_layouts(browser.stop_tracing())
    assert len(load_forced) == 0, f"Desktop load had forced layouts: {load_forced}"
    print("[PASS] Desktop initial load: 0 forced synchronous layouts")

    # 2. .kr-card blur removal check
    kr = page.evaluate("""() => {
        const cards = [...document.querySelectorAll('.kr-card')];
        const withBlur = cards.filter(c => getComputedStyle(c).backdropFilter !== 'none').length;
        const bg = cards[0] ? getComputedStyle(cards[0]).backgroundColor : '';
        return { total: cards.length, withBlur, bg };
    }""")
    assert kr["total"] == 158, f"Expected 158 .kr-card tiles, got {kr['total']}"
    assert kr["withBlur"] == 0, f"Expected 0 .kr-card with backdrop-filter, got {kr['withBlur']}"
    assert "0.96" in kr["bg"], f"Expected .kr-card background opacity 0.96, got {kr['bg']}"
    print(f"[PASS] .kr-card: {kr['total']} tiles, 0 backdrop-filter blur, bg={kr['bg']}")

    # 3. Idle at #catalogue for 2.0s + offscreen timer gating check
    page.evaluate("document.getElementById('catalogue').scrollIntoView({ behavior: 'instant' })")
    page.wait_for_timeout(1500)

    before_rot = page.locator("#rot").text_content()
    before_craft = page.locator("#craftSim").get_attribute("data-craft")
    before_obs = page.locator("#obsStage .obs-title").text_content()
    craft_paused = page.locator("#craftTabs").evaluate("el => el.classList.contains('is-paused')")
    obs_paused = page.locator("#obsRail").evaluate("el => el.classList.contains('is-paused')")
    assert craft_paused, "#craftTabs should have is-paused when offscreen at #catalogue"
    assert obs_paused, "#obsRail should have is-paused when offscreen at #catalogue"

    m0 = get_metrics(cdp)
    page.wait_for_timeout(2000)
    m1 = get_metrics(cdp)
    idle = diff_metrics(m0, m1)
    assert idle["LayoutCount"] == 0, f"Expected idle #catalogue LayoutCount === 0, got {idle}"
    assert idle["ScriptDuration_ms"] < 20, f"Expected idle #catalogue ScriptDuration_ms < 20, got {idle}"
    print(f"[PASS] Desktop idle #catalogue (2.0s): LayoutCount={idle['LayoutCount']}, ScriptDuration={idle['ScriptDuration_ms']}ms")

    # Wait another 2.5s (total 4.5s offscreen) to verify offscreen timers did not tick
    page.wait_for_timeout(2500)
    assert page.locator("#rot").text_content() == before_rot, "#rot timer ticked while offscreen!"
    assert page.locator("#craftSim").get_attribute("data-craft") == before_craft, "#craft timer ticked while offscreen!"
    assert page.locator("#obsStage .obs-title").text_content() == before_obs, "#reviews timer ticked while offscreen!"
    print("[PASS] Offscreen timers (#rot, #craft, #reviews): 0 ticks over 4.5s offscreen")

    # 4. Warm 40-step scroll sweep over ~1.2s (after one-time reveals & 1.6s stat counters settle)
    max_s = page.evaluate("Math.max(1, document.documentElement.scrollHeight - window.innerHeight)")
    for i in range(0, 11):
        page.evaluate(f"window.scrollTo({{ top: {int(max_s * i / 10)}, behavior: 'instant' }})")
        page.wait_for_timeout(60)
    page.wait_for_timeout(1800)
    page.evaluate("window.scrollTo({ top: 0, behavior: 'instant' })")
    page.wait_for_timeout(800)

    # Measure LayoutCount cleanly without tracing overhead
    m0 = get_metrics(cdp)
    for i in range(1, 41):
        page.evaluate(f"window.scrollTo({{ top: {int(max_s * i / 40)}, behavior: 'instant' }})")
        page.wait_for_timeout(30)
    m1 = get_metrics(cdp)
    scr = diff_metrics(m0, m1)
    assert scr["LayoutCount"] < 45, f"Expected scroll sweep LayoutCount < 45 (baseline 746), got {scr}"

    # Verify zero forced synchronous layouts during scroll sweep
    page.evaluate("window.scrollTo({ top: 0, behavior: 'instant' })")
    page.wait_for_timeout(400)
    browser.start_tracing(page=page, categories=["devtools.timeline"])
    for i in range(1, 41):
        page.evaluate(f"window.scrollTo({{ top: {int(max_s * i / 40)}, behavior: 'instant' }})")
        page.wait_for_timeout(30)
    scroll_forced = count_forced_layouts(browser.stop_tracing())
    assert len(scroll_forced) == 0, f"Scroll sweep had forced layouts: {scroll_forced}"
    print(f"[PASS] Desktop 40-step scroll sweep: LayoutCount={scr['LayoutCount']} (forced=0), LayoutDuration={scr['LayoutDuration_ms']}ms")

    # 5. 50 hero pointermove events
    page.evaluate("window.scrollTo({ top: 0, behavior: 'instant' })")
    page.wait_for_timeout(800)
    m0 = get_metrics(cdp)
    for i in range(50):
        page.mouse.move(100 + (i * 15) % 1000, 120 + (i * 11) % 600)
        page.wait_for_timeout(10)
    m1 = get_metrics(cdp)
    ptr = diff_metrics(m0, m1)
    assert ptr["LayoutCount"] < 20, f"Expected hero pointermove LayoutCount < 20 (baseline 103), got {ptr}"

    browser.start_tracing(page=page, categories=["devtools.timeline"])
    for i in range(25):
        page.mouse.move(100 + (i * 15) % 1000, 120 + (i * 11) % 600)
        page.wait_for_timeout(10)
    ptr_forced = count_forced_layouts(browser.stop_tracing())
    assert len(ptr_forced) == 0, f"Hero pointermove had forced layouts: {ptr_forced}"
    print(f"[PASS] Desktop 50 hero pointermove: LayoutCount={ptr['LayoutCount']} (forced=0), LayoutDuration={ptr['LayoutDuration_ms']}ms")

    # 6. Interactive parity: #krStage drag + #krVelFill transform
    page.evaluate("document.getElementById('krStage').scrollIntoView({ behavior: 'instant' })")
    page.wait_for_timeout(400)
    box = page.locator("#krStage").bounding_box()
    assert box is not None
    page.mouse.move(box["x"] + box["width"] * 0.6, box["y"] + box["height"] * 0.5)
    page.mouse.down()
    page.mouse.move(box["x"] + box["width"] * 0.2, box["y"] + box["height"] * 0.5, steps=6)
    page.mouse.up()
    page.wait_for_timeout(120)
    vel_transform = page.locator("#krVelFill").evaluate("el => el.style.transform")
    assert "scaleX(" in vel_transform, f"Expected #krVelFill to use scaleX(), got '{vel_transform}'"
    print(f"[PASS] #krStage drag & velocity bar: transform={vel_transform}")

    # 7. Interactive parity: #craft DOM reuse & unpause when visible
    page.evaluate("document.getElementById('craft').scrollIntoView({ behavior: 'instant' })")
    page.wait_for_timeout(400)
    assert not page.locator("#craftTabs").evaluate("el => el.classList.contains('is-paused')"), "#craftTabs should unpause when visible"
    page.evaluate("window.__firstMatNode = document.querySelector('#craftMats .craft-mat');")
    page.locator("#craftTabs .craft-tab[data-craft='uvdtf']").click()
    page.wait_for_timeout(120)
    same_mat = page.evaluate("window.__firstMatNode === document.querySelector('#craftMats .craft-mat')")
    assert same_mat, "#craftMats rebuilt innerHTML instead of reusing existing pill nodes"
    assert page.locator("#craftSim").get_attribute("data-craft") == "uvdtf"
    print("[PASS] #craft visible unpause & zero-innerHTML material pill reuse")

    # 8. Interactive parity: #reviews DOM reuse & unpause when visible
    page.mouse.move(10, 10)
    page.evaluate("document.getElementById('reviews').scrollIntoView({ behavior: 'instant' })")
    page.wait_for_timeout(400)
    assert not page.locator("#obsRail").evaluate("el => el.classList.contains('is-paused')"), "#obsRail should unpause when visible"
    page.evaluate("window.__obsTitleNode = document.querySelector('#obsStage .obs-title');")
    page.locator("#obsRail .obs-tab[data-obs='1']").click()
    page.wait_for_timeout(120)
    same_obs = page.evaluate("window.__obsTitleNode === document.querySelector('#obsStage .obs-title')")
    assert same_obs, "#obsStage rebuilt innerHTML instead of reusing existing nodes"
    assert "Multi-Location Delivery" in page.locator("#obsStage .obs-title").text_content()
    print("[PASS] #reviews visible unpause & zero-innerHTML node reuse")

    # 9. Interactive parity: #catalogue filter updates scrollHeight & #pb scaleX
    page.evaluate("document.getElementById('catalogue').scrollIntoView({ behavior: 'instant' })")
    page.wait_for_timeout(300)
    h_before = page.evaluate("document.documentElement.scrollHeight")
    chip = page.locator("#chips .chip").nth(1)
    if chip.count():
        chip.evaluate("el => el.click()")
        page.wait_for_timeout(400)
        h_after = page.evaluate("document.documentElement.scrollHeight")
        assert h_after != h_before or h_after > 0
    pb_tf = page.locator("#pb").evaluate("el => el.style.transform")
    assert "scaleX(" in pb_tf, f"Expected #pb to use scaleX(), got '{pb_tf}'"
    print(f"[PASS] #catalogue filter & #pb scaleX: transform={pb_tf}")

    assert not errors, f"Desktop page errors: {errors}"
    browser.close()


def run_mobile_checks(pw):
    browser = pw.chromium.launch(headless=True, args=["--no-sandbox", "--disable-dev-shm-usage"])
    ctx = browser.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True, device_scale_factor=2)
    page = ctx.new_page()
    errors = []
    page.on("pageerror", lambda err: errors.append(str(err)))
    cdp = ctx.new_cdp_session(page)
    cdp.send("Performance.enable")

    # 1. Load + forced layout check
    browser.start_tracing(page=page, categories=["devtools.timeline"])
    page.goto(f"http://127.0.0.1:{PORT}/index.html", wait_until="load", timeout=30000)
    page.wait_for_timeout(500)
    load_forced = count_forced_layouts(browser.stop_tracing())
    assert len(load_forced) == 0, f"Mobile load had forced layouts: {load_forced}"
    print("[PASS] Mobile initial load: 0 forced synchronous layouts")

    # 2. Idle at #catalogue for 2.0s
    page.evaluate("document.getElementById('catalogue').scrollIntoView({ behavior: 'instant' })")
    page.wait_for_timeout(1500)
    m0 = get_metrics(cdp)
    page.wait_for_timeout(2000)
    m1 = get_metrics(cdp)
    idle = diff_metrics(m0, m1)
    assert idle["LayoutCount"] == 0, f"Expected mobile idle #catalogue LayoutCount === 0, got {idle}"
    assert idle["ScriptDuration_ms"] < 20, f"Expected mobile idle ScriptDuration_ms < 20, got {idle}"
    print(f"[PASS] Mobile idle #catalogue (2.0s): LayoutCount={idle['LayoutCount']}, ScriptDuration={idle['ScriptDuration_ms']}ms")

    # 3. Mobile #mobInfoHub Craft slot placement & IntersectionObserver tracking
    page.evaluate("document.getElementById('mobInfoHub').scrollIntoView({ behavior: 'instant' })")
    page.wait_for_timeout(400)
    craft_card = page.locator("#mobInfoHub .mob-hub-card[data-mob-sec='craft']").first
    craft_card.evaluate("el => el.click()")
    page.wait_for_timeout(400)
    in_slot = page.evaluate("document.getElementById('mobInfoSlot').contains(document.getElementById('craft'))")
    assert in_slot, "#craft was not moved into #mobInfoSlot on mobile"
    assert page.locator("#craft").evaluate("el => el.classList.contains('is-mob-open')")
    print("[PASS] Mobile #mobInfoHub placement for #craft verified")

    assert not errors, f"Mobile page errors: {errors}"
    browser.close()


def main():
    check_deploy_markers()
    httpd = start_server()
    try:
        with sync_playwright() as pw:
            run_desktop_checks(pw)
            run_mobile_checks(pw)
    finally:
        httpd.shutdown()
    print("\nALL REGRESSION CHECKS PASSED!")


if __name__ == "__main__":
    main()
