"""One local MLX worker for a bounded stream of resident proposals."""
import json
import os
import sys
from pathlib import Path
from time import perf_counter
from importlib.metadata import version

os.environ.update(HF_HUB_OFFLINE="1", TOKENIZERS_PARALLELISM="false")
sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "cross_day_goals/src"))
from weights import SPEC, MODEL, verify

def send(row):
    print(json.dumps(row, ensure_ascii=False), flush=True)

def run():
    verify()
    import mlx.core as mx
    from mlx_lm import load, stream_generate
    from mlx_lm.sample_utils import make_sampler
    start = perf_counter()
    model, tokenizer = load(str(MODEL))
    mx.eval(model.parameters())
    send(dict(model=SPEC["repo"], revision=SPEC["revision"], loadMs=round(1000*(perf_counter()-start)),
              device=mx.device_info()["device_name"], packages={k: version(k) for k in ("mlx", "mlx-lm", "transformers")}))
    def grammar(q):
        # The model selects every slot, including early exit. No template for a
        # whole plan. Force punctuation and restrict each choice to legal tokens.
        def pick(options):
            paths = [(tokenizer.encode(text, add_special_tokens=False), key) for text, key in options]
            while True:
                token = yield sorted({ids[0] for ids, _ in paths})
                paths = [(ids[1:], k) for ids, k in paths if ids[0] == token]
                for ids, key in paths:
                    if not ids:
                        return key
        used = set()
        for i in range(3):
            more = yield from pick([(']', False), ((',["' if i else '["'), True)])
            if not more:
                break
            cond = yield from pick([(x+'","', x) for x in q['conditions']])
            act = yield from pick([(x+'",', x) for x in q['actions'] if (cond, x) not in used])
            used.add((cond, act))
            yield from pick([(str(x)+']', x) for x in (-30,-20,-10,10,20,30)])
        else:
            yield from pick([(']', None)])
        while True:
            yield [tokenizer.eos_token_id]

    def constrained(q):
        gen = grammar(q)
        allowed = next(gen)
        def sample(probs):
            nonlocal allowed
            tok = allowed[0] if len(allowed)==1 else allowed[mx.argmax(probs[0, mx.array(allowed)]).item()]
            allowed = gen.send(tok)
            return mx.array([tok], dtype=mx.uint32)
        return sample

    def complete(messages, prefix, sampler):
        prompt = tokenizer.apply_chat_template(messages, tokenize=False, add_generation_prompt=True, enable_thinking=False)
        pieces = [prefix]
        for r in stream_generate(model, tokenizer, prompt=prompt+prefix, max_tokens=72, sampler=sampler):
            pieces.append(r.text)
        return "".join(pieces).strip(), r

    for line in sys.stdin:
        q = json.loads(line)
        start = perf_counter()
        messages = [dict(role="system",content=q["reflect"]),dict(role="user",content=q["user"])]
        diary, a = complete(messages, '{"回顾":"', make_sampler(temp=0))
        messages += [dict(role="assistant",content=diary),dict(role="user",content=q["system"])]
        rules, b = complete(messages, '[', constrained(q))
        try:
            record = json.loads(diary)
            if set(record) != {"回顾","目标"}:
                raise ValueError()
            raw = json.dumps(dict(record, 规则=json.loads(rules)), ensure_ascii=False, separators=(',',':'))
        except (TypeError, ValueError):
            raw = ''
        send(dict(raw=raw,diary=diary,clauses=rules,finish="stop" if a.finish_reason==b.finish_reason=="stop" else "length",
                  tokens=a.generation_tokens+b.generation_tokens, ms=round(1000*(perf_counter()-start)),
                  peakMB=round(mx.get_peak_memory()/1e6)))

if __name__ == "__main__":
    run()
