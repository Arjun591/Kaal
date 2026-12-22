"""Rebuild the weak corpus from the Kaal 2.5 archive, without a network connection."""

import gzip, json, re, random, hashlib
from pathlib import Path
from collections import Counter

root = Path(__file__).resolve().parent
index = root.parent / "web/index"
rules = {
    "argument": r"\b(?:counsel|advocate|pleader|attorney.general|solicitor.general|appellant|respondent|petitioner)\b.{0,100}?\b(?:submitted|urged|contended|argued|maintained|submits|contends|argues)\b",
    "issue": r"\b(?:question (?:that|which|for|of|to|is|arising|arises|before)|point for (?:decision|determination)|issue (?:is|before))\b.{0,140}?\bwhether\b",
    "reasoning": r"\b(?:in our (?:view|opinion|judgment)|we (?:are of (?:the )?opinion|cannot accept|do not agree|find no (?:force|merit)|are unable to agree|accordingly hold|therefore hold|think that|consider that|hold that))\b",
    "order": r"\b(?:we (?:accordingly |therefore |thus |hereby )?(?:allow|dismiss|set aside|direct that)|(?:appeal|petition|application)s? (?:must (?:accordingly |therefore )?be|(?:is|are) (?:hereby |accordingly |therefore |thus )?)(?:dismissed|allowed|disposed of))\b",
}


def sha(b):
    return hashlib.sha256(b).hexdigest()


if __name__ == "__main__":
    rows = json.loads((index / "volumes.json").read_text())
    groups = {}
    used = set()
    book = None
    for r in rows:
        if book != r["book"]:
            book = r["book"]
            with gzip.open(index / (book + ".gz"), "rt") as f:
                pages = json.load(f)
        doc = r["sha256"]
        texts = pages[doc]
        if sha("\n".join(texts).encode()) != r["textHash"]:
            raise ValueError("Transcript hash mismatch")
        chosen = {}
        for page, t in enumerate(texts, 1):
            for m in re.finditer(
                r"(?:^|(?<=[.?!]) )([A-Z][^.?!]{78,490}[.?!])(?= |$)", t
            ):
                s = m[1]
                key = re.sub("[^a-z]", "", s.lower())
                if key in used or re.search(
                    r"@|\d{7}|\b(?:rape|minor|child|victim|juvenile|sexual|prosecutrix)\b",
                    s,
                    re.I,
                ):
                    continue
                hits = [
                    (k, h[0]) for k, v in rules.items() if (h := re.search(v, s, re.I))
                ]
                if len(hits) != 1:
                    continue
                label, cue = hits[0]
                if label in chosen:
                    continue
                used.add(key)
                chosen[label] = dict(
                    doc=doc,
                    id=f"{doc}.{page}.{m.start(1)}",
                    text=s,
                    label=label,
                    quality="weak",
                    cue=cue,
                    page=page,
                    start=m.start(1),
                    end=m.end(1),
                    **{
                        k: r[k]
                        for k in ["file", "url", "fetched", "offset", "textHash"]
                    },
                )
        if chosen:
            groups[doc] = list(chosen.values())
    ids = sorted(groups)
    random.Random(42).shuffle(ids)
    for i, name in enumerate(["train", "dev", "test"]):
        block = (
            ids[: int(0.8 * len(ids))]
            if not i
            else (
                ids[int(0.8 * len(ids)) : int(0.9 * len(ids))]
                if i == 1
                else ids[int(0.9 * len(ids)) :]
            )
        )
        items = [x for k in block for x in groups[k]]
        print(name, len(block), len(items), Counter(x["label"] for x in items))
        (root / "data" / (name + ".jsonl")).write_text(
            "".join(json.dumps(v, ensure_ascii=False) + "\n" for v in items),
            encoding="utf8",
        )
