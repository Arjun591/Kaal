"""Build reproducible role splits from explicitly anchored public sample excerpts."""

from pathlib import Path
import json

ROOT = Path(__file__).resolve().parents[1]


def prepare(folder):
    d = json.loads((ROOT / "web/data.json").read_text(encoding="utf8"))
    splits = {"train": [], "dev": [], "test": []}
    for case in d["cases"]:
        doc = case["id"]
        split = (
            "test"
            if doc in ("director", "jamboo")
            else "dev" if doc in ("raja", "settle") else "train"
        )
        spans = [
            ("heading", case["fields"]["Parties"]),
            ("order", case["fields"]["Order"]),
        ] + [("reasoning", p[2]) for p in case["passages"]]
        for label, sid in spans:
            span = d["spans"][sid]
            source = d["docs"][doc]
            if span["doc"] != doc:
                raise ValueError("Attribution mismatch")
            text = source["pages"][str(span["page"])][span["start"] : span["end"]]
            splits[split].append(
                dict(doc=doc, id=sid, label=label, text=text, sha256=source["sha256"])
            )
    folder.mkdir(exist_ok=True, parents=True)
    for split, rows in splits.items():
        (folder / (split + ".jsonl")).write_text(
            "".join(json.dumps(row) + "\n" for row in rows), encoding="utf8"
        )
    return splits


if __name__ == "__main__":
    print({k: len(v) for k, v in prepare(ROOT / "experiment" / "roles").items()})
