"""Batch processing of trusted, manually admitted public Supreme Court PDFs."""

from pathlib import Path
import json, re, sys
from ingest import extract

ROOT = Path(__file__).resolve().parents[1]
rules = [
    ("submission", r"\b(submitted|argued|contended|counsel for)\b"),
    ("other court", r"\b(high court|trial court|magistrate)\b"),
    ("order candidate", r"\b(allowed|dismissed|disposed of|set aside)\b"),
    ("issue candidate", r"\b(whether|issue involved)\b"),
    ("reasoning candidate", r"\b(we hold|we are of|in our view|in our opinion)\b"),
]


def tag(t):
    return next(
        (label for label, pattern in rules if re.search(pattern, t, re.I)), "unknown"
    )


def process(doc, folder):
    meta = json.loads((folder / (doc + ".json")).read_text())
    d = extract(folder / (doc + ".pdf"), meta["url"], meta["fetched"])
    blocks = []
    entities = []
    for page, t in enumerate(d["pages"], 1):
        starts = sorted(
            {
                0,
                len(t),
                *(m.start() for m in re.finditer(r"(?<!\S)\d{1,3}\. (?=[A-Z])", t)),
            }
        )
        for i, j in zip(starts, starts[1:]):
            blocks.append(dict(page=page, start=i, end=j, role=tag(t[i:j])))
        for m in re.finditer(
            r"\b(?:\d{4} INSC \d+|[0-3]?\d[./-][01]?\d[./-]\d{4}|[A-Z][\w.]+ (?:v\.|vs\.|versus) [A-Z][\w.]+)\b",
            t,
        ):
            entities.append(dict(page=page, start=m.start(), end=m.end()))
    return dict(doc=doc, paragraphs=blocks, entities=entities, **d)


if __name__ == "__main__":
    folder = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "archive"
    out = ROOT / "private" / "queue"
    out.mkdir(parents=True, exist_ok=True)
    for f in folder.glob("*.json"):
        if (
            not json.loads(f.read_text())
            .get("url", "")
            .startswith("https://api.sci.gov.in/")
        ):
            continue
        result = process(f.stem, folder)
        (out / f.name).write_text(json.dumps(result))
        print(
            f.stem,
            len(result["pages"]),
            "pages",
            len(result["paragraphs"]),
            "blocks",
            len(result["candidates"]),
            "possible section references",
            len(result["needs_ocr"]),
            "low-text pages",
        )
