"""Tiny parameter-efficient InLegalBERT experiment. Run with a local base checkpoint directory."""

from pathlib import Path
import sys, json, hashlib
import torch
from torch import nn
from transformers import BertTokenizerFast, BertModel
from safetensors.torch import save_file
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
                split="test" if c["id"] in ("director", "jamboo") else "train",
            )
        )
tok = BertTokenizerFast.from_pretrained(base, revision="b5ecfed8ed6cf9d25a3cb8225a8c52f161f7401a", local_files_only=True)
model = BertModel.from_pretrained(base, revision="b5ecfed8ed6cf9d25a3cb8225a8c52f161f7401a", local_files_only=True, weights_only=True).eval()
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
last = model.encoder.layer[-1]
# Train the final transformer's biases, both layer norms and a small classifier.
for name, p in last.named_parameters():
    p.requires_grad_("bias" in name or "LayerNorm" in name)
head = nn.Sequential(nn.LayerNorm(hidden.shape[-1]), nn.Linear(hidden.shape[-1], 3))
train = torch.tensor([i for i, v in enumerate(examples) if v["split"] == "train"])
test = torch.tensor([i for i, v in enumerate(examples) if v["split"] == "test"])
y = torch.tensor([v["target"] for v in examples])
opt = torch.optim.AdamW(
    [p for p in list(last.parameters()) + list(head.parameters()) if p.requires_grad],
    lr=0.002,
)


def logits(indices):
    out = last(hidden[indices], attention_mask=mask[indices])[0]
    weights = batch["attention_mask"][indices].unsqueeze(-1)
    return head((out * weights).sum(1) / weights.sum(1))


for epoch in range(12):
    for ids in train[torch.randperm(len(train))].split(8):
        opt.zero_grad()
        loss = nn.functional.cross_entropy(logits(ids), y[ids])
        loss.backward()
        opt.step()
with torch.no_grad():
    pred = logits(torch.arange(len(y))).argmax(1)
for row, v in zip(examples, pred.tolist()):
    row["prediction"] = labels[v]
    row["target"] = labels[row["target"]]
report = classification_report(
    y[test], pred[test], target_names=labels, zero_division=0, output_dict=True
)
params = {
    "layer." + n: p.detach() for n, p in last.named_parameters() if p.requires_grad
}
params.update({"head." + n: p for n, p in head.state_dict().items()})
out = root / "experiment"
out.mkdir(exist_ok=True)
save_file(params, str(out / "role-delta.safetensors"))
(out / "pilot.json").write_text(
    json.dumps(
        dict(
            report=report,
            examples=examples,
            trainable=sum(p.numel() for p in params.values()),
        ),
        indent=2,
    )
)
print(len(train), len(test), report)
