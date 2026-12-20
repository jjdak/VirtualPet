"""Recheck prompts, grading and completeness on CPU. No inference required."""
import json
import sys
from pathlib import Path
import unittest

BASE=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(BASE/'src'))
from infer import questions, study, SPEC


class Inference(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.record=json.loads((BASE/'results/v1/raw/4B.json').read_text())
        assert cls.record['revision']==SPEC['revision']

    def test_previous_protocol(self):
        original=json.loads((study.BASE/'results/v2/raw/1.7B.json').read_text())
        spec=study.protocol('semantic')
        rows=self.record['rows']
        for q,r in zip(study.probes(original['data'],spec),rows,strict=True):
            self.assertEqual(q,{k:r[k] for k in q})
            if r['mode']=='choice':
                self.assertEqual(r['pick'],study.decode(q,r['raw'],r['finish'],spec))
        self.assertEqual(study.summary(rows),self.record['summary'])
        self.assertAlmostEqual(sum(r['ms'] for r in rows[64:72]),self.record['queue_ms'],delta=10)

    def test_all_proposals(self):
        table=self.record['policy']
        self.assertEqual(len({(q['key'],q['order']) for q in table}),96)
        self.assertEqual(study.stats(table),self.record['policyTiming'])
        for q,r in zip(questions(),table,strict=True):
            self.assertEqual(q,{k:r[k] for k in q})
            self.assertNotIn('步', q['user'])
            self.assertNotIn('小岚', q['user'])
