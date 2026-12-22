"""Propose insertions and effective dates from trusted text, never publish them."""

import re, json, datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
INSERT = re.compile(
    r"after section (\d+[A-Z]?), the following section shall be inserted, namely:—\s*[‘“\x27]+(\d+[A-Z]?)\.",
    re.I,
)
EFFECT = re.compile(r"w\.\s*e\.\s*f\.\s*(\d{1,2})\s*-\s*(\d{1,2})\s*-\s*(\d{4})", re.I)


def candidates(d):
    seen = set()
    for doc in ("amend", "act15", "am15"):
        src = d["docs"][doc]
        for n, t in src["pages"].items():
            for pattern in [INSERT, EFFECT]:
                if doc == "amend" and n == "33":
                    t = t.split("Short title and commencement.")[0]
                for m in pattern.finditer(t):
                    if pattern == INSERT:
                        item = {"insert": m[2], "after": m[1]}
                    else:
                        try:
                            item = {
                                "possible_effective_date": datetime.date(
                                    int(m[3]), int(m[2]), int(m[1])
                                ).isoformat()
                            }
                        except ValueError:
                            continue
                    if (doc, m[0]) in seen:
                        continue
                    seen.add((doc, m[0]))
                    yield dict(
                        doc=doc,
                        sha256=src["sha256"],
                        url=src["url"],
                        fetched=src["fetched"],
                        page=int(n),
                        start=m.start(),
                        end=m.end(),
                        approved=False,
                        **item
                    )


if __name__ == "__main__":
    d = json.loads((ROOT / "web/data.json").read_text(encoding="utf8"))
    records = list(candidates(d))
    (ROOT / "docs/ledger-candidates.json").write_text(json.dumps(records, indent=2))
    print(len(records), "review candidates")
