"""Blind review of held-out sentences, with surrounding page context."""

import json, random, gzip
from train import read, OUT, LABELS, ROOT

index = ROOT.parent / "web" / "index"
book = {
    r["sha256"]: r["book"] for r in json.loads((index / "volumes.json").read_text())
}
OUT.mkdir(exist_ok=True)
file = OUT / "review.json"
answers = json.loads(file.read_text()) if file.exists() else {}
rows = read("test")
random.Random(2026).shuffle(rows)
for row in rows:
    if row["id"] in answers:
        continue
    with gzip.open(index / (book[row["doc"]] + ".gz"), "rt", encoding="utf8") as f:
        page = json.load(f)[row["doc"]][row["page"] - 1]
    a, b = row["start"], row["end"]
    if page[a:b] != row["text"]:
        raise ValueError("Source passage mismatch")
    print("\n", len(answers), "reviewed", row["file"], "page", row["page"])
    print(page[max(0, a - 350) : a], "\n>>>", row["text"], "<<<\n", page[b : b + 350])
    while True:
        key = input(
            "1 argument | 2 issue | 3 order | 4 reasoning | 5 uncertain/other | q save & exit > "
        ).strip()
        if key == "q":
            quit()
        if key in list("12345"):
            break
    answers[row["id"]] = (LABELS + ["other"])[int(key) - 1]
    temp = file.with_suffix(".tmp")
    temp.write_text(json.dumps(answers, indent=2))
    temp.replace(file)
