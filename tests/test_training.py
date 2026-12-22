"""Check provenance without installing ML packages."""
import unittest, json, gzip, re
from pathlib import Path
from collections import defaultdict

root = Path(__file__).resolve().parents[1]


class TrainingTests(unittest.TestCase):
    def test_weak_sources(self):
        index = root / "web/index"
        docs = {r["sha256"]: r for r in json.loads((index/"volumes.json").read_text())}
        grouped = defaultdict(list)
        splits, texts = {}, set()
        for split in ("train", "dev", "test"):
            f = root/"training/data"/(split+".jsonl")
            for line in f.read_text(encoding="utf8").splitlines():
                row = json.loads(line)
                self.assertEqual(row["quality"], "weak")
                self.assertEqual(splits.setdefault(row["doc"], split), split)
                text = re.sub("[^a-z]", "", row["text"].lower())
                self.assertNotIn(text, texts)
                texts.add(text)
                original = docs[row["doc"]]
                for key in ["file", "url", "fetched", "offset", "textHash"]:
                    self.assertEqual(row[key], original[key])
                grouped[original["book"]].append(row)
        self.assertEqual(len(texts),8253)
        self.assertEqual(len(splits),4928)
        for book, rows in grouped.items():
            with gzip.open(index/(book+".gz"),"rt",encoding="utf8") as f:
                pages = json.load(f)
            for r in rows:
                page = pages[r["doc"]][r["page"]-1]
                self.assertEqual(page[r["start"]:r["end"]],r["text"])
                self.assertIn(r["cue"], r["text"])

    def test_workspace(self):
        for f in (root/".vscode").glob("*.json"):
            self.assertIsInstance(json.loads(f.read_text()),dict)
