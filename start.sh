#!/usr/bin/env bash
# Build and start Fun Quiz in Docker, then print where to go. Stop: docker compose stop
set -euo pipefail
cd "$(dirname "$0")"

if ! docker info >/dev/null 2>&1; then
  echo "Docker isn't running. Install or open Docker Desktop, then try again." >&2
  exit 1
fi

lan_ip() {
  if [ "$(uname)" = "Darwin" ]; then
    ipconfig getifaddr "$(route -n get default 2>/dev/null | awk '/interface:/ {print $2}')"
  else
    ip -4 route get 1.1.1.1 2>/dev/null | sed -n 's/.* src \([0-9.]*\).*/\1/p'
  fi
}

export HOST_IP="${HOST_IP:-$(lan_ip || true)}"
export PORT="${PORT:-8000}"

docker compose up -d --build --wait app

base="http://${HOST_IP:-localhost}:$PORT"
passcode=$(docker compose exec -T app python -m app.auth)
cat <<MSG

Fun Quiz is running.

  Admin:    $base/admin
  Players:  $base
  Passcode: $passcode

Stop it with: docker compose stop
MSG
if [ -z "$HOST_IP" ]; then
  echo "Couldn't find this computer's network address, so phones can't join yet."
  echo "Run again with it set, for example: HOST_IP=192.168.1.20 ./start.sh"
fi
