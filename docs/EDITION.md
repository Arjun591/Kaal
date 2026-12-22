# Kaal 1.0 • Local release candidate

## A first investigation

1. Open Library → Acts, search IPC 302 and open View page. Use arrows, page input, zoom or text search. The viewer checks the bytes before rendering. Original PDF downloads the complete stored document. BNS headings come from an HTML source. Publisher links leave the app.
2. Return to Library. Clear the search when changing collections if you want to browse everything. Verify tries case title, case ID or citation with punctuation normalized. Passage matching is case sensitive on a single whitespace-normalized page. Try 2024 INSC 199. A catalogue hit cannot authenticate the proposition or establish that an authority is current.
3. In Research select NI 143A. Search “is interim compensation mandatory” with Hybrid + cross-encoder. Open Why this result? and remove the strongest keyword in the explanation. That experiment repeats BM25 alone. It does not explain the neural score.
4. Open Judgment X-Ray and add a second decision. Expand the shared language comparison, check the passages and look at Trace citations. Each step follows a selected incoming or outgoing link. The list of matched words cannot establish inconsistency, adverse treatment or applicability. X-Ray automatic fields are regex contexts capped at three matches on separate pages per category. Speaker, role, confidence and statute version need human review.
5. Open Reader → History to see legislation and selected dated decisions separately. Add a section to Watchlist. Open the same loopback address in later editions and revisit Watchlist to compare the local section and source fingerprints. This feature stores only opted-in keys and hashes in localStorage. It has no background checks or emails.
6. Try Lint on a short public scanned PDF with English OCR selected. Up to six low-text pages (under 15 extracted characters) use the bundled English model. Verify each line against the original. One clean test image is a functionality check, not a recognition accuracy estimate.

## Scope and reproduction

| Collection | What the count means |
|---|---|
| 1,086 | Reference index entries from two PDF contents lists and one HTML reference. 573 IPC, 155 NI, 358 BNS. Extraction can omit or combine headings. |
| 20 | Selected Reader section records across those Acts. Date coverage differs by provision. Two audited NI bodies still fail literal comparison. |
| 10,819 | Metadata rows with a title and English availability in the 2011–2024 Supreme Court catalogue partitions, indexed by zero-based row and field. |
| 6,226 | Distinct PDF hashes screened across 26 selected English TAR partitions. Dates of partitions cannot establish decision dates. |
| 1,031 | Files with possible IPC or Negotiable Instruments Act mentions. At most three short page contexts per file. False positives and missing matches are expected. |
| 52 | Full local court PDFs with page search, including 43 awaiting review and 9 with manually selected Research excerpts. |

Never sum these counts. Discovery cannot publish into Research, support a stance or establish law in force. All material is live-unverified. Excerpt IDs refer to normalized page text unless otherwise indicated. Statute index offsets refer to raw PyMuPDF page output or decoded HTML before tag removal. Directory fields use row provenance. Screened archives retain member offsets, filenames, PDF fingerprints, normalized page hashes and excerpts. The outer digest is of the local manifest. The multi-gigabyte TAR files are excluded. The archive source link can start a large download. The evidence pack is limited to selected Reader and Research sources.

From the project root with Python 3.12, PyMuPDF 1.26.6 and PyArrow 26.0.1 in a separate curator environment, run `python tools/library_index.py` for the headings, full page text and catalogue. Run `python tools/archive_index.py` for screened excerpts. Run `python catalog.py` for SQLite. Browser use requires none of those build packages. Only handle reviewed inputs in an isolated environment. To screen another locally downloaded partition use `python tools/import_tar.py --help`. Inspect private/pending output before manually copying approved manifests to sources/sample. Never use that process to promote excerpts to legal authority.

## Evaluation

Run `python -m unittest discover -s tests -v`. Browser checks need Playwright, Chromium, Pillow, python-docx and reportlab. Start the desk and run `python tests/v1.py` and `python tests/rerank.py` on Linux. The development benchmark searches across the nine cases, with one intended decision per query. The normal UI restricts results by section. See rerank.json for each query.

| Search | First of 30 | Top three of 30 |
|---|---:|---:|
| BM25 | 23 | 27 |
| MiniLM | 25 | 27 |
| Hybrid | 25 | 29 |
| Hybrid then cross-encoder | 24 | 30 |

The cross-encoder reorders up to ten passages. Scores are uncalibrated. Token limits can truncate passages. Hybrid remains the default. Ask Kaal only attempts a browser-provided local model if already available. It accepts a constrained action and IDs of words the user entered, then asks for confirmation. An unavailable model falls back to rules. The fallback and invalid JSON object rejection were exercised. An actual browser generator was unavailable for evaluation.

Independent review remains at zero. No trained legal NER model, completed InLegalBERT fine-tune, automatic determination of the statute version interpreted, stance classification, automatic conflict verdict, unattended legal updates, paid accounts, or production deployment is included. Use the training notebook as an experiment. First ask a law student to review the blank worksheet and a lawyer to check source rights, sensitive data and the gaps in commencement evidence.
