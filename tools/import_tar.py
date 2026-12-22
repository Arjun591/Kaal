"""Offline curator utility for locally downloaded English SC archive partitions."""

import argparse, datetime, json, tarfile, hashlib, re, fitz, pathlib


def main():
    p = argparse.ArgumentParser()
    p.add_argument("file", type=pathlib.Path)
    p.add_argument("year", type=int, choices=range(1950, 2100), metavar="YEAR")
    p.add_argument("fetched", help="Actual fetch timestamp including UTC offset")
    args = p.parse_args()
    tmp = args.file
    if tmp.stat().st_size > 520000000:
        raise ValueError("Archive exceeds byte limit")
    if not datetime.datetime.fromisoformat(args.fetched).tzinfo:
        raise ValueError("Missing timezone")
    url = f"https://indian-supreme-court-judgments.s3.ap-south-1.amazonaws.com/data/tar/year={args.year}/english/english.tar"
    out = (
        pathlib.Path(__file__).resolve().parents[1]
        / "private"
        / "pending"
        / f"{args.year}.json"
    )
    out.parent.mkdir(parents=True, exist_ok=True)
    skipped = 0
    rows = []
    with tarfile.open(tmp, "r:") as t:
        for m in t:
            if (
                not m.isfile()
                or not m.name.lower().endswith(".pdf")
                or m.size > 15000000
            ):
                continue
            raw = t.extractfile(m).read()
            try:
                with fitz.open(stream=raw, filetype="pdf") as d:
                    entry = dict(
                        file=m.name,
                        sha256=hashlib.sha256(raw).hexdigest(),
                        offset=m.offset_data,
                        size=m.size,
                        pages=len(d),
                        hits=[],
                    )
                    for i, p in enumerate(d, 1):
                        text = " ".join(p.get_text().split())
                        match = re.search(
                            r"(?i)\b(Indian Penal Code|I\.?\s*P\.?\s*C\.?\b|Negotiable Instruments Act)\b",
                            text,
                        )
                        if match:
                            a = max(0, match.start() - 115)
                            b = min(len(text), match.end() + 150)
                            entry["hits"].append(
                                [
                                    i,
                                    a,
                                    b,
                                    text[a:b],
                                    hashlib.sha256(text.encode()).hexdigest(),
                                ]
                            )
                            if len(entry["hits"]) >= 3:
                                break
                    rows.append(entry)
            except (RuntimeError, ValueError):
                skipped += 1

    with out.open("x", encoding="utf8") as f:
        json.dump(dict(url=url, fetched=args.fetched, records=rows), f)
    print("Candidates only", out, len(rows), "parse failures", skipped)


if __name__ == "__main__":
    main()
