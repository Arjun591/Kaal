"""Offline MiniLM index for curated court passages. No user queries."""

import json
from pathlib import Path
import numpy as np
import onnxruntime as ort
from tokenizers import BertWordPieceTokenizer

web = Path(__file__).resolve().parents[1] / "web"
d = json.loads((web / "data.json").read_text(encoding="utf8"))
tokenizer = BertWordPieceTokenizer(str(web / "ml/vocab.txt"))
tokenizer.enable_truncation(256)
s = ort.InferenceSession(str(web / "ml/mini.onnx"), providers=["CPUExecutionProvider"])


def embed(text):
    t = np.array([tokenizer.encode(text).ids], dtype=np.int64)
    a = s.run(
        None,
        {
            "input_ids": t,
            "attention_mask": np.ones_like(t),
            "token_type_ids": np.zeros_like(t),
        },
    )[0][0].mean(0)
    return np.round(a / np.linalg.norm(a), 6).tolist()


def quote(i):
    p = d["spans"][i]
    return d["docs"][p["doc"]]["pages"][str(p["page"])][p["start"] : p["end"]]


if __name__ == "__main__":
    idx = {i: embed(quote(i)) for c in d["cases"] for k, r, i in c["passages"]}
    (web / "ml/index.json").write_text(json.dumps(idx))
    print(len(idx), "vectors")
