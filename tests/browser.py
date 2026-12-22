import os
from playwright.sync_api import sync_playwright
import tempfile, zipfile, json

with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=os.getenv("CHROME"), args=["--no-sandbox"])
    p = b.new_page(viewport={"width": 1360, "height": 840})
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.set_default_timeout(3500)
    p.goto("http://127.0.0.1:8765/")
    p.wait_for_selector("#pick option", state="attached")
    p.evaluate("document.fonts.ready")
    p.wait_for_timeout(2350)
    p.screenshot(path=str(tempfile.gettempdir() + "/kaal-home.png"))
    p.locator("#modes21").get_by_text("Legislation").click()
    p.click("#open button")
    p.wait_for_timeout(650)
    p.wait_for_selector(".law")
    p.screenshot(path=str(tempfile.gettempdir() + "/kaal-preview.png"))
    p.click("#compare")
    assert p.locator("#text ins").count() == 2
    p.evaluate("document.getElementById('research').click()")
    p.select_option("#method", "keyword")
    p.fill("#question", "mandatory")
    p.click("#query button.solid")
    assert "RAKESH" in p.inner_text("#results") and "G.J." not in p.inner_text(
        "#results"
    )
    with p.expect_download() as dl:
        p.click("#pack")
    with zipfile.ZipFile(dl.value.path()) as z:
        assert z.testzip() == None
        print(
            "pack",
            len(z.namelist()),
            len(json.loads(z.read("manifest.json"))["records"]),
        )
    p.evaluate("document.getElementById('lint').click()")
    p.locator("#marked button").first.click()
    assert p.locator(".finding:focus").count()==1
    p.click("#erase")
    assert not p.inner_text("#marked")
    p.click("#sample")
    p.fill("#date", "2024-07-01")
    p.click("#scan")
    assert "Repealed" in p.inner_text("#flags")
    p.fill("#clause", "<img onerror=alert(1)> section 143A of NI Act")
    p.click("#scan")
    assert p.locator("#flags img").count() == 0
    p.keyboard.press("Control+k")
    p.fill("#filter", "BNS 106")
    assert "BNS 106" not in p.locator(".quick25").inner_text()
    p.keyboard.press("Escape")
    p.click(".brand")
    p.locator("#modes21").get_by_text("Legislation").click()
    p.fill("#query21 input","BNS 106")
    p.press("#query21 input","Enter")
    assert "Partly" in p.inner_text("#text")
    p.click("#save")
    p.wait_for_selector("#saved button")
    p.set_viewport_size({"width": 390, "height": 800})
    assert p.evaluate("document.body.scrollWidth <= 390")
    print("errors", errors)
    assert not errors
    b.close()
