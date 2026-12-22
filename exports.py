"""Build an evidence archive from a closed list of public sources."""

import hashlib, io, json, zipfile
from pathlib import Path

ARCHIVE = Path(__file__).resolve().parent / "archive"
NAMES = {
    "trial": "Supreme-Court-Expeditious-Trial-2021",
    "director": "Supreme-Court-Mani-2022",
    "settle": "Supreme-Court-Pharma-2024",
    "jamboo": "Supreme-Court-Bhandari-2023",
    "act15": "India-Code-Negotiable-Instruments-Act",
    "am15": "Central-Ordinances-2015",
    "base": "Supreme-Court-Basalingappa-2019",
    "deswal": "Supreme-Court-Deswal-2019",
    "place": "Supreme-Court-Sendhur-2025",
    "amend": "Tamil-Nadu-Gazette-2019-IV-4",
    "bn": "Government-compilation-SO-850E",
    "ipc": "Indian-Penal-Code-CRPF",
    "raja": "Supreme-Court-Raja-2019",
    "rakesh": "Supreme-Court-Shrivastava-2024",
    "bns": "NCRB-BNS-reference",
}


def verified(path, expected):
    data = path.read_bytes()
    if hashlib.sha256(data).hexdigest() != expected:
        raise ValueError("Integrity check failed")
    return data


def original(data, doc):
    if doc not in NAMES:
        raise KeyError(doc)
    suffix = ".html" if doc == "bns" else ".pdf"
    return verified(ARCHIVE / (doc + suffix), data["docs"][doc]["sha256"])


def bundle(data, root, version, compare, selected):
    records = []
    pages = set()
    docs = set()
    for sid in sorted(selected):
        s = data["spans"][sid]
        doc = s["doc"]
        d = data["docs"][doc]
        t = d["pages"][str(s["page"])][s["start"] : s["end"]]
        records.append(
            dict(id=sid, **s, excerpt=t, **{k: v for k, v in d.items() if k != "pages"})
        )
        docs.add(doc)
        if s["page"]:
            pages.add(f"{doc}-{s['page']}.pdf")
    meta = dict(
        section=version["section"],
        date=version["date"],
        version=version,
        compare=compare,
        records=records,
        operative_span_ids=[s["id"] for s in version["text"]],
        scope_note="The archive includes contextual and historical material. Only IDs listed for each dated snapshot belong to its displayed text. Live status and legal effect remain unverified.",
        verification="Unverified live. Page offsets count Unicode characters from zero, end excluded, after collapsing whitespace. Page 0 is HTML. HTML snapshots are inert .txt files. Do not execute them.",
        pageHashes={p: data["pageHashes"][p] for p in sorted(pages)},
    )
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_STORED) as z:
        for doc in sorted(docs):
            z.writestr(
                "originals/" + NAMES[doc] + (".html.txt" if doc == "bns" else ".pdf"),
                original(data, doc),
            )
        for p in sorted(pages):
            z.writestr(
                "pages/" + p, verified(root / "pages" / p, data["pageHashes"][p])
            )
        z.writestr(
            "manifest.json", json.dumps(meta, ensure_ascii=False, indent=2).encode()
        )
    return buf.getvalue()
