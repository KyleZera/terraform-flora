"""
AgriTech — ML Service Backend (Modular Architecture v3.0)
FastAPI + OpenCV + YOLO11 + Bcrypt + JWT + Supabase PostgreSQL
Copyright (c) TLA Group. All rights reserved.
"""

import logging
import uuid
from contextlib import asynccontextmanager
from fastapi import FastAPI, Request, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import JSONResponse

# Core imports
from app.core.config import HOST, PORT, MODEL_PATH, MASTER_ADMIN_EMAIL, CORS_ORIGINS  # pyrefly: ignore[missing-import] # type: ignore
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

    # 3. Nạp sẵn mô hình AI YOLOv11n Multi-Crop (23 lớp bệnh lá: Lúa, Ngô, Cà chua)
    get_active_yolo_model()
    log.info(f"✅ Hệ thống đã sẵn sàng phục vụ tại http://{HOST}:{PORT}")

    yield

    log.info("🛑 Đang tắt AgriTech ML Service Backend...")


# ==============================================================================
# FASTAPI APPLICATION SETUP (OPENAPI v3 & SWAGGER UI - GRADUATION THESIS EDITION)
# ==============================================================================
OPENAPI_TAGS = [
    {
        "name": "1. Authentication & RBAC Access Control",
        "description": "Phân hệ Quản lý danh tính người dùng: Đăng ký, đăng nhập bảo mật bằng **Bcrypt Hashing**, cấp phát **JWT Bearer Token** và đồng bộ hồ sơ cá nhân với Supabase PostgreSQL.",
    },
    {
        "name": "2. AI Vision Scanner & Computer Vision",
        "description": "Phân hệ Thị giác máy tính nhận diện sâu bệnh trên lá: Tiền xử lý nâng cao bằng **OpenCV CLAHE**, lọc nhiễu **Bilateral Filter**, đo định lượng độ sắc nét **PSNR**, mô hình nhận diện **YOLO11**, thuật toán đo tỷ lệ tổn thương lá **Lesion Severity Staging** và hàng đợi tác vụ bất đồng bộ **Async Task Queue**.",
    },
    {
        "name": "3. AgriTech AI Advisor (Gemini LLM)",
        "description": "Phân hệ Cố vấn Nông nghiệp Thông minh: Nhận diện ý định chuyên sâu (**Intent Matching**) kết hợp mô hình ngôn ngữ lớn **Google Gemini API** hỗ trợ hội thoại song ngữ (VI / EN) đa lượt (**Multi-turn Context**) và cơ chế dự phòng ngoại tuyến **Offline Knowledge Base**.",
    },
    {
        "name": "4. Agronomy Knowledge & Digital Pest Map",
        "description": "Phân hệ Cơ sở dữ liệu Nông học & Bản đồ dịch tễ: Danh mục 43 chế phẩm thuốc BVTV chuẩn Cục BVTV (Lúa, Ngô & Cà chua), Bản đồ dịch tễ GPS tại 27 trạm quan trắc 7 vùng sinh thái, phác đồ điều trị 4 Đúng và cẩm nang kỹ thuật canh tác.",
    },
    {
        "name": "5. System Administration & Auditing",
        "description": "Trung tâm điều hành Quản trị viên (Master Admin): Thống kê số liệu toàn hệ sinh thái, phân quyền người dùng (Master Admin / Expert / Farmer), nạp nóng lại mô hình AI (Model Hot-Reload) và nhật ký kiểm toán (**Audit Logs**).",
    },
    {
        "name": "6. System Health & Infrastructure Diagnostics",
        "description": "Kiểm tra tình trạng toàn diện máy chủ: Trạng thái nạp mô hình AI YOLO11, kết nối cơ sở dữ liệu Supabase PostgreSQL Cloud, tài nguyên và thời gian hoạt động (Health Check).",
    },
    {
        "name": "7. Agricultural Storefront & Order Management",
        "description": "Phân hệ Cửa hàng vật tư nông nghiệp: Đồng bộ 43 thuốc đặc trị chuẩn Cục BVTV + 5 vật tư canh tác, trừ tồn kho nguyên tử qua Atomic RPC, đồng bộ WebSocket /ws/shop, đặt hàng COD và quản trị trạng thái đơn hàng.",
    },
    {
        "name": "8. Agricultural Community & Discussion Forum",
        "description": "Phân hệ Diễn đàn Cộng đồng Nông nghiệp: Đăng bài hỏi đáp sâu bệnh/kỹ thuật, bình luận gắn huy hiệu Chuyên gia/Admin, bình chọn hữu ích và kiểm duyệt nội dung.",
    },
]

