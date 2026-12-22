"""Compare a reconstruction against two independently supplied, reviewed UTF-8 texts."""

import json, hashlib, sys
from pathlib import Path


def check(key, footnote, official):
    d = json.loads(
        (Path(__file__).resolve().parents[1] / "web/data.json").read_text(
            encoding="utf8"
        )
    )
    row = d["sections"][key]

    def text(s):
        return d["docs"][s["doc"]]["pages"][str(s["page"])][s["start"] : s["end"]]

    patch = " ".join(text(d["spans"][i]) for i in row["body"]).encode()
    if not footnote or not official:
        raise ValueError("Empty reference")
    return dict(
        key=key,
        byte_exact=patch == footnote == official,
        hashes=[hashlib.sha256(b).hexdigest() for b in [patch, footnote, official]],
    )


if __name__ == "__main__":
    _, key, footnote, official = sys.argv
    print(check(key, Path(footnote).read_bytes(), Path(official).read_bytes()))
