"""
AgriTech — ML Service Backend (Modular Architecture v3.0)
FastAPI + OpenCV + YOLO26 + Bcrypt + JWT + Supabase PostgreSQL
Copyright (c) TLA Group. All rights reserved.
"""

import logging
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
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
# FASTAPI APPLICATION SETUP
# ==============================================================================
app = FastAPI(
    title="AgriTech — ML Service",
    description="Hệ sinh thái AI Nông Nghiệp Thông Minh — Bản quyền thuộc về TLA Group. Hỗ trợ YOLO26, OpenCV, Gemini API, Bcrypt và Supabase PostgreSQL.",
    version="3.0.0",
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

# ── Include Modular API Routers ───────────────────────────────────────────────
app.include_router(api_router)


# ── Root & Health Check ───────────────────────────────────────────────────────
@app.get("/")
@app.get("/api/health")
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
