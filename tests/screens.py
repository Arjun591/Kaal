"""Check the five views and date-specific explanations on the local server."""

import os
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=os.getenv("CHROME"), args=["--no-sandbox"])
    p = b.new_page()
    p.set_default_timeout(5500)
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    url = "http://127.0.0.1:8765/"
    p.goto(url)
    p.wait_for_selector("#modes21 button")
    for width in [1440, 390, 320]:
        p.set_viewport_size({"width": width, "height": 930})
        for view in ["homeBtn", "read", "research", "lint", "graph"]:
            p.evaluate("id=>document.getElementById(id).click()",view)
            p.wait_for_timeout(550 if view != "homeBtn" else 1500)
            size = p.evaluate("document.body.scrollWidth")
            print(view, width, size)
            if width == 1440 or width == 390:
                p.screenshot(path=f"/tmp/{view}{width}.png")
            if size > width:
                errors.append((view, width, size))
    for key, date, phrase in [
        ("NI+143A", "2018-08-01", "not been added"),
        ("NI+143A", "2018-08-03", "not yet in effect"),
        ("IPC+302", "2024-07-01", "savings clause"),
        ("NI+142A", "2015-06-14", "not been added"),
        ("NI+143A", "2025-08-03", "outside the archive"),
    ]:
        p.goto(url + "?check=" + date + "#section=" + key + "&on=" + date)
        assert phrase in p.inner_text(".notice")
        print(key, date, phrase)
    assert not errors, errors
    b.close()
