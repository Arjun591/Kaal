"""Rebuild static discovery indexes. Only an editorial release updates the dated reader."""

from pathlib import Path
import re, json, hashlib, sys, html, collections

root = Path(__file__).resolve().parents[1]
out = root / "web/index"


def read(p):
    return json.loads(p.read_text(encoding="utf8"))


def write(file, d):
    file.write_text(
        json.dumps(d, ensure_ascii=False, separators=(",", ":")), encoding="utf8"
    )


def sha(b):
    return hashlib.sha256(b).hexdigest()


def statutes():
    import fitz

    records = {}
    for code, doc, n in [("IPC", "ipc", 13), ("NI", "act15", 7)]:
        with fitz.open(root / "archive" / (doc + ".pdf")) as f:
            for j in range(n):
                text = f[j].get_text()
                matches = list(
                    re.finditer(
                        r"(?m)^[ \t]*(\d{1,3}[A-Z]{0,2})\.(?=\s|[A-Za-z])", text
                    )
                )
                for i, m in enumerate(matches):
                    key = code + " " + m[1]
                    start = m.start(1)
                    stop = matches[i + 1].start() if i + 1 < len(matches) else len(text)
                    snippet = re.split(
                        r"\n\s*(?:CHAPTER |IndiaCode|SECTIONS|OF [A-Z]|THE SCHEDULE|Of [A-Z]|____)",
                        text[start:stop],
                    )[0].rstrip()
                    if len(snippet) < 4 or key in records:
                        continue
                    records[key] = [
                        doc,
                        j + 1,
                        start,
                        start + len(snippet),
                        snippet,
                        sha(text.encode()),
                    ]
    raw = (root / "archive/bns.html").read_text(encoding="utf8")
    for m in re.finditer(r'<span id="(\d+)">', raw):
        p = re.search(r"<p\b[^>]*>(.*?)</p>", raw[m.end() :], re.S)
        a = m.end() + p.start()
        b = m.end() + p.end()
        if m[1] == "1":
            prev = list(re.finditer(r"<p\b[^>]*>(.*?)</p>", raw[: m.start()], re.S))[-1]
            a, b = prev.span()
        s = " ".join(html.unescape(re.sub("<[^>]+>", "", raw[a:b])).split())
        while not s:
            nxt = re.compile(r"<p\b[^>]*>(.*?)</p>",re.S).search(raw,b)
            if not nxt or '<span id="' in raw[b:nxt.start()]:
                raise ValueError("Missing heading at "+m[1])
            a,b=nxt.span()
            s=" ".join(html.unescape(re.sub("<[^>]+>", "", raw[a:b])).split())
        records["BNS " + m[1]] = ["bns", 0, a, b, s]
    write(out / "provisions.json", records)
    print(collections.Counter(k.split()[0] for k in records))


def directory():
    import pyarrow.parquet as pq

    rows = []
    sources = {}
    for p in sorted((root / "sources/sc").glob("*.parquet"), reverse=True):
        source = read(Path(str(p) + ".receipt"))
        if source["sha256"] != sha(p.read_bytes()):
            raise ValueError("metadata changed")
        sources[p.stem] = source
        for i, r in enumerate(
            pq.read_table(
                p,
                columns=[
                    "title",
                    "case_id",
                    "citation",
                    "decision_date",
                    "available_languages",
                    "path",
                ],
            ).to_pylist()
        ):
            if not r["title"] or "ENG" not in str(r["available_languages"]):
                continue
            fields = [
                str(r[x] or "")
                for x in ("title", "case_id", "citation", "decision_date", "path")
            ]
            rows.append([p.stem, i, *fields])
    write(out / "directory.json", dict(sources=sources, records=rows))
    print(len(rows), "metadata")


def judgments():
    import fitz

    published = read(root / "web/data.json")
    docs = {}
    for id in [c["id"] for c in published["cases"]] + [
        p.stem for p in sorted((root / "review").glob("q*.json"))
    ]:
        folder = root / ("archive" if id in published["docs"] else "review")
        path = folder / (id + ".pdf")
        d = read(path.with_suffix(".json"))
        digest = sha(path.read_bytes())
        if id in published["docs"]:
            with fitz.open(path) as pdf:
                pages = [" ".join(p.get_text().split()) for p in pdf]
            meta = published["docs"][id]
        else:
            pages = d["pages"]
            meta = d
        if digest != meta["sha256"]:
            raise ValueError(id)
        docs[id] = dict(url=d["url"], fetched=d["fetched"], sha256=digest, pages=pages)
    write(out / "judgments.json", docs)
    print(len(docs), "local PDFs")


if __name__ == "__main__":
    out.mkdir(exist_ok=True)
    statutes()
    directory()
    judgments()
