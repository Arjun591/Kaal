"""Screen a local English TAR named YEAR.tar with original download mtime."""

import fitz, sys, hashlib, gzip, tarfile, datetime, json, re
from pathlib import Path

base = Path(__file__).resolve().parents[1]
out = base / "web/index"


def sha(b):
    return hashlib.sha256(b).hexdigest()


def extract(path):
    year = path.stem
    if not re.fullmatch("[0-9]{4}", year) or path.stat().st_size > 520000000:
        raise ValueError("invalid input")
    url = f"https://indian-supreme-court-judgments.s3.ap-south-1.amazonaws.com/data/tar/year={year}/english/english.tar"
    stamp = datetime.datetime.fromtimestamp(
        path.stat().st_mtime, datetime.timezone.utc
    ).isoformat()
    rows = []
    pages = {}
    book = 0

    def save():
        if pages:
            with gzip.open(
                out / f"book{year}-{book}.gz", "wt", encoding="utf8", compresslevel=4
            ) as f:
                json.dump(pages, f, ensure_ascii=False)
            pages.clear()

    with tarfile.open(path, "r:") as t:
        for m in t:
            if (
                not m.isfile()
                or m.size > 15000000
                or not m.name.lower().endswith(".pdf")
            ):
                continue
            raw = t.extractfile(m).read()
            try:
                with fitz.open(stream=raw, filetype="pdf") as pdf:
                    if len(pdf) > 400:
                        continue
                    text = [" ".join(p.get_text().split()) for p in pdf]
            except (RuntimeError, ValueError):
                continue
            if not text or not text[0] or sum(map(len, text)) < 150:
                continue
            k = sha(raw)
            pages[k] = text
            rows.append(
                dict(
                    file=m.name,
                    offset=m.offset_data,
                    size=m.size,
                    sha256=k,
                    year=year,
                    pages=len(text),
                    missing=text.count(""),
                    title=text[0][:175],
                    book=f"book{year}-{book}",
                    url=url,
                    fetched=stamp,
                    textHash=sha("\n".join(text).encode()),
                )
            )
            if len(pages) >= 90:
                save()
                book += 1
    save()
    (base / f"sources/book{year}.json").write_text(json.dumps(rows))
    print(year, len(rows), flush=True)


def merge():
    docs = {}
    for f in sorted((base / "sources").glob("book*.json")):
        for r in json.loads(f.read_text()):
            docs.setdefault(r["sha256"], r)
    (out / "volumes.json").write_text(
        json.dumps(list(docs.values()), separators=(",", ":"))
    )
    print(len(docs), sum(r["pages"] for r in docs.values()), flush=True)


if __name__ == "__main__":
    for arg in sys.argv[1:]:
        extract(Path(arg))
    merge()
