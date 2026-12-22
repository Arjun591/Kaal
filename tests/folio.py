"""Run from Kaal with run.py active and Playwright installed."""

import os, json, sys
from pathlib import Path
from playwright.sync_api import sync_playwright

sys.path.insert(0, "training")


with sync_playwright() as pw:
    browser = pw.chromium.launch(
        executable_path=os.getenv("CHROME"), args=["--no-sandbox"]
    )
    p = browser.new_page(viewport=dict(width=1360, height=890))
    errors = []
    p.set_default_timeout(12000)
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.goto("http://127.0.0.1:8765/")
    p.wait_for_selector("#modes21 button")

    def quick(word):
        p.keyboard.press("Control+k")
        p.fill("#filter", word)

    def open_feature(word):
        quick(word)
        p.press("#filter", "Enter")

    quick("IPC 302")
    assert "IPC 302" not in p.inner_text(".quick25")
    p.fill("#filter", "")
    p.press("#filter", "ArrowDown")
    assert p.locator(".chosen").first.get_attribute("id") == "option25-1"
    p.press("#filter", "ArrowUp")
    p.screenshot(path="/tmp/quick25.png")
    p.fill("#filter", "xry")
    assert "Judgment X-Ray" in p.inner_text(".quick25 .chosen")
    p.press("#filter", "Enter")
    p.wait_for_selector(".recordRow")
    p.get_by_text("Open X-Ray →", exact=True).first.click()
    p.wait_for_selector(".split2 canvas")
    p.locator(".map25 button").nth(1).click()
    assert p.input_value('input[aria-label="Page"]') == "2"
    p.get_by_text("Focus reading", exact=True).click()
    assert not p.locator(".split2 aside").is_visible()
    p.get_by_text("Show panels", exact=True).click()
    p.screenshot(path="/tmp/map25.png")
    open_feature("Recent documents")
    p.get_by_text("Clear recent documents", exact=True).click()
    assert p.locator("#exp2,#model25").count()==0
    open_feature("Ask Kaal")
    p.get_by_text("Is interim compensation mandatory?", exact=True).first.click()
    p.wait_for_selector(".result2", timeout=45000)
    assert not p.locator(".explain2").count()
    p.locator(".source25 summary").first.click()
    p.locator(".source25 mark").first.wait_for()
    p.locator(".source25").first.scroll_into_view_if_needed()
    p.screenshot(path="/tmp/plain25.png")
    p.click("#night")
    p.set_viewport_size(dict(width=320, height=800))
    quick("xry")
    assert p.evaluate("document.documentElement.scrollWidth<=320")
    p.wait_for_timeout(450)
    p.screenshot(path="/tmp/tiny25.png")
    assert not errors, errors
    print("PASS")
    browser.close()
