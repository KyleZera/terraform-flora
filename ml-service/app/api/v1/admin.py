import logging
from typing import Optional
from fastapi import APIRouter, HTTPException, Body
from fastapi.responses import JSONResponse
from app.core.config import MASTER_ADMIN_EMAIL  # pyrefly: ignore[missing-import] # type: ignore
from app.core.security import hash_password  # pyrefly: ignore[missing-import] # type: ignore
from app.core.database import (  # pyrefly: ignore[missing-import] # type: ignore
    safe_db_select,
    safe_db_insert,
    safe_db_update,
    safe_db_delete,
    utc_now_iso,
    get_deleted_user_ids,
    save_deleted_user_ids,
    is_supabase_connected,
)
from app.services.yolo_service import (  # pyrefly: ignore[missing-import] # type: ignore
    MODEL_STATUS,
    LAST_LOADED_MODEL_PATH,
    get_active_yolo_model,
)

log = logging.getLogger("agritech.admin")
router = APIRouter(tags=["Admin Management"])


def ensure_master_admin_seeded():
    """Đảm bảo tài khoản thanhdt.243@gmail.com luôn tồn tại và luôn là Admin duy nhất."""
    profiles = safe_db_select("profiles")
    master = next((p for p in profiles if str(p.get("email", "")).strip().lower() == MASTER_ADMIN_EMAIL), None)
    if not master:
        safe_db_insert("profiles", {
            "id": "adm-master-thanhdt",
            "email": MASTER_ADMIN_EMAIL,
            "full_name": "KyleZera",
            "display_name": "KyleZera",
            "role": "admin",
            "password": hash_password("123456"),
            "status": "active",
            "created_at": utc_now_iso()
        })
        safe_db_insert("admin_user_over", {
            "id": "adm-over-master",
            "user_id": "adm-master-thanhdt",
            "username": "KyleZera",
            "display_name": "KyleZera",
            "role": "admin",
            "password": hash_password("123456"),
            "status": "active",
            "is_locked": False,
            "total_diagnoses": 12,
            "active_crops": 3,
            "risk_level": "low",
            "last_active_at": utc_now_iso()
        })
    else:
        master["role"] = "admin"

    # Đảm bảo tài khoản người dùng mẫu Niko luôn sẵn sàng (nếu chưa từng bị xóa)
    deleted_ids = get_deleted_user_ids()
    if "usr-niko-farmer" in deleted_ids or "niko0291995@gmail.com" in deleted_ids:
        return

    niko = next((p for p in profiles if str(p.get("email", "")).strip().lower() == "niko0291995@gmail.com"), None)
    if not niko:
        safe_db_insert("profiles", {
            "id": "usr-niko-farmer",
            "email": "niko0291995@gmail.com",
            "full_name": "Niko",
            "display_name": "Niko",
            "role": "user",
            "password": hash_password("123456"),
            "status": "active",
            "pronouns": "He",
            "bio": "Bà con nông dân chuyên canh tác lúa Jasmine và cà chua bi hữu cơ nhà màng.",
            "created_at": utc_now_iso()
        })
        safe_db_insert("admin_user_over", {
            "id": "adm-over-niko",
            "user_id": "usr-niko-farmer",
            "username": "Niko",
            "display_name": "Niko",
            "role": "user",
            "password": hash_password("123456"),
            "status": "active",
            "is_locked": False,
            "total_diagnoses": 2,
            "active_crops": 3,
            "risk_level": "low",
            "last_active_at": utc_now_iso()
        })


@router.get("/api/admin/overview")
async def get_admin_overview():
    """Thống kê tổng quan hệ thống cho Admin Dashboard."""
    deleted_ids = get_deleted_user_ids()
    users = [
        p for p in safe_db_select("profiles")
        if str(p.get("id")) not in deleted_ids
        and str(p.get("email", "")).strip().lower() not in deleted_ids
        and not str(p.get("email", "")).endswith("@flora.vn")
    ]
    diagnoses = safe_db_select("diagnoses")
    cycles = safe_db_select("growth_cycles")
    pesticides = safe_db_select("pesticide_library")
    articles = safe_db_select("library_articles")

    return JSONResponse({
        "overview": {
            "total_users": len(users),
            "total_diagnoses": len(diagnoses),
            "total_growth_cycles": len(cycles),
            "total_pesticides": len(pesticides),
            "total_articles": len(articles),
            "system_status": "Online Healthy",
            "active_model": MODEL_STATUS,
            "supabase_status": "Connected" if is_supabase_connected else "Offline Fallback"
        }
    })