THESIS_DESCRIPTION = """
## 🌾 ĐỒ ÁN TỐT NGHIỆP: HỆ THỐNG NÔNG NGHIỆP THÔNG MINH GIÁM SÁT DỊCH BỆNH & CỐ VẤN CANH TÁC
### *Smart Agricultural Disease Surveillance & Agronomic Advisory Ecosystem (AgriTech OS v3.0)*

---

### 🎓 Thông Tin Học Thuật & Đề Tài (Academic Profile)
* **Đề tài tốt nghiệp**: *Nghiên cứu & Ứng dụng Học sâu (YOLO11 & Google Gemini LLM) trong Nhận diện Sâu bệnh Cây trồng và Cố vấn Nông nghiệp Thông minh*
* **Chuyên ngành**: Công nghệ Thông tin / Kỹ thuật Phần mềm & Trí tuệ Nhân tạo
* **Kiến trúc hệ thống**: Microservices & Clean Architecture (FastAPI RESTful API OpenAPI v3 + Supabase PostgreSQL)
* **Kho lưu trữ mã nguồn**: [GitHub Repository: KyleZera/terraform-flora](https://github.com/KyleZera/terraform-flora)

---

### 🔬 Điểm Sáng Khoa Học & Đóng Góp Của Đề Tài (Scientific Highlights & Novelty)
1. **Pipeline Tiền xử lý Thị giác (Computer Vision Preprocessing)**:
   * Kết hợp bộ lọc cân bằng tương phản thích ứng **CLAHE (Contrast Limited Adaptive Histogram Equalization)** và bộ lọc song phương **Bilateral Filter** giúp nổi bật viền tổn thương của mô bệnh trong điều kiện ánh sáng đồng ruộng chói lóa hoặc bóng râm.
   * Đo lường chỉ số nhiễu ảnh định lượng bằng **PSNR (Peak Signal-to-Noise Ratio)** nhằm đánh giá chất lượng ảnh trước khi suy luận.
2. **Mô hình Nhận diện Vật thể (Object Detection Engine)**:
   * Ứng dụng kiến trúc **YOLOv11n Multi-Crop** tối ưu hóa trên **23 lớp bệnh lá cây trồng** (9 lớp Lúa, 4 lớp Ngô & 10 lớp Cà chua) kèm đối chiếu chéo 3 chiều (`Lúa ↔ Ngô ↔ Cà chua`).
   * Thuật toán **Phân cấp mức độ bệnh (Lesion Severity Staging)**: Tự động đo diện tích tổn thương mô lá (%) để xếp cấp độ dịch hại (*Nhẹ < 15%, Trung bình 15-40%, Nặng > 40%*).
3. **Mô hình Ngôn ngữ Lớn Cố vấn Kỹ thuật (Generative AI Reasoning Engine)**:
   * Tích hợp **Google Gemini API** (`gemini-3.5-flash-lite`) với bộ quy tắc 4 Đúng theo chuẩn Cục Bảo Vệ Thực Vật (Bộ NN&PTNT).
   * Cơ chế **Multi-turn Contextual Memory**: Duy trì ngữ cảnh cây trồng và ca bệnh vừa quét xuyên suốt cuộc trò chuyện.
   * Chế độ **Offline Knowledge Base Fallback**: Đảm bảo hệ thống vẫn phản hồi chuẩn xác khi mất kết nối Internet.
4. **Hàng đợi Tác vụ Bất đồng bộ (Async In-Process Task Queue)**:
   * Phân tách tác vụ giải mã video và ảnh độ nét cao qua `ThreadPoolExecutor` (4 background workers), phản hồi `task_id` trong 20ms và thông báo tiến độ 0% -> 100%.

---

### 🧭 Hướng Dẫn Kiểm Thử Nhanh Trước Hội Đồng (Reviewer Quick-Test Guide)
* Bấm vào nút **`Try it out`** tại bất kỳ endpoint nào để gửi dữ liệu thử nghiệm trực tiếp trên trình duyệt.
* **Chẩn đoán sâu bệnh**: Dùng endpoint `POST /api/predict` (hoặc gửi `crop_name="Lúa"` và tệp ảnh lá).
* **Cố vấn AI Chatbot**: Dùng endpoint `POST /api/ai/chat` (đã có sẵn JSON câu hỏi mẫu tiếng Việt).
* **Tra cứu thuốc BVTV**: Dùng endpoint `GET /api/pesticides` với tham số `q=Beam` hoặc `crop=Lúa`.
* **Bản đồ dịch tễ GPS**: Dùng endpoint `GET /api/map/zones` để lấy tọa độ 27 trạm quan trắc toàn quốc (21 Lúa · 3 Ngô · 3 Cà chua).
"""

