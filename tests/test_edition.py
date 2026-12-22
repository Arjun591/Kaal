import unittest
from run import DATA, lookup
from tools.detect import candidates


class Edition(unittest.TestCase):
    def test_target(self):
        self.assertEqual(
            {k[3:] for k in DATA["sections"] if k.startswith("NI ")},
            set("138 139 140 141 142 142A 143 143A 147 148".split()),
        )

    def test_changes(self):
        old = lookup("NI 142", "2015-06-14")["text"]
        new = lookup("NI 142", "2015-06-15")["text"]
        self.assertNotIn(
            "The offence under section 138 shall be inquired",
            " ".join(s["text"] for s in old),
        )
        self.assertIn("The offence under section 138 shall be inquired", new[0]["text"])
        self.assertFalse(lookup("NI 142", "2015-06-16")["text"])

    def test_insertions(self):
        records = list(candidates(DATA))
        self.assertEqual(
            sorted(i["insert"] for i in records if "insert" in i),
            ["142A", "143A", "148"],
        )
        self.assertFalse(any(i["approved"] for i in records))

    def test_citation_graph(self):
        for c in DATA["cases"]:
            for other, sid in c.get("cites", {}).items():
                self.assertIn(other, [x["id"] for x in DATA["cases"]])
                self.assertEqual(DATA["spans"][sid]["doc"], c["id"])
            self.assertTrue(set(c["links"]) <= set(DATA["sections"]))

    def test_bounds(self):
        for s in DATA["spans"].values():
            for x, y, w, h in s.get("rects", []):
                self.assertTrue(0 <= x < x + w <= 1.001 and 0 <= y < y + h <= 1.001)