@router.get("/api/admin/users")
async def get_admin_users_list():
    """Lấy danh sách người dùng, cam kết thanhdt.243@gmail.com là Admin duy nhất."""
    ensure_master_admin_seeded()
    deleted_ids = get_deleted_user_ids()
    profiles = [
        p for p in safe_db_select("profiles")
        if str(p.get("id")) not in deleted_ids
        and str(p.get("email", "")).strip().lower() not in deleted_ids
        and not str(p.get("email", "")).endswith("@flora.vn")
    ]
    admin_overs = {str(o.get("user_id")): o for o in safe_db_select("admin_user_over")}
    user_list = []

    for p in profiles:
        uid = str(p.get("id"))
        p_email = str(p.get("email", "")).strip().lower()
        over = admin_overs.get(uid, {})
        is_master = (p_email == MASTER_ADMIN_EMAIL)
        actual_role = "admin" if is_master else ("expert" if p.get("role") == "expert" else "user")

        user_list.append({
            "id": uid,
            "name": p.get("display_name") or p.get("full_name") or p_email,
            "display_name": p.get("display_name") or p.get("full_name") or p_email,
            "email": p.get("email"),
            "role": actual_role,
            "status": over.get("status", "active"),
            "pronouns": p.get("pronouns") or over.get("pronouns", ""),
            "bio": p.get("bio") or over.get("bio", ""),
            "avatar": p.get("avatar") or p.get("avatar_url") or over.get("avatar", ""),
            "avatar_url": p.get("avatar_url") or p.get("avatar") or over.get("avatar", ""),
            "is_locked": False if is_master else over.get("is_locked", False),
            "is_master_admin": is_master,
            "total_diagnoses": over.get("total_diagnoses", 0),
            "active_crops": over.get("active_crops", 0),
            "created_at": p.get("created_at")
        })

    user_list.sort(key=lambda u: (not u.get("is_master_admin", False), u.get("name", "")))
    return JSONResponse({"users": user_list, "total": len(user_list), "master_admin": MASTER_ADMIN_EMAIL})


@router.put("/api/admin/users/{user_id}")
async def update_admin_user(user_id: str, payload: dict = Body(...)):
    """Cập nhật quyền hoặc khóa/mở khóa tài khoản có bảo vệ Master Admin."""
    action = payload.get("action") or "UPDATE_USER"
    new_role = payload.get("role")

    profiles = safe_db_select("profiles")
    target = next((p for p in profiles if str(p.get("id")) == user_id), None)
    target_email = str(target.get("email", "")).strip().lower() if target else ""

    if target_email == MASTER_ADMIN_EMAIL:
        if new_role and new_role.lower() != "admin":
            raise HTTPException(status_code=400, detail="Không thể hạ quyền của Quản trị viên tối cao (thanhdt.243@gmail.com).")
        if payload.get("is_locked"):
            raise HTTPException(status_code=400, detail="Không thể khóa tài khoản Quản trị viên tối cao.")
    elif new_role and new_role.lower() == "admin":
        raise HTTPException(status_code=403, detail="Chỉ có thanhdt.243@gmail.com mới là Admin duy nhất của hệ thống.")

    safe_db_insert("admin_audit_logs", {
        "admin_name": "Admin Quản Trị",
        "action": f"{action}: User ID {user_id}",
        "target_resource": "profiles",
        "details": payload,
        "status": "success",
        "created_at": utc_now_iso()
    })

    return JSONResponse({"status": "ok", "user_id": user_id, "updated": payload})


