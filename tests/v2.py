from playwright.sync_api import sync_playwright
import os

with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=os.getenv("CHROME"), args=["--no-sandbox"])
    p = b.new_page(viewport={"width": 1440, "height": 940})
    p.set_default_timeout(22000)
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)[:200]))
    p.on(
        "console", lambda m: print(m.type, m.text[:175]) if m.type == "error" else None
    )
    p.on(
        "request",
        lambda r: (
            errors.append("external request")
            if r.url.startswith("http")
            and not r.url.startswith("http://127.0.0.1:8765/")
            else None
        ),
    )
    p.goto("http://127.0.0.1:8765/")
    p.wait_for_selector("#modes21 button")

    def snap(name):
        p.wait_for_timeout(500)
        p.screenshot(path="/tmp/kaal2" + name + ".png")
        print(name, errors)

    def click(text):
        p.locator("#page").get_by_text(text, exact=True).first.click()

    def close():
        p.keyboard.press("Escape")

    snap("home")
    assert not p.locator("#tour2").count()
    p.evaluate("document.getElementById('ask2').click()")
    click("Is interim compensation mandatory?")
    p.wait_for_selector(".result2", timeout=45000)
    snap("ask")
    p.locator(".source25 summary").first.click()
    p.locator(".source25 mark").first.wait_for()
    click("Judgment X-Ray")
    p.wait_for_selector(".split2 canvas")
    snap("split")
    close()
    p.evaluate("document.getElementById('judge2').click()")
    p.wait_for_selector(".recordRow")
    snap("shelf")
    p.fill(".studio form input", "industrial")
    click("Search all page text →")
    p.get_by_text("searched · complete", exact=False).first.wait_for(timeout=120000)
    print(p.locator(".studio>p").first.inner_text())
    close()
    p.evaluate("document.getElementById('judge2').click()")
    p.fill(".studio form input", "1975_")
    click("Open X-Ray →")
    p.wait_for_selector(".fullText")
    snap("archive")
    close()
    p.evaluate("document.getElementById('more2').click()")
    click("Time Machine →")
    snap("dates")
    close()
    p.evaluate("document.getElementById('trust2').click()")
    click("Check installed files")
    p.get_by_text("files match the signed list", exact=False).first.wait_for()
    click("Private notebook")
    assert p.evaluate(
        """async()=>{const secret='temporary test value',k='password dummy testing';const packet=await sealNote(secret,k);if(packet.includes(secret)||await unlockNote(packet,k)!==secret)return false;try{await unlockNote(packet,k+'x');return false}catch{return true}}"""
    )
    close()
    p.keyboard.press("Control+k")
    p.fill("#filter", "Data Studio")
    p.press("#filter", "Enter")
    p.locator("#page").get_by_text("Catalogue rows", exact=True).wait_for()
    snap("data")
    close()
    p.set_viewport_size({"width": 390, "height": 840})
    p.evaluate("scrollTo(0,0)")
    snap("mobile")
    p.evaluate("document.getElementById('judge2').click()")
    click("Open X-Ray →")
    p.wait_for_selector(".split2 canvas")
    snap("phoneX")
    assert not errors, errors
    print("v2 interaction checks passed")
    b.close()