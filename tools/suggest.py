"""Tiny parameter-efficient InLegalBERT experiment. Run with a local base checkpoint directory."""

from pathlib import Path
import sys, json, hashlib
import torch
from torch import nn
from transformers import BertTokenizerFast, BertModel

torch.manual_seed(107)
torch.set_num_threads(3)
root = Path(__file__).resolve().parents[1]
base = Path(sys.argv[1])
if (
    hashlib.sha256((base / "pytorch_model.bin").read_bytes()).hexdigest()
    != "4c5b13086a73147b272595d98434896cf736227881dd6e8f5d71927b0d63f4c5"
):
    raise ValueError("Unexpected base model")
from safetensors.torch import load_file

labels = ["heading", "reasoning", "order"]
tok = BertTokenizerFast.from_pretrained(base, revision="b5ecfed8ed6cf9d25a3cb8225a8c52f161f7401a", local_files_only=True)
model = BertModel.from_pretrained(base, revision="b5ecfed8ed6cf9d25a3cb8225a8c52f161f7401a", local_files_only=True, weights_only=True).eval()
delta = load_file(str(root / "experiment/role-delta.safetensors"))
model.encoder.layer[-1].load_state_dict(
    {k[6:]: v for k, v in delta.items() if k.startswith("layer.")}, strict=False
)
head = nn.Sequential(nn.LayerNorm(768), nn.Linear(768, 3)).eval()
head.load_state_dict({k[5:]: v for k, v in delta.items() if k.startswith("head.")})
out = root / "private/suggestions"
out.mkdir(exist_ok=True, parents=True)
with torch.no_grad():
    for f in sorted((root / "private/queue").glob("*.json")):
        d = json.loads(f.read_text(encoding="utf8"))
        rows = []
        for i in range(0, len(d["paragraphs"]), 8):
            items = d["paragraphs"][i : i + 8]
            texts = [d["pages"][x["page"] - 1][x["start"] : x["end"]] for x in items]
            b = tok(
                texts,
                padding=True,
                truncation=True,
                max_length=112,
                return_tensors="pt",
            )
            w = b["attention_mask"].unsqueeze(-1)
            logits = head((model(**b).last_hidden_state * w).sum(1) / w.sum(1))
            for p, prob in zip(items, logits.softmax(1)):
                rows.append(
                    dict(
                        **p,
                        suggestion=(
                            labels[int(prob.argmax())]
                            if float(prob.max()) >= 0.8
                            else "abstain"
                        ),
                        score=round(float(prob.max()), 4)
                    )
                )
        (out / f.name).write_text(
            json.dumps(
                dict(doc=d["doc"], sha256=d["sha256"], approved=False, rows=rows),
                indent=2,
            ),
            encoding="utf8",
        )
        print(f.stem, len(rows))
