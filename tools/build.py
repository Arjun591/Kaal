"""Rebuild curated page spans offline. Run only on trusted local source files."""

from pathlib import Path
from hashlib import sha256
import json, os
from html.parser import HTMLParser
from pypdf import PdfReader, PdfWriter

os.chdir(Path(__file__).resolve().parents[1])
docs = {}
spans = {}
sections = {}
cases = []


class Text(HTMLParser):
    def handle_data(self, d):
        self.parts.append(d)


def source(k, title, pages):
    path = Path("archive", k + (".pdf" if pages else ".html"))
    meta = json.loads(path.with_suffix(".json").read_text())
    out = {}
    if pages:
        reader = PdfReader(path)
        for n in pages:
            page = reader.pages[n - 1]
            out[n] = " ".join(page.extract_text().split())
            writer = PdfWriter()
            writer.add_page(page)
            writer.write(f"web/pages/{k}-{n}.pdf")
    else:
        h = Text()
        h.parts = []
        h.feed(path.read_text(encoding="utf8"))
        out[0] = " ".join(" ".join(h.parts).split())
    docs[k] = dict(
        **meta, title=title, sha256=sha256(path.read_bytes()).hexdigest(), pages=out
    )


source("amend", "Tamil Nadu Gazette · central amendment reprint", [33, 34])
source("bn", "Gazette notification · government compilation", [12])
source("ipc", "CRPF · IPC reference edition", [71])
source("bns", "NCRB · reference HTML", [])
source("raja", "Supreme Court · judgment", [1, 2, 3, 4, 13, 14, 15])
source("rakesh", "Supreme Court · judgment", [1, 3, 4, 14, 16, 17, 18])


def span(k, n, a, b=None):
    t = docs[k]["pages"][n]
    i = t.index(a)
    j = t.index(b, i + len(a)) if b else len(t)
    while t[j - 1].isspace():
        j -= 1
    key = f"{k}.{n}.{i}.{j}"
    spans[key] = dict(doc=k, page=n, start=i, end=j)
    return key


def ni(n, a, b=None):
    return span("amend", n, a, b)


def r(n, a, b=None):
    return span("raja", n, a, b)


def s(n, a, b=None):
    return span("rakesh", n, a, b)


def h(a, b):
    return span("bns", 0, a, b)


act = ni(33, "THE NEGOTIABLE", "An Act further")
comm = span("bn", 12, "New Delhi", "[F. No.")
save = h("358. (1)", "—————")


def add(key, title, body, evidence, events, until):
    sections[key] = dict(
        title=title, body=body, evidence=evidence, events=events, until=until
    )


for key, title, body, patch, proof in [
    (
        "NI 143A",
        "Interim compensation",
        [ni(33, "143A. ( 1)", "Short title"), ni(34, "(b) in any", "’’.")],
        ni(33, "2. In the", "‘‘143A"),
        r(2, "With effect", "Said Section"),
    ),
    (
        "NI 148",
        "Deposit pending appeal",
        [ni(34, "148. ( 1)", "’’.")],
        ni(34, "3. In the", "‘‘148"),
        r(13, "23. We must", "As against"),
    ),
]:
    add(
        key,
        title,
        body,
        [act, patch, proof],
        [
            ["2018-08-01", "Not yet enacted", 0],
            ["2018-08-02", "Enacted · not in force", 0],
            ["2018-09-01", "In force", 1],
        ],
        "2019-07-30",
    )
for key, title, body in [
    ("BNS 103", "Punishment for murder", [h("103. (1)", "Punishment for murder by")]),
    (
        "BNS 106",
        "Death by negligence",
        [
            h("106. (1)", "(2) Whoever causes death"),
            h("(2) Whoever causes death", "(Section 106(2)"),
        ],
    ),
    ("BNS 358", "Repeal and savings", [save]),
]:
    add(
        key,
        title,
        body,
        [comm, save],
        [["2024-07-01", "Partly in force" if key == "BNS 106" else "In force", 1]],
        "2024-07-01",
    )
add(
    "IPC 302",
    "Punishment for murder",
    [span("ipc", 71, "302. Punishment", "303. Punishment")],
    [comm, save],
    [["2024-07-01", "Repealed · see savings", 0]],
    "2024-07-01",
)
cases.append(
    dict(
        id="raja",
        links={
            "NI 143A": "Interpretation",
            "NI 148": "Comparison",
            "NI 138": "Mention",
        },
        fields={
            "Parties": r(1, "G.J. RAJA", "J U D"),
            "Court": r(1, "IN THE SUPREME", "CRIMINAL APPELLATE"),
            "Appeal": r(1, "CRIMINAL APPEAL NO.", "(Arising"),
            "Bench": r(15, "[Uday", "New Delhi"),
            "Decision": r(15, "July 30"),
            "Version evidence": r(2, "With effect", "Said Section"),
            "Lower court": r(3, "6. The Appellant", "7. The order"),
            "Evidence mentioned": (
                r(1, "two cheques", "were dishonoured")
                if "were dishonoured" in docs["raja"]["pages"][1]
                else r(1, "two cheques")
            ),
            "Precedent compared": r(13, "23. We must", "As against"),
            "Order": r(14, "25. The Appeal"),
        },
        passages=[
            ["NI 143A", "Holding", r(14, "24. In the", "Consequently")],
            ["NI 143A", "Analysis", r(4, "9. A reading")],
            ["NI 148", "Analysis", r(13, "As against", "It may be")],
        ],
    )
)
cases.append(
    dict(
        id="rakesh",
        links={"NI 143A": "Interpretation", "NI 138": "Mention"},
        fields={
            "Parties": s(1, "RAKESH RANJAN", "J U D"),
            "Court": s(1, "IN THE SUPREME", "CRIMINAL APPELLATE"),
            "Citation": s(1, "2024 INSC", "Crl."),
            "Bench": s(18, "(Abhay", "New Delhi"),
            "Decision": s(18, "March 15"),
            "Issue": s(1, "1. The issue", "FACTUAL"),
            "Party submission": s(4, "He submitted", "Only after"),
            "Lower court review": s(16, "17. In the", "We, therefore"),
            "Evidence mentioned": s(3, "two cheques", "As the first"),
            "Order": s(18, "20. The Appeal", "…"),
        },
        passages=[
            ["NI 143A", "Holding", s(17, "a. The exercise", "c. The broad")],
            ["NI 143A", "Analysis", s(16, "17. In the", "We, therefore")],
        ],
    )
)
from edition import expand

expand(source, span, sections, cases, docs, spans, add, comm, save)
from collection import extend
extend(source,span,sections,cases,docs,spans)
Path("web/data.json").write_text(
    json.dumps(
        dict(
            pageHashes={
                p.name: sha256(p.read_bytes()).hexdigest()
                for p in Path("web/pages").glob("*.pdf")
            },
            docs=docs,
            spans=spans,
            sections=sections,
            cases=cases,
        ),
        ensure_ascii=False,
    ),
    encoding="utf8",
)
