from playwright.sync_api import sync_playwright
import os, io
from PIL import Image, ImageDraw, ImageFont
from reportlab.pdfgen.canvas import Canvas
from reportlab.lib.utils import ImageReader

with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=os.getenv("CHROME"), args=["--no-sandbox"])
    p = b.new_page(viewport={"width": 1450, "height": 940})
    p.set_default_timeout(10000)
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.on(
        "console",
        lambda m: (
            print(m.type, m.text[:220]) if m.type in ("error", "warning") else None
        ),
    )
    p.on(
        "request",
        lambda r: (
            errors.append(r.url)
            if r.url.startswith("http")
            and not r.url.startswith("http://127.0.0.1:8765/")
            else None
        ),
    )
    p.goto("http://127.0.0.1:8765/")
    p.wait_for_selector("#collection button")

    def snap(n):
        p.wait_for_timeout(500)
        p.screenshot(path="/tmp/v1" + n + ".png")

    p.evaluate("document.getElementById('library').click()")
    p.wait_for_selector(".recordRow")
    snap("library")
    for k in ["Judgments", "Archive", "Directory", "Verify", "Acts"]:
        p.locator(".sourceTabs").get_by_text(k, exact=True).click()
        p.wait_for_timeout(500)
        if k == "Acts":
            p.fill(".archiveHead input", "IPC 302")
            p.press(".archiveHead input", "Enter")
        if k == "Verify":
            p.fill(".archiveHead input", "2024 INSC 199")
            p.press(".archiveHead input", "Enter")
        print(k, p.inner_text(".matchCount"))
        assert p.locator(".recordRow").count()
    p.fill(".archiveHead input", "IPC 302")
    p.press(".archiveHead input", "Enter")
    p.get_by_text("View page", exact=True).first.click()
    p.get_by_text("archived bytes match", exact=False).wait_for()
    snap("viewer")
    p.keyboard.press("Escape")
    p.evaluate("document.getElementById('research').click()")
    p.select_option("#method", "neural")
    p.fill("#question", "is interim compensation mandatory")
    p.click("#query .solid")
    p.wait_for_selector(".decision", timeout=35000)
    print(p.inner_text("#searchState"))
    p.locator("#results").get_by_text("Judgment X-Ray", exact=True).first.click()
    p.locator("#page").get_by_text("Compare", exact=True).click()
    p.select_option(".archiveTools select", index=1)
    p.wait_for_selector(".caseColumn:nth-child(2)")
    snap("xray")
    p.get_by_text("Compare first two PDFs", exact=True).click()
    p.wait_for_selector(".pair2 section:nth-child(2) canvas")
    snap("parallel")
    p.keyboard.press("Escape")
    p.evaluate("document.getElementById('research').click()")
    p.locator("#query").get_by_text("Ask Kaal", exact=True).click()
    p.wait_for_selector(".studio form input")
    p.keyboard.press("Escape")
    p.evaluate("document.getElementById('library').click()")
    p.locator("#page").get_by_text("Compare decisions", exact=True).first.click()
    p.get_by_text("Trace citations").first.click()
    p.get_by_text("Follow link →").first.click()
    p.get_by_text("History · NI 148").first.click()
    p.get_by_text("Linked judgments by decision date").wait_for()
    p.keyboard.press("Escape")
    p.evaluate("document.getElementById('library').click()")
    p.locator("#page").get_by_text("Watchlist", exact=True).click()
    p.locator("#page").get_by_text("Watch NI 148").click()
    p.get_by_text("NI 148 · Same local records").wait_for()
    p.keyboard.press("Escape")
    assert p.evaluate(
        """()=>[null,{}, {spans:['s9'],intent:'search'},{spans:['s1'],intent:'search',quote:'fake'},{spans:[['s1']],intent:'search'}].every(v=>{try{validatePlan(v,{s1:'text'});return false}catch{return true}})"""
    )
    p.evaluate("document.getElementById('lint').click()")
    p.fill("#clause", "user@example.com IPC Section 302")
    p.click("#mask2")
    assert p.input_value(".studio textarea") == "[MASKED] IPC Section 302"
    p.keyboard.press("Escape")
    im = Image.new("RGB", (1200, 700), "white")
    g = ImageDraw.Draw(im)
    g.text(
        (60, 160),
        "IPC Section 302",
        fill="black",
        font=ImageFont.truetype("DejaVuSans.ttf", 72),
    )
    buf = io.BytesIO()
    c = Canvas(buf, pagesize=(600, 350))
    c.drawImage(ImageReader(im), 0, 0, 600, 350)
    c.save()
    p.check("#ocr")
    p.set_input_files(
        "#file",
        dict(name="scan.pdf", mimeType="application/pdf", buffer=buf.getvalue()),
    )
    for _ in range(60):
        p.wait_for_timeout(500)
        if "Reading" not in p.inner_text("#fileStatus"):
            break
    print("OCR", p.inner_text("#fileStatus"), p.input_value("#clause")[:75])
    print(errors)
    assert "302" in p.inner_text("#flags") and not errors
    b.close()