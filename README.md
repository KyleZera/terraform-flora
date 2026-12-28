# 🌿 AgriTech OS — Nền Tảng Web Chẩn Đoán Bệnh Lá Cây Trồng & Quản Lý Vật Tư Nông Nghiệp

> **Đồ Án Tốt Nghiệp · Bản quyền thuộc về TLA Group**  
> Nền tảng Web theo mô hình **Client – Server** tích hợp dịch vụ suy luận **YOLOv11n Multi-Crop ONNX Runtime (5 cây trồng · 31 lớp bệnh: 9 Lúa + 4 Ngô + 10 Cà chua + 4 Táo + 4 Nho) + Model Registry**, hệ khuyến nghị phác đồ & **60 thuốc BVTV chuẩn Cục BVTV**, Cố vấn AI đa lượt (**Google Gemini + Context Grounding 31 bệnh & 60 thuốc**), Cửa hàng vật tư (**65 sản phẩm · 61 ảnh WebP trên Supabase Storage + Local Fallback**), Bản đồ dịch tễ **27 trạm quan trắc** và Diễn đàn Cộng đồng — đóng gói **Docker Compose** phía sau **Nginx Reverse Proxy (HTTPS TLS 1.3 + HTTP/2 + Gzip)** và kiểm thử tự động bằng **GitHub Actions CI**.

