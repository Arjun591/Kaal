"""Publish candidate text excerpts only. Deduplicate English PDFs by their byte hashes."""

import json, hashlib
from pathlib import Path

base = Path(__file__).resolve().parents[1]


def build():
    seen = set()
    rows = []
    sources = {}
    for f in sorted((base / "sources/sample").glob("*.json")):
        doc = json.loads(f.read_text(encoding="utf8"))
        sources[f.stem] = {
            "kind": "Local manifest SHA-256",
            "url": doc["url"],
            "fetched": doc["fetched"],
            "sha256": hashlib.sha256(f.read_bytes()).hexdigest(),
        }
        for r in doc["records"]:
            if r["sha256"] in seen:
                continue
            seen.add(r["sha256"])
            if r["hits"]:
                rows.append(dict(**r, year=f.stem))
    print(len(seen), len(rows), len(sources))
    (base / "web/index/archive.json").write_text(
        json.dumps(
            dict(sources=sources, processed=len(seen), rows=rows), separators=(",", ":")
        ),
        encoding="utf8",
    )


if __name__ == "__main__":
    build()