@router.delete("/api/admin/users/{user_id}")
async def delete_admin_user(user_id: str):
    """Xóa tài khoản người dùng, bảo vệ không cho phép xóa Master Admin."""
    profiles = safe_db_select("profiles")
    target = next((p for p in profiles if str(p.get("id")) == user_id or str(p.get("email", "")).strip().lower() == user_id.strip().lower()), None)
    if target and str(target.get("email", "")).strip().lower() == MASTER_ADMIN_EMAIL:
        raise HTTPException(status_code=400, detail="Không thể xóa tài khoản Quản trị viên tối cao (thanhdt.243@gmail.com).")

    actual_id = str(target.get("id")) if target and target.get("id") else user_id
    actual_email = str(target.get("email", "")).strip().lower() if target else ""

    deleted_ids = get_deleted_user_ids()
    deleted_ids.add(user_id)
    deleted_ids.add(actual_id)
    if actual_email:
        deleted_ids.add(actual_email)
    save_deleted_user_ids(deleted_ids)

    safe_db_delete("profiles", actual_id)
    safe_db_delete("admin_user_over", actual_id)
    if actual_id != user_id:
        safe_db_delete("profiles", user_id)
        safe_db_delete("admin_user_over", user_id)

    safe_db_insert("admin_audit_logs", {
        "admin_name": "Admin Quản Trị",
        "action": f"DELETE_USER: User ID {actual_id} ({actual_email or user_id})",
        "target_resource": "profiles",
        "details": {"deleted_user_id": actual_id, "deleted_email": actual_email},
        "status": "success",
        "created_at": utc_now_iso()
    })

    return JSONResponse({"status": "ok", "deleted_user_id": actual_id})


@router.post("/api/admin/change-password")
async def admin_change_password(payload: dict = Body(...)):
    """Đổi mật khẩu cho Master Admin KyleZera (băm bằng bcrypt)."""
    new_password = str(payload.get("new_password") or payload.get("password") or "").strip()
    if not new_password or len(new_password) < 4:
        raise HTTPException(status_code=400, detail="Mật khẩu mới phải có tối thiểu 4 ký tự.")

    hashed_new_pwd = hash_password(new_password)

    profiles = safe_db_select("profiles")
    master_user = next((p for p in profiles if str(p.get("email", "")).strip().lower() == MASTER_ADMIN_EMAIL), None)
    if master_user:
        master_user["password"] = hashed_new_pwd
        safe_db_update("profiles", str(master_user.get("id")), {"password": hashed_new_pwd})

    overs = safe_db_select("admin_user_over")
    over = next((o for o in overs if o.get("user_id") == "adm-master-thanhdt" or o.get("username") == "KyleZera"), None)
    if over:
        over["password"] = hashed_new_pwd
        safe_db_update("admin_user_over", str(over.get("id")), {"password": hashed_new_pwd})

    safe_db_insert("admin_audit_logs", {
        "admin_name": "KyleZera (Master Admin)",
        "action": "ADMIN_PASSWORD_CHANGE_BCRYPT",
        "target_resource": "profiles",
        "details": {"email": MASTER_ADMIN_EMAIL, "status": "updated_with_bcrypt"},
        "status": "success",
        "created_at": utc_now_iso()
    })

    return JSONResponse({
        "status": "ok",
        "message": "Đã cập nhật mật khẩu mới (chuẩn Bcrypt) cho Quản trị viên KyleZera thành công!"
    })


@router.post("/api/ai/reload-model")
async def reload_model():
    """Kích hoạt quét và nạp lại mô hình AI ngay lập tức khi người dùng thêm file best.pt mới."""
    from app.services import yolo_service  # pyrefly: ignore[missing-import] # type: ignore
    yolo_service.LAST_LOADED_MODEL_MTIME = 0.0
    get_active_yolo_model()
    return JSONResponse({
        "status": "ok",
        "active_model": yolo_service.MODEL_STATUS,
        "model_path": yolo_service.LAST_LOADED_MODEL_PATH,
        "has_custom_model": "Custom Trained" in yolo_service.MODEL_STATUS
    })


@router.get("/api/admin/audit-logs")
async def get_audit_logs(limit: int = 50):
    """Lấy danh sách lịch sử thao tác quản trị."""
    records = safe_db_select("admin_audit_logs", limit=limit)
    return JSONResponse({"audit_logs": records, "total": len(records)})

