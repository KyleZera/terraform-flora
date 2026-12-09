#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
DEPLOY_DIR="$ROOT_DIR/deploy"
SSL_DIR="$DEPLOY_DIR/ssl"
RUNTIME_DIR="$DEPLOY_DIR/runtime"

mkdir -p "$SSL_DIR" "$RUNTIME_DIR"/{client_body,proxy,fastcgi,uwsgi,scgi}

# 1. Tự tạo chứng chỉ SSL/TLS tự ký (Self-signed RSA 2048 + SAN localhost) nếu chưa có
if [[ ! -f "$SSL_DIR/agritech.crt" || ! -f "$SSL_DIR/agritech.key" ]]; then
  echo "🔐 Tạo chứng chỉ SSL/TLS cục bộ bằng OpenSSL..."
  openssl req -x509 -nodes -days 365 -newkey rsa:2048 \
    -keyout "$SSL_DIR/agritech.key" \
    -out "$SSL_DIR/agritech.crt" \
    -subj "/C=VN/ST=HCM/O=AgriTech OS/CN=localhost" \
    -addext "subjectAltName=DNS:localhost,IP:127.0.0.1"
fi

# 2. Build Frontend React nếu chưa có thư mục client/dist/
if [[ ! -d "$ROOT_DIR/client/dist" ]]; then
  echo "📦 Đang build Frontend React (client/dist)..."
  (cd "$ROOT_DIR/client" && npm run build)
fi

# 3. Kiểm tra cú pháp cấu hình Nginx
echo "🔍 Kiểm tra cú pháp deploy/nginx.conf..."
nginx -t -p "$ROOT_DIR" -e "$RUNTIME_DIR/error.log" -c "$DEPLOY_DIR/nginx.conf"

# 4. Dừng instance cũ (nếu có và file PID không rỗng) rồi khởi chạy Nginx mới
if [[ -s "$RUNTIME_DIR/nginx.pid" ]]; then
  nginx -s quit -p "$ROOT_DIR" -e "$RUNTIME_DIR/error.log" -c "$DEPLOY_DIR/nginx.conf" 2>/dev/null || true
  sleep 0.5
fi

nginx -p "$ROOT_DIR" -e "$RUNTIME_DIR/error.log" -c "$DEPLOY_DIR/nginx.conf"
echo "✅ Nginx đã khởi chạy thành công!"
echo "   • HTTPS (Khuyên dùng): https://localhost:8443"
echo "   • HTTP  (Auto 301)   : http://localhost:8088  -->  https://localhost:8443"
echo "   • Swagger API Docs   : https://localhost:8443/docs"
echo "   • Lưu ý: Đảm bảo Backend FastAPI đang chạy ở 127.0.0.1:8000"
