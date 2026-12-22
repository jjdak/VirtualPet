"""One offline MLX model. Separate prompts, no shared conversation."""
import json
import os
import sys
from pathlib import Path
from time import perf_counter

os.environ.update(HF_HUB_OFFLINE="1", TOKENIZERS_PARALLELISM="false")
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "cross_day_goals/src"))
from weights import MODEL, SPEC, verify


def run():
    verify()
    import mlx.core as mx
    from mlx_lm import load
    from mlx_lm.generate import batch_generate
    model, tok = load(str(MODEL))
    mx.eval(model.parameters())
    print(json.dumps({"model": SPEC["repo"], "revision": SPEC["revision"]}), flush=True)
    for line in sys.stdin:
        messages = json.loads(line)
        start = perf_counter()
        prompts = [tok.apply_chat_template(m, tokenize=True, add_generation_prompt=True,
                                           enable_thinking=False) for m in messages]
        batch = batch_generate(model, tok, prompts, max_tokens=48)
        print(json.dumps(dict(texts=batch.texts, ms=round((perf_counter()-start)*1000),
                              peakMB=round(mx.get_peak_memory()/1e6)), ensure_ascii=False), flush=True)


if __name__ == "__main__":
    run()
