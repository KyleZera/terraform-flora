import time
import uuid
import logging
import threading
from concurrent.futures import ThreadPoolExecutor
from typing import Dict, Any, Optional

log = logging.getLogger("agritech.tasks")

# Thread-safe in-memory task registry
_TASK_LOCK = threading.Lock()
TASK_REGISTRY: Dict[str, Dict[str, Any]] = {}

# ThreadPoolExecutor dedicated to CPU-bound AI / Video processing tasks
# Keeps FastAPI event loop completely unblocked
AI_TASK_EXECUTOR = ThreadPoolExecutor(max_workers=4, thread_name_prefix="ai_worker")


def create_task(task_type: str = "ai_diagnosis", filename: str = "") -> str:
    """Tạo một nhiệm vụ xử lý AI mới trong hàng đợi ngầm."""
    task_id = f"tsk_{uuid.uuid4().hex[:10]}"
    with _TASK_LOCK:
        TASK_REGISTRY[task_id] = {
            "task_id": task_id,
            "type": task_type,
            "filename": filename,
            "status": "pending",  # pending, processing, completed, failed
            "progress": 5,
            "step": "queued",
            "message": "Nhiệm vụ đã được xếp vào hàng đợi xử lý ngầm...",
            "created_at": time.time(),
            "updated_at": time.time(),
            "result": None,
            "error": None
        }
    log.info(f"📋 [Task Queue] Created task {task_id} for file '{filename}'")
    return task_id


def update_task_progress(task_id: str, progress: int, step: str, message: str) -> None:
    """Cập nhật tiến độ % và thông điệp trạng thái cho nhiệm vụ."""
    with _TASK_LOCK:
        if task_id in TASK_REGISTRY:
            TASK_REGISTRY[task_id]["status"] = "processing"
            TASK_REGISTRY[task_id]["progress"] = max(5, min(99, progress))
            TASK_REGISTRY[task_id]["step"] = step
            TASK_REGISTRY[task_id]["message"] = message
            TASK_REGISTRY[task_id]["updated_at"] = time.time()
    log.info(f"⏳ [Task Queue] {task_id} -> {progress}% | Step: {step} | {message}")


def complete_task(task_id: str, result: Dict[str, Any]) -> None:
    """Đánh dấu nhiệm vụ đã hoàn thành 100% kèm dữ liệu chẩn đoán."""
    with _TASK_LOCK:
        if task_id in TASK_REGISTRY:
            TASK_REGISTRY[task_id]["status"] = "completed"
            TASK_REGISTRY[task_id]["progress"] = 100
            TASK_REGISTRY[task_id]["step"] = "completed"
            TASK_REGISTRY[task_id]["message"] = "Chẩn đoán bệnh AI hoàn tất thành công!"
            TASK_REGISTRY[task_id]["result"] = result
            TASK_REGISTRY[task_id]["updated_at"] = time.time()
    log.info(f"✅ [Task Queue] {task_id} COMPLETED successfully!")


def fail_task(task_id: str, error_message: str) -> None:
    """Đánh dấu nhiệm vụ thất bại kèm thông báo lỗi."""
    with _TASK_LOCK:
        if task_id in TASK_REGISTRY:
            TASK_REGISTRY[task_id]["status"] = "failed"
            TASK_REGISTRY[task_id]["progress"] = 100
            TASK_REGISTRY[task_id]["step"] = "failed"
            TASK_REGISTRY[task_id]["error"] = error_message
            TASK_REGISTRY[task_id]["message"] = f"Lỗi xử lý: {error_message}"
            TASK_REGISTRY[task_id]["updated_at"] = time.time()
    log.error(f"❌ [Task Queue] {task_id} FAILED: {error_message}")


def get_task(task_id: str) -> Optional[Dict[str, Any]]:
    """Tra cứu trạng thái và kết quả của nhiệm vụ theo task_id."""
    with _TASK_LOCK:
        task = TASK_REGISTRY.get(task_id)
        if task:
            return dict(task)
        return None


def submit_background_task(fn, *args, **kwargs):
    """Đẩy hàm xử lý tác vụ vào ThreadPoolExecutor chạy ngầm độc lập."""
    return AI_TASK_EXECUTOR.submit(fn, *args, **kwargs)

