"""Run against a local server with Playwright. No web queries or user logs."""

import os, json
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
cases = json.loads((root / "web/index/lab.json").read_text())["rows"]
queries = [dict(q=r["q"], expected=r["expected"], kind="development") for r in cases]
topics = [
    ("143A", "raja", "prospective operation"),
    ("143A", "rakesh", "mandatory or discretionary"),
    ("143A", "rakesh", "prima facie"),
    ("139", "base", "rebuttable presumption"),
    ("148", "deswal", "objects and reasons"),
    ("142", "place", "cheque delivered"),
    ("143", "trial", "reasons for conversion"),
    ("138", "trial", "inquiry complaints"),
    ("138", "trial", "practice directions"),
    ("141", "director", "specific averments"),
    ("141", "director", "affairs of the company"),
    ("147", "settle", "quashed proceedings"),
    ("138", "settle", "high court error"),
    ("148", "jamboo", "absolute rule"),
]
for section, target, topic in topics:
    for frame in [
        "NI {} {}",
        "NI Act section {} {}",
        "Section {} of the Negotiable Instruments Act {}",
        "NI §{} {}",
        "Sec. {} of NI Act {}",
    ]:
        queries.append(
            dict(q=frame.format(section, topic), expected=target, kind="template")
        )
for key in [
    "IPC 302",
    "BNS 103",
    "NI 999",
    "NI 140",
    "NI 142A",
    "section 148",
    "NI 143A and NI 148",
    "NI 143A(1)",
    "NI 143A as of 2025",
    "BNS 106(2)",
]:
    for suffix in [
        "",
        " interim compensation",
        " mandatory",
        " deposit",
        " presumption",
    ]:
        queries.append(dict(q=key + suffix, expected=None, kind="reject"))
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=os.getenv("CHROME"), args=["--no-sandbox"])
    p = b.new_page()
    p.goto(os.getenv("KAAL_TEST_URL", "http://127.0.0.1:8765/"))
    p.wait_for_selector("#modes21 button")
    result = p.evaluate(
        """async rows=>{
      const options=data.cases.flatMap(c=>c.passages.map(r=>[...r,c]));
      for (const row of rows){
        const h=await checked26(options,row.q,"hybrid");
        row.found=[...new Set(h.map(x=>x.row[3].id))];
        row.ok=row.expected?row.found.slice(0,5).includes(row.expected):!h.length;
      }
      return rows
    }""",
        queries,
    )
    b.close()
(root / "evaluation/search-results.json").write_text(json.dumps(result, indent=2))
for k in ["development", "template", "reject"]:
    r = [x for x in result if x["kind"] == k]
    print(
        k,
        len(r),
        sum(v["ok"] for v in r),
        sum(v["found"][:1] == [v["expected"]] for v in r),
    )
    print([x["q"] for x in r if not x["ok"]][:15])
