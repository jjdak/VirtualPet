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
  echo "微光纪元 · 八盏灯　http://127.0.0.1:$port/play.html"
  echo "G4 等一班船 · http://127.0.0.1:$port/crossing.html?seed=509&mode=practice"
  echo "G4 第二个春天 · http://127.0.0.1:$port/g4.html?seed=14"
  echo "G3 第一场雪之前 · http://127.0.0.1:$port/g3.html?seed=13"
  echo "G2 八人小岛 · http://127.0.0.1:$port/g2.html?seed=20"
  echo "G1 地图探路 · http://127.0.0.1:$port/?seed=87"
fi
exec python3 -u -m http.server "$port" --bind 127.0.0.1
