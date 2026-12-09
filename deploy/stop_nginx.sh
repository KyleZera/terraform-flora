#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
DEPLOY_DIR="$ROOT_DIR/deploy"

if [[ -s "$DEPLOY_DIR/runtime/nginx.pid" ]]; then
  nginx -s quit -p "$ROOT_DIR" -e "$DEPLOY_DIR/runtime/error.log" -c "$DEPLOY_DIR/nginx.conf"
  echo "🛑 Đã dừng Nginx an toàn."
else
  echo "ℹ️  Nginx hiện không chạy."
fi
