"""Post hoc v2 diagnostic. Swap timestamps only, leaving the incident intact."""
import json
import argparse
from datetime import datetime, timezone
from hashlib import sha256
from pathlib import Path
from study import BASE, ROOT, LOCK, protocol, probes


def swapped(report):
    cases = list(probes(report['data'], protocol('semantic')))[-16:]
    for q in cases:
        pair = report['data']['slices'][q['i']]
        alt = 'space' if q['case'] == 'food' else 'food'
        a, b = pair[q['case']]['ticks']
        c, d = pair[alt]['ticks']
        marker = f'第{a}和{b}步'
        assert q['user'].count(marker)==1
        yield {**q, 'user':q['user'].replace(marker, f'第{c}和{d}步')}


def run(path):
    from mlx_lm import load, stream_generate
    from mlx_lm.sample_utils import make_sampler
    original = BASE / 'results/v2/raw/1.7B.json'
    report = json.loads(original.read_text())
    folder = ROOT / 'PrivateAssets/AgentLab/models'
    manifest = json.loads((folder/'manifest.json').read_text())
    entry = report['model']
    assert entry['size']=='1.7B' and entry in LOCK
    assert any(all(m[k]==v for k,v in entry.items()) for m in manifest)
    model, tok = load(str(folder/'1.7B'))
    rows = []
    for q in swapped(report):
        prompt = tok.apply_chat_template([{'role':'system','content':protocol('semantic')['system']},
                                          {'role':'user','content':q['user']}],
                                          tokenize=False, add_generation_prompt=True, enable_thinking=False)
        parts = []
        for resp in stream_generate(model, tok, prompt=prompt, max_tokens=64, sampler=make_sampler(temp=0)):
            parts.append(resp.text)
        rows.append(dict(q, raw=''.join(parts).strip(), finish=resp.finish_reason))
    with path.open('x') as f:
        json.dump(dict(utc=datetime.now(timezone.utc).isoformat(), model=entry, rows=rows,
                       original=sha256(original.read_bytes()).hexdigest(),
                       script=sha256(Path(__file__).read_bytes()).hexdigest()), f, ensure_ascii=False, indent=2)
        f.write('\n')


if __name__ == '__main__':
    cli = argparse.ArgumentParser()
    cli.add_argument('out', type=Path)
    run(cli.parse_args().out)
