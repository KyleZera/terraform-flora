import time
import uuid
import logging
import threading
from concurrent.futures import ThreadPoolExecutor
from typing import Dict, Any, Optional

log = logging.getLogger("agritech.tasks")

# Thread-safe in-memory task registry with TTL & max capacity eviction
_TASK_LOCK = threading.Lock()
TASK_REGISTRY: Dict[str, Dict[str, Any]] = {}
TASK_TTL_SECONDS = 900  # Tự động giải phóng kết quả Base64 sau 15 phút
MAX_RETAINED_TASKS = 50  # Giới hạn tối đa 50 task trong RAM để chống Memory Leak

# ThreadPoolExecutor dedicated to CPU-bound AI / Video processing tasks
# Keeps FastAPI event loop completely unblocked
AI_TASK_EXECUTOR = ThreadPoolExecutor(max_workers=4, thread_name_prefix="ai_worker")


def _prune_expired_tasks_unlocked(now: Optional[float] = None) -> None:
    """Dọn dẹp các task cũ đã hoàn thành/thất bại quá hạn TTL hoặc vượt ngưỡng MAX_RETAINED_TASKS."""
    current_ts = now or time.time()
    expired_ids = [
        tid for tid, t in TASK_REGISTRY.items()
        if t.get("status") in ("completed", "failed")
        and (current_ts - float(t.get("updated_at", current_ts))) > TASK_TTL_SECONDS
    ]
    for tid in expired_ids:
        TASK_REGISTRY.pop(tid, None)

    if len(TASK_REGISTRY) >= MAX_RETAINED_TASKS:
        finished = sorted(
            (
                (float(t.get("updated_at", 0.0)), tid)
                for tid, t in TASK_REGISTRY.items()
                if t.get("status") in ("completed", "failed")
            ),
            key=lambda x: x[0],
        )
        overflow = len(TASK_REGISTRY) - MAX_RETAINED_TASKS + 1
        for _, tid in finished[: max(0, overflow)]:
            TASK_REGISTRY.pop(tid, None)


def create_task(task_type: str = "ai_diagnosis", filename: str = "") -> str:
    """Tạo một nhiệm vụ xử lý AI mới trong hàng đợi ngầm (kèm dọn dẹp task cũ)."""
    now = time.time()
    task_id = f"tsk_{uuid.uuid4().hex[:10]}"
    with _TASK_LOCK:
        _prune_expired_tasks_unlocked(now)
        TASK_REGISTRY[task_id] = {
            "task_id": task_id,
            "type": task_type,
            "filename": filename,
            "status": "pending",  # pending, processing, completed, failed
            "progress": 5,
            "step": "queued",
            "message": "Nhiệm vụ đã được xếp vào hàng đợi xử lý ngầm...",
            "created_at": now,
            "updated_at": now,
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

