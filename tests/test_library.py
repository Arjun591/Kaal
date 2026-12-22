"""Check provenance, data layers and reviewer boundaries offline."""

import json, hashlib, unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch
from tools import review

root = Path(__file__).resolve().parents[1]


def read(path):
    return json.loads((root / path).read_text(encoding="utf8"))


def digest(path):
    return hashlib.sha256((root / path).read_bytes()).hexdigest()


class LibraryTests(unittest.TestCase):
    def test_directory(self):
        d = read("web/index/directory.json")
        self.assertGreater(len(d["records"]), 10000)
        for year, receipt in d["sources"].items():
            self.assertEqual(receipt["sha256"], digest(f"sources/sc/{year}.parquet"))
            self.assertEqual(receipt, read(f"sources/sc/{year}.parquet.receipt"))
        ids = {(r[0], r[1]) for r in d["records"]}
        self.assertEqual(len(ids), len(d["records"]))

    def test_discovery_only(self):
        index = read("web/index/provisions.json")
        dated = read("web/data.json")["sections"]
        self.assertGreater(len(index), 1000)
        self.assertTrue(set(dated) <= set(index))
        self.assertEqual(len(dated), 20)
        for key, r in index.items():
            self.assertTrue(r[4] and r[3] > r[2])
            if r[1]:
                self.assertEqual(r[3] - r[2], len(r[4]))

    def test_archive(self):
        index = read("web/index/archive.json")
        all_files = set()
        candidates = {}
        for year, receipt in index["sources"].items():
            path = f"sources/sample/{year}.json"
            self.assertEqual(digest(path), receipt["sha256"])
            manifest = read(path)
            self.assertEqual(manifest["url"], receipt["url"])
            for item in manifest["records"]:
                sha = item["sha256"]
                if sha not in all_files and item["hits"]:
                    candidates[sha] = dict(**item, year=year)
                all_files.add(sha)
                for page, start, end, text, h in item["hits"]:
                    self.assertTrue(0 < page <= item["pages"])
                    self.assertEqual(len(text), end - start)
                    self.assertEqual(len(h), 64)
        self.assertEqual(index["processed"], len(all_files))
        self.assertGreater(len(all_files), 5000)
        self.assertEqual(index["rows"], list(candidates.values()))

    def test_local_originals(self):
        docs = read("web/index/judgments.json")
        self.assertEqual(len(docs), 52)
        for k, r in docs.items():
            folder = "review" if k.startswith("q") else "archive"
            self.assertEqual(digest(f"{folder}/{k}.pdf"), r["sha256"])

    def test_review_chain(self):
        with TemporaryDirectory() as tmp, patch.object(
            review, "LOG", Path(tmp) / "temp"
        ):
            review.append_event({"id": 1})
            review.append_event({"id": 2})
            review.LOG.write_bytes(
                review.LOG.read_bytes().replace(b'"id": 1', b'"id": 3')
            )
            with self.assertRaises(ValueError):
                review.check()
