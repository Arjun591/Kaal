import unittest, hashlib, tempfile, json
from pathlib import Path
from run import DATA, lookup, ROOT
from tools import review, validate, oracle


class Checks(unittest.TestCase):
    def test_files(self):
        for k, d in DATA["docs"].items():
            path = ROOT.parent / "archive" / (k + (".html" if k == "bns" else ".pdf"))
            self.assertEqual(d["sha256"], hashlib.sha256(path.read_bytes()).hexdigest())

    def test_pages(self):
        for name, h in DATA["pageHashes"].items():
            self.assertEqual(
                h, hashlib.sha256((ROOT / "pages" / name).read_bytes()).hexdigest()
            )

    def test_offsets(self):
        for i, s in DATA["spans"].items():
            t = DATA["docs"][s["doc"]]["pages"][str(s["page"])]
            self.assertTrue(0 <= s["start"] < s["end"] <= len(t))
            self.assertEqual(
                i, ".".join(str(s[k]) for k in ("doc", "page", "start", "end"))
            )

    def test_boundary(self):
        for d, value in [
            ("2018-08-01", "Not yet enacted"),
            ("2018-08-02", "Enacted · not in force"),
            ("2018-08-31", "Enacted · not in force"),
            ("2018-09-01", "In force"),
            ("2026-01-01", "Outside coverage"),
        ]:
            result = lookup("NI 143A", d)
            self.assertEqual(result["status"], value)
            self.assertEqual(bool(result["text"]), value == "In force")

    def test_cutover(self):
        self.assertFalse(lookup("IPC 302", "2024-07-01")["text"])
        self.assertEqual(len(lookup("BNS 106", "2024-07-01")["text"]), 1)
        self.assertIn("repealed", lookup("BNS 358", "2024-07-01")["text"][0]["text"])

    def test_unknown(self):
        with self.assertRaises(KeyError):
            lookup("NI 999", "2024-07-01")
        with self.assertRaises(ValueError):
            lookup("NI 148", "2024-02-31")

    def test_reject(self):
        for raw in [
            '{"span_ids":["X"],"label":"related"}',
            '{"span_ids":[],"label":"supports"}',
            '{"span_ids":[],"label":"abstain","quote":"fake"}',
            '{"label":"related","label":"abstain","span_ids":[]}',
        ]:
            with self.assertRaises(ValueError):
                validate.select(raw, {"Y"})

    def test_valid(self):
        self.assertEqual(
            validate.select('{"label":"related","span_ids":["Y"]}', {"Y"}), ["Y"]
        )

    def test_role(self):
        for case in DATA["cases"]:
            for _, role, i in case["passages"]:
                self.assertIn(role, ["Analysis", "Holding"])
                self.assertEqual(DATA["spans"][i]["doc"], case["id"])

    def test_oracle_disagreement(self):
        self.assertFalse(oracle.check("NI 148", b"a", b"b")["byte_exact"])

    def test_changed(self):
        self.assertEqual(
            review.propose("raja", ROOT / "index.html")["state"],
            "quarantine for review",
        )


if __name__ == "__main__":
    unittest.main()
