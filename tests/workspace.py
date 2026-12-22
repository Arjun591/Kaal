"""Verify motion, privacy boundaries, source anchoring and comparisons."""

import os, json
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=os.getenv("CHROME"), args=["--no-sandbox"])
    p = b.new_page(
        viewport={"width": 1440, "height": 950}, reduced_motion="no-preference"
    )
    p.set_default_timeout(5500)
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.goto("http://127.0.0.1:8765/")
    p.wait_for_selector("#modes21 button")
    p.wait_for_timeout(5100)
    assert p.inner_text(".intro em").strip() == "in context."
    for css in ["#dialArt", "#birds path"]:
        assert p.locator(css).first.evaluate(
            "e=>e.getAnimations().some(a=>a.playState==='running'&&a.effect.getTiming().iterations===Infinity)"
        )
    print("Dial, birds and headline active beyond intro")
    p.click("#goReader")
    p.evaluate("document.getElementById('matters').click()")
    p.fill(".fileActions input", "Demo")
    p.click(".fileActions button")
    p.wait_for_function(
        "()=>document.querySelector('#matters').textContent.includes('Demo')"
    )
    p.evaluate("document.getElementById('read').click()")
    target = p.locator("#text [data-anchor]").first
    expected = target.evaluate(
        """el=>{const t=el.firstChild;const sel=getSelection();sel.removeAllRanges();const r=new Range();r.setStart(t,1);r.setEnd(t,20);sel.addRange(r);return r.toString()}"""
    )
    p.click("#annotate")
    p.fill("#modal textarea", "Check wording")
    p.get_by_text("Save to matter", exact=True).click()
    p.wait_for_selector(".savedClip")
    with p.expect_download() as f:
        p.get_by_text("Export notes · JSON").click()
    obj = json.loads(f.value.path().read_text())
    assert obj["clips"][0]["excerpt"] == expected
    src = obj["clips"][0]["source"]
    assert src["end"] - src["start"] == 19 and len(src["sha256"]) == 64
    p.keyboard.press("Escape")
    p.evaluate("document.getElementById('read').click()")
    p.click("#pin")
    p.evaluate("document.getElementById('research').click()")
    p.fill("#question", "mandatory")
    p.click("#query button.solid")
    p.wait_for_selector(".decision")
    p.get_by_text("Pin page", exact=True).first.click()
    p.locator(".pin").last.locator("button").first.click()
    p.wait_for_selector("canvas")
    p.keyboard.press("Escape")
    p.locator(".pin").first.locator("button").first.click()
    assert p.is_visible("#text mark")
    p.click("#compare")
    p.get_by_text("Expand ↗").first.click()
    assert p.locator("#modal .columns ins").count()
    p.keyboard.press("Escape")
    p.reload()
    p.wait_for_selector("#text mark")
    assert p.locator(".pin").count() == 0
    assert p.input_value("#question") == ""
    p.evaluate("document.getElementById('matters').click()")
    assert "Check wording" in p.inner_text(".savedClip")
    p.wait_for_timeout(550)
    p.screenshot(path="/tmp/matter6.png")
    p.get_by_text("Remove", exact=True).click()
    p.wait_for_selector(".savedClip", state="detached")
    p.keyboard.press("Escape")
    p.evaluate("document.getElementById('graph').click()")
    p.locator("#linked button").last.hover()
    p.locator("#linked .citePeek").last.wait_for(state="visible")
    assert not errors, errors
    print(
        "Clip and note persistence, export offsets, research, pins, comparison, removal passed"
    )
    b.close()