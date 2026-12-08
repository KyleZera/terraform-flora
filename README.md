# 🌿 AgriTech OS — Hệ Thống Nông Nghiệp Thông Minh Chuyên Sâu Cây Lúa

> **Đồ Án Tốt Nghiệp · Bản quyền thuộc về TLA Group**  
> Nền tảng chẩn đoán bệnh lá lúa bằng **YOLOv11n + OpenCV**, tư vấn phác đồ điều trị chuẩn **VAAS (28 hoạt chất)**, Cố vấn AI đa lượt (**Google Gemini**), Cửa hàng vật tư nông nghiệp, Bản đồ dịch tễ 21 tỉnh và Cộng đồng nông dân — xây dựng trên **React 19 + Vite 8 + FastAPI + Supabase PostgreSQL**.

![React](https://img.shields.io/badge/React-19.3-61DAFB?logo=react) ![Vite](https://img.shields.io/badge/Vite-8.3-646CFF?logo=vite) ![FastAPI](https://img.shields.io/badge/FastAPI-0.115-009688?logo=fastapi) ![Python](https://img.shields.io/badge/Python-3.12-3776AB?logo=python) ![YOLOv11](https://img.shields.io/badge/Ultralytics-YOLOv11n-FF6F00) ![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL-3ECF8E?logo=supabase)

---

## 📐 Kiến Trúc Hệ Thống

```
┌───────────────────────────┐   REST API + JWT Bearer    ┌─────────────────────────────┐
│   client/ (React + Vite)  │ ─────────────────────────▶ │   ml-service/ (FastAPI v3)  │
│   Port 5173 · VI / EN     │ ◀───────────────────────── │   Python 3.12 · Port 8000   │
│                           │   JSON + Base64 ROI + A4   │                             │
│ • Chẩn Đoán AI (Async)    │                            │ • OpenCV Leaf Gatekeeper    │
│ • Cố Vấn AI (Multi-turn)  │                            │ • Blur/Brightness + CLAHE   │
│ • Khuyến Nghị & Phác Đồ   │                            │ • YOLOv11n (9 Rice Classes) │
│ • Thuốc BVTV & Bản Đồ GPS │                            │ • Rule-Based Scorer + AI    │
│ • Cửa Hàng Vật Tư (COD)   │                            │ • Bcrypt + PyJWT HTTPBearer │
│ • Cộng Đồng & Admin Panel │                            │ • Gemini LLM + Gmail SMTP   │
└───────────────────────────┘                            └──────────────┬──────────────┘
                                                                        │ Sync / RLS
                                                                        ▼
                                                         ┌─────────────────────────────┐
                                                         │   Supabase (PostgreSQL)     │
                                                         │   13 Active Tables + Audit  │
                                                         └─────────────────────────────┘
```

---

## ✨ Tính Năng Chính

| Phân hệ | Mô tả chi tiết |
|---|---|
| **🔬 Chẩn Đoán AI** | Tải / kéo thả ảnh lá lúa → Tiền xử lý **Resize (`≤1280px`) + HSV Leaf Gatekeeper + Kiểm tra độ nét Laplacian & độ sáng + Bilateral Filter + LAB-CLAHE + PSNR** → Nhận diện 9 lớp bệnh lá lúa bằng **YOLOv11n (`best.pt`)** (kèm OpenCV Fallback) → Phân cấp tổn thương FAO, xuất **Phiếu Bệnh Án A4**, lọc lịch sử theo mức độ rủi ro. |
| **💬 Cố Vấn AI (Chatbot)** | Hội thoại đa lượt (**Google Gemini** + tri thức nông học cục bộ), lưu lịch sử riêng theo từng tài khoản, tìm kiếm/đổi tên/xóa phiên chat, nút **Dừng**, **Sao chép**, **Tạo lại**, nhận trực tiếp ngữ cảnh từ kết quả Chẩn đoán & Khuyến nghị. |
| **🩺 Khuyến Nghị & Phác Đồ** | Bố cục 2 cột Master–Detail cho **9 hồ sơ bệnh lá lúa**, bộ **Chấm điểm triệu chứng ngoài đồng (Rule-Based Scoring)**, phác đồ 4 bước, phác đồ theo giai đoạn & thuốc VAAS (thu gọn gọn gàng), bộ **Công cụ Phác đồ AI** (*Tóm tắt ưu tiên 24h, Kiểm tra an toàn PHI, Lập lịch theo dõi*) và **In phiếu A4 trắng sạch**. |
| **🧪 Thuốc BVTV & Bản Đồ** | Thư viện **28 thuốc đặc trị lúa chuẩn Cục BVTV (VAAS)** kèm ảnh bao bì thật, hoạt chất, liều lượng, thời gian cách ly PHI, modal chi tiết + **Bản đồ dịch tễ số 21 tỉnh/vùng** Việt Nam. |
| **🛒 Cửa Hàng Vật Tư** | **33 sản phẩm** (28 thuốc BVTV lúa + 5 vật tư canh tác, **29 ảnh WebP tối ưu**), lọc theo loại & bệnh AI vừa quét, Giỏ hàng Portal theo tài khoản, kiểm tra SĐT Việt Nam (`10 số`), tự nhớ địa chỉ giao hàng, đặt hàng **COD** tự trừ tồn kho, **gửi Gmail xác nhận đơn tự động cho khách**, **Hủy đơn hoàn tồn kho** & **In hóa đơn A4**. |
| **🗣️ Cộng Đồng Nông Dân** | Diễn đàn trao đổi kinh nghiệm trồng lúa: đăng bài theo chủ đề, gắn thẻ, bình chọn (upvote), bình luận và quản trị nội dung. |
| **👤 Cổng Người Dùng & ⚙️ Admin** | Đăng ký/đăng nhập **Bcrypt + JWT**, gửi email chào mừng qua Gmail SMTP, đổi mật khẩu, cập nhật hồ sơ/avatar; bảng quản trị Admin (**31 endpoint bảo vệ bằng JWT `HTTPBearer`**) quản lý người dùng, đơn hàng, sản phẩm, cộng đồng, audit logs và thống kê đồ án. |

---

## 📁 Cấu Trúc Thư Mục

```
terraform-flora/
├── ai-pipeline/                      # Script huấn luyện AI & Schema Database
│   ├── train_yolo11.py               # Huấn luyện YOLOv11n trên tập 9 lớp bệnh lá lúa
│   ├── rice_leaf_yolo11.yaml         # Cấu hình dataset 9 lớp lúa
│   ├── preprocess_opencv.py          # Tiền xử lý ảnh Bilateral + CLAHE độc lập
│   ├── eda_statistics.py             # Thống kê phân bố dữ liệu huấn luyện
│   ├── supabase_schema.sql           # Schema gốc PostgreSQL Supabase
│   └── supabase_migration_sync.sql   # Migration đồng bộ & dọn bảng cũ
│
├── chatbot/                          # Cơ sở tri thức Cố vấn AI
│   └── chatbot_knowledge_base.json   # Intents, 9 lớp bệnh lúa, hoạt chất & FAQ
│
├── client/                           # Frontend React 19 + Vite 8 (Port 5173)
│   ├── public/
│   │   ├── logo-icon.png             # Logo AgriTech nền trong suốt
│   │   ├── logo-full.png
│   │   └── products/                 # 29 ảnh sản phẩm WebP đã tối ưu (744 KB)
│   └── src/
│       ├── App.jsx                   # Điều phối ứng dụng, auth, routing & modals
│       ├── App.css                   # Hệ thống giao diện AgriTech OS
│       ├── diseases.json             # Từ điển 9 lớp bệnh lá lúa (VI/EN)
│       ├── constants/                # config.js, i18n.js, productImages.js
│       ├── pages/                    # Overview, Scanner, Chatbot, Recommend,
│       │                             # Pesticide, Store, Community, Info,
│       │                             # Profile, UserPortal, Admin, AuthGate
│       └── components/               # ClinicalReportModal, PesticideDetailModal,
│                                     # DigitalPestMap, AdminStorePanel,
│                                     # AdminCommunityPanel, ThesisAnalyticsDashboard...
│
├── ml-service/                       # Backend FastAPI v3.0 (Port 8000)
│   ├── main.py                       # Entrypoint FastAPI, CORS, GZip, OpenAPI
│   ├── requirements.txt              # Thư viện Python
│   ├── weights/
│   │   ├── best.pt                   # Trọng số YOLOv11n đã train 9 lớp bệnh lá lúa
│   │   ├── data.yaml                 # Danh sách 9 lớp bệnh
│   │   └── class_names.json
│   └── app/
│       ├── core/                     # config.py, database.py, security.py (HTTPBearer)
│       ├── schemas/                  # Pydantic v2 schemas cho 7 nhóm API
│       ├── services/                 # yolo_service.py, gemini_service.py,
│       │                             # email_service.py (Gmail SMTP), task_service.py
│       ├── data/                     # vietnam_pesticides_official.json (28),
│       │                             # vietnam_pest_map_zones.json (21)
│       └── api/v1/                   # auth.py, diagnosis.py, chatbot.py,
│                                     # agronomy.py, shop.py, community.py, admin.py
└── README.md
```

---

## 🌾 9 Lớp Bệnh Lá Lúa Được Huấn Luyện (`best.pt`)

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

---

## 🗄️ Cơ Sở Dữ Liệu Supabase PostgreSQL (13 Bảng Hoạt Động)

Chạy `ai-pipeline/supabase_schema.sql` (và `ai-pipeline/supabase_migration_sync.sql` nếu nâng cấp từ bản cũ) trong **Supabase SQL Editor**:

- **Người dùng & Quản trị:** `profiles`, `admin_user_over`, `admin_audit_logs`
- **Chẩn đoán & Nông học:** `crops`, `diagnoses`, `pesticide_library` (28 thuốc VAAS), `library_articles`, `pest_map_zones` (21 trạm quan trắc)
- **Cửa hàng Vật tư:** `shop_products` (33 sản phẩm), `shop_carts`, `shop_orders`
- **Cộng đồng:** `community_posts`, `community_comments`

---

## 🚀 Hướng Dẫn Cài Đặt & Chạy Dự Án

### 1. Cấu hình biến môi trường (`ml-service/.env`)

```env
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_KEY=your-supabase-key
GEMINI_API_KEY=your-gemini-api-key
GEMINI_MODEL=gemini-flash-lite-latest
JWT_SECRET_KEY=your-random-32-char-secret
CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173

# Tùy chọn: Gmail SMTP (App Password) để gửi mail chào mừng & xác nhận đơn hàng
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-gmail@gmail.com
SMTP_PASSWORD=your-16-char-app-password
```

### 2. Cài đặt thư viện (lần đầu)

```bash
# Backend (Python 3.12)
python3.12 -m venv ml-service/.venv
ml-service/.venv/bin/pip install -r ml-service/requirements.txt

# Frontend (Node.js 18+)
cd client && npm install
```

### 3. Khởi động dự án (Mở 2 tab Terminal)

**Tab 1 — Backend FastAPI (Cổng `8000`):**
```bash
cd ml-service && .venv/bin/uvicorn main:app --host 0.0.0.0 --port 8000 --reload
```

**Tab 2 — Frontend React/Vite (Cổng `5173`):**
```bash
cd client && npm run dev
```

- **Web App:** http://localhost:5173
- **API Docs (Swagger UI có nút `Authorize` JWT):** http://127.0.0.1:8000/docs
- **Health Check:** http://127.0.0.1:8000/api/health

### 4. Tắt dự án thủ công

Bấm `Ctrl + C` ở từng tab Terminal, hoặc chạy lệnh tắt nhanh cả 2 cổng:
```bash
lsof -ti:8000,5173 | xargs kill -9 2>/dev/null || true
```

---

## 🌐 Nhóm API Chính (46 Đường Dẫn · 57 Endpoint)

| Nhóm | Endpoint tiêu biểu | Bảo mật |
|---|---|---|
| **Auth** | `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`, `POST /api/auth/change-password`, `POST /api/profile/update` | Bcrypt + JWT |
| **Chẩn đoán AI** | `POST /api/predict`, `POST /api/predict/async`, `GET /api/tasks/{id}`, `GET /api/diagnoses`, `DELETE /api/diagnoses/{id}` | JWT (Delete) |
| **Cố vấn AI** | `POST /api/ai/chat`, `GET /api/ai/knowledge-base` | Public |
| **Khuyến nghị & Nông học** | `GET /api/recommendations`, `POST /api/recommendations/score`, `POST /api/recommendations/ai-tool`, `GET/POST/PUT/DELETE /api/pesticides`, `GET/POST/DELETE /api/map/zones` | Admin JWT (Write) |
| **Cửa hàng Vật tư** | `GET /api/shop/products`, `POST/PUT/DELETE /api/shop/products`, `GET/POST /api/shop/orders`, `POST /api/shop/orders/{id}/cancel`, `PATCH /api/shop/orders/{id}/status` | User / Admin JWT |
| **Cộng đồng** | `GET/POST /api/community/posts`, `POST .../vote`, `POST .../comments`, `DELETE /api/community/posts/{id}` | User / Admin JWT (Delete) |
| **Quản trị Admin** | `GET /api/admin/overview`, `GET/PUT/DELETE /api/admin/users`, `GET /api/admin/audit-logs`, `POST /api/admin/change-password`, `POST /api/ai/reload-model` | Admin JWT |

---

## 🛠️ Công Nghệ Sử Dụng

| Tầng | Công nghệ | Phiên bản |
|---|---|---|
| Frontend | React, Vite, oxlint | React `19.3`, Vite `8.3` |
| Backend | FastAPI, Uvicorn, Pydantic v2 | FastAPI `0.115+`, Python `3.12` |
| Thị giác máy tính & AI | Ultralytics YOLOv11n, OpenCV, Google Gemini | Ultralytics `8.3+`, OpenCV `4.10+` |
| Bảo mật | Bcrypt, PyJWT (`HTTPBearer`), CORS Whitelist | PyJWT `2.8+`, Bcrypt `4.0+` |
| Cơ sở dữ liệu & Email | Supabase PostgreSQL (13 bảng), Gmail SMTP | Supabase `2.9+` |

---

## 📄 Bản Quyền

Bản quyền thuộc về **TLA Group** — **AgriTech OS** © 2026.
