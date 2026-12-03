import uuid
from typing import Optional
from fastapi import APIRouter, HTTPException, BackgroundTasks, Depends, status
from fastapi.responses import JSONResponse
from app.core.config import MASTER_ADMIN_EMAIL  # pyrefly: ignore[missing-import] # type: ignore
from app.core.security import hash_password, verify_password, create_access_token, get_current_user_optional  # pyrefly: ignore[missing-import] # type: ignore
from app.core.database import (  # pyrefly: ignore[missing-import] # type: ignore
    safe_db_select,
    safe_db_insert,
    safe_db_update,
    utc_now_iso,
    get_deleted_user_ids,
    save_deleted_user_ids,
)
from app.services.email_service import send_registration_welcome_email  # pyrefly: ignore[missing-import] # type: ignore
from app.schemas.auth import (
    UserRegisterRequest,
    UserLoginRequest,
    UserProfileUpdateRequest,
    AuthTokenResponse,
    ProfileUpdateResponse,
    WorkspaceSummaryResponse,
)

router = APIRouter(tags=["1. Authentication & RBAC Access Control"])


@router.post(
    "/api/auth/register",
    response_model=AuthTokenResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Đăng ký tài khoản người dùng mới",
    description="Tạo tài khoản nông dân/kỹ sư mới, băm mật khẩu bằng Bcrypt, cấp phát JWT Access Token và gửi email kích hoạt qua Google SMTP."
)
async def auth_register(payload: UserRegisterRequest, background_tasks: BackgroundTasks):
    """Đăng ký người dùng mới: băm mật khẩu bằng bcrypt, cấp JWT và gửi email kích hoạt."""
    email = payload.email.strip().lower()
    password = (payload.password or "").strip()
    full_name = (payload.name or "").strip()
    if not full_name:
        full_name = email.split("@")[0] if "@" in email else "Nông dân mới"

    if not email:
        raise HTTPException(status_code=400, detail="Vui lòng nhập địa chỉ email hợp lệ.")
    if not password:
        raise HTTPException(status_code=400, detail="Vui lòng nhập mật khẩu đăng ký.")
    if len(password) < 4:
        raise HTTPException(status_code=400, detail="Mật khẩu phải có độ dài tối thiểu từ 4 ký tự trở lên.")

    # BẢO MẬT: Chỉ duy nhất MASTER_ADMIN_EMAIL mới có quyền Admin
    role = "admin" if email == MASTER_ADMIN_EMAIL else "user"

    deleted_ids = get_deleted_user_ids()
    existing_profiles = [
        p for p in safe_db_select("profiles", query_filter={"email": email}, limit=5)
        if str(p.get("id", "")) not in deleted_ids and not (p.get("email") or "").endswith("@flora.vn")
    ]
    if any((p.get("email") or "").strip().lower() == email for p in existing_profiles):
        raise HTTPException(
            status_code=400,
            detail="Email này đã được đăng ký trên hệ thống. Vui lòng chuyển sang tab Đăng Nhập hoặc dùng email khác!"
        )

    # Băm mật khẩu bằng bcrypt chuẩn
    hashed_pwd = hash_password(password)

    user_id = str(uuid.uuid4())
    new_profile = {
        "id": user_id,
        "email": email,
        "full_name": full_name,
        "display_name": full_name,
        "password": hashed_pwd,
        "role": role,
        "status": "active",
        "created_at": utc_now_iso()
    }
    saved = safe_db_insert("profiles", new_profile)

    if user_id in deleted_ids:
        deleted_ids.remove(user_id)
        save_deleted_user_ids(deleted_ids)

    # Đồng bộ sang admin_user_over và admin_audit_logs
    safe_db_insert("admin_user_over", {
        "id": f"adm-{uuid.uuid4().hex[:8]}",
        "user_id": user_id,
        "username": full_name,
        "display_name": full_name,
        "password": hashed_pwd,
        "role": role,
        "status": "active",
        "is_locked": False,
        "total_diagnoses": 0,
        "active_crops": 0,
        "risk_level": "low",
        "last_active_at": utc_now_iso()
    })
    safe_db_insert("admin_audit_logs", {
        "admin_name": "Hệ thống Auth (Bcrypt)",
        "action": f"USER_REGISTER: {email}",
        "target_resource": "profiles",
        "details": {"email": email, "full_name": full_name, "role": role},
        "status": "success",
        "created_at": utc_now_iso()
    })

    # Gửi email thông báo kích hoạt tài khoản CHỈ cho người dùng mới (tuyệt đối không gửi cho tài khoản admin)
    if email != MASTER_ADMIN_EMAIL:
        if background_tasks:
            background_tasks.add_task(send_registration_welcome_email, email, full_name)
        else:
            send_registration_welcome_email(email, full_name)

    # Cấp phát JSON Web Token (JWT)
    jwt_token = create_access_token({"sub": user_id, "email": email, "role": role, "name": full_name})

    # Ẩn trường mật khẩu khi trả về client
    safe_user_data = dict(saved or new_profile)
    safe_user_data.pop("password", None)

    return JSONResponse({
        "status": "ok",
        "user": safe_user_data,
        "access_token": jwt_token,
        "token": jwt_token,  # Tương thích ngược với client cũ
        "token_type": "bearer",
        "email_notified": email != MASTER_ADMIN_EMAIL,
        "email_message": f"Đã gửi email thông báo kích hoạt đến {email}" if email != MASTER_ADMIN_EMAIL else "Tài khoản Quản trị viên tối cao"
    })


