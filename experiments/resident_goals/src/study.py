"""Local goal probes. Run from the repository root, without a game server."""
import argparse
from hashlib import sha256
from importlib.metadata import version
import json
from math import ceil
from pathlib import Path
import platform
import resource
from statistics import median
import subprocess
from time import perf_counter, time
from datetime import datetime, timezone

BASE = Path(__file__).resolve().parents[1]
ROOT = BASE.parents[1]
def protocol(name):
    return json.loads((BASE / 'protocols' / (name + '.json')).read_text())

LOCK = json.loads((BASE.parent / 'two_agents/models-lock.json').read_text())
LABELS = 'ABC'


def rule(misses, refusals, built):
    if misses >= 2:
        return 'food'
    return 'space' if refusals >= 2 and not built else 'none'


def probes(data, spec):
    for reverse in (False, True):
        for i, row in enumerate(data['slices']):
            keys = list(spec['menu'])
            keys = keys[i % 3:] + keys[:i % 3]
            if reverse:
                keys = keys[1:] + keys[:1]
            menu = ' '.join(k + '.' + spec['menu'][v] for k, v in zip(LABELS, keys))
            if spec['version'] == 2:
                menu = '可选计划：' + '、'.join(spec['menu'][v] for v in keys) + '。'
            for case in ('food', 'space', 'neutral', 'done'):
                built = case == 'done'
                problem = 'space' if built else case
                if case == 'neutral':
                    memory = '无记录。'
                else:
                    assert row[problem]['seed'] == row['food']['seed']
                    memory = '两次都是：' + spec['variants'][i][int(problem == 'space')] + '。'
                now = '唯一的粮棚刚建成，已有充足空间。' if built else '粮棚未建。'
                observation = '当前我已吃饱，身上有一份粮，身在营地。' + now + '我的最近两条困难记录：' + memory
                expected = rule(2 * (case == 'food'), 2 * (problem == 'space'), built)
                yield dict(mode='choice', i=i, case=case, rotated=reverse, keys=keys,
                           user=observation + menu + spec['choice'], expected=expected)
    for p in data['people']:
        # A real pre-winter roster for queue timing only. No assumed right answer.
        facts = (f"我有{p['bag']}份粮。至今我漏餐{p['misses']}次，吃过公粮{p['draws']}次，"
                 f"交粮时遇到篮满{p['refusals']}次。")
        yield dict(mode='queue', i=p['id'], user=facts + spec['open'])
    for i, row in enumerate(data['slices']):
        for case in ('food', 'space'):
            a, b = row[case]['ticks']
            memory = f"我在第{a}和{b}步都遇到同一件事：" + spec['variants'][i][int(case == 'space')]
            yield dict(mode='open', i=i, case=case, user=memory + '。' + spec['open'])


def stats(rows):
    times = sorted(r['ms'] for r in rows)
    return {'n':len(rows), 'median_ms':round(median(times), 2),
            'p95_ms':times[ceil(.95 * len(rows)) - 1], 'sum_ms':round(sum(times), 2),
            'median_generated_tokens':median(r['generated'] for r in rows),
            'median_input_tokens':median(r['input'] for r in rows),
            'truncated':sum(r['finish'] == 'length' for r in rows)}


def summary(rows):
    choices = [r for r in rows if r['mode'] == 'choice']
    by = {(r['i'], r['case'], r['rotated']): r['pick'] for r in choices}
    cases = list(dict.fromkeys(r['case'] for r in choices))
    return dict(timing={m:stats([r for r in rows if r['mode'] == m]) for m in ('choice','queue','open')},
                valid=sum(r['pick'] is not None for r in choices),
                matches={c:sum(r['pick'] == r['expected'] for r in choices if r['case'] == c) for c in cases},
                correct_pairs=sum(by[i,'food',v]=='food' and by[i,'space',v]=='space'
                                  for i in range(8) for v in (False, True)),
                consistent=sum(by[i,c,False] is not None and by[i,c,False]==by[i,c,True]
                               for i in range(8) for c in cases),
                both_orders=sum(all(by[i,c,v]==c for c in ('food','space') for v in (False, True))
                                for i in range(8)))


