# Optional Colab experiments

The browser includes MiniLM for retrieval. See RELEASE.md for the CPU role experiment. Only train after reviewing model, annotation and underlying judgment permissions. Do not upload confidential material. No dataset downloads happen when launching Kaal.

Use an isolated Colab notebook with GPU enabled. Copy tools/train.py and tools/training-requirements.txt into the same folder. Install the latter with pip. Provide one JSON record per line in train.jsonl and dev.jsonl. Split by judgment before sampling. Hold out a separate unseen test set. Synthetic format examples follow.

- roles uses {"doc":"demo-a","text":"The applicant submitted a claim.","label":"argument"}
- ner uses {"doc":"demo-b","words":["Sample","Court"],"tags":["B-COURT","I-COURT"]}
- rerank uses {"doc":"demo-c","text":"example question","passage":"example passage","label":"relevant"}

Supply all classes, including negatives. Do not treat every citation as positive evidence. Map OpenNyAI fields manually after inspecting the pinned dataset revision. Run `python train.py roles train.jsonl dev.jsonl`, replacing roles with ner or rerank as required. Resume with --checkpoint followed by a saved checkpoint directory. Copy checkpoints off the ephemeral runtime before it ends. Reduce batch size from 4 to 2 or 1 if needed. Maximum sequence length is 256 tokens. Long paragraphs need preprocessing to avoid losing evidence. NER scores are token macro F1 on first subword positions. Measure entity-level F1 separately.

Pinned InLegalBERT revision b5ecfed8ed6cf9d25a3cb8225a8c52f161f7401a. Model card lists MIT. OpenNyAI InLegalNER lists MIT and InRhetoricalRoles lists Apache 2.0. The full InLegalBERT base and OpenNyAI datasets are excluded. Verify upstream terms and provenance before use. Scripts have not been GPU tested. Training outputs are separate from the application.

Planned evaluation uses 50 reviewed judgments, 30 handmade queries and at least 100 expert-labelled pairs before attempting stance classification. Report per-field accuracy and missingness, macro F1, recall at k, wrong-support and abstention rates. Separately measure exact matches per Act, link and quote fidelity, speaker attribution, citation precision and recall, injection success and page latency. The separate development probes in retrieval.json are preliminary. Independent evaluation remains open.

## 0.7 experiments

The new result in experiment/crossval.json is obtained with python tools/crossval.py PATH_TO_BASE. Use the same trusted checkpoint as pilot.py. This run held out each of the nine documents once, using a new small classifier, a copy of the original final transformer layer, and eight other documents for every fold. Shared cached features are from the frozen lower layers. A CPU run classified 33 of 35 excerpts correctly, pooled macro F1 0.9423. Benchmarks reuse author-selected excerpts and approximate classes, so they cannot measure accuracy on general paragraphs. Inspect the two errors in crossval.json.

The separate Kaal_roles.ipynb uses tools/train.py, tools/training-requirements.txt and experiment/roles/*.jsonl. Recreate those files with python tools/prepare_roles.py. The five training decisions supply 18 excerpts, two validation decisions supply nine, and two test decisions supply eight. Checkpointing and optional resume are available. The notebook cells were syntax checked but no Colab GPU training was run. This split reuses the pilot corpus and is exploratory. New independent labels are needed to assess improvements. Do not upload your local files beyond the five listed public training inputs, and check their permissions first.
