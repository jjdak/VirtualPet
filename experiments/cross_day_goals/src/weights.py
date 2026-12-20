"""Fetch only the fixed MLX model data. Do not modify E1 models or run remote code."""
from pathlib import Path
import subprocess
from hashlib import sha1, sha256
import json

BASE = Path(__file__).resolve().parents[1]
ROOT = BASE.parents[1]
SPEC = json.loads((BASE / 'protocols/model.json').read_text())
MODEL = ROOT / 'PrivateAssets/AgentLab/models/Qwen3-4B-Instruct-2507-4bit'


def digest(path, expected):
    if len(expected) == 64:
        h = sha256()
    else:
        h = sha1(f'blob {path.stat().st_size}\0'.encode())
    with path.open('rb') as f:
        while block := f.read(1024**2):
            h.update(block)
    return h.hexdigest()


def verify(fetch=False):
    if fetch:
        MODEL.mkdir(parents=True, exist_ok=True)
    for name, expected in SPEC['files'].items():
        dest = MODEL/name
        if fetch and not dest.exists():
            temp = dest.with_suffix(dest.suffix + '.part')
            url = f"https://huggingface.co/{SPEC['repo']}/resolve/{SPEC['revision']}/{name}"
            subprocess.run(['curl','--fail','--silent','--show-error','--location',
                            '--retry','3','--connect-timeout','15','--max-time','900',
                            '--continue-at','-','--output',temp,url], check=True)
            if digest(temp, expected) != expected:
                raise ValueError(f'Integrity failure: {name}')
            temp.rename(dest)
            print('verified', name, flush=True)
        elif digest(dest, expected) != expected:
            raise ValueError(f'Integrity failure: {name}')


if __name__ == '__main__':
    verify(fetch=True)