@router.post(
    "/api/auth/login",
    response_model=AuthTokenResponse,
    status_code=status.HTTP_200_OK,
    summary="Đăng nhập hệ thống bảo mật (Bcrypt + JWT)",
    description="Xác thực thông tin đăng nhập, đối soát băm mật khẩu Bcrypt an toàn và cấp JSON Web Token (JWT) có thời hạn hiệu lực."
)
async def auth_login(payload: UserLoginRequest):
    """Đăng nhập bảo mật: Kiểm tra mật khẩu (hỗ trợ Bcrypt), cấp JWT Access Token."""
    email = payload.email.strip().lower()
    password = (payload.password or "").strip()
    is_quick_admin = payload.is_quick_admin is True

    if not email:
        raise HTTPException(status_code=400, detail="Vui lòng nhập email đăng nhập.")

    # 1. Quản trị viên Tối cao KyleZera (thanhdt.243@gmail.com)
    if email == MASTER_ADMIN_EMAIL:
        profiles = safe_db_select("profiles", query_filter={"email": MASTER_ADMIN_EMAIL}, limit=5)
        master_user = next((p for p in profiles if (p.get("email") or "").strip().lower() == MASTER_ADMIN_EMAIL), None)
        expected_pass = str(master_user.get("password") or "123456") if master_user else "123456"

        # Nếu đã có mật khẩu băm Bcrypt trong DB, xác thực chặt chẽ bằng verify_password
        # (chỉ cho phép is_quick_admin khi bấm nút Quick Demo không kèm mật khẩu sai)
        is_valid = verify_password(password, expected_pass) or (is_quick_admin and not password)

        if is_valid:
            if not master_user:
                master_user = {
                    "id": "adm-master-thanhdt",
                    "email": MASTER_ADMIN_EMAIL,
                    "full_name": "KyleZera",
                    "display_name": "KyleZera",
                    "password": hash_password(password or "123456"),
                    "role": "admin",
                    "status": "active"
                }
                safe_db_insert("profiles", master_user)
            else:
                master_user["full_name"] = master_user.get("display_name") or "KyleZera"
                master_user["role"] = "admin"
                # Nâng cấp mật khẩu sang bcrypt nếu còn ở dạng plaintext
                if not (master_user.get("password") or "").startswith("$2b$") and password:
                    master_user["password"] = hash_password(password)
                    safe_db_update("profiles", str(master_user.get("id")), {"password": master_user["password"]})

            token = create_access_token({"sub": master_user.get("id"), "email": MASTER_ADMIN_EMAIL, "role": "admin", "name": "KyleZera"})
            safe_master = dict(master_user)
            safe_master.pop("password", None)

            return JSONResponse({
                "status": "ok",
                "user": safe_master,
                "access_token": token,
                "token": token,
                "token_type": "bearer",
                "role": "admin"
            })
        else:
            raise HTTPException(status_code=401, detail="Email hoặc mật khẩu không chính xác. Vui lòng kiểm tra lại!")

    # 2. Người dùng thông thường: Kiểm tra mật khẩu Bcrypt chặt chẽ
    if not password:
        raise HTTPException(status_code=400, detail="Vui lòng nhập mật khẩu đăng nhập.")

    deleted_ids = get_deleted_user_ids()
    matched_profiles = safe_db_select("profiles", query_filter={"email": email}, limit=5)
    if not matched_profiles:
        matched_profiles = safe_db_select("profiles")
    profiles = [p for p in matched_profiles if str(p.get("id", "")) not in deleted_ids and not (p.get("email") or "").endswith("@flora.vn")]
    user = next((p for p in profiles if (p.get("email") or "").strip().lower() == email), None)

    if not user:
        raise HTTPException(
            status_code=401,
            detail="Tài khoản không tồn tại hoặc sai tài khoản/mật khẩu. Vui lòng kiểm tra lại email hoặc bấm Đăng Ký để tạo tài khoản mới!"
        )

    saved_pass = str(user.get("password") or "")
    if not verify_password(password, saved_pass):
        raise HTTPException(
            status_code=401,
            detail="Email hoặc mật khẩu không chính xác. Vui lòng kiểm tra lại!"
        )

    # Nâng cấp mật khẩu plaintext cũ sang chuẩn bcrypt an toàn
    if not saved_pass.startswith("$2b$"):
        new_hashed = hash_password(password)
        user["password"] = new_hashed
        safe_db_update("profiles", str(user.get("id")), {"password": new_hashed})

    # Kiểm tra trạng thái khóa
    admin_overs = safe_db_select("admin_user_over")
    over = next((o for o in admin_overs if o.get("user_id") == user.get("id")), None)
    if over and over.get("is_locked"):
        raise HTTPException(status_code=403, detail="Tài khoản này đã bị khóa bởi Quản trị viên.")

    user_role = str(
        (over.get("override_role") if over else None)
        or user.get("role")
        or "user"
    ).strip().lower()
    if user_role not in ("user", "expert"):
        user_role = "user"

    user["role"] = user_role
    token = create_access_token({"sub": user.get("id"), "email": email, "role": user_role, "name": user.get("full_name") or user.get("display_name")})

    safe_user = dict(user)
    safe_user.pop("password", None)

    return JSONResponse({
        "status": "ok",
        "user": safe_user,
        "access_token": token,
        "token": token,
        "token_type": "bearer",
        "role": user_role
    })


