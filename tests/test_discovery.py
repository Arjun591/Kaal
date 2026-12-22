import json, math, unittest
from pathlib import Path

root = Path(__file__).resolve().parents[1]
data = json.loads((root/'web/data.json').read_text(encoding='utf8'))

class Discovery(unittest.TestCase):
    def test_event_stops(self):
        for key,row in data['sections'].items():
            stops = row['milestones']
            dates = [x[0] for x in stops]
            self.assertEqual(dates,sorted(set(dates)))
            for date,kind,sid in stops:
                self.assertIn(sid,row['evidence'])
                self.assertIn(date, [e[0] for e in row['events']])
            if key in ('NI 143A','NI 148'):
                self.assertEqual(dates,['2018-08-02','2018-09-01'])
            elif key in ('NI 142','NI 142A'):
                self.assertEqual(dates,['2015-06-15'])
            elif key.startswith('NI '):
                self.assertFalse(stops)
            else:
                self.assertEqual(dates,['2024-07-01'])

    def test_index(self):
        index=json.loads((root/'web/ml/index.json').read_text())
        self.assertEqual(set(index),{p[2] for c in data['cases'] for p in c['passages']})
        for sid,vector in index.items():
            self.assertIn(sid,data['spans'])
            self.assertEqual(len(vector),384)
            self.assertAlmostEqual(math.hypot(*vector),1,places=4)

    def test_role_split(self):
        examples=json.loads((root/'experiment/pilot.json').read_text())['examples']
        train={x['doc'] for x in examples if x['split']=='train'}
        test={x['doc'] for x in examples if x['split']=='test'}
        self.assertTrue(train and test and train.isdisjoint(test))
        for x in examples:
            self.assertEqual(data['spans'][x['id']]['doc'],x['doc'])