app = FastAPI(
    title="AgriTech OS — Smart Agriculture AI Microservice (Đồ Án Tốt Nghiệp)",
    description=THESIS_DESCRIPTION,
    version="3.0.0 (Graduation Capstone Edition)",
    openapi_tags=OPENAPI_TAGS,
    docs_url="/docs",
    redoc_url="/redoc",
    swagger_ui_parameters={
        "docExpansion": "list",  # Mặc định thu gọn các nhóm endpoint để giao diện khoa học, dễ nhìn
        "filter": True,  # Bật thanh tìm kiếm tức thì cho các API endpoint
        "displayRequestDuration": True,  # Hiển thị thời gian phản hồi (ms) khi Execute
        "defaultModelsExpandDepth": -1,  # Thu gọn Schemas dài ở cuối trang
        "showExtensions": True,
        "showCommonExtensions": True,
        "tryItOutEnabled": True,  # Tự động kích hoạt sẵn nút "Try it out" cho Hội đồng kiểm thử nhanh
        "persistAuthorization": True,  # Ghi nhớ JWT Token khi refresh trang
    },
    contact={
        "name": "Nhóm Tác Giả Đồ Án Tốt Nghiệp — Hệ Sinh Thái AgriTech OS",
        "url": "https://github.com/KyleZera/terraform-flora",
        "email": "thanhdt.243@gmail.com",
    },
    license_info={
        "name": "MIT Academic Research License",
        "url": "https://opensource.org/licenses/MIT",
    },
    lifespan=lifespan
)

# ── CORS Middleware ───────────────────────────────────────────────────────────
app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── GZip Compression Middleware (Tối ưu hóa nén JSON & dữ liệu đường truyền) ──
app.add_middleware(GZipMiddleware, minimum_size=1000)


# ── Request-ID Tracing Middleware (Truy vết yêu cầu xuyên suốt Nginx -> FastAPI) ──
@app.middleware("http")
async def attach_request_id(request: Request, call_next):
    req_id = request.headers.get("X-Request-ID") or uuid.uuid4().hex[:16]
    request.state.request_id = req_id
    try:
        response = await call_next(request)
    except Exception:
        logging.getLogger("agritech.trace").exception(
            f"[req_id={req_id}] Unhandled error on {request.method} {request.url.path}"
        )
        raise
    response.headers["X-Request-ID"] = req_id
    return response

# ── Include Modular API Routers ───────────────────────────────────────────────
app.include_router(api_router)


# ── Shop Real-Time WebSocket (/ws/shop) ───────────────────────────────────────
@app.websocket("/ws/shop")
async def shop_realtime_ws(websocket: WebSocket, token: str = ""):
    """Kênh WebSocket phân kênh phía Server (store / admin_store / user) xác thực bằng JWT."""
    from app.services.shop_ws import shop_ws_manager  # pyrefly: ignore[missing-import] # type: ignore
    from app.core.security import decode_access_token  # pyrefly: ignore[missing-import] # type: ignore

    role = "guest"
    email = ""
    if token:
        claims = decode_access_token(token)
        if claims and claims.get("email"):
            email = str(claims.get("email") or "").strip().lower()
            raw_role = str(claims.get("role") or "user").strip().lower()
            role = "admin" if (email == MASTER_ADMIN_EMAIL or raw_role == "admin") else "user"

    await shop_ws_manager.connect(websocket, role=role, email=email)
    try:
        await websocket.send_json({"event": "connected", "channel": "shop", "role": role})
        while True:
            msg = await websocket.receive_text()
            if msg == "ping":
                await websocket.send_text("pong")
    except WebSocketDisconnect:
        shop_ws_manager.disconnect(websocket)
    except Exception:
        shop_ws_manager.disconnect(websocket)


# ── Root & Health Check ───────────────────────────────────────────────────────
@app.get(
    "/api/health",
    tags=["6. System Health & Infrastructure Diagnostics"],
    response_model=HealthCheckResponse,
    summary="Kiểm tra trạng thái hệ thống toàn diện (System Health Check)",
    description="Trả về thông tin phiên bản, trạng thái nạp mô hình AI YOLO11, kết nối cơ sở dữ liệu Supabase và thời gian hoạt động của máy chủ."
)
@app.get(
    "/",
    tags=["6. System Health & Infrastructure Diagnostics"],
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
        "architecture": "Modular Clean Architecture (YOLOv11n ONNX Multi-Crop · 5 Crops · 31 Classes)",
        "security": "Bcrypt Hashing + JWT Access Token",
        "active_model": yolo_service.MODEL_STATUS or "OpenCV Fallback Mode",
        "active_model_path": yolo_service.LAST_LOADED_MODEL_PATH or "",
        "has_custom_model": "Custom Trained" in yolo_service.MODEL_STATUS,
        "supabase_status": "Connected" if database.is_supabase_connected else "Offline Fallback",
        "supabase_connected": database.is_supabase_connected,
        "server_timestamp": utc_now_iso(),
        "registered_clean_tables": len(CLEAN_TABLES)
    }


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host=HOST, port=PORT, reload=True)
