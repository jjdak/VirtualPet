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
    for line in sys.stdin:
        q = json.loads(line)
        start = perf_counter()
        prompt = tokenizer.apply_chat_template([dict(role=k, content=q[k]) for k in ("system", "user")],
                                               tokenize=False, add_generation_prompt=True, enable_thinking=False)
        pieces = []
        for r in stream_generate(model, tokenizer, prompt=prompt, max_tokens=96, sampler=make_sampler(temp=0)):
            pieces.append(r.text)
        send(dict(raw="".join(pieces).strip(), finish=r.finish_reason, tokens=r.generation_tokens,
                  ms=round(1000*(perf_counter()-start)), peakMB=round(mx.get_peak_memory()/1e6)))

if __name__ == "__main__":
    run()