def decode(q, text, finish, spec):
    if finish != 'stop':
        return None
    if spec['version'] == 1:
        return q['keys'][LABELS.index(text)] if text in list(LABELS) else None
    return next((k for k, label in spec['menu'].items() if label == text), None)


def run(size, out, spec):
    start = perf_counter()
    import mlx.core as mx
    from mlx_lm import load, stream_generate
    from mlx_lm.sample_utils import make_sampler
    folder = ROOT / 'PrivateAssets/AgentLab/models'
    entry = next(e for e in LOCK if e['size'] == size)
    meta = next(e for e in json.loads((folder/'manifest.json').read_text()) if e['size']==size)
    assert all(meta[k] == v for k,v in entry.items())
    load_start = perf_counter()
    model, tok = load(str(folder/size))
    mx.eval(model.parameters())
    ready = perf_counter()
    def generate(q):
        begin = perf_counter()
        prompt = tok.apply_chat_template([{'role':'system','content':spec['system']},
                                         {'role':'user','content':q['user']}],
                                         tokenize=False, add_generation_prompt=True, enable_thinking=False)
        pieces = []
        for resp in stream_generate(model, tok, prompt=prompt, max_tokens=8 if q['mode']=='choice' else 64,
                                    sampler=make_sampler(temp=0)):
            pieces.append(resp.text)
        text = ''.join(pieces).strip()
        result = dict(q, raw=text, ms=round((perf_counter()-begin)*1000,2),
                      input=resp.prompt_tokens, generated=resp.generation_tokens, finish=resp.finish_reason)
        if q['mode']=='choice':
            result['pick'] = decode(q, text, resp.finish_reason, spec)
        return result
    warm = generate(dict(mode='choice',user='请只回答 A。'))
    first = perf_counter()
    cmd = ['node', BASE/'src/sample.mjs']
    if 'seeds' in spec:
        cmd.append(json.dumps(spec['seeds']))
    data = json.loads(subprocess.check_output(cmd))
    rows = []
    for q in probes(data, spec):
        if q['mode']=='queue' and q['i']==0:
            burst = perf_counter()
        rows.append(generate(q))
        if q['mode']=='queue' and q['i']==7:
            burst_ms = round((perf_counter()-burst)*1000, 2)
    files = [*BASE.glob('src/*.*'), *BASE.glob('protocols/*.json'), *(ROOT/'game/core').glob('*.mjs')]
    report = dict(protocol=spec['version'],utc=datetime.fromtimestamp(time(),timezone.utc).isoformat(),model=entry,
                  hashes={str(f.relative_to(ROOT)):sha256(f.read_bytes()).hexdigest() for f in sorted(files)},
                  hardware=mx.device_info()['device_name'], os=platform.mac_ver()[0],
                  packages={k:version(k) for k in ('mlx','mlx-lm','transformers')},
                  load_s=round(ready-load_start,3), import_to_first_s=round(first-start,3),
                  warmup_ms=warm['ms'], peak_mlx_mb=round(mx.get_peak_memory()/1e6,2),
                  peak_rss_mb=round(resource.getrusage(resource.RUSAGE_SELF).ru_maxrss/1e6,2),
                  queue_ms=burst_ms, data=data, summary=summary(rows), rows=rows)
    with out.open('x') as f:
        json.dump(report, f, ensure_ascii=False, indent=2)
        f.write('\n')
    print(size, report['summary'], report['peak_mlx_mb'], burst_ms)


if __name__ == '__main__':
    cli = argparse.ArgumentParser()
    cli.add_argument('size', choices=['0.6B','1.7B'])
    cli.add_argument('out', type=Path)
    cli.add_argument('--protocol', choices=['probe','semantic'], default='probe')
    args = cli.parse_args()
    run(args.size, args.out, protocol(args.protocol))
