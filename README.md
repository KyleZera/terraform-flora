
# 🌿 AgriTech
## Hệ Thống Nông Nghiệp Thông Minh
> Bản quyền thuộc về TLA Group

> **AI-powered smart agriculture platform** — Plant disease detection using YOLO11 + OpenCV, full-stack React + FastAPI + Supabase. Chẩn đoán thông minh tích hợp Google Gemini API.

![Tech Stack](https://img.shields.io/badge/React-18-61DAFB?logo=react) ![Vite](https://img.shields.io/badge/Vite-5-646CFF?logo=vite) ![FastAPI](https://img.shields.io/badge/FastAPI-0.115-009688?logo=fastapi) ![Python](https://img.shields.io/badge/Python-3.12-3776AB?logo=python) ![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL-3ECF8E?logo=supabase)

---

## 📐 Architecture

```
┌─────────────────────┐      POST /api/predict       ┌──────────────────────┐
│   client/ (React)   │ ─────────────────────────── ▶ │  ml-service/ (FastAPI)│
│   Vite · Port 5173  │ ◀ ─ ─ Base64 annotated img ─  │  Python 3.12 · Port 8000│
│                     │                               │                      │
│  ┌───────────────┐  │      GET /api/history         │  ┌────────────────┐  │
│  │ Mock UI Mode  │  │ ─────────────────────────── ▶ │  │ OpenCV Preprocess│ │
│  │ (Canvas bbox) │  │                               │  │ Bilateral + CLAHE│ │
│  └───────────────┘  │                               │  └────────────────┘  │
│  ┌───────────────┐  │                               │  ┌────────────────┐  │
│  │ Live API Mode │  │                               │  │  YOLO11 Infer  │  │
│  │ (Real YOLO11) │  │                               │  │  result.plot() │  │
│  └───────────────┘  │                               │  └────────────────┘  │
└─────────────────────┘                               └──────────┬───────────┘
                                                                  │ INSERT
                                                                  ▼
                                                     ┌─────────────────────┐
                                                     │  Supabase (PostgreSQL)│
                                                     │  predictions table   │
                                                     └─────────────────────┘
```

---

## 📁 Project Structure

```
agritech/
├── ai-pipeline/                 # Standalone Computer Vision & DB Scripts
│   ├── preprocess_opencv.py     # CLI: Bilateral filter + CLAHE preprocessing
│   ├── eda_statistics.py        # CLI: PlantDoc dataset statistics & analysis
│   └── supabase_schema.sql      # Clean PostgreSQL schema for Supabase
│
├── chatbot/                     # Agriculture AI Advisor Knowledge Base
│   ├── chatbot_knowledge_base.json # Intent patterns & 26 PlantDoc disease classes
│   ├── diseases.json            # Vietnamese disease dictionary & treatments
│   ├── CHATBOT_KNOWLEDGE_BASE.md# Chatbot technical architecture guide
│   └── README.md                # Chatbot documentation overview
│
├── client/                      # React 18 + Vite Frontend (Port 5173)
│   ├── src/
│   │   ├── App.jsx              # Main app — all pages & modules
│   │   ├── App.css              # AgriTech design system & sticky footer
│   │   ├── assetsData.js        # Offline-capable image assets
│   │   ├── diseases.json        # Client-side disease dictionary
│   │   └── main.jsx             # React entry point
│   ├── index.html               # HTML entry with SEO meta tags
│   ├── package.json
│   └── vite.config.js           # Vite config with API proxy to port 8000
│
├── ml-service/                  # Python FastAPI Backend (Port 8000)
│   ├── main.py                  # FastAPI app: YOLO11 + OpenCV + Gemini API + SMTP
│   ├── requirements.txt         # Python dependencies
│   ├── yolo11n.pt               # Pretrained weights
│   ├── deleted_user_ids.json    # Admin user management state
│   └── .env.example             # Backend environment template
│
├── .env.example                 # Root environment variables template
├── .gitignore                   # Centralized Git ignore rules
├── pyrightconfig.json           # IDE & Python typing config
└── README.md                    # Project documentation
```

---

## 🚀 Quick Start

### 1. Clone & Setup

```bash
cd agritech
```

### 2. Backend Setup (Python 3.12 + FastAPI)

```bash
# Create virtual environment with Python 3.12
python3.12 -m venv ml-service/.venv
# or on macOS with Homebrew:
# /usr/local/opt/python@3.12/bin/python3.12 -m venv ml-service/.venv

# Activate
source ml-service/.venv/bin/activate   # macOS/Linux
# ml-service\.venv\Scripts\activate    # Windows

# Upgrade pip
pip install --upgrade pip

# Install dependencies
pip install -r ml-service/requirements.txt

# Configure environment
cp ml-service/.env.example ml-service/.env
# Edit .env with your Supabase credentials
```

### 3. Start the Backend

```bash
cd ml-service
source .venv/bin/activate
python main.py
# → Uvicorn running on http://127.0.0.1:8000
```

Verify: http://127.0.0.1:8000/api/health  
Swagger: http://127.0.0.1:8000/docs

### 4. Frontend Setup (React + Vite)

```bash
cd client
npm install
npm run dev
# → Vite running on http://localhost:5173
```

---

## 🗄️ Supabase Setup

1. Create a project at [supabase.com](https://supabase.com)
2. Open **SQL Editor** and run `ai-pipeline/supabase_schema.sql`
3. Copy your Project URL and anon key to `ml-service/.env`:

```env
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_KEY=your-anon-key-here
```

---

## 🤖 AI Model

### Using your trained model

Place your trained YOLO11 model at `ml-service/best.pt`. The backend will auto-detect it.

### Fallback model

If `best.pt` is not found, the backend falls back to `yolo11n.pt` / OpenCV Lesion Detector.

### Training (PlantDoc 26 classes with YOLO11)

```bash
source ml-service/.venv/bin/activate
yolo train \
  model=yolo11n.pt \
  data=path/to/plantdoc.yaml \
  epochs=100 \
  imgsz=640 \
  batch=16 \
  name=terraform_flora_yolo11
# → Best weights saved at: runs/detect/terraform_flora_yolo11/weights/best.pt
# Copy to: ml-service/best.pt
```

---

## 🔬 AI Pipeline Scripts

### OpenCV Preprocessing

```bash
source ml-service/.venv/bin/activate
python ai-pipeline/preprocess_opencv.py \
  --input path/to/leaf.jpg \
  --output preprocessed.jpg \
  --comparison
```

### Dataset EDA Statistics

```bash
python ai-pipeline/eda_statistics.py \
  --dataset path/to/PlantDoc-Dataset \
  --output eda_report.json
```

---

## 🎨 Frontend Features

| Feature | Description |
|---------|-------------|
| **Mock UI Mode** | Canvas-based bbox drawing — works offline, no backend needed |
| **Live API Mode** | Real YOLO11 inference via POST /api/predict |
| **Side-by-side comparison** | Original input ↔ YOLO11 annotated result |
| **11 Pages** | Home, Diagnose, Chatbot, Growth, Recommend, Pesticide, Community, Library, Shop, User, Admin |
| **3 Languages** | Vietnamese 🇻🇳, English 🇬🇧, Japanese 🇯🇵 |
| **17 offline assets** | All images base64-encoded — works without internet |
| **Toast notifications** | Real-time feedback for all actions |
| **Shopping cart** | Full cart + checkout flow |
| **Admin dashboard** | Users, diagnoses, system stats |

---

## 🌐 API Reference

### GET /api/health
```json
{
  "status": "ok",
  "service": "AgriTech",
  "model": "best.pt",
  "supabase": true,
  "timestamp": "2026-10-24T16:00:00.000Z"
}
```

### POST /api/predict
**Request:** `multipart/form-data` with `file` (image)

**Response:**
```json
{
  "status": "ok",
  "record_id": "uuid-...",
  "filename": "leaf.jpg",
  "annotated_image": "base64-encoded-jpeg...",
  "raw_label": "Apple___Cedar_apple_rust",
  "disease_name": "Rỉ sắt táo (Cedar Apple Rust)",
  "confidence": 99.0,
  "severity": "Trung bình",
  "pathogen": "Nấm gỉ sắt Gymnosporangium juniperi-virginianae",
  "spread_speed": "Trung bình",
  "top_k": [{"label": "Apple___Cedar_apple_rust", "prob": 98.69}],
  "metrics": {"texture": 99, "color": 99, "morphology": 99},
  "mode": "live",
  "timestamp": "2026-10-24T16:00:00.000Z"
}
```

### GET /api/history
**Response:** Latest 12 records from Supabase `predictions` table.

---

## 🌿 Disease Classes (26)

The YOLO11 model is trained on 26 plant disease classes from the PlantDoc dataset:

| # | Class | Vietnamese Name |
|---|-------|----------------|
| 1 | Apple___Apple_scab | Ghẻ táo |
| 2 | Apple___Black_rot | Thối đen táo |
| 3 | Apple___Cedar_apple_rust | Rỉ sắt táo |
| 4 | Apple___healthy | Táo khỏe mạnh |
| 5 | Coffee___Leaf_Rust | Gỉ sắt cà phê |
| 6 | Corn___Cercospora_leaf_spot | Đốm xám ngô |
| 7 | Corn___Common_rust | Rỉ sắt ngô |
| 8 | Corn___Northern_Leaf_Blight | Cháy lá bắc ngô |
| 9 | Corn___healthy | Ngô khỏe mạnh |
| 10 | Grape___Black_rot | Thối đen nho |
| 11 | Grape___Esca | Esca nho |
| 12 | Grape___Leaf_blight | Cháy lá nho |
| 13 | Grape___healthy | Nho khỏe mạnh |
| 14 | Orange___Haunglongbing | Vàng lá greening |
| 15 | Peach___Bacterial_spot | Đốm vi khuẩn đào |
| 16 | Pepper___Bacterial_spot | Đốm vi khuẩn ớt |
| 17 | Potato___Early_blight | Cháy lá sớm khoai tây |
| 18 | Potato___Late_blight | Cháy lá muộn khoai tây |
| 19 | Strawberry___Leaf_scorch | Cháy lá dâu tây |
| 20 | Tomato___Bacterial_spot | Đốm vi khuẩn cà chua |
| 21 | Tomato___Early_blight | Cháy lá sớm cà chua |
| 22 | Tomato___Late_blight | Cháy lá muộn cà chua |
| 23 | Tomato___Leaf_Mold | Mốc lá cà chua |
| 24 | Tomato___Septoria_leaf_spot | Đốm Septoria cà chua |
| 25 | Tomato___Spider_mites | Nhện đỏ cà chua |
| 26 | Rice___Brownspot | Đốm nâu lúa |

---

## 🛠️ Tech Stack

| Layer | Technology | Version |
|-------|-----------|---------|
| Frontend | React | 18.3.1 |
| Build Tool | Vite | 5.4.10 |
| Backend | FastAPI | 0.115.4 |
| Server | Uvicorn | 0.32.0 |
| Python | Python | 3.12 |
| AI Model | Ultralytics YOLO | 8.3.27 |
| Vision | OpenCV (headless) | 4.10.0 |
| Database | Supabase (PostgreSQL) | 2.9.1 |
| Arrays | NumPy | 1.26.4 |

---

## 📄 License

Bản quyền thuộc về TLA Group — AgriTech © 2026
