"""
AgriTech — ML Service Backend (Modular Architecture v3.0)
FastAPI + OpenCV + YOLO26 + Bcrypt + JWT + Supabase PostgreSQL
Copyright (c) TLA Group. All rights reserved.
"""

import logging
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import JSONResponse

# Core imports
from app.core.config import HOST, PORT, MODEL_PATH, MASTER_ADMIN_EMAIL  # pyrefly: ignore[missing-import] # type: ignore
from app.core.database import (  # pyrefly: ignore[missing-import] # type: ignore
    CLEAN_TABLES,
    IN_MEMORY_STORES,
    is_supabase_connected,
    init_supabase,
    safe_db_select,
    safe_db_insert,
    safe_db_update,
    safe_db_delete,
    utc_now_iso,
)
from app.services.yolo_service import (  # pyrefly: ignore[missing-import] # type: ignore
    MODEL_STATUS,
    LAST_LOADED_MODEL_PATH,
    get_active_yolo_model,
)
from app.schemas.common import HealthCheckResponse
from app.api.v1 import api_router  # pyrefly: ignore[missing-import] # type: ignore
from app.api.v1.admin import ensure_master_admin_seeded  # pyrefly: ignore[missing-import] # type: ignore

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s"
)
log = logging.getLogger("agritech")


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Quản lý vòng đời khởi động và kết thúc của ứng dụng."""
    log.info("🚀 Khởi động AgriTech ML Service Backend v3.0...")
    # 1. Kiểm tra kết nối Supabase
    init_supabase()

    # 2. Đảm bảo Master Admin và người dùng mẫu được khởi tạo
    ensure_master_admin_seeded()

    # 3. Nạp sẵn mô hình AI YOLO26
    get_active_yolo_model()
    log.info(f"✅ Hệ thống đã sẵn sàng phục vụ tại http://{HOST}:{PORT}")

    yield

    log.info("🛑 Đang tắt AgriTech ML Service Backend...")


# ==============================================================================
# FASTAPI APPLICATION SETUP (OPENAPI v3 & SWAGGER UI)
# ==============================================================================
OPENAPI_TAGS = [
    {
        "name": "Authentication & User Profile",
        "description": "Quản lý danh tính, đăng ký, đăng nhập bảo mật bằng **Bcrypt Hashing**, cấp phát **JWT Token** và đồng bộ hồ sơ cá nhân.",
    },
    {
        "name": "AI Diagnosis & Vision Scanner",
        "description": "Hệ thống thị giác máy tính suy luận sâu bệnh trên lá: Tiền xử lý **OpenCV CLAHE**, đo chất lượng **PSNR**, mô hình **YOLO26**, và hàng đợi tác vụ bất đồng bộ **Async Task Queue**.",
    },
    {
        "name": "AgroPro AI Chatbot",
        "description": "Trợ lý ảo nông nghiệp thông minh: Nhận diện ý định (**Intent Matching**) kết hợp mô hình ngôn ngữ lớn **Google Gemini 2.5 Flash**.",
    },
    {
        "name": "Agronomy: Crops, Pesticides, Regimens & Library",
        "description": "Hệ thống tri thức nông học: Danh mục cây trồng, thư viện thuốc bảo vệ thực vật, phác đồ điều trị và cẩm nang kỹ thuật canh tác.",
    },
    {
        "name": "Admin Management",
        "description": "Trung tâm điều hành Quản trị viên: Thống kê số liệu toàn hệ sinh thái, phân quyền người dùng, nạp lại mô hình AI và nhật ký kiểm toán (**Audit Logs**).",
    },
]

app = FastAPI(
    title="AgriTech OS — AI Microservice Ecosystem",
    description="""
### 🌾 Hệ sinh thái Nông nghiệp Thông minh AgriTech (Terraform Flora) v3.0

Hệ thống tích hợp toàn diện Trí tuệ Nhân tạo phục vụ giám sát và bảo vệ thực vật:
* **Mô hình AI Thị giác (Vision)**: YOLO26 + OpenCV CLAHE + Bilateral Filter + Đo chỉ số PSNR.
* **Xử lý tác vụ nặng**: In-Process Task Queue với Worker Pool chạy ngầm cho ảnh và video độ phân giải cao.
* **Mô hình Ngôn ngữ (LLM)**: Google Gemini API cố vấn chuyên sâu và phân tích bệnh học lâm sàng.
* **Bảo mật & Xác thực**: Chuẩn băm muối mật khẩu Bcrypt + JSON Web Token (JWT) + Phân quyền RBAC.
* **Cơ sở dữ liệu bền vững**: Supabase PostgreSQL Cloud kết hợp cơ chế Offline In-Memory Fallback.
""",
    version="3.0.0",
    openapi_tags=OPENAPI_TAGS,
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan
)

# ── CORS Middleware ───────────────────────────────────────────────────────────
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── GZip Compression Middleware (Tối ưu hóa nén JSON & dữ liệu đường truyền) ──
app.add_middleware(GZipMiddleware, minimum_size=1000)

# ── Include Modular API Routers ───────────────────────────────────────────────
app.include_router(api_router)


# ── Root & Health Check ───────────────────────────────────────────────────────
@app.get(
    "/api/health",
    response_model=HealthCheckResponse,
    summary="Kiểm tra trạng thái hệ thống toàn diện (Health Check)",
    description="Trả về thông tin phiên bản, trạng thái nạp mô hình AI YOLO26, kết nối cơ sở dữ liệu Supabase và thời gian hoạt động của máy chủ."
)
@app.get(
    "/",
    response_model=HealthCheckResponse,
    include_in_schema=False
)
async def health_check():
    """Kiểm tra tình trạng hoạt động toàn diện của hệ thống Backend."""
    from app.services import yolo_service  # pyrefly: ignore[missing-import] # type: ignore
    from app.core import database  # pyrefly: ignore[missing-import] # type: ignore

    return {
        "status": "healthy",
        "service": "AgriTech ML Service Backend",
        "version": "3.0.0",
        "architecture": "Modular Clean Architecture (Routers & Services)",
        "security": "Bcrypt Hashing + JWT Access Token",
        "active_model": yolo_service.MODEL_STATUS,
        "active_model_path": yolo_service.LAST_LOADED_MODEL_PATH,
        "has_custom_model": "Custom Trained" in yolo_service.MODEL_STATUS,
        "supabase_status": "Connected" if database.is_supabase_connected else "Offline Fallback",
        "supabase_connected": database.is_supabase_connected,
        "server_timestamp": utc_now_iso(),
        "registered_clean_tables": len(CLEAN_TABLES)
    }


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host=HOST, port=PORT, reload=True)
