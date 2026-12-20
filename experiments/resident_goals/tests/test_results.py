"""Offline check of archived G3 inputs and scores, without loading weights."""
from hashlib import sha256
import json
from pathlib import Path
import subprocess
import sys
import unittest

BASE = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BASE / 'src'))
import study


class CheckStudy(unittest.TestCase):
    def test_reference(self):
        self.assertEqual(study.rule(0, 0, False), 'none')
        self.assertEqual(study.rule(1, 1, False), 'none')
        self.assertEqual(study.rule(0, 2, False), 'space')
        self.assertEqual(study.rule(0, 2, True), 'none')
        self.assertEqual(study.rule(2, 0, False), 'food')

    def test_strict_decode(self):
        v1, v2 = map(study.protocol, ('probe', 'semantic'))
        q = {'keys': ['space', 'none', 'food']}
        self.assertEqual(study.decode(q, 'A', 'stop', v1), 'space')
        self.assertEqual(study.decode(q, '保留口粮', 'stop', v2), 'food')
        for spec, raw, finish in [(v1,'A.', 'stop'), (v1,'A','length'),
                                  (v2,'B','stop'), (v2,'扩建仓储。','stop')]:
            self.assertIsNone(study.decode(q, raw, finish, spec))

    def check_run(self, spec, size, data):
        version = spec['version']
        f = BASE / 'results' / f'v{version}' / 'raw' / (size + '.json')
        report = json.loads(f.read_text())
        self.assertEqual(report['model'], next(m for m in study.LOCK if m['size']==size))
        self.assertEqual(report['data'], data)
        for name, digest in report['hashes'].items():
            # v1 predates the addition of the semantic protocol to the runner.
            if version == 1 and name.endswith(('src/study.py', 'src/sample.mjs', 'protocols/README.md')):
                continue
            self.assertEqual(sha256((study.ROOT/name).read_bytes()).hexdigest(), digest)
        rows = report['rows']
        self.assertEqual(len(rows), 88)
        for q, row in zip(study.probes(data, spec), rows, strict=True):
            self.assertEqual(q, {k:row[k] for k in q})
            self.assertGreater(row['ms'], 0)
            if q['mode'] != 'choice':
                continue
            self.assertEqual(row['pick'], study.decode(q, row['raw'], row['finish'], spec))
            self.assertNotIn('步', q['user'])
        self.assertEqual(report['summary'], study.summary(rows))
        self.assertAlmostEqual(report['queue_ms'], sum(r['ms'] for r in rows[64:72]), delta=10)

    def test_both_protocols(self):
        for name in ('probe', 'semantic'):
            spec = study.protocol(name)
            seeds = spec.get('seeds') or json.loads((BASE / 'protocols/islands.json').read_text())
            data = json.loads(subprocess.check_output(['node', BASE/'src/sample.mjs', json.dumps(seeds)]))
            self.assertEqual(len(data['people']), 8)
            self.assertEqual(len(set(seeds)), 8)
            for i, histories in enumerate(data['slices']):
                for event in ('space', 'food'):
                    incident = histories[event]
                    self.assertEqual(incident['seed'], seeds[i])
                    self.assertLess(*incident['ticks'])
            for size in ('0.6B','1.7B'):
                with self.subTest(name=name, size=size):
                    self.check_run(spec, size, data)

    def test_time_swap(self):
        from swap import swapped
        raw = BASE/'results/v2/raw'
        source = raw/'1.7B.json'
        before = json.loads(source.read_text())
        after = json.loads((raw/'swap.json').read_text())
        self.assertEqual(after['model'], before['model'])
        self.assertEqual(after['original'], sha256(source.read_bytes()).hexdigest())
        self.assertEqual(after['script'], sha256((BASE/'src/swap.py').read_bytes()).hexdigest())
        for q, row in zip(swapped(before), after['rows'], strict=True):
            self.assertEqual(q, {k: row[k] for k in q})
        def counts(rows):
            return [sum('不会运木' in r['raw'] for r in rows if r['case']==c) for c in ('food','space')]
        self.assertEqual(counts(before['rows'][-16:]), [5,0])
        self.assertEqual(counts(after['rows']), [0,0])
