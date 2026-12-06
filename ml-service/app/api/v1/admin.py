import logging
from typing import Optional
from fastapi import APIRouter, HTTPException, Body, Depends
from fastapi.responses import JSONResponse
from app.core.config import MASTER_ADMIN_EMAIL  # pyrefly: ignore[missing-import] # type: ignore
from app.core.security import hash_password, require_admin_user  # pyrefly: ignore[missing-import] # type: ignore
from app.core.database import (  # pyrefly: ignore[missing-import] # type: ignore
    safe_db_select,
    safe_db_insert,
    safe_db_update,
    safe_db_delete,
    safe_db_count,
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
from app.schemas.admin import (
    AdminOverviewResponse,
    AdminUsersListResponse,
    AdminUserUpdateRequest,
    AdminPasswordChangeRequest,
    ModelReloadResponse,
    AuditLogListResponse,
)

log = logging.getLogger("agritech.admin")
router = APIRouter(
    tags=["5. System Administration & Auditing"],
    dependencies=[Depends(require_admin_user)],
)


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


@router.get(
    "/api/admin/overview",
    response_model=AdminOverviewResponse,
    summary="Thống kê tổng quan hệ thống cho Admin Dashboard",
    description="Truy xuất số liệu toàn diện: Tổng số người dùng, tổng ca chẩn đoán, số mùa vụ, hoạt chất BVTV, bài viết và trạng thái Supabase/AI."
)
async def get_admin_overview():
    """Thống kê tổng quan hệ thống cho Admin Dashboard."""
    deleted_ids = get_deleted_user_ids()
    users = [
        p for p in safe_db_select("profiles")
        if str(p.get("id")) not in deleted_ids
        and str(p.get("email", "")).strip().lower() not in deleted_ids
        and not str(p.get("email", "")).endswith("@flora.vn")
    ]

    from app.services import yolo_service  # pyrefly: ignore[missing-import] # type: ignore
    from app.services import vit_service  # pyrefly: ignore[missing-import] # type: ignore

    combined_model = (
        f"{yolo_service.MODEL_STATUS} + {vit_service.VIT_STATUS}"
        if vit_service.VIT_ENGINE is not None
        else yolo_service.MODEL_STATUS
    )

    return JSONResponse({
        "overview": {
            "total_users": len(users),
            "total_diagnoses": safe_db_count("diagnoses"),
            "total_growth_cycles": 0,
            "total_pesticides": safe_db_count("pesticide_library"),
            "total_articles": safe_db_count("library_articles"),
            "system_status": "Online Healthy",
            "active_model": combined_model,
            "supabase_status": "Connected" if is_supabase_connected else "Offline Fallback"
        }
    })


@router.get(
    "/api/admin/users",
    response_model=AdminUsersListResponse,
    summary="Danh sách người dùng và phân quyền quản trị",
    description="Liệt kê danh sách tài khoản, trạng thái khóa, số ca chẩn đoán, bảo đảm Master Admin duy nhất là thanhdt.243@gmail.com."
)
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
        raw_role = str(over.get("override_role") or p.get("role") or "user").strip().lower()
        actual_role = "admin" if is_master else ("expert" if raw_role == "expert" else "user")
        is_locked = False if is_master else bool(over.get("is_locked", False) or p.get("status") == "locked")
        user_status = "locked" if is_locked else (over.get("status") or p.get("status") or "active")

        user_list.append({
            "id": uid,
            "name": p.get("display_name") or p.get("full_name") or p_email,
            "display_name": p.get("display_name") or p.get("full_name") or p_email,
            "email": p.get("email"),
            "role": actual_role,
            "status": user_status,
            "pronouns": p.get("pronouns") or over.get("pronouns", ""),
            "bio": p.get("bio") or over.get("bio", ""),
            "avatar": p.get("avatar") or p.get("avatar_url") or over.get("avatar", ""),
            "avatar_url": p.get("avatar_url") or p.get("avatar") or over.get("avatar", ""),
            "is_locked": is_locked,
            "is_master_admin": is_master,
            "total_diagnoses": over.get("total_diagnoses", 0),
            "active_crops": over.get("active_crops", 0),
            "created_at": p.get("created_at")
        })

    user_list.sort(key=lambda u: (not u.get("is_master_admin", False), u.get("name", "")))
    return JSONResponse({"users": user_list, "total": len(user_list), "master_admin": MASTER_ADMIN_EMAIL})


@router.put(
    "/api/admin/users/{user_id}",
    summary="Cập nhật quyền hoặc khóa/mở khóa tài khoản",
    description="Thay đổi phân quyền vai trò (user, expert, admin) hoặc khóa tài khoản vi phạm. Nghiêm cấm thay đổi tài khoản Master Admin."
)
async def update_admin_user(user_id: str, payload: AdminUserUpdateRequest):
    """Cập nhật quyền hoặc khóa/mở khóa tài khoản có bảo vệ Master Admin."""
    action = payload.action or "UPDATE_USER"
    new_role = payload.role

    profiles = safe_db_select("profiles")
    target = next((p for p in profiles if str(p.get("id")) == user_id), None)
    target_email = str(target.get("email", "")).strip().lower() if target else ""

    if target_email == MASTER_ADMIN_EMAIL:
        if new_role and new_role.lower() != "admin":
            raise HTTPException(status_code=400, detail="Không thể hạ quyền của Quản trị viên tối cao (thanhdt.243@gmail.com).")
        if payload.is_locked:
            raise HTTPException(status_code=400, detail="Không thể khóa tài khoản Quản trị viên tối cao.")
    elif new_role and new_role.lower() == "admin":
        raise HTTPException(status_code=403, detail="Chỉ có thanhdt.243@gmail.com mới là Admin duy nhất của hệ thống.")

    payload_dict = {k: v for k, v in payload.model_dump().items() if v is not None}

    actual_uid = str(target.get("id")) if target and target.get("id") else user_id
    profile_updates: dict = {}
    over_updates: dict = {}
    if new_role:
        norm_role = new_role.strip().lower()
        if norm_role not in ("user", "expert", "admin"):
            norm_role = "user"
        profile_updates["role"] = norm_role
        over_updates["override_role"] = norm_role
        if target is not None:
            target["role"] = norm_role
    if payload.is_locked is not None:
        over_updates["is_locked"] = bool(payload.is_locked)
        over_updates["status"] = "locked" if payload.is_locked else "active"
        profile_updates["status"] = over_updates["status"]
        if target is not None:
            target["status"] = over_updates["status"]

    if profile_updates:
        safe_db_update("profiles", actual_uid, profile_updates)
    if over_updates:
        overs = safe_db_select("admin_user_over")
        over_rec = next((o for o in overs if str(o.get("user_id")) == actual_uid or str(o.get("id")) == actual_uid), None)
        if over_rec and over_rec.get("id"):
            over_rec.update(over_updates)
            safe_db_update("admin_user_over", str(over_rec["id"]), over_updates)
        else:
            safe_db_insert("admin_user_over", {"user_id": actual_uid, **over_updates, "reason": action})

    safe_db_insert("admin_audit_logs", {
        "admin_name": "Admin Quản Trị",
        "action": f"{action}: User ID {actual_uid}",
        "target_resource": "profiles",
        "details": payload_dict,
        "status": "success",
        "created_at": utc_now_iso()
    })

    return JSONResponse({"status": "ok", "user_id": actual_uid, "updated": payload_dict})


@router.delete(
    "/api/admin/users/{user_id}",
    summary="Xóa tài khoản người dùng khỏi hệ thống",
    description="Xóa hồ sơ và đồng bộ vào danh sách đen đã xóa (deleted_user_ids.json). Tuyệt đối bảo vệ Master Admin."
)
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


@router.post(
    "/api/admin/change-password",
    summary="Đổi mật khẩu cho Master Admin (chuẩn Bcrypt)",
    description="Cập nhật mật khẩu quản trị viên cấp cao KyleZera, tự động băm muối an toàn bằng Bcrypt và đồng bộ vào bảng profiles."
)
async def admin_change_password(payload: AdminPasswordChangeRequest):
    """Đổi mật khẩu cho Master Admin KyleZera (băm bằng bcrypt)."""
    new_password = str(payload.new_password or "").strip()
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


@router.post(
    "/api/ai/reload-model",
    response_model=ModelReloadResponse,
    summary="Nạp lại mô hình AI (Model Hot-Reloading)",
    description="Kích hoạt quét lại thư mục lưu trữ trọng số, tự động nạp file best.pt mới nhất vào bộ nhớ GPU/CPU mà không cần khởi động lại server."
)
async def reload_model():
    """Kích hoạt quét và nạp lại mô hình AI (YOLOv11n + YAML) ngay lập tức khi người dùng cập nhật trọng số mới."""
    from app.services import yolo_service  # pyrefly: ignore[missing-import] # type: ignore
    from app.services import vit_service  # pyrefly: ignore[missing-import] # type: ignore
    yolo_service.LAST_LOADED_MODEL_MTIME = 0.0
    vit_service.LAST_LOADED_VIT_MTIME = 0.0
    get_active_yolo_model()
    vit_engine = vit_service.get_active_vit_engine()
    combined_status = (
        f"{yolo_service.MODEL_STATUS} + {vit_service.VIT_STATUS}"
        if vit_engine is not None
        else yolo_service.MODEL_STATUS
    )
    return JSONResponse({
        "status": "ok",
        "active_model": combined_status,
        "model_path": yolo_service.LAST_LOADED_MODEL_PATH,
        "has_custom_model": "Custom Trained" in yolo_service.MODEL_STATUS or vit_engine is not None
    })


@router.get(
    "/api/admin/audit-logs",
    response_model=AuditLogListResponse,
    summary="Nhật ký kiểm toán an toàn hệ thống (Audit Logs)",
    description="Truy vết mọi hành động đăng ký, cập nhật quyền, xóa tài khoản và đổi mật khẩu quản trị viên."
)
async def get_audit_logs(limit: int = 50):
    """Lấy danh sách lịch sử thao tác quản trị."""
    records = safe_db_select("admin_audit_logs", limit=limit)
    return JSONResponse({"audit_logs": records, "total": len(records)})

