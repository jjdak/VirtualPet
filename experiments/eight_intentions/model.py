"""One offline MLX model. Separate prompts, no shared conversation."""
import json
import os
import sys
from pathlib import Path
from time import perf_counter

os.environ.update(HF_HUB_OFFLINE="1", TOKENIZERS_PARALLELISM="false")
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "cross_day_goals/src"))
from weights import MODEL, SPEC, verify


def sampler(mx, tok, actions_only):
    # Separate generator for every resident. Only delimiters and syntax are
    # constrained. Inventory, targets and social outcomes belong to the world.
    encode = lambda s: tok.encode(s, add_special_tokens=False)
    bar = encode("|")
    if len(bar) != 1:
        raise ValueError("Expected one separator token")

    def choose(options):
        paths = [encode(x) for x in options]
        while all(paths):
            token = yield sorted({p[0] for p in paths})
            paths = [p[1:] for p in paths if p[0] == token]

    def grammar():
        yield from choose(["无", "存"] + ["给" + str(i) for i in range(1, 9)])
        yield from choose(["|"])
        yield from choose(["休", "建"] + ["木" + str(i) for i in range(1, 4)]
                          + ["采" + str(i) for i in range(1, 7)])
        while True:
            yield [tok.eos_token_id]

    fields = grammar()
    allowed = next(fields) if actions_only else None
    length = 0

    def pick(scores):
        nonlocal length, allowed
        if allowed is None:
            token = mx.argmax(scores[0]).item()
            piece = tok.decode([token])
            if (length >= 22 or token in tok.eos_token_ids
                    or any(c in piece for c in "|｜\n。！")):
                token = bar[0]
                allowed = next(fields)
            length += 1
        else:
            token = allowed[mx.argmax(scores[0, mx.array(allowed)]).item()] if len(allowed) > 1 else allowed[0]
            allowed = fields.send(token)
        return mx.array([token], dtype=mx.uint32)
    return pick


def menu_sampler(mx, tok, options):
    """Follow a per-resident finite menu, stopping only at a complete entry."""
    tree = {}
    for label in options:
        node = tree
        for token in tok.encode(label, add_special_tokens=False):
            node = node.setdefault(token, {})
        node[tok.eos_token_id] = {}
    if not tree:
        raise ValueError("Empty action menu")
    current = tree

    def pick(scores):
        nonlocal current
        allowed = sorted(current)
        token = allowed[mx.argmax(scores[0, mx.array(allowed)]).item()] if len(allowed) > 1 else allowed[0]
        # BatchGenerator may request one extra token while retiring a row.
        if token != tok.eos_token_id:
            current = current[token]
        return mx.array([token], dtype=mx.uint32)
    return pick


def bounded(model, tok, prompts, mx, actions_only=False, menus=None):
    from mlx_lm.generate import BatchGenerator
    gen = BatchGenerator(model, stop_tokens=[[t] for t in tok.eos_token_ids])
    try:
        samplers = ([menu_sampler(mx, tok, options) for options in menus] if menus is not None
                    else [sampler(mx, tok, actions_only) for _ in prompts])
        ids = gen.insert(prompts, max_tokens=[40]*len(prompts), samplers=samplers)
        tokens = {uid: [] for uid in ids}
        while responses := gen.next_generated():
            for r in responses:
                if r.finish_reason != "stop":
                    tokens[r.uid].append(r.token)
        return [("" if actions_only else "我打算")+tok.decode(tokens[uid]) for uid in ids]
    finally:
        gen.close()


def run():
    verify()
    import mlx.core as mx
    from mlx_lm import load
    from mlx_lm.generate import batch_generate
    model, tok = load(str(MODEL))
    mx.eval(model.parameters())
    version = "intent" if "--intent" in sys.argv else "fields"
    print(json.dumps({"decoder": version, "model": SPEC["repo"], "revision": SPEC["revision"]}), flush=True)
    for line in sys.stdin:
        stage, messages = json.loads(line)
        start = perf_counter()
        if stage == "menu":
            menus = [row["options"] for row in messages]
            messages = [row["messages"] for row in messages]
        prompts = [tok.apply_chat_template(m, tokenize=True, add_generation_prompt=True,
                                           enable_thinking=False) for m in messages]
        if stage == "intent":
            texts = batch_generate(model, tok, prompts, max_tokens=36).texts
        elif stage == "menu":
            texts = bounded(model, tok, prompts, mx, True, menus)
        elif stage == "act":
            texts = bounded(model, tok, prompts, mx, True)
        else:
            prefix = tok.encode("我打算", add_special_tokens=False)
            texts = bounded(model, tok, [ids + prefix for ids in prompts], mx)
        print(json.dumps(dict(texts=texts, ms=round((perf_counter()-start)*1000),
                              peakMB=round(mx.get_peak_memory()/1e6)), ensure_ascii=False), flush=True)


if __name__ == "__main__":
    run()
