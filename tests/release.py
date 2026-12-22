from playwright.sync_api import sync_playwright
import io, os, hashlib, zipfile
from reportlab.pdfgen.canvas import Canvas
from docx import Document

with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=os.getenv("CHROME"), args=["--no-sandbox"])
    p = b.new_page(viewport={"width": 1440, "height": 940})
    p.set_default_timeout(9500)
    errors = []
    requests = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.on("request", lambda r: requests.append((r.method, r.url)))
    p.goto("http://127.0.0.1:8765/")
    p.click("#dashboard")
    p.wait_for_selector(".countline")
    p.get_by_text("Inspect the review queue", exact=False).wait_for()
    p.wait_for_timeout(500)
    p.screenshot(path="/tmp/dashboard7.png")
    p.get_by_text("Inspect the review queue", exact=False).click()
    p.wait_for_selector(".savedClip")
    p.locator(".savedClip summary").first.click()
    with p.expect_download() as dl:
        p.locator(".savedClip a").first.click()
    assert (
        hashlib.sha256(dl.value.path().read_bytes()).hexdigest()
        in p.locator(".savedClip code").first.text_content()
    )
    p.keyboard.press("Escape")
    p.click("#goReader")
    p.click("#lineage")
    assert p.locator(".historyStep").count() == 2
    p.keyboard.press("Escape")
    p.click("#jump")
    p.fill("#filter", "IPC 302")
    assert "IPC 302" not in p.locator(".quick25").inner_text()
    p.keyboard.press("Escape")
    p.click(".brand")
    p.locator("#modes21").get_by_text("Legislation").click()
    p.fill("#query21 input","IPC 302")
    p.press("#query21 input","Enter")
    p.click("#lineage")
    assert "IPC 302 → BNS 103" in p.inner_text("#modal")
    p.wait_for_timeout(500)
    p.screenshot(path="/tmp/history7.png")
    p.keyboard.press("Escape")
    p.evaluate("document.getElementById('lint').click()")
    for kind in ["txt", "docx", "pdf", "broken.docx", "excess.pdf"]:
        buf = io.BytesIO()
        if kind == "txt":
            buf.write(b"IPC Section 302")
        elif kind == "docx":
            d = Document()
            d.add_paragraph("IPC Section 302")
            d.save(buf)
        elif kind == "pdf":
            c = Canvas(buf)
            c.drawString(30, 700, "IPC Section 302")
            c.showPage()
            c.drawString(30, 700, "BNS Section 106(2)")
            c.save()
        elif kind.startswith("broken"):
            buf.write(b"broken")
        else:
            buf.write(b"x" * 4194305)
        p.set_input_files(
            "#file",
            dict(
                name="sample." + kind,
                mimeType="application/octet-stream",
                buffer=buf.getvalue(),
            ),
        )
        if "." in kind:
            p.get_by_text(
                (
                    "Cannot read this file"
                    if kind.startswith("broken")
                    else "Choose a PDF"
                ),
                exact=False,
            ).first.wait_for()
            assert p.input_value("#clause") == ""
        else:
            p.wait_for_selector(".finding")
            assert "IPC 302" in p.inner_text("#flags")
            if kind == "pdf":
                assert "PDF page 2" in p.text_content("#flags")
                p.wait_for_timeout(500)
                p.screenshot(path="/tmp/lint7.png")
        print(kind, "passed")
    assert all(
        m == "GET" and url.startswith("http://127.0.0.1:8765/") for m, url in requests
    )
    assert not errors, errors
    print("History, queue downloads, metrics, local-only requests passed")
    b.close()
