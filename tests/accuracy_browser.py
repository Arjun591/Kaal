import os, json
from pathlib import Path
from playwright.sync_api import sync_playwright

base = "http://127.0.0.1:8765/"
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=os.getenv("CHROME"), args=["--no-sandbox"])
    p = b.new_page()
    p.set_default_timeout(15000)
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.goto(base + "#section=NI+143A&on=2018-02-31")
    p.wait_for_selector("#modes21 button")
    assert "Invalid section or date" in p.inner_text("#examples21")
    assert not p.is_visible("#reader")
    assert not p.locator("#exp2,.model25").count()
    assert "AI Lab" not in p.locator("body").text_content()
    fixtures = json.load(open("evaluation/local-checks.json"))
    problems = p.evaluate(
        """async x=>{
      const issues=[];
      for(const r of x.dates){
        const now=lookup(data.sections[r.section],r.date);
        if(now.status!==r.status||JSON.stringify(now.ids)!==JSON.stringify(r.ids))issues.push(r)
      }
      for(const r of x.receipts)if(await sha2(new TextEncoder().encode(quote(r.id)))!==r.text_sha256)issues.push(r.id)
      if(exact26("2024 INSC 190","2024 INSC 19")!==-1 || exact26("143A","143")!==-1 || exact26("2024 INSC 19.","2024 INSC 19")!==0)issues.push("citation")
      for(const [q,k] of [["Section 143A of the Negotiable Instruments Act","NI 143A"],["Indian Penal Code, 1860, Section 302","IPC 302"],["Section 106(2) of the Bharatiya Nyaya Sanhita","BNS 106"]]){
        const r=references(q)[0];if(!r||r.key!==k||q.slice(r.start,r.end)!==q)issues.push(q)
      }
      return issues
    }""",
        fixtures,
    )
    assert not problems, problems[:4]
    print(
        "104 browser/API date checks and 118 text hashes agree. Citation boundaries passed."
    )
    for q, part in [
        ("NI 143A on 2023-02-29", "valid date"),
        ("NI 143A and NI 148", "one provision"),
        ("NI 143A on 2024-01-01 and 2025-01-01", "one date"),
        ("NI 143A on 01/10/2018", "YYYY-MM-DD"),
        ("BNS 106(2)", "whole sections"),
    ]:
        p.fill("#query21 input", q)
        p.press("#query21 input", "Enter")
        assert part in p.inner_text("#examples21"), (q, p.inner_text("#examples21"))
    p.keyboard.press("Control+k")
    p.fill("#filter", "Ask Kaal")
    p.press("#filter", "Enter")
    for q in (
        "NI 999 interim compensation",
        "NI 143A and NI 148",
        "NI 143A(1)",
        "IPC 302 mandatory",
        "compensation for patent infringement",
    ):
        p.fill(".studio form input", q)
        p.press(".studio form input", "Enter")
        p.wait_for_selector(".studio [role=status]:not(.loading25)")
        assert not p.locator(".result2").count(), q
    assert not errors, errors
    print("Invalid inputs and unsupported requests passed.")
    b.close()
