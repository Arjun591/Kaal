from pathlib import Path
import unittest, json, hashlib, gzip

root = Path(__file__).resolve().parents[1]


class EditionChecks(unittest.TestCase):
    def test_all_volumes(self):
        index = root / "web/index"
        rows = json.loads((index / "volumes.json").read_text())
        self.assertGreaterEqual(len(rows), 5000)
        self.assertEqual(len({r["sha256"] for r in rows}), len(rows))
        groups = {}
        for r in rows:
            groups.setdefault(r["book"], []).append(r)
        for k, group in groups.items():
            with gzip.open(index / (k + ".gz"), "rt", encoding="utf8") as src:
                book = json.load(src)
            for r in group:
                pages = book[r["sha256"]]
                self.assertEqual(len(pages), r["pages"])
                self.assertEqual(pages[0][:175], r["title"])
                self.assertEqual(
                    hashlib.sha256("\n".join(pages).encode()).hexdigest(), r["textHash"]
                )

    def test_manifest(self):
        for name, h in json.loads(
            json.loads((root / "release.json").read_text())["manifest"]
        ):
            self.assertEqual(
                hashlib.sha256((root / name).read_bytes()).hexdigest(), h, name
            )

    def test_role_data(self):
        r = json.loads((root / "web/index/roles.json").read_text())
        self.assertEqual(sum(map(sum, r["matrix"])), r["n"])
        self.assertEqual(r["cases"], 9)
