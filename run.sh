#!/usr/bin/env bash
# Development: backend with auto-reload on :8000, frontend dev server on :5173.
set -euo pipefail
cd "$(dirname "$0")"
[ -d frontend/node_modules ] || ( cd frontend && npm ci )
( cd backend && uv run uvicorn app.main:asgi --host 0.0.0.0 --port 8000 --reload --reload-dir app ) &
( cd frontend && npm run dev ) &
wait
