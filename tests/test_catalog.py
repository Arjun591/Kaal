import unittest, json, sqlite3, hashlib
from contextlib import closing
from pathlib import Path
import catalog
from tools.prepare_roles import prepare
from tempfile import TemporaryDirectory

root = catalog.BASE


class CatalogueChecks(unittest.TestCase):
    def test_sections_in_sync(self):
        data = json.loads((root / "web/data.json").read_text(encoding="utf8"))
        with closing(catalog.connect()) as db:
            self.assertEqual(db.execute("pragma integrity_check").fetchone()[0], "ok")
            for k, row in data["sections"].items():
                self.assertEqual(row, catalog.section(k))
                events = db.execute(
                    "select day,kind,source from events where section=? order by day",
                    (k,),
                ).fetchall()
                self.assertEqual(events, list(map(tuple, row["milestones"])))
            with self.assertRaises(sqlite3.OperationalError):
                db.execute("create table test(value)")

    def test_review_separation(self):
        with closing(catalog.connect()) as db:
            self.assertEqual(
                db.execute(
                    "select count(*) from passages join candidates on source=id"
                ).fetchone()[0],
                0,
            )
            self.assertGreater(
                db.execute(
                    "select count(*) from passages where passages match ?",
                    ("presumption",),
                ).fetchone()[0],
                0,
            )
            self.assertEqual(
                db.execute("select count(*) from passages").fetchone()[0], 17
            )

    def test_candidate_spans(self):
        records = catalog.get_report("queue")
        ids = {row["id"] for row in records}
        self.assertEqual(len(ids), catalog.get_report("metrics")["queue"])
        for doc in ids:
            d = json.loads(
                (root / "review" / (doc + ".json")).read_text(encoding="utf8")
            )
            self.assertFalse(d["approved"])
            self.assertEqual(
                hashlib.sha256(catalog.original_candidate(doc)).hexdigest(), d["sha256"]
            )
            for r in records:
                if r["id"] == doc:
                    self.assertEqual(
                        r["excerpt"], d["pages"][r["page"] - 1][r["start"] : r["end"]]
                    )
                    self.assertEqual(r["sha256"], d["sha256"])
                    self.assertEqual(r["url"], d["url"])
                    self.assertEqual(r["fetched"], d["fetched"])

    def test_splits(self):
        with TemporaryDirectory() as tmp:
            splits = prepare(Path(tmp))
            groups = [{r["sha256"] for r in v} for v in splits.values()]
            self.assertTrue(all(groups))
            self.assertEqual(sum(map(len, groups)), len(set.union(*groups)))

    def test_cv(self):
        d = json.loads((root / "experiment/crossval.json").read_text())
        self.assertEqual(len(d["examples"]), 35)
        self.assertTrue(all(x["doc"] == x["held_out"] for x in d["examples"]))
        self.assertEqual(len({x["doc"] for x in d["examples"]}), 9)
