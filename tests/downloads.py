"""Run against a local instance on port 8765."""

from pathlib import Path
from playwright.sync_api import sync_playwright
import tempfile, zipfile, json, os, hashlib

root = Path(__file__).resolve().parents[1]
data = json.loads((root / "web/data.json").read_text(encoding="utf8"))
url = "http://127.0.0.1:8765/"
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=os.getenv("CHROME"), args=["--no-sandbox"])
    p = b.new_page(viewport={"width": 390, "height": 844})
    p.set_default_timeout(8000)
    p.on("pageerror", lambda e: print(e))
    p.on("response",lambda r:print(r.status,r.url) if r.status>=400 else None)
    p.goto(url)
    p.wait_for_selector("#collection button")
    p.wait_for_timeout(550)
    p.screenshot(path=str(Path(tempfile.gettempdir()) / "phone.png"))
    assert p.evaluate("document.documentElement.scrollWidth<=390")
    p.locator("#modes21").get_by_text("Legislation").click()
    p.click("#open button")
    p.click(".leaf")
    p.wait_for_selector("dialog img")
    p.keyboard.press("Escape")
    assert p.evaluate("document.documentElement.scrollWidth<=390")
    p.set_viewport_size({"width": 1440, "height": 900})
    seen = set()
    for key in data["sections"]:
        p.wait_for_timeout(2200)
        p.goto(
            url
            + "?test="
            + key.replace(" ", "")
            + "#section="
            + key.replace(" ", "+")
            + "&on="
            + data["sections"][key]["until"]
        )
        p.wait_for_selector("#heading h1")
        assert p.inner_text("#heading h1") == data["sections"][key]["title"]
        if key.startswith("NI "):
            p.evaluate("document.getElementById('research').click()")
        p.click("#print")
        for a in p.locator(".originals a[download]").all():
            doc = a.get_attribute("href").split("/")[-1]
            with p.expect_download() as dl:
                a.click()
            pdf = dl.value.path().read_bytes()
            assert (
                pdf.startswith(b"%PDF")
                and pdf == (root / "archive" / (doc + ".pdf")).read_bytes()
            )
            seen.add(doc)
        p.keyboard.press("Escape")
        with p.expect_download() as dl:
            p.click("#pack")
        with zipfile.ZipFile(dl.value.path()) as z:
            assert z.testzip() is None
            m = json.loads(z.read("manifest.json"))
            assert m["section"] == key
            assert {
                hashlib.sha256(z.read(x)).hexdigest()
                for x in z.namelist()
                if x.startswith("originals/")
            } == {r["sha256"] for r in m["records"]}
            print(key, len(z.namelist()), "verified")
    assert seen == set(data["docs"]) - {"bns"}
    print("PDFs byte-identical:", sorted(seen))
    b.close()
