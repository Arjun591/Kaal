# Kaal 2.6 accuracy report

This report measures software behaviour on the archived sample. No live legal certification or independent review was performed.

| Check | Result | Interpretation |
|---|---:|---|
| Python unit tests | 40 passed | Includes catalogue drift, missing receipts, source ownership and invalid offsets |
| Date regression fixtures | 104 passed | Reader and API agree on statuses and source IDs for 20 provisions. Expected statuses were transcribed from the previous archive |
| Stored excerpts | 118 matched | Browser quote hashes matched Python slices of the same extracted text. This cannot detect an OCR error shared by both |
| Archive integrity | 15 originals and 52 page files | Compared to stored SHA-256 values. URL and timestamp fields checked locally |
| Original downloads | 14 PDFs | Compared with archived bytes. One additional original is HTML |
| Evidence exports | 20 section checks | ZIP integrity and original hashes checked |
| Development search | 23 of 30 first, 24 of 30 in top five | One expected decision per question across nine selected judgments. Below the 90% target |
| Generated search variants | 70 of 70 | Fourteen known topics expressed in five citation formats. These are repeated patterns |
| Unsupported or ambiguous probes | 50 of 50 returned no selected passages | Ten query patterns with five suffixes. Does not measure every unsupported request |
| Human review | 0 of 50 | The CSV is an unfilled queue. No expert score is claimed |

## What went wrong

The six development misses are recorded in search-results.json. Four returned nothing, including requests using section numbers without an Act. Two returned other decisions, for “location of deposit” and “complainant unwilling to settle”. Read the original page before relying on a result. The initial stricter build reached 19 of 30 in the top five. We used these development prompts while adjusting retrieval. They cannot serve as an independent test. The old 2.5 hybrid benchmark reported 29 of 30 within three. The new safeguards lose recall on these prompts. There is no evidence of an overall legal accuracy gain.

The search checks for an explicit Act, restricts candidates to selected source-linked passages, requires overlap in the wording and ranks candidates locally. It can abstain for ambiguous references, date requests and excluded topics. A short list of out-of-scope terms is a safety heuristic and can exclude legitimate questions. Some accepted hits only match part of the wording. A search result cannot establish a holding, identify the law applicable to facts or confirm subsequent treatment.

## Statutory limits

The archive has two literal comparison records for the Negotiable Instruments Act, sections 143A and 148. Neither pair is identical. Differences include headings, cross-references and split words. The commencement notification is absent. Open the Reader margin and compare the archived wording. The remaining sections lack independent text comparisons. No current official exact-match rate can be given for any Act. Section 147 has a reference extract without an independent event source.

## Reproduce locally

Run **Kaal 7 - Check archived sources and dates** in VS Code, or run `python evaluation/check.py` at the project root. Run `python -m unittest discover -s tests -v` for unit tests. The browser tests are optional and need Playwright and Chromium installed in a development environment. With a local server on port 8765 run `python tests/accuracy_browser.py`, then `python evaluation/search.py`. Allow time between large runs for the local request budget to reset. The test runner writes new reports locally.

The review queue contains 50 public document identifiers, hashes and archive URLs. A reviewer must inspect each original and add one row per field with the page, offsets, speaker and decision. No legal interpretation should be inferred from a blank entry. Evaluate attribution separately, including quoted lower courts, parties and decisions cited by the present court. Live URL availability, fabrication rate, full historical completeness, Lint precision, uploaded document accuracy and independent legal relevance remain unmeasured.
