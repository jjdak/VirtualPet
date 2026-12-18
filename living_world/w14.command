#!/bin/bash
set -eu
cd -- "$(dirname -- "$0")"
port=4208
if [[ ${1:-} = "--port" && $# = 2 ]]; then
  port=$2
elif [[ $# != 0 ]]; then
  echo '用法：w14.command [--port 端口]' >&2
  exit 2
fi
if [[ $port != 0 ]]; then
  echo "打开庭院 http://127.0.0.1:$port/w14/"
fi
exec python3 -u -m http.server "$port" --bind 127.0.0.1 --directory web
