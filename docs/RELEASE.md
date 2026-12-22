# Kaal 1.0

See [1.0 walkthrough and limitations](EDITION.md). The following notes describe the earlier 0.7 baseline.

# Kaal 0.7

## Reader

A date lookup and a timeline stop are different. The timeline stores an ordered list of events linked to evidence. Its range value is an integer index into that list. Dates such as the day before an insertion are still available through Compare. Single events appear without a slider. A snapshot with no documented event has no timeline.

There are 20 selected records across three Acts. Both audited NI sections still fail literal comparison. The new check separately tests whether removing whitespace and extra parenthetical Act references from the extracted bodies accounts for the difference. It never changes the text or upgrades the verification label. No Act-wide accuracy estimate is available. See the coverage table in README.md for missing instruments.

## Citations

Start with a section or case, inspect one passage, then follow the link. Only edges with a source span are shown. An adjacency list stores each edge in both directions. Opening the explorer builds this list in linear time in the number of records and links. Each view sorts only the filtered neighbours and shows five at a time. The browser still loads the full sample. For a large corpus, split the static data by Act and decision, precompute both directions, index names and aliases, and fetch local pages on demand. Benchmark memory and latency before expanding.

## Retrieval on nine Supreme Court documents

The batch parser processed 274 pages. The 17 selected court passages are indexed separately from submissions. MiniLM uses mean pooling, L2 normalisation and cosine similarity. Hybrid adds reciprocal ranks with a constant of 10 and ignores dense contributions below 0.22. This threshold is heuristic. If WebAssembly fails, search explicitly falls back to BM25.

Run python tests/retrieval.py against the local server with Playwright installed. See retrieval.json for 30 developer-written probes across all sections with one intended decision each. In normal use Research first filters by section. The table counts queries whose intended decision appeared among the first one or three distinct decisions.

| Method | First | Top three |
|---|---:|---:|
| BM25 | 23 | 27 |
| MiniLM | 25 | 27 |
| Hybrid | 25 | 29 |

The author knew the documents. Several queries can have multiple relevant results. These probes measure implementation behaviour on this sample. Independent lawyer judgments, case-card accuracy and expert relevance labels remain outstanding.

The browser ships the quantized model and vocab from Xenova/all-MiniLM-L6-v2 revision 751bff37182d3f1213fa05d7196b954e230abad9, plus ONNX Runtime Web 1.22.0. See licence files and model-hashes.txt. After a corpus change run python tools/vectors.py with numpy, tokenizers and onnxruntime installed in a separate build environment. Rerun the tests. The browser tokenizer targets English.

## Offline role pilot

Use an isolated environment with tools/training-requirements.txt, safetensors and the trusted local law-ai/InLegalBERT directory at the revision in TRAINING.md. The 432 MB base stays outside the ZIP. The experiment ran on CPU using PyTorch 2.8 and Transformers 4.53.3. For Colab, use a private runtime with public data only and follow TRAINING.md for the larger GPU experiment. No GPU run is claimed.

1. Run python tools/pilot.py PATH_TO_BASE to repeat the small run. It overwrites experiment/pilot.json and role-delta.safetensors. Only final layer biases, layer norms and a three-way head are trained.
2. Run python tools/pipeline.py on the bundled archive. Run python tools/suggest.py PATH_TO_BASE to write separate private/suggestions files. These files have no publication route. The score is uncalibrated. The tool abstains below 0.8 and truncates at 112 tokens. Check every suggestion.
3. Inspect the split in experiment/pilot.json. The 27 training excerpts came from seven decisions. Eight test excerpts came from two other decisions. All eight matched their broad editorial labels, macro F1 1.00. Caption, reasoning and order are unusually easy to separate here. This cannot establish generalisation to arbitrary paragraphs, including counsel submissions. The role model never decides which passages count as authority.

## Interview questions

- Why can two dates be valid for comparison when only one appears on the slider?
- How would you measure whether hybrid retrieval helps on decisions outside these nine?

## Interface update

Use Aa in Reader or Research to change reading size. When the archive has no active text, the new explanation separates a missing date from a recorded repeal or a section awaiting insertion or commencement. Earlier and later text is explicitly labelled. The notice links to supporting excerpts. The archive remains unchanged.

In Research, try the suggested terms or type a question. Inspect matched page opens the source. In Lint, check a clause and select a highlighted match below the editor to jump to the corresponding review. Editing the input clears old matches. Load example replaces the current text. In Citations, follow a link and select an earlier step in the path to return. The path lasts until you leave and reopen Citations. Automatic transitions respect reduced motion. Replay stays manual so the selected legal date never advances by itself.

## 0.7 review and evaluation

Run python -m unittest discover -s tests -v. Browser tests use Playwright with Chromium on the local server. tests/release.py additionally uses python-docx and reportlab to create ephemeral synthetic inputs in RAM. They are not source material. This test checks the History path, candidate download hash, local requests and Lint file handling. docs/*-07.txt contains the browser reports. The platform was Linux with Chromium 133, not a Windows laptop.

Use docs/review.csv to record human checks. Recreate an empty copy with python tools/review_sheet.py new-review.csv. The source PDFs are available in archive and review. For each fact, verify the source, page and exact offsets in the extracted page. Inspect direct language on the version interpreted and any qualifications. Leave unclear matters unverified. Check provenance, reuse rights and redactions before any wider distribution. A reviewer must explicitly curate a decision and rebuild the published dataset before Research can use it. The sheet has no write access to the application.

The SQLite database is compiled, not a store of user material. The browser fetches all candidate snippets at once and paginates locally. It does not load the PDF files until requested. For a much larger corpus the next step is local sharding or indexed paging. Do not publish this development service.
