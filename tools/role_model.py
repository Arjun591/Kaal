"""Binary word features, development evaluation grouped by source decision."""

from pathlib import Path
from sklearn.feature_extraction.text import CountVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import LeaveOneGroupOut, cross_val_predict
from sklearn.metrics import confusion_matrix, f1_score
from sklearn.pipeline import make_pipeline
import json

root = Path(__file__).resolve().parents[1]
rx = r"[a-z0-9]+"


def train():
    rows = [
        json.loads(s)
        for f in sorted((root / "experiment/roles").glob("*.jsonl"))
        for s in f.read_text(encoding="utf8").splitlines()
    ]
    X = [r["text"] for r in rows]
    y = [r["label"] for r in rows]
    g = [r["doc"] for r in rows]
    model = make_pipeline(
        CountVectorizer(binary=True, token_pattern=rx),
        LogisticRegression(max_iter=500, C=2),
    )
    pred = cross_val_predict(model, X, y, cv=LeaveOneGroupOut(), groups=g)
    model.fit(X, y)
    v, c = model.steps[0][1], model.steps[1][1]
    result = dict(
        labels=c.classes_.tolist(),
        base=c.intercept_.tolist(),
        weights=dict(zip(v.get_feature_names_out().tolist(), c.coef_.T.tolist())),
        matrix=confusion_matrix(y, pred).tolist(),
        f1=f1_score(y, pred, average="macro"),
        n=len(X),
        cases=len(set(g)),
    )
    (root / "web/index/roles.json").write_text(json.dumps(result))
    print(result["n"], result["matrix"], result["f1"])


if __name__ == "__main__":
    train()
