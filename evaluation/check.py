"""Run in the extracted folder with Python 3.12. No internet or pip needed."""

import csv, sys, json, hashlib
from pathlib import Path
from datetime import date, timedelta
from collections import Counter

here = Path(__file__).resolve().parent
sys.path.insert(0, str(here.parent))
from run import lookup, DATA
from guard import check_archive


def fixtures():
    # Regression expectations transcribed from the 2.5 snapshots. Not a legal oracle.
    for key in DATA["sections"]:
        if key in ("NI 143A", "NI 148"):
            dates = [
                "2018-07-31",
                "2018-08-01",
                "2018-08-02",
                "2018-08-31",
                "2018-09-01",
                "2019-07-30",
                "2019-07-31",
            ]
            labels = [
                "Outside coverage",
                "Not yet enacted",
                "Enacted · not in force",
                "Enacted · not in force",
                "In force",
                "In force",
                "Outside coverage",
            ]
        elif key in ("NI 142", "NI 142A"):
            dates = [
                "2015-06-13",
                "2015-06-14",
                "2015-06-15",
                "2015-06-16",
                "2024-07-01",
            ]
            labels = [
                "Outside coverage",
                "Reconstructed" if key.endswith("142") else "Before insertion",
                "Reconstructed",
                "Outside coverage",
                "Outside coverage",
            ]
        else:
            day = date.fromisoformat(
                "2018-09-01" if key.startswith("NI ") else "2024-07-01"
            )
            dates = [str(day + timedelta(days=i)) for i in (-365, -1, 0, 1, 365)]
            labels = ["Outside coverage"] * 5
            labels[2] = (
                "Repealed · see savings"
                if key.startswith("IPC")
                else (
                    "Partly in force"
                    if key == "BNS 106"
                    else (
                        "In force"
                        if key in ("BNS 103", "BNS 358")
                        else "Reference snapshot"
                    )
                )
            )
        for d, label in zip(dates, labels):
            yield key, d, label


def run():
    check_archive(DATA)
    checks = []
    for k, d, expected in fixtures():
        r = lookup(k, d)
        active = expected in {
            "In force",
            "Reconstructed",
            "Reference snapshot",
            "Partly in force",
        }
        if r["status"] != expected or bool(r["text"]) != active:
            raise ValueError((k, d, expected))
        checks.append(
            dict(section=k, date=d, status=expected, ids=[t["id"] for t in r["text"]])
        )
    refs = []
    for sid, s in DATA["spans"].items():
        doc = DATA["docs"][s["doc"]]
        quote = doc["pages"][str(s["page"])][s["start"] : s["end"]]
        refs.append(
            dict(
                id=sid,
                sha256=doc["sha256"],
                url=doc["url"],
                fetched=doc["fetched"],
                text_sha256=hashlib.sha256(quote.encode()).hexdigest(),
            )
        )
    (here / "local-checks.json").write_text(
        json.dumps(dict(dates=checks, receipts=refs), indent=2)
    )
    print(
        len(checks),
        "date regression checks,",
        len(refs),
        "stored excerpts,",
        len(DATA["docs"]),
        "original files",
    )
    return checks


if __name__ == "__main__":
    run()
