"""Blank human review worksheet, regenerated only at an explicit new path."""

from pathlib import Path
import csv, json, sys

ROOT = Path(__file__).resolve().parents[1]
data = json.loads((ROOT / "web/data.json").read_text(encoding="utf8"))


def make(destination):
    seen = set()
    with destination.open("x", encoding="utf-8-sig", newline="") as out:
        writer = csv.writer(out)
        writer.writerow(
            [
                "ID",
                "Local PDF",
                "URL",
                "Fetched UTC",
                "SHA-256",
                "Source checked",
                "Privacy checked",
                "Court",
                "Bench",
                "Date",
                "Parties",
                "Sections interpreted",
                "Version and basis",
                "Issues",
                "Holding",
                "Order",
                "Prior decision",
                "Precedents",
                "Evidence",
                "Attribution errors",
                "Reviewer",
                "Reviewed on",
                "Source offsets and page for each field",
            ]
        )

        def add(folder, doc, record):
            if record["sha256"] in seen:
                return
            seen.add(record["sha256"])
            writer.writerow(
                [
                    doc,
                    folder + "/" + doc + ".pdf",
                    record["url"],
                    record["fetched"],
                    record["sha256"],
                ]
                + [""] * 18
            )

        for c in data["cases"]:
            add("archive", c["id"], data["docs"][c["id"]])
        for f in sorted((ROOT / "review").glob("q*.json")):
            add("review", f.stem, json.loads(f.read_text(encoding="utf8")))
    print(len(seen), "blank review rows")


if __name__ == "__main__":
    make(Path(sys.argv[1]))
