# Your first Kaal model in VS Code

The first task is sentence classification. Given a passage, suggest whether it records a party's argument, frames an issue, gives reasons or states an order. A sentence alone cannot establish who is speaking. Keep predictions in VS Code. The legal search index, statutory dates, evidence packs and uploaded documents are separate.

## From a Windows laptop

1. Install 64-bit Python 3.12 with the python command on PATH and the Microsoft Python extension in VS Code. Open the extracted **Kaal** folder with File → Open Folder. This must be the folder containing run.py, .vscode and training.
2. Press Ctrl+Shift+P → Tasks: Run Task → **Kaal 0 - Start Kaal**. Leave this integrated terminal open. If the browser does not open, use the address printed there. Stop an older server before starting another.
3. Run **Kaal 1 - Prepare training environment** once. This installs scikit-learn and its dependencies from pip into the project .venv. Internet is needed for installation only. Select .venv through Python: Select Interpreter for running individual scripts or debugging. No PowerShell activation, cloud account, GPU, notebook or API key is required.
4. Run **Kaal 2 - Train role model**. It validates the splits, trains on train.jsonl, checks development performance and writes output/roles.json and output/development.json. A sample run is already included. Training overwrites that run. Keep your own experiments in separate copies.
5. Run `.\.venv\Scripts\python.exe training/predict.py` in the integrated terminal. Use a public sentence. The classifier is separate from all user-facing features.
6. Run **Kaal 3 - Review held-out passages** to label sentences without seeing guesses or automatic labels. Type 1–5 then Enter. Type q to pause. Every response saves to output/review.json. Aim for 100 or more sentences across many decisions. Get a law student to separately review a fresh copy. Discuss disagreements. Do not use the test labels to train or tune.
7. Run **Kaal 4 - Evaluate reviewed labels** after reviewing. It only scores the four accepted classes. Count and disclose uncertain cases separately. **Kaal 5 - Evaluate automatic labels** reproduces the automatic test and the phrase-removal check. **Kaal 6 - Check release** runs application unit tests.

If VS Code cannot find python, reopen VS Code after installation. You can also run the following in its integrated PowerShell terminal from Kaal. If the Python launcher is installed, py -3.12 can replace python for the first two commands.

```powershell
python run.py
# Open a second integrated terminal for training.
python training/setup_env.py
.\.venv\Scripts\python.exe training/train.py
.\.venv\Scripts\python.exe training/review.py
.\.venv\Scripts\python.exe training/train.py reviewed
.\.venv\Scripts\python.exe training/train.py test
```

## What to label

Read the target between >>> and <<<. Use nearby lines for context. The examples below are invented teaching prompts and never enter the corpus.

| Key | Role | Question to ask |
|---|---|---|
| 1 | Argument | Is a party presenting a position? |
| 2 | Issue | Is this a question the deciding court needs to resolve? |
| 3 | Order | Is this court directing a concrete result? |
| 4 | Reasoning | Is the deciding court explaining why it reached its view? |
| 5 | Other or uncertain | Is this a quotation of another court, a fact, damaged text, a mixed passage or unclear attribution? |

If you cannot establish whose words these are, use 5. The model always chooses among four classes for recognised input. It has no trained “other” class. The review sample is drawn only from sentences that matched a rule. A stronger future test should also include randomly sampled non-matching sentences from entirely new judgments.

## Data card

Kaal 2.1 supplied 6,423 archived English Supreme Court transcripts. build.py selects sentences of 80–492 characters with exactly one matching role pattern, skips some sensitive patterns, removes duplicate normalised sentences, and takes at most one example per role per PDF. It checks the stored transcript hash first. The label is a rule's guess. The cue field records the phrase that triggered it. The patterns are visible at the top of build.py. These are historical transcripts, with potential OCR errors and quotations from other cases. The filters do not anonymise this dataset. Keep it local. Do not publish without checking permissions, privacy and attribution.

| Split | PDF hashes | Sentences | Argument | Issue | Order | Reasoning |
|---|---:|---:|---:|---:|---:|---:|
| Train | 3,942 | 6,601 | 1,760 | 1,403 | 1,025 | 2,413 |
| Development | 493 | 827 | 238 | 182 | 127 | 280 |
| Test | 493 | 825 | 214 | 169 | 123 | 319 |

The 8,253 rows in data/*.jsonl come from 4,928 unique PDF hashes. The split uses seed 42 and keeps each hash in just one split. Different PDFs may still reproduce the same decision or quote each other. The small pilot/ folder copies the older 35 selected examples for historical comparison only. Its label scheme differs. Do not combine the two.

Each row has doc (original PDF SHA-256), file (member name), offset (TAR byte position), url (source TAR), fetched (archived fetch timestamp), textHash (SHA-256 of pages joined with LF), page (one-based), start and end (Unicode offsets in the extracted page, zero-based and end exclusive), text, id, label, quality and cue. tests/test_training.py checks every page slice and source pointer. build.py can regenerate the splits from the included web/index volumes. Run it only on a copy because the original data files are signed.

Source credit goes to Vanga and contributors, Indian Supreme Court Judgments project, via the [AWS registry](https://registry.opendata.aws/indian-supreme-court-judgments/). The source collection is identified as [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) in the supplied archive credits. Changes include extraction, whitespace normalisation, filtering, automatic labels and data splits. See ../docs/ATTRIBUTION.md. This release uses no gated dataset.

## How to defend it in an interview

**Why train this first?** Distinguishing a lawyer's submission from the court's own reasoning is important in Judgment X-Ray. This narrow task is easy to inspect and cheap to train. Ask Kaal uses retrieval and displays stored passages. This experiment does not train a chatbot or assign legal authority.

**What does the code learn?** TF-IDF represents each sentence by word counts weighted toward less common terms. Only training sentences determine the vocabulary and weights. Each sentence becomes a unit-length vector. Logistic regression learns one set of weights per role and a bias. The highest weighted sum wins. Balanced class weights give relatively rare roles more influence. The standalone prediction script reads the exported numbers locally.

**How do we measure it?** Precision asks how often a predicted role is correct. Recall asks how many true examples of that role were found. F1 combines the two. Macro F1 gives each role equal weight. Rows of the confusion matrix are reference roles and columns are predictions. Check output/test.json for individual mistakes.

**What was observed?** On the automatic development labels, the always-majority baseline achieved macro F1 0.1265 and the trained model achieved 0.9790. On the automatic test labels, macro F1 was 0.9795. Removing the matching cue from each test sentence lowered it to 0.5854. Removing words also damages context, so this is a sensitivity check. The model learned many of the same cues as the rules. These numbers do not measure legal accuracy, ability to identify the speaker or agreement with experts. No human-reviewed score has been produced.

**What comes next?** Create a new manually annotated training set separate from the blind test. Include factual background, lower-court reasoning, quotations and unclear passages. Compare against the current model on independent judgments. Keep judgment labels out of evidence until speaker attribution and errors have been reviewed.
