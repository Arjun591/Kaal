"""Map unique matching word runs to positions in original PDF previews."""

import json, re, fitz
from pathlib import Path
from functools import lru_cache


@lru_cache(None)
def page(doc, n):
    with fitz.open("archive/" + doc + ".pdf") as pdf:
        p = pdf[n - 1]
        words = p.get_text("words")
        normal = ""
        boxes = []
        for x, y, r, b, word, *_ in words:
            chars = "".join(c for c in word.casefold() if c.isalnum())
            normal += chars
            boxes.extend([(x, y, r, b)] * len(chars))
        return normal, boxes, p.rect.width, p.rect.height


def attach(data):
    for s in data["spans"].values():
        k, n = s["doc"], s["page"]
        if not n:
            continue
        t = data["docs"][k]["pages"][str(n)][s["start"] : s["end"]]
        chars = "".join(c for c in t.casefold() if c.isalnum())
        text, boxes, w, h = page(k, n)
        if len(chars) < 7 or text.count(chars) != 1:
            continue
        i = text.index(chars)
        runs = []
        for x, y, r, b in boxes[i : i + len(chars)]:
            if runs and abs(runs[-1][1] - y) < 3 and x >= runs[-1][0]:
                runs[-1][2] = max(r, runs[-1][2])
                runs[-1][3] = max(b, runs[-1][3])
            else:
                runs.append([x, y, r, b])
        s["rects"] = [
            [
                round(a / w, 5),
                round(b / h, 5),
                round((c - a) / w, 5),
                round((d - b) / h, 5),
            ]
            for a, b, c, d in runs
        ]


if __name__ == "__main__":
    p = Path("web/data.json")
    data = json.loads(p.read_text(encoding="utf8"))
    attach(data)
    p.write_text(json.dumps(data, ensure_ascii=False), encoding="utf8")
    print(
        "Mapped",
        sum("rects" in x for x in data["spans"].values()),
        "of",
        len(data["spans"]),
    )
