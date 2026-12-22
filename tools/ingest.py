"""Candidate generation for manually approved, public English judgment PDFs."""

import re, hashlib, datetime, json, sys
from pathlib import Path
from urllib.parse import urlsplit
from pypdf import PdfReader

CITE = re.compile(r"(?i)\b(?:section|sec\.)\s*(138|139|140|141|142A?|143A?|147|148)\b")
ACT = re.compile(r"(?i)negotiable instruments act|\bN\.?\s*I\.? Act")


def extract(path, url, fetched):
    u = urlsplit(url)
    if u.scheme != "https" or u.netloc != "api.sci.gov.in":
        raise ValueError("Use original Supreme Court URL")
    if datetime.datetime.fromisoformat(fetched).tzinfo is None:
        raise ValueError("Include timezone")
    if path.stat().st_size > 16000000:
        raise ValueError("Too large")
    pdf = PdfReader(path)
    if len(pdf.pages) > 300:
        raise ValueError("Review long judgment manually")
    pages = [" ".join(p.extract_text().split()) for p in pdf.pages]
    spans = []
    if ACT.search(" ".join(pages)):
        for n, t in enumerate(pages, 1):
            for m in CITE.finditer(t):
                spans.append(
                    dict(
                        page=n,
                        start=m.start(),
                        end=m.end(),
                        candidate=m[1],
                        role="unknown",
                    )
                )
    return dict(
        url=url,
        fetched=fetched,
        sha256=hashlib.sha256(path.read_bytes()).hexdigest(),
        candidates=spans,
        needs_ocr=[n for n, t in enumerate(pages, 1) if len(t) < 30],
        pages=pages,
        approved=False,
    )


if __name__ == "__main__":
    _, path, url, stamp = sys.argv
    print(json.dumps(extract(Path(path), url, stamp)))
