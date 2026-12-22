"""CPU-only experiment. Run from VS Code. No cloud account or network required."""

from pathlib import Path
from collections import Counter
import argparse, json, re, os

os.environ["OPENBLAS_NUM_THREADS"] = "1"
os.environ["MKL_NUM_THREADS"] = "1"
import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import classification_report, confusion_matrix
import sklearn

ROOT = Path(__file__).resolve().parent
OUT = ROOT / "output"
LABELS = ["argument", "issue", "order", "reasoning"]


def read(split):
    path = ROOT / "data" / (split + ".jsonl")
    return [json.loads(line) for line in path.read_text(encoding="utf8").splitlines()]


def check():
    seen, texts = set(), set()
    for name in ("train", "dev", "test"):
        rows = read(name)
        docs = {r["doc"] for r in rows}
        if docs & seen or set(x["label"] for x in rows) != set(LABELS):
            raise ValueError("Repeated document across splits or missing class")
        seen.update(docs)
        for r in rows:
            text = re.sub("[^a-z]", "", r["text"].lower())
            if (
                text in texts
                or r["end"] - r["start"] != len(r["text"])
                or r["cue"] not in r["text"]
            ):
                raise ValueError("Duplicate or inconsistent record")
            texts.add(text)
        print(name, len(docs), "PDFs", dict(Counter(x["label"] for x in rows)))


def score(gold, pred):
    report = classification_report(
        gold, pred, labels=LABELS, output_dict=True, zero_division=0
    )
    return dict(
        report=report,
        labels=LABELS,
        matrix=confusion_matrix(gold, pred, labels=LABELS).tolist(),
    )


def train():
    check()
    train_rows, dev = read("train"), read("dev")
    words = TfidfVectorizer(
        token_pattern=r"[a-z0-9]{2,}", max_features=12000, lowercase=True
    )
    X = words.fit_transform([r["text"] for r in train_rows])
    y = [r["label"] for r in train_rows]
    model = LogisticRegression(
        class_weight="balanced", max_iter=500, random_state=42
    ).fit(X, y)
    pack = dict(
        format="kaal-role-1",
        labels=model.classes_.tolist(),
        terms=words.get_feature_names_out().tolist(),
        idf=words.idf_.tolist(),
        weights=model.coef_.tolist(),
        bias=model.intercept_.tolist(),
    )
    OUT.mkdir(exist_ok=True)
    (OUT / "roles.json").write_text(
        json.dumps(pack, separators=(",", ":")), encoding="utf8"
    )
    gold = [r["label"] for r in dev]
    pred = model.predict(words.transform([r["text"] for r in dev]))
    result = dict(
        sklearn=sklearn.__version__,
        target="automatic labels only",
        baseline=score(gold, [Counter(y).most_common(1)[0][0]] * len(gold)),
        model=score(gold, pred),
    )
    (OUT / "development.json").write_text(json.dumps(result, indent=2))
    print("Development macro F1 against automatic labels only")
    for name in ("baseline", "model"):
        print(name, round(result[name]["report"]["macro avg"]["f1-score"], 4))
    print("Development only. Run training/predict.py in VS Code to try the model.")


def predict(rows):
    m = json.loads((OUT / "roles.json").read_text())
    vocab = {t: i for i, t in enumerate(m["terms"])}
    vectorizer = TfidfVectorizer(token_pattern=r"[a-z0-9]{2,}", vocabulary=vocab)
    vectorizer.idf_ = np.array(m["idf"])
    matrix = vectorizer.transform([r["text"] for r in rows])
    scores = matrix @ np.array(m["weights"]).T + m["bias"]
    return [m["labels"][i] for i in scores.argmax(axis=1)]


def evaluate(reviewed=False):
    rows = read("test")
    if reviewed:
        labels = json.loads((OUT / "review.json").read_text())
        rows = [
            dict(r, label=labels[r["id"]])
            for r in rows
            if labels.get(r["id"]) in LABELS
        ]
        if not rows:
            raise ValueError("Review passages first")
    pred = predict(rows)
    result = score([r["label"] for r in rows], pred)
    result["target"] = (
        "accepted human labels only" if reviewed else "automatic labels only"
    )
    result["n"] = len(rows)
    if reviewed:
        result["other_or_uncertain"] = sum(x == "other" for x in labels.values())
        print("Uncertain or other excluded",result["other_or_uncertain"])
    if not reviewed:
        masked = [dict(r, text=r["text"].replace(r["cue"], " ")) for r in rows]
        result["with_cue_removed"] = score([r["label"] for r in rows], predict(masked))
        print(
            "After removing labelling phrases",
            result["with_cue_removed"]["report"]["macro avg"]["f1-score"],
        )
    result["errors"] = [
        dict(id=r["id"], expected=r["label"], predicted=p)
        for r, p in zip(rows, pred)
        if r["label"] != p
    ]
    path = OUT / ("reviewed.json" if reviewed else "test.json")
    path.write_text(json.dumps(result, indent=2))
    print(
        result["target"],
        len(rows),
        "cases of classification. Macro F1",
        result["report"]["macro avg"]["f1-score"],
    )
    print(path)


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument(
        "action",
        nargs="?",
        default="train",
        choices=["train", "check", "test", "reviewed"],
    )
    action = p.parse_args().action
    if action == "train":
        train()
    elif action == "check":
        check()
    else:
        evaluate(action == "reviewed")
