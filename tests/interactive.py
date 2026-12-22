"""Exercise interaction paths on a live development server."""

from playwright.sync_api import sync_playwright
import os, tempfile
from pathlib import Path

with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=os.getenv("CHROME"), args=["--no-sandbox"])
    p = b.new_page(viewport={"width": 1420, "height": 950})
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.set_default_timeout(4000)
    p.goto("http://127.0.0.1:8765/")
    p.wait_for_selector("#collection button")

    def snap(name):
        p.wait_for_timeout(600)
        p.screenshot(path=str(Path(tempfile.gettempdir()) / (name + ".png")))

    p.click("#night")
    p.click("#shelves")
    p.wait_for_timeout(1950)
    snap("midnight")
    p.click("#night")
    assert not p.locator("#motion").count()
    p.emulate_media(reduced_motion="reduce")
    p.wait_for_selector("html.still",state="attached")
    assert p.locator("html.still").count()
    p.evaluate("document.getElementById('graph').click()")
    p.locator("#quick button").last.click()
    assert "Cited by" in p.inner_text("#relations")
    p.click("#connection .solid")
    assert p.is_visible("#trail")
    p.click("#backLink")
    p.fill("#through", "2000-01-01")
    assert "No connections" in p.inner_text("#linked")
    p.evaluate("document.getElementById('homeBtn').click()")
    p.click("#goReader")
    p.focus("#scrub")
    p.keyboard.press("Home")
    assert p.input_value("#date") == "2018-08-02"
    p.keyboard.press("ArrowRight")
    assert p.input_value("#date") == "2018-09-01"
    box = p.locator("#scrub").bounding_box()
    y = box["y"] + box["height"] / 2
    p.mouse.move(box["x"] + box["width"] - 9, y)
    p.mouse.down()
    for i in range(10, -1, -1):
        p.mouse.move(box["x"] + box["width"] * i / 10, y)
        assert p.input_value("#date") in ("2018-09-01", "2018-08-02")
    p.mouse.up()
    assert p.input_value("#date") == "2018-08-02"
    assert "Passed, but not yet" in p.inner_text(".notice")
    p.click("#nextStop")
    p.click("#size")
    assert p.get_attribute("html","data-scale")=="1"
    p.click("#focus")
    assert not p.is_visible("#margin")
    p.click("#focus")
    p.locator(".marker").first.click()
    p.wait_for_selector("canvas[width]")
    snap("inspect")
    p.keyboard.press("Escape")
    p.click("#play")
    p.wait_for_timeout(550)
    assert "Enacted" in p.inner_text("#text")
    p.wait_for_timeout(1700)
    assert "In force" in p.inner_text("#text")
    p.click("#jump")
    p.fill("#filter", "NI 142")
    assert "NI 142" not in p.locator(".quick25").inner_text()
    p.keyboard.press("Escape")
    p.click(".brand")
    p.locator("#modes21").get_by_text("Legislation").click()
    p.fill("#query21 input","NI 142")
    p.press("#query21 input","Enter")
    assert not p.is_visible("#scrub")
    p.click("#compare")
    assert p.locator("#diff ins").count() > 5
    snap("comparison")
    p.evaluate("document.getElementById('research').click()")
    assert "Sendhur" in p.inner_text("#results")
    p.evaluate("document.getElementById('homeBtn').click()")
    p.set_viewport_size({"width": 390, "height": 844})
    assert p.evaluate("document.documentElement.scrollWidth<=390")
    assert not errors, errors
    print("Interactive checks passed")
