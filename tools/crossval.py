"""Tiny parameter-efficient InLegalBERT experiment. Run with a local base checkpoint directory."""

from pathlib import Path
import sys, json, hashlib
import torch
from torch import nn
from transformers import BertTokenizerFast, BertModel
from copy import deepcopy
from sklearn.metrics import classification_report

torch.manual_seed(107)
torch.set_num_threads(3)
root = Path(__file__).resolve().parents[1]
base = Path(sys.argv[1])
if (
    hashlib.sha256((base / "pytorch_model.bin").read_bytes()).hexdigest()
    != "4c5b13086a73147b272595d98434896cf736227881dd6e8f5d71927b0d63f4c5"
):
    raise ValueError("Unexpected base model")
d = json.loads((root / "web/data.json").read_text(encoding="utf8"))
labels = ["heading", "reasoning", "order"]


def quote(s):
    p = d["spans"][s]
    return d["docs"][p["doc"]]["pages"][str(p["page"])][p["start"] : p["end"]]


examples = []
for c in d["cases"]:
    for sid, y in [(c["fields"]["Parties"], 0), (c["fields"]["Order"], 2)] + [
        (p[2], 1) for p in c["passages"]
    ]:
        examples.append(
            dict(
                id=sid,
                doc=c["id"],
                target=y,
            )
        )
tok = BertTokenizerFast.from_pretrained(
    base, revision="b5ecfed8ed6cf9d25a3cb8225a8c52f161f7401a", local_files_only=True
)
model = BertModel.from_pretrained(
    base,
    revision="b5ecfed8ed6cf9d25a3cb8225a8c52f161f7401a",
    local_files_only=True,
    weights_only=True,
).eval()
model.requires_grad_(False)
batch = tok(
    [quote(z["id"]) for z in examples],
    padding=True,
    max_length=112,
    truncation=True,
    return_tensors="pt",
)
with torch.no_grad():
    hidden = torch.cat(
        [
            model(
                **{k: v[i : i + 6] for k, v in batch.items()}, output_hidden_states=True
            ).hidden_states[-2]
            for i in range(0, len(examples), 6)
        ]
    )
mask = (1.0 - batch["attention_mask"].float()[:, None, None, :]) * -10000.0
# Use one fold per decision. Cache only frozen lower-layer outputs.

device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
hidden = hidden.to(device)
mask = mask.to(device)
batch["attention_mask"] = batch["attention_mask"].to(device)
y = torch.tensor([x["target"] for x in examples], device=device)
out = root / "experiment"
out.mkdir(exist_ok=True)
pred = [-1] * len(examples)
for fold, doc in enumerate(sorted({x["doc"] for x in examples})):
    torch.manual_seed(107 + fold)
    last = deepcopy(model.encoder.layer[-1]).to(device)
    for name, p in last.named_parameters():
        p.requires_grad_("bias" in name or "LayerNorm" in name)
    head = nn.Sequential(
        nn.LayerNorm(hidden.shape[-1]), nn.Linear(hidden.shape[-1], 3)
    ).to(device)
    train = torch.tensor(
        [i for i, x in enumerate(examples) if x["doc"] != doc], device=device
    )
    test = torch.tensor(
        [i for i, x in enumerate(examples) if x["doc"] == doc], device=device
    )
    opt = torch.optim.AdamW(
        [
            p
            for p in list(last.parameters()) + list(head.parameters())
            if p.requires_grad
        ],
        lr=0.002,
    )

    def logits(idx):
        z = last(hidden[idx], attention_mask=mask[idx])[0]
        w = batch["attention_mask"][idx].unsqueeze(-1)
        return head((z * w).sum(1) / w.sum(1))

    for epoch in range(12):
        for ids in train[torch.randperm(len(train), device=device)].split(8):
            opt.zero_grad()
            loss = nn.functional.cross_entropy(logits(ids), y[ids])
            loss.backward()
            opt.step()
    with torch.no_grad():
        for i, v in zip(test.tolist(), logits(test).argmax(1).tolist()):
            pred[i] = v
    print("Held out", doc, len(test))
report = classification_report(
    y.cpu(), pred, target_names=labels, output_dict=True, zero_division=0
)
for row, v in zip(examples, pred):

    row.update(held_out=row["doc"], prediction=labels[v], target=labels[row["target"]])
(out / "crossval.json").write_text(
    json.dumps(dict(report=report, examples=examples), indent=2)
)
print(report)
