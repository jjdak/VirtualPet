"""Offline bounded choice between the actions available to one resident."""
import json
import os
import sys
from pathlib import Path
from string import ascii_uppercase
from time import perf_counter

os.environ.update(HF_HUB_OFFLINE="1", TOKENIZERS_PARALLELISM="false")
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "cross_day_goals/src"))
from weights import MODEL, SPEC, verify

SYSTEM = ("你是双岛中的一名居民，今天只有你可以乘船。两岸每季合用一班船，"
          "出航花营地一份公粮，四步后到岸，七步后回来。一年内你不能再出航。"
          "探访只见面，送粮多带一份公粮，若没见到人或对方不再需要就带回。"
          "也可以这次不走，船留给以后，之后能否出发未知。"
          "按你自己的意愿选择。只回答一个行动字母。")
SLOTS = ["季初", "季中", "季末"]


def command(action):
    if action["kind"] == "wait":
        return "等"
    return ("送" if action["kind"] == "deliver" else "探") + str(action["index"] + 1)


def question(view, variant, verbs=False):
    lines = [f"你叫{view['name']}，{view['age']}岁。{SLOTS[view['time']]}，随身粮{view['food']}份，营地公粮{view['store']}份。"]
    if variant != "masked":
        for i, cell in enumerate(view["departures"]):
            if cell["n"]:
                task = "探访" if i < 3 else "送粮"
                lines.append(f"曾在{SLOTS[i%3]}{task}{cell['n']}次，成功{cell['success']}次，"
                             f"扑空{cell['miss']}次，走后才有求助{cell['late']}次。")
    names = []
    for i, p in enumerate(view["people"]):
        name = f"{p['name']}（{i+1}）"
        names.append(name)
        info = "未求助" if p["miss"] is None else f"求粮，连续漏餐{p['miss']}次"
        m = p["history"]
        if variant != "masked" and m:
            info += (f"，从前分给你{m['shared']}份粮，教过你{m['taught']}处果地，"
                     f"渡口见过{m['met']}次，跨岛送给你{m['received']}份粮")
        lines.append(f"对岸的{name}{info}。")
    actions = ["这次不走" if a["kind"] == "wait" else
               ("探访" if a["kind"] == "visit" else "送粮给") + names[a["index"]] for a in view["options"]]
    if verbs:
        menu = [f"{command(a)} {text}" for a, text in zip(view["options"], actions)]
        return "\n".join(lines + (menu[::-1] if variant == "reverse" else menu))
    if variant == "reverse":
        actions.reverse()
    lines.extend(f"{ascii_uppercase[i]} {action}" for i, action in enumerate(actions))
    return "\n".join(lines)


def pick_command(view, ids, model, tok, mx):
    from mlx_lm.models.cache import make_prompt_cache
    cache = make_prompt_cache(model)
    paths = [(tok.encode(command(a), add_special_tokens=False), i)
             for i, a in enumerate(view["options"])]
    while len(paths) > 1:
        if any(not path for path, _ in paths):
            raise ValueError("Ambiguous command codes")
        allowed = sorted({path[0] for path, _ in paths})
        logits = model(mx.array([ids]), cache=cache)[0, -1]
        chosen = allowed[mx.argmax(logits[mx.array(allowed)]).item()]
        paths = [(path[1:], i) for path, i in paths if path[0] == chosen]
        ids = [chosen]
    return paths[0][1]


def run():
    import argparse
    parser = argparse.ArgumentParser()
    parser.add_argument("--verbs", action="store_true")
    verbs = parser.parse_args().verbs
    system = SYSTEM.replace("一个行动字母", "一条指令（等、探加编号或送加编号）") if verbs else SYSTEM
    scenes = json.load(sys.stdin)
    verify()
    import mlx.core as mx
    from mlx_lm import load
    model, tok = load(str(MODEL))
    mx.eval(model.parameters())
    labels = [tok.encode(c, add_special_tokens=False) for c in ascii_uppercase]
    if any(len(ids) != 1 for ids in labels):
        raise ValueError("Expected single-token labels")
    rows = []
    start = perf_counter()
    for scene in scenes:
        row = {"scene": scene}
        view = scene["input"]
        n = len(view["options"])
        if not 2 <= n <= len(labels):
            raise ValueError("Invalid menu")
        for variant in ("model", "reverse", "masked"):
            messages = [{"role": "system", "content": system},
                        {"role": "user", "content": question(view, variant, verbs)}]
            ids = tok.apply_chat_template(messages, tokenize=True, add_generation_prompt=True,
                                          enable_thinking=False)
            if verbs:
                row[variant] = pick_command(view, ids, model, tok, mx)
                continue
            logits = model(mx.array([ids]))[0, -1]
            index = mx.argmax(logits[mx.array([t[0] for t in labels[:n]])]).item()
            row[variant] = n - 1 - index if variant == "reverse" else index
            del logits
        rows.append(row)
    print(f"{len(rows)*3} choices in {perf_counter()-start:.2f}s, peak {mx.get_peak_memory()/1e9:.2f} GB", file=sys.stderr)
    print('{"model":' + json.dumps(SPEC["repo"]) + ',"revision":' + json.dumps(SPEC["revision"]) +
          ',"rows":[\n' + ',\n'.join(json.dumps(r, ensure_ascii=False, separators=(',', ':')) for r in rows) + '\n]}')


if __name__ == "__main__":
    run()
