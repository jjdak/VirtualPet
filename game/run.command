#!/bin/bash
set -eu
cd -- "$(dirname "$0")"
port=4214
if [[ $# = 2 && "$1" = --port ]]; then
  port=$2
elif [[ $# != 0 ]]; then
  echo '用法 ./game/run.command [--port 端口]' >&2
  exit 2
fi
if [[ "$port" != 0 ]]; then
  echo "微光纪元 · 打开 http://127.0.0.1:$port/"
fi
exec python3 -u -m http.server "$port" --bind 127.0.0.1
