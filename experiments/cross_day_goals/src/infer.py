"""Re-run the frozen v2 tasks, then fill a finite proposal table for the simulator."""
import argparse
import itertools
import json
import platform
import resource
import subprocess
import sys
from datetime import datetime, timezone
from importlib.metadata import version
from time import perf_counter
from weights import BASE, MODEL, SPEC, verify

sys.path.insert(0, str(BASE.parent/'resident_goals/src'))
import study

CONFIG = json.loads((BASE/'protocols/policy.json').read_text())


def questions():
    for order in ('main','reverse'):
        items = list(CONFIG['menu'].values())
        if order == 'reverse':
            items.reverse()
        for old, a, b in itertools.product(CONFIG['labels'], range(4), range(4)):
            facts = CONFIG['events']
            goal = CONFIG['labels'][old] if old != 'none' else '无'
            user = (f"昨天：{facts[a]}。今天：{facts[b]}。原目标：{goal}。"
                    + '可选目标：' + '、'.join(items) + '。' + CONFIG['instruction'])
            yield dict(order=order, key=f'{old}:{a}{b}', user=user)


def run(out):
    if out.exists():
        raise FileExistsError(out)
    if not out.parent.is_dir():
        raise FileNotFoundError(out.parent)
    verify()
    previous = study.protocol('semantic')
    data = json.loads(subprocess.check_output(['node', study.BASE/'src/sample.mjs',
                                               json.dumps(previous['seeds'])]))
    start = perf_counter()
    import mlx.core as mx
    from mlx_lm import load, stream_generate
    from mlx_lm.sample_utils import make_sampler
    begin = perf_counter()
    model, tokenizer = load(str(MODEL))
    mx.eval(model.parameters())
    loaded = perf_counter()

    def ask(system, user, limit):
        t = perf_counter()
        prompt = tokenizer.apply_chat_template([{'role':'system','content':system},
                                                {'role':'user','content':user}],
            tokenize=False, add_generation_prompt=True, enable_thinking=False)
        texts = []
        for response in stream_generate(model, tokenizer, prompt=prompt, max_tokens=limit,
                                        sampler=make_sampler(temp=0)):
            texts.append(response.text)
        return dict(raw=''.join(texts).strip(), ms=round((perf_counter()-t)*1000,2),
                    input=response.prompt_tokens, generated=response.generation_tokens,
                    finish=response.finish_reason)

    ask(previous['system'], '请只回答 A。', 8)
    first = perf_counter()
    rows = []
    for q in study.probes(data, previous):
        if q['mode']=='queue' and q['i']==0:
            burst = perf_counter()
        r = ask(previous['system'],q['user'],8 if q['mode']=='choice' else 64)
        if q['mode']=='choice':
            r['pick'] = study.decode(q,r['raw'],r['finish'],previous)
        rows.append(dict(q,**r))
        if q['mode']=='queue' and q['i']==7:
            queue_ms = round((perf_counter()-burst)*1000,2)
        if len(rows)%16==0:
            print('v2',len(rows),flush=True)
    policy = []
    for q in questions():
        policy.append(dict(q, **ask(CONFIG['system'],q['user'],12)))
        if len(policy)%16==0:
            print('policy',len(policy),flush=True)
    result = dict(utc=datetime.now(timezone.utc).isoformat(), revision=SPEC['revision'],
        device=mx.device_info()['device_name'], macOS=platform.mac_ver()[0],
        packages={k:version(k) for k in ('mlx','mlx-lm','transformers')},
        load_s=round(loaded-begin,3), first_s=round(first-start,3),
        peak_mlx_mb=round(mx.get_peak_memory()/1e6,2),
        peak_rss_mb=round(resource.getrusage(resource.RUSAGE_SELF).ru_maxrss/1e6,2),
        queue_ms=queue_ms, summary=study.summary(rows), policyTiming=study.stats(policy),
        rows=rows, policy=policy)
    with out.open('x') as f:
        json.dump(result,f,ensure_ascii=False,indent=2)
        f.write('\n')
    print(result['summary'], result['policyTiming'])


if __name__=='__main__':
    from pathlib import Path
    cli=argparse.ArgumentParser()
    cli.add_argument('output',type=Path)
    run(cli.parse_args().output)
