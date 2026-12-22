"""Browser smoke test against a running local release."""
from playwright.sync_api import sync_playwright
import os
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ.get("CHROME"),args=["--no-sandbox"])
    p=b.new_page()
    p.goto("http://127.0.0.1:8765/")
    p.wait_for_selector("#modes21 button")
    p.click("#trust2")
    p.get_by_text("Check installed files",exact=True).click()
    p.get_by_text("files match the signed list").first.wait_for(timeout=15000)
    print("Browser verified the manifest signature and the server checked file hashes")
    p.keyboard.press("Escape")
    p.keyboard.press("Control+k")
    p.fill("#filter","Data Studio")
    p.press("#filter","Enter")
    p.wait_for_timeout(800)
    p.locator("#page").get_by_text("Catalogue rows",exact=True).wait_for()
    b.close()
