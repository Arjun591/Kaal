"""Development probes across the entire corpus, one intended decision per question."""

from playwright.sync_api import sync_playwright
from pathlib import Path
import os, json

targets = {
    "raja": [
        "prospective application of section 143A",
        "offences before amendment interim compensation",
        "payment before conviction",
        "date when offence was committed",
    ],
    "rakesh": [
        "mandatory or discretionary",
        "record brief reasons",
        "prima facie case for interim compensation",
        "does may mean shall",
    ],
    "base": [
        "rebuttable presumption",
        "preponderance of probabilities",
        "how can accused rebut liability",
    ],
    "place": [
        "territorial jurisdiction of bank branch",
        "cheque delivered for collection",
        "where payee maintains account",
        "location of deposit",
    ],
    "deswal": [
        "retrospective effect section 148",
        "appeals against conviction before amendment",
        "earlier complaint amended appeal provision",
    ],
    "jamboo": [
        "exceptional circumstances deposit",
        "unjust deprivation of right of appeal",
        "waiver of twenty percent",
    ],
    "settle": [
        "consent for compounding",
        "complainant unwilling to settle",
        "article 142 quashing",
    ],
    "director": [
        "specific averments in complaint",
        "vicarious liability of partner",
        "who is in charge of company",
    ],
    "trial": [
        "convert summary trial to summons trial",
        "magistrate must record reasons for conversion",
        "accused outside territorial jurisdiction inquiry",
    ],
}
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=os.getenv("CHROME"), args=["--no-sandbox"])
    p = b.new_page()
    p.goto("http://127.0.0.1:8765/")
    p.wait_for_selector("#collection button")
    rows = p.evaluate(
        """async questions=>{
 const rows=data.cases.flatMap(c=>c.passages.map(r=>[...r,c])), out=[];
 for(const [q,expected] of questions){
 let x={q,expected};
 for(const method of ['keyword','hybrid','semantic','neural']){
 const hits=method==='neural'?await rerank(await retrieve(rows,q,'hybrid'),q):await retrieve(rows,q,method);
 x[method]=[...new Set(hits.map(h=>h.row[3].id))].slice(0,3)
 }
 out.push(x)
 }return out}""",
        [[q, k] for k, v in targets.items() for q in v],
    )
    scores = {
        m: {f"hit@{k}": sum(x["expected"] in x[m][:k] for x in rows) for k in (1, 3)}
        for m in ("keyword", "hybrid", "semantic", "neural")
    }
    print(len(rows), scores)
    (Path(__file__).resolve().parents[1] / "docs/rerank.json").write_text(
        json.dumps(dict(scores=scores, rows=rows), indent=2)
    )
    b.close()
