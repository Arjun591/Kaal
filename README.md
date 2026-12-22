# Kaal

### Indian law through time.

A legal research prototype built to explore historical legislation,
analyse judicial decisions and retrieve source-backed legal evidence
using Natural Language Processing and Machine Learning.

![Kaal Homepage](docs/home25.png)

## Overview

Kaal investigates how temporal data modelling, information retrieval
and document intelligence can simplify legal research.

The project focuses on historical legislative changes, judicial
interpretation, document analysis and evidence traceability.

## Features

### Historical Legislation Reader
- Date-based statutory lookup
- Legislative amendment timelines
- Historical version comparison
- Provision status indicators
- Original document references

### Judgment X-Ray
- PDF-based judgment inspection
- Interactive document navigation
- Passage highlighting
- Local document processing
- OCR support

### Ask Kaal
- Natural-language research queries
- Keyword and semantic retrieval
- Hybrid search and reranking
- Source-backed results
- Insufficient-evidence handling

### Kaal Lint
- Statutory reference detection
- Outdated legal reference identification
- Legislative replacement comparisons
- PDF, DOCX and text document processing

### Evidence Management
- Original document downloads
- Evidence archive generation
- SHA-256 integrity verification
- Local bookmarks and research organisation

## System Architecture

```mermaid
flowchart TD
    A[Legal Documents] --> B[Text Extraction]
    B --> C[Document Processing]
    C --> D[Search Index]
    C --> E[Legislative Records]
    F[User Query] --> G[Query Processing]
    G --> H[Hybrid Retrieval]
    D --> H
    E --> H
    H --> I[Passage Ranking]
    I --> J[Evidence Validation]
    J --> K[Source-Linked Results]
```

## Technology Stack

| Category | Technologies |
|---|---|
| Backend | Python |
| Frontend | HTML, CSS, JavaScript |
| Database | SQLite |
| Machine Learning | Scikit-learn, NumPy |
| NLP | TF-IDF, BM25, MiniLM |
| Information Retrieval | Semantic Search, Hybrid Ranking |
| Model Inference | ONNX Runtime |
| Document Processing | PDF.js, Tesseract OCR |
| Testing | unittest, Playwright |
| Security | SHA-256, CSP, Input Validation |
| Development | Git, GitHub, VS Code |

## Machine Learning

The experimental classification pipeline uses TF-IDF and
multiclass Logistic Regression to classify legal passages
into four rhetorical roles.

- Argument
- Issue
- Reasoning
- Order

The model was trained using 8,253 automatically labelled
passages split by source document.

| Dataset | Passages |
|---|---:|
| Training | 6,601 |
| Validation | 827 |
| Testing | 825 |
| Total | 8,253 |

The model achieved a macro F1 of 0.9795 against automatically
generated test labels. Removing the labelling phrases reduced
macro F1 to 0.5854, demonstrating sensitivity to lexical shortcuts.

Independent human-labelled evaluation remains outstanding.

## Dataset Coverage

| Component | Count |
|---|---:|
| Judgment catalogue entries | 42,374 |
| Additional searchable transcripts | 6,423 |
| Locally archived judgment PDFs | 52 |
| Legislative reference entries | 1,086 |
| Dated legislative provisions | 20 |
| Curated research judgments | 9 |
| Supported Acts | 3 |

## Evaluation

Results from the v2.6 development release.

| Evaluation | Result |
|---|---:|
| Unit tests | 40/40 passed |
| Historical date regression checks | 104/104 |
| Stored quotation consistency checks | 118/118 |
| Unsupported query probes | 50/50 |
| Development search Hit@5 | 80% |

These results measure software behaviour on the local
development collection. Independent legal accuracy has
not been established.

## Project Structure

```text
Kaal/
├── web/           Frontend application
├── tools/         Data processing utilities
├── training/      Machine learning pipeline
├── evaluation/    Accuracy benchmarks
├── tests/         Automated tests
├── docs/          Documentation
├── run.py         Application server
├── catalog.py     Catalogue management
├── guard.py       Integrity validation
├── exports.py     Evidence export
└── SECURITY.md    Security documentation
```

## Local Development

Developed using Python and Visual Studio Code.

With the complete local distribution available:

```bash
python run.py
```

To train the experimental classification model:

```bash
python training/setup_env.py
python training/train.py
python training/train.py test
```

## Repository Distribution

Large datasets, original court documents, model weights,
generated indexes and third-party runtime bundles are
excluded from this repository.

The complete application requires additional local assets.
This repository primarily documents the source code,
architecture and research methodology.

## Security and Privacy

- Local document processing
- Read-only local application server
- Source integrity verification
- Content Security Policy
- Input validation
- Document size and processing limits
- No mandatory user accounts

## Limitations

- Limited historical legislative coverage
- Incomplete independent legal verification
- Experimental machine learning models
- Potential OCR and document extraction errors
- Limited independently evaluated research queries

## Project Status

Research prototype — v2.6.

Active development is currently paused.

## Author

**Arjun Sharma**

B.Tech Computer Science and Engineering

University of Petroleum and Energy Studies, Dehradun

## Disclaimer

This project was developed for educational and research
purposes. It does not provide legal advice. All legal
information should be independently verified against
authoritative sources.
