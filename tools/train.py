"""Optional Colab training. Input JSONL must be split by judgment before use."""

import argparse, json
from pathlib import Path


def read(path):
    return [
        json.loads(line)
        for line in Path(path).read_text(encoding="utf8").splitlines()
        if line.strip()
    ]


def main():
    import torch, numpy as np
    from transformers import (
        AutoTokenizer,
        AutoModelForSequenceClassification,
        AutoModelForTokenClassification,
        DataCollatorWithPadding,
        DataCollatorForTokenClassification,
        TrainingArguments,
        Trainer,
        set_seed,
    )
    from sklearn.metrics import f1_score

    p = argparse.ArgumentParser()
    p.add_argument("task", choices=["roles", "ner", "rerank"])
    p.add_argument("train")
    p.add_argument("dev")
    p.add_argument("--checkpoint")
    a = p.parse_args()
    set_seed(42)
    train, dev = read(a.train), read(a.dev)
    if not train or not dev or {r["doc"] for r in train} & {r["doc"] for r in dev}:
        raise ValueError("Require distinct judgments")
    ner = a.task == "ner"
    labels = sorted({y for r in train for y in (r["tags"] if ner else [r["label"]])})
    if len(labels) < 2:
        raise ValueError("Need at least two classes")
    ids = {s: i for i, s in enumerate(labels)}
    tok = AutoTokenizer.from_pretrained(
        "law-ai/InLegalBERT",
        revision="b5ecfed8ed6cf9d25a3cb8225a8c52f161f7401a",
        use_fast=True,
        trust_remote_code=False,
    )

    def encode(r):
        if ner:
            if len(r["words"]) != len(r["tags"]):
                raise ValueError("Misaligned labels")
            x = tok(
                r["words"], is_split_into_words=True, truncation=True, max_length=256
            )
            previous = None
            target = []
            for i in x.word_ids():
                target.append(-100 if i is None or i == previous else ids[r["tags"][i]])
                previous = i
            x["labels"] = target
        else:
            x = tok(
                r["text"],
                r["passage"] if a.task == "rerank" else None,
                truncation=True,
                max_length=256,
            )
            x["labels"] = ids[r["label"]]
        return x

    cls = AutoModelForTokenClassification if ner else AutoModelForSequenceClassification
    model = cls.from_pretrained(
        "law-ai/InLegalBERT",
        revision="b5ecfed8ed6cf9d25a3cb8225a8c52f161f7401a",
        num_labels=len(labels),
        id2label=dict(enumerate(labels)),
        label2id=ids,
        trust_remote_code=False,
    )
    args = TrainingArguments(
        output_dir="checkpoints/" + a.task,
        per_device_train_batch_size=4,
        per_device_eval_batch_size=4,
        gradient_accumulation_steps=4,
        num_train_epochs=3,
        learning_rate=2e-5,
        eval_strategy="epoch",
        save_strategy="epoch",
        save_total_limit=2,
        load_best_model_at_end=True,
        metric_for_best_model="macro_f1",
        fp16=torch.cuda.is_available(),
        report_to="none",
    )

    def metrics(pred):
        y = pred.label_ids.ravel()
        h = np.argmax(pred.predictions, -1).ravel()
        m = y != -100
        return {"macro_f1": f1_score(y[m], h[m], average="macro", zero_division=0)}

    collator = DataCollatorForTokenClassification if ner else DataCollatorWithPadding
    trainer = Trainer(
        model=model,
        args=args,
        data_collator=collator(tok),
        train_dataset=list(map(encode, train)),
        eval_dataset=list(map(encode, dev)),
        compute_metrics=metrics,
    )
    trainer.train(resume_from_checkpoint=a.checkpoint)
    trainer.save_model(args.output_dir + "/best")
    tok.save_pretrained(args.output_dir + "/best")
    print(trainer.evaluate())


if __name__ == "__main__":
    main()
