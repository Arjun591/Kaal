import os, io, json, zipfile
from pathlib import Path
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=os.getenv("CHROME"), args=["--no-sandbox"])
    p = b.new_page(viewport={"width": 1440, "height": 960})
    p.set_default_timeout(8500)
    errs = []
    p.on(
        "pageerror", lambda e: (print("ERROR", str(e)[:150]), errs.append(str(e)[:100]))
    )
    p.on("console", lambda m: print(m.text[:130]) if m.type == "error" else None)
    p.on(
        "request",
        lambda r: (
            errs.append("External")
            if r.url.startswith("http")
            and not r.url.startswith("http://127.0.0.1:8765/")
            else None
        ),
    )
    p.goto("http://127.0.0.1:8765/")
    p.wait_for_selector("#modes21 button")

    def snap(k):
        p.wait_for_timeout(400)
        p.screenshot(path="/tmp/" + k + ".png")
        print(k, p.evaluate("document.documentElement.scrollWidth"), errs)

    def click(t):
        p.locator("#work").get_by_text(t, exact=True).first.click()

    def brand():
        p.click(".brand")

    snap("home21")
    p.locator("#menu21 button").first.hover()
    snap("menu21")
    p.mouse.move(70, 500)
    p.locator("#examples21 button").first.click()
    p.wait_for_selector(".result2", timeout=40000)
    snap("ask21")
    click("Judgment X-Ray")
    p.wait_for_selector(".split2 canvas")
    snap("case21")
    brand()
    p.locator("#modes21 button").last.click()
    p.set_input_files("#file21", "archive/raja.pdf")
    p.wait_for_selector(".outline21 button", timeout=22000)
    snap("upload21")
    p.fill(".upload21 aside input", "interim compensation")
    click("Find passages")
    p.wait_for_selector(".hit21")
    click("Show page")
    click("Select")
    snap("answer21")
    with p.expect_download() as dl:
        click("Export selected ZIP")
    with zipfile.ZipFile(dl.value.path()) as z:
        assert z.read("original.pdf") == Path("archive/raja.pdf").read_bytes()
        pages = json.loads(z.read("pages.json"))
        s = json.loads(z.read("manifest.json"))["spans"][0]
        assert pages[s["page"] - 1][s["start"] : s["end"]] == s["quote"]
    click("Related records")
    snap("related21")
    click("Clear document")
    p.wait_for_selector(".recordRow")
    brand()
    p.locator("#modes21").get_by_text("Legislation").click()
    snap("law21")
    p.fill("#query21 input", "IPC Section 302 on 15 March 2020")
    p.press("#query21 input", "Enter")
    p.wait_for_selector("#heading h1")
    assert p.input_value("#date") == "2020-03-15"
    brand()
    p.keyboard.press("Control+k")
    p.fill("#filter", "Help Centre")
    p.press("#filter", "Enter")
    p.wait_for_selector(".helpRow")
    brand()
    p.set_viewport_size({"width": 390, "height": 850})
    snap("phone21")
    p.click("#drawer")
    p.locator("#menu21 button").first.click()
    snap("mobilemenu21")
    p.locator("#mega").get_by_text("Judgment X-Ray", exact=True).click()
    p.wait_for_selector(".recordRow")
    snap("mobilecases21")
    assert not errs, errs
    print("PASS")
    b.close()
