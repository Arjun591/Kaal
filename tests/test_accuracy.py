import copy, unittest
from unittest.mock import patch
from evaluation.check import fixtures
from run import DATA, lookup
from guard import validate_records


class Safety(unittest.TestCase):
    def test_dates(self):
        cases = list(fixtures())
        self.assertGreaterEqual(len(cases), 100)
        for key, d, expected in cases:
            with self.subTest(key=key, date=d):
                value = lookup(key, d)
                self.assertEqual(value["status"], expected)
                if expected in (
                    "Outside coverage",
                    "Not yet enacted",
                    "Enacted · not in force",
                    "Repealed · see savings",
                    "Before insertion",
                ):
                    self.assertFalse(value["text"])

    def test_bad_spans(self):
        d = copy.deepcopy(DATA)
        next(iter(d["spans"].values()))["end"] = 10**7
        with self.assertRaises(ValueError):
            validate_records(d)

    def test_wrong_attribution(self):
        d = copy.deepcopy(DATA)
        d["cases"][0]["passages"][0][2] = d["cases"][1]["passages"][0][2]
        with self.assertRaises(ValueError):
            validate_records(d)

    def test_missing_receipt(self):
        d = copy.deepcopy(DATA)
        d["docs"]["raja"]["url"] = ""
        with self.assertRaises(ValueError):
            validate_records(d)

    def test_catalogue_drift(self):
        with patch("catalog.section", return_value={}):
            with self.assertRaises(ValueError):
                lookup("NI 148", "2018-09-01")

    def test_no_live_certification(self):
        for k in DATA["sections"]:
            self.assertFalse(lookup(k, DATA["sections"][k]["until"])["live_verified"])