[![AgriTech OS CI](https://github.com/KyleZera/terraform-flora/actions/workflows/ci.yml/badge.svg)](https://github.com/KyleZera/terraform-flora/actions/workflows/ci.yml)
![React](https://img.shields.io/badge/React-19.3-61DAFB?logo=react)
![Vite](https://img.shields.io/badge/Vite-8.3-646CFF?logo=vite)
![FastAPI](https://img.shields.io/badge/FastAPI-0.115+-009688?logo=fastapi)
![Python](https://img.shields.io/badge/Python-3.12-3776AB?logo=python)
![YOLOv11](https://img.shields.io/badge/Ultralytics-YOLOv11n-FF6F00)
![Nginx](https://img.shields.io/badge/Nginx-HTTPS%20%2F%20HTTP2-009639?logo=nginx)
![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?logo=docker)
![WebSocket](https://img.shields.io/badge/WebSocket-Real--Time%20Store-8A2BE2)
![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL%2015%20Tables-3ECF8E?logo=supabase)

---

## 📐 Kiến Trúc Hệ Thống (Production Client – Server)

```text
Người dùng (Trình duyệt / Mobile)
        │  HTTPS :8443 (TLS 1.2/1.3, HTTP/2, Gzip)
        │  HTTP  :8088 ──► 301 Redirect sang HTTPS :8443
        ▼
┌──────────────────────────────────────────────────────────┐
│  agritech-web (Nginx 1.27 Alpine · Multi-stage ~87.7 MB) │
│  • Phục vụ React SPA tĩnh (client/dist · Code-Splitting) │
│  • Nén Gzip (-50% đến -83%), Cache 30d, server_tokens off│
│  • 4 Security Headers + X-Request-ID Tracing             │
│  • Rate Limiting 429 (auth_limit, ai_limit) & ẩn token   │
│  • Reverse Proxy /api/*, /ws/* (WSS) & /docs ──► Docker  │
└────────────────────────────┬─────────────────────────────┘
                             │ Docker Bridge (agritech-net)
                             │ Cổng 8000 cách ly hoàn toàn khỏi host
                             ▼
┌──────────────────────────────────────────────────────────┐
│  agritech-backend (FastAPI v3 · Python 3.12 · non-root)  │
│  • OpenCV Leaf Gatekeeper + Blur/Brightness + CLAHE      │
│  • YOLOv11n ONNX Runtime + Model Registry (5 cây · 31 lớp)│
│  • Auto Zoom-in ROI + Gemini Vision Second-Opinion (<65%)│
│  • WebSocket /ws/shop (3 kênh: store, admin_store, user) │
│  • Rule-Based Scoring + Xác nhận lâm sàng < 50%          │
│  • In-Memory TTL Cache (60s) tự xóa cache khi ghi        │
│  • Bcrypt + PyJWT HTTPBearer + X-Request-ID Middleware   │
│  • Gemini 3.5 Flash Lite + Gmail SMTP + Nén thumbnail DB │
└────────────────────────────┬─────────────────────────────┘
                             │ HTTPS / REST & RPC
                             ▼
┌──────────────────────────────────────────────────────────┐
│  Supabase PostgreSQL Cloud & Storage CDN                 │
│  • 15 Bảng (Quan hệ + JSONB) + B-Tree & 4 GIN Index      │
│  • RLS + Triggers tự động + Atomic Stock RPC             │
│  • Storage Bucket `products` (61 ảnh WebP + RLS SELECT)  │
└──────────────────────────────────────────────────────────┘
```

---

## ✨ Tính Năng Chính

| Phân hệ | Mô tả chi tiết |
|---|---|
| **🔬 Chẩn Đoán AI** | Chọn loại lá (**🌾 Lúa · 🌽 Ngô · 🍅 Cà chua · 🍎 Táo · 🍇 Nho**), tải ảnh → Kiểm tra hợp lệ đầu vào & chất lượng ảnh → Nhận diện **31 lớp bệnh lá cây trồng** bằng **YOLOv11n ONNX Runtime (`82,7 ms/ảnh` trên CPU — nhanh hơn `2,12×` so với PyTorch)** qua **Model Registry (`models_registry.json`)** + **Auto Zoom-in ROI (`1/2 Toàn cảnh` ↔ `2/2 Phóng to`)** + **Hội chẩn chéo Gemini Vision khi độ tin cậy `< 65%`**, phân cấp tổn thương FAO, nén thumbnail lưu DB (`-80%` dung lượng), xuất **Phiếu Bệnh Án A4**. |
| **💬 Cố Vấn AI (Chatbot)** | Hội thoại đa lượt tự nhiên (**Google Gemini + Context Grounding 31 bệnh, 60 thuốc BVTV & quy tắc tương kỵ FRAC**), **đồng bộ lịch sử hội thoại lên Supabase (`chat_sessions` JSONB)** theo từng tài khoản, gợi ý nhanh động theo ngữ cảnh, tìm kiếm/đổi tên/xóa phiên chat, nút **Dừng**, **Sao chép**, **Tạo lại**. |
| **🩺 Khuyến Nghị & Phác Đồ** | Bố cục 2 cột Master–Detail cho **31 hồ sơ bệnh lá cây trồng (9 Lúa + 4 Ngô + 10 Cà chua + 4 Táo + 4 Nho)**, tự bật hộp **Xác nhận triệu chứng lâm sàng (Human-in-the-Loop)** khi độ tin cậy AI `< 50%`, bộ **Chấm điểm triệu chứng ngoài đồng (Rule-Based Scoring)**, bộ **Công cụ Phác đồ AI** và **In phiếu A4 trắng sạch**. |
| **🧪 Thuốc BVTV & Bản Đồ** | Thư viện **60 thuốc đặc trị chuẩn Cục BVTV** (Lúa, Ngô, Cà chua, Táo & Nho) kèm ảnh bao bì WebP trên **Supabase Storage + Local Fallback**, hoạt chất, liều lượng, cảnh báo tương kỵ, thời gian cách ly PHI + **Máy tính liều lượng pha bình thuốc (lọc 5 cây trồng)** + **Bản đồ dịch tễ số 27 trạm quan trắc** toàn quốc. |
| **🛒 Cửa Hàng Vật Tư** | **65 sản phẩm** (60 thuốc BVTV + 5 vật tư canh tác, **61 ảnh WebP trên Supabase Storage + Local Fallback**), lọc theo 5 cây trồng & bệnh AI vừa quét, chi tiết sản phẩm 4 phần, **đồng bộ realtime qua WebSocket (`/ws/shop` — 3 kênh, 5 sự kiện)**, **trừ tồn kho nguyên tử (Atomic RPC)** chống Race Condition, đặt hàng **COD** + **gửi Gmail xác nhận đơn tự động**, **Hủy đơn hoàn tồn kho** & **In hóa đơn A4**. |
| **🗣️ Cộng Đồng Nông Dân** | Diễn đàn trao đổi kinh nghiệm canh tác: đăng bài, gắn thẻ, bình chọn (upvote), bình luận và quản trị nội dung — **bảo vệ bằng JWT `HTTPBearer`**. |
| **👤 Cổng Người Dùng & ⚙️ Admin** | Đăng ký/đăng nhập **Bcrypt + JWT** (`JWT_SECRET_KEY` 64 ký tự), gửi email chào mừng qua Gmail SMTP, đổi mật khẩu, cập nhật hồ sơ/avatar; bảng quản trị Admin (**44 endpoint khóa JWT**) quản lý người dùng, đơn hàng, sản phẩm, cộng đồng, audit logs và thống kê đồ án. |

---

## 📁 Cấu Trúc Thư Mục

```text
terraform-flora/
├── .github/workflows/ci.yml          # GitHub Actions CI (Frontend + 10 Backend Tests + Docker)
├── docker-compose.yml                # Điều phối 2 container (agritech-backend + agritech-web)
├── .dockerignore                     # Loại .env, .venv, node_modules, *.pt khỏi build context
│
├── deploy/                           # Hạ tầng triển khai Nginx & Docker Web
│   ├── Dockerfile.web                # Multi-stage build Frontend (node:22 -> nginx:1.27-alpine)
│   ├── nginx.docker.conf             # Nginx Reverse Proxy + HTTPS/HTTP2/Gzip + Rate Limit + /ws/
│   ├── nginx.conf                    # Nginx cấu hình chạy native cục bộ trên macOS/Linux
│   └── start_nginx.sh / stop_nginx.sh# Script bật/tắt Nginx native không cần sudo
│
├── ai-pipeline/                      # Script huấn luyện YOLOv11n, OpenCV & Schema SQL
│   ├── preprocess_opencv.py          # Tiền xử lý ảnh Bilateral Filter + CLAHE
│   ├── eda_statistics.py             # Thống kê khám phá dữ liệu ảnh (EDA)
│   ├── train_yolo11.py               # Huấn luyện YOLOv11n Multi-Crop
│   ├── rice_leaf_yolo11.yaml         # Cấu hình dataset 9 lớp bệnh lá lúa
│   ├── corn_leaf_yolo11.yaml         # Cấu hình dataset 4 lớp bệnh lá ngô
│   ├── tomato_leaf_yolo11.yaml       # Cấu hình dataset 10 lớp bệnh lá cà chua
│   ├── supabase_schema.sql           # Schema gốc PostgreSQL Supabase (15 bảng + GIN + RPC)
│   └── supabase_migration_sync.sql   # Migration đồng bộ & dọn bảng cũ
│
├── chatbot/                          # Cơ sở tri thức Cố vấn AI & từ điển bệnh
│   ├── chatbot_knowledge_base.json   # Intents, 31 lớp bệnh, 60 thuốc BVTV, tương kỵ FRAC & FAQ
│   └── diseases.json                 # Từ điển 31 lớp bệnh lá cây trồng (Lúa, Ngô, Cà chua, Táo, Nho)
│
├── client/                           # Frontend React 19 + Vite 8
│   ├── public/
│   │   ├── logo-icon.webp / logo-full.webp  # Logo nén WebP (-88% dung lượng)
│   │   ├── logo-icon.png             # Favicon 64x64 tối ưu (9.28 KB)
│   │   └── products/                 # 61 ảnh sản phẩm WebP (Local Fallback cho Supabase Storage)
│   └── src/
│       ├── App.jsx                   # Điều phối ứng dụng, Code-Splitting, WS /ws/shop & chat_sessions
│       ├── constants/                # config.js (auto Dev/Prod), i18n.js, productImages.js
│       ├── pages/                    # 12 trang chức năng chính
│       └── components/               # Modals, Bản đồ dịch hại, Admin Panels...
│
├── ml-service/                       # Backend FastAPI v3.0 (Python 3.12)
│   ├── Dockerfile                    # Python 3.12-slim + PyTorch CPU + non-root appuser + HEALTHCHECK
│   ├── main.py                       # Entrypoint FastAPI, CORS, GZip, OpenAPI
│   ├── requirements.txt              # Thư viện Python gọn nhẹ
│   ├── tests/test_api.py             # 10 bài kiểm thử tự động (unittest)
│   ├── scripts/benchmark_system.py   # Script đo độ trễ, tải đồng thời & tỷ lệ nén Gzip
│   ├── weights/                      # models_registry.json + 5 mô hình ONNX (.onnx) & fallback (.pt)
│   └── app/
│       ├── core/                     # config.py, database.py (TTL Cache 60s), security.py (HTTPBearer)
│       ├── schemas/                  # Pydantic v2 schemas cho 7 nhóm API
│       ├── services/                 # yolo_service.py, gemini_service.py, email_service.py, task_service.py, shop_ws.py
│       ├── data/                     # 60 thuốc BVTV & 27 trạm dịch tễ Việt Nam
│       └── api/v1/                   # auth, diagnosis, chatbot, agronomy, shop, community, admin
└── README.md
```

---

## 🌾 31 Lớp Bệnh Lá Cây Trồng (5 Mô Hình ONNX Runtime — `models_registry.json`)

| ID | Nhãn Mô Hình (`raw_label`) | Tên Tiếng Việt | Tác nhân |
|---|---|---|---|
| `0` | `Rice__BacterialLeafBlight` | Bệnh bạc lá lúa (Cháy bìa lá) | Vi khuẩn *Xanthomonas oryzae* |
| `1` | `Rice__BrownSpot` | Bệnh đốm nâu lúa | Nấm *Bipolaris oryzae* |
| `2` | `Rice__Healthy` | Lá lúa khỏe mạnh | Không có mầm bệnh |
| `3` | `Rice__Hispa` | Sâu gai hại lúa | Bọ cánh cứng *Dicladispa armigera* |
| `4` | `Rice__LeafBlast` | Bệnh đạo ôn lá lúa | Nấm *Pyricularia oryzae* |
| `5` | `Rice__LeafScald` | Bệnh cháy lá lúa | Nấm *Microdochium oryzae* |
| `6` | `Rice__LeafSmut` | Bệnh than lá lúa | Nấm *Entyloma oryzae* |
| `7` | `Rice__NarrowBrownLeafSpot` | Bệnh đốm nâu hẹp lá lúa | Nấm *Cercospora janseana* |
| `8` | `Rice__NeckBlast` | Bệnh đạo ôn cổ bông lúa | Nấm *Pyricularia oryzae* |
| `9` | `Corn__CommonRust` | Bệnh gỉ sắt ngô | Nấm *Puccinia sorghi* |
| `10` | `Corn__GrayLeafSpot` | Bệnh đốm lá xám ngô | Nấm *Cercospora zeae-maydis* |
| `11` | `Corn__Healthy` | Lá ngô khỏe mạnh | Không có mầm bệnh |
| `12` | `Corn__NorthernLeafBlight` | Bệnh cháy lá lớn ngô | Nấm *Exserohilum turcicum* |
| `13` | `Tomato__BacterialSpot` | Bệnh đốm vi khuẩn cà chua | Vi khuẩn *Xanthomonas campestris* |
| `14` | `Tomato__EarlyBlight` | Bệnh đốm vòng cà chua | Nấm *Alternaria solani* |
| `15` | `Tomato__Healthy` | Lá cà chua khỏe mạnh | Không có mầm bệnh |
| `16` | `Tomato__LateBlight` | Bệnh mốc sương cà chua | Nấm *Phytophthora infestans* |
| `17` | `Tomato__LeafMold` | Bệnh mốc lá cà chua | Nấm *Passalora fulva* |
| `18` | `Tomato__MosaicVirus` | Bệnh khảm virus cà chua | Virus *ToMV / TMV* |
| `19` | `Tomato__SeptoriaLeafSpot` | Bệnh đốm lá Septoria cà chua | Nấm *Septoria lycopersici* |
| `20` | `Tomato__SpiderMites` | Nhện đỏ hại cà chua | Nhện đỏ *Tetranychus urticae* |
| `21` | `Tomato__TargetSpot` | Bệnh đốm mắt cua cà chua | Nấm *Corynespora cassiicola* |
| `22` | `Tomato__YellowLeafCurlVirus` | Bệnh xoăn vàng lá virus cà chua | Virus *TYLCV* (bọ phấn trắng) |
| `23` | `Apple__Scab` | Bệnh ghẻ lá táo | Nấm *Venturia inaequalis* |
| `24` | `Apple__BlackRot` | Bệnh thối đen / đốm mắt ếch lá táo | Nấm *Botryosphaeria obtusa* |
| `25` | `Apple__CedarRust` | Bệnh gỉ sắt lá táo | Nấm *Gymnosporangium juniperi-virginianae* |
| `26` | `Apple__Healthy` | Lá táo khỏe mạnh | Không có mầm bệnh |
| `27` | `Grape__BlackRot` | Bệnh thối đen lá nho | Nấm *Guignardia bidwellii* |
| `28` | `Grape__Esca` | Bệnh sởi đen / Esca lá nho | Phức hợp nấm gỗ *Phaeomoniella / Phaeoacremonium* |
| `29` | `Grape__LeafBlight` | Bệnh cháy lá nho (Isariopsis) | Nấm *Pseudocercospora vitis* |
| `30` | `Grape__Healthy` | Lá nho khỏe mạnh | Không có mầm bệnh |

---

## 🗄️ Cơ Sở Dữ Liệu Supabase PostgreSQL (15 Bảng · GIN Index · RLS · Atomic RPC)

Chạy duy nhất file `ai-pipeline/supabase_schema.sql` trong **Supabase SQL Editor** để khởi tạo toàn bộ 15 bảng, B-Tree/GIN Index, Triggers, RLS và 2 hàm RPC tồn kho nguyên tử:
- **Người dùng & Quản trị (3):** `profiles`, `admin_user_over`, `admin_audit_logs`
- **Chẩn đoán & Nông học (6):** `crops` *(Lúa, Ngô, Cà chua, Táo, Nho)*, `diagnoses` *(nén thumbnail 480px giảm ~80%)*, `disease_assistant_profiles` *(31 hồ sơ: 9 Lúa + 4 Ngô + 10 Cà chua + 4 Táo + 4 Nho)*, `pesticide_library` *(60 thuốc BVTV)*, `library_articles`, `pest_map_zones` *(27 trạm VN)*
- **Cửa hàng Vật tư & Storage (3 bảng + 1 Bucket):** `shop_products` *(65 sản phẩm + Atomic RPC `decrement_product_stock` / `increment_product_stock`)*, `shop_carts`, `shop_orders`, và bucket `products` *(61 ảnh WebP công khai + RLS chỉ đọc)*
- **Cộng đồng & Cố vấn AI (3):** `community_posts`, `community_comments`, `chat_sessions` *(lưu lịch sử hội thoại AI dạng JSONB)*

---

## 🚀 Hướng Dẫn Cài Đặt & Chạy Dự Án

### 1. Cấu hình biến môi trường (`ml-service/.env`)

```env
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_KEY=your-supabase-key
GEMINI_API_KEY=your-gemini-api-key
GEMINI_MODEL=gemini-3.5-flash-lite
JWT_SECRET_KEY=your-random-64-char-hex-secret
CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173,https://localhost:8443

# Tùy chọn: Gmail SMTP (App Password) gửi mail chào mừng & xác nhận đơn hàng
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-gmail@gmail.com
SMTP_PASSWORD=your-16-char-app-password
```

### 2. Cách 1 (Khuyên dùng — Production chuẩn với Docker Compose / OrbStack)

Chạy toàn bộ hệ thống (React + Nginx HTTPS + FastAPI + YOLOv11n) chỉ bằng **1 lệnh duy nhất**:

```bash
# Bật hệ thống (lần đầu thêm --build)
docker compose up -d --build

# Xem trạng thái container
docker compose ps

# Dừng hệ thống
docker compose stop
```

- **Web App (HTTPS + HTTP/2):** https://localhost:8443 *(cổng HTTP `http://localhost:8088` tự chuyển hướng `301` sang HTTPS)*
- **Swagger API Docs (HTTPS):** https://localhost:8443/docs

### 3. Cách 2 (Chế độ phát triển Dev cục bộ)

```bash
# Cài thư viện (lần đầu)
python3.12 -m venv ml-service/.venv
ml-service/.venv/bin/pip install -r ml-service/requirements.txt
cd client && npm install && cd ..

# Tab 1 — Backend FastAPI (:8000)
ml-service/.venv/bin/uvicorn main:app --app-dir ml-service --host 127.0.0.1 --port 8000 --reload

# Tab 2 — Frontend React/Vite (:5173)
cd client && npm run dev
```

---

## 📊 Kiểm Thử & Số Liệu Hiệu Năng Thực Tế

### Chạy kiểm thử & đo hiệu năng
```bash
# Backend: 10 bài Unit Test tự động (JWT, Rule Scoring, Order/Stock, Community, Gatekeeper)
ml-service/.venv/bin/python -m unittest discover -s ml-service/tests -v

# Frontend: Kiểm tra tĩnh (0 warnings / 0 errors) & Production Build
cd client && npm run lint && npm run build

# Benchmark thực tế qua Nginx HTTPS (:8443)
ml-service/.venv/bin/python ml-service/scripts/benchmark_system.py --runs 20
```

### Kết quả đo thực tế (Qua Nginx HTTPS + Docker Compose trên OrbStack)

| Hạng mục đo kiểm | Trước tối ưu | Sau tối ưu | Cải thiện |
|---|---:|---:|---:|
| **`GET /api/pesticides`** (Avg / P95) | `165.84 ms` / `211.48 ms` | **`16.40 ms` / `8.34 ms`** | **-90% Avg (P95 nhanh 25x)** |
| **`GET /api/shop/products`** (Avg / P95) | `98.53 ms` / `108.46 ms` | **`11.46 ms` / `8.36 ms`** | **-88% Avg (P95 nhanh 13x)** |
| **Tải đồng thời** (20 luồng × 5 req = 100 req) | — | **`450 – 554 req/s`** | **0% lỗi (100% thành công)** |
| **Nén Gzip Nginx** (JS / API Pesticides / Diseases) | `142.9` / `24.5` / `7.5 KB` | **`42.95` / `4.17` / `2.81 KB`** | **Giảm 62.7% – 83.0%** |
| **Frontend Bundle** (`React.lazy` Code-Splitting) | `464.64 KB` | **`146.37 KB` (`44.13 KB` Gzip)** | **Giảm 68%** |
| **Logo WebP & Ảnh lịch sử `diagnoses`** | `289 KB` / `~148 KB` | **`34.8 KB` / `~22 KB`** | **Giảm 88% / ~80%** |

---

## 🌐 Nhóm API Chính (61 Đường Dẫn · 44 Endpoint Khóa JWT `HTTPBearer`)

| Nhóm | Endpoint tiêu biểu | Bảo mật |
|---|---|---|
| **Auth** | `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`, `POST /api/auth/change-password`, `POST /api/profile/update` | Bcrypt + JWT |
| **Chẩn đoán AI** | `POST /api/predict`, `POST /api/predict/async`, `GET /api/tasks/{id}`, `GET /api/diagnoses`, `DELETE /api/diagnoses/{id}` | JWT (Delete) |
| **Cố vấn AI** | `POST /api/ai/chat`, `GET /api/ai/knowledge-base`, `GET/PUT/DELETE /api/ai/chat/sessions` | Rate Limit + JWT (Sessions) |
| **Khuyến nghị & Nông học** | `GET /api/recommendations`, `POST /api/recommendations/score`, `POST /api/recommendations/ai-tool`, `GET/POST/PUT/DELETE /api/pesticides`, `GET/POST/DELETE /api/map/zones` | Admin JWT (Write) |
| **Cửa hàng Vật tư** | `GET /api/shop/products`, `POST/PUT/DELETE /api/shop/products`, `GET/POST /api/shop/orders`, `POST .../cancel`, `PATCH .../status`, `WS /ws/shop` | User / Admin JWT |
| **Cộng đồng** | `GET/POST /api/community/posts`, `POST .../vote`, `POST .../comments`, `DELETE /api/community/posts/{id}` | **User / Admin JWT** |
| **Quản trị Admin** | `GET /api/admin/overview`, `GET/PUT/DELETE /api/admin/users`, `GET /api/admin/audit-logs`, `POST /api/admin/change-password`, `POST /api/ai/reload-model` | Admin JWT |

---

## 📄 Bản Quyền

Bản quyền thuộc về **TLA Group** — **AgriTech OS** © 2026.