@router.post(
    "/api/profile/update",
    response_model=ProfileUpdateResponse,
    status_code=status.HTTP_200_OK,
    summary="Cập nhật hồ sơ người dùng cá nhân",
    description="Cập nhật tên hiển thị, đại từ xưng hô, tiểu sử và đồng bộ ảnh đại diện Avatar (URL hoặc chuỗi Base64 Data URI) vào cơ sở dữ liệu."
)
async def update_user_profile(payload: UserProfileUpdateRequest, current_user: Optional[dict] = Depends(get_current_user_optional)):
    """Cập nhật thông tin hồ sơ người dùng: display_name, pronouns, bio, avatar."""
    email = (payload.email or "").strip().lower()
    if not email and current_user:
        email = (current_user.get("email") or "").strip().lower()

    display_name = (payload.display_name or "").strip()
    pronouns = (payload.pronouns or "").strip()
    bio = (payload.bio or "").strip()
    avatar = (payload.avatar or "").strip()

    if not email:
        raise HTTPException(status_code=400, detail="Email người dùng không hợp lệ.")
    if not display_name:
        raise HTTPException(status_code=400, detail="Tên hiển thị (Display Name) không được để trống.")

    profiles = safe_db_select("profiles", query_filter={"email": email}, limit=5) or safe_db_select("profiles")
    target = next((p for p in profiles if (p.get("email") or "").strip().lower() == email), None)
    if target:
        target["full_name"] = display_name
        target["display_name"] = display_name
        target["pronouns"] = pronouns
        target["bio"] = bio
        if avatar:
            target["avatar"] = avatar
            target["avatar_url"] = avatar
        safe_db_update("profiles", str(target.get("id")), {
            "full_name": display_name,
            "display_name": display_name,
            "pronouns": pronouns,
            "bio": bio,
            **({"avatar": avatar, "avatar_url": avatar} if avatar else {})
        })

    if email == MASTER_ADMIN_EMAIL:
        overs = safe_db_select("admin_user_over")
        over = next((o for o in overs if o.get("user_id") == "adm-master-thanhdt" or o.get("username") == "KyleZera"), None)
        if over:
            over["username"] = display_name
            over["display_name"] = display_name
            over["pronouns"] = pronouns
            over["bio"] = bio
            if avatar:
                over["avatar"] = avatar
            safe_db_update("admin_user_over", str(over.get("id")), {
                "username": display_name,
                "display_name": display_name,
                "pronouns": pronouns,
                "bio": bio,
                **({"avatar": avatar} if avatar else {})
            })

    # Ghi log kiểm toán
    safe_db_insert("admin_audit_logs", {
        "admin_name": display_name or email,
        "action": f"UPDATE_PROFILE: {email}",
        "target_resource": "profiles",
        "details": {"display_name": display_name, "pronouns": pronouns, "bio_len": len(bio)},
        "status": "success",
        "created_at": utc_now_iso()
    })

    return JSONResponse({
        "status": "ok",
        "message": "Cập nhật hồ sơ cá nhân thành công!",
        "profile": {
            "email": email,
            "display_name": display_name,
            "pronouns": pronouns,
            "bio": bio
        }
    })


@router.get(
    "/api/workspace/summary",
    response_model=WorkspaceSummaryResponse,
    status_code=status.HTTP_200_OK,
    summary="Thống kê dữ liệu cá nhân hóa cho Workspace",
    description="Truy xuất tổng hợp số lượt quét AI, số chu kỳ mùa vụ, số tài liệu hướng dẫn và lịch sử 5 ca chẩn đoán gần nhất của người dùng."
)
async def get_workspace_summary(user_id: Optional[str] = None):
    """Thống kê cá nhân hóa cho màn hình Workspace."""
    diagnoses = safe_db_select("diagnoses")
    cycles = safe_db_select("growth_cycles")
    articles = safe_db_select("library_articles")

    user_diags = [d for d in diagnoses if d.get("user_id") == user_id] if user_id else diagnoses

    return JSONResponse({
        "user_id": user_id,
        "total_scans": len(user_diags),
        "total_cycles": len(cycles),
        "library_articles_count": len(articles),
        "saved_articles": len(articles),
        "recent_diagnoses": user_diags[:5],
        "crop_health_status": "Khỏe mạnh đồng đều"
    })

