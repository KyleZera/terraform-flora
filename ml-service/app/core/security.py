import hashlib
from datetime import datetime, timedelta, timezone
from typing import Optional, Dict, Any

try:
    import bcrypt  # pyrefly: ignore[missing-import] # type: ignore
except ImportError:
    bcrypt = None  # type: ignore

import jwt

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

bearer_scheme = HTTPBearer(auto_error=False)

try:
    from app.core.config import JWT_SECRET_KEY, JWT_ALGORITHM, ACCESS_TOKEN_EXPIRE_MINUTES, MASTER_ADMIN_EMAIL  # pyrefly: ignore[missing-import] # type: ignore
except ImportError:
    from .config import JWT_SECRET_KEY, JWT_ALGORITHM, ACCESS_TOKEN_EXPIRE_MINUTES, MASTER_ADMIN_EMAIL  # pyrefly: ignore[missing-import] # type: ignore


def hash_password(plain_password: str) -> str:
    """Băm mật khẩu bằng thuật toán bcrypt an toàn cao."""
    if not plain_password:
        return ""
    if bcrypt is not None:
        salt = bcrypt.gensalt()
        return bcrypt.hashpw(plain_password.encode("utf-8"), salt).decode("utf-8")
    return "sha256$" + hashlib.sha256(plain_password.encode("utf-8")).hexdigest()


def verify_password(plain_password: str, hashed_or_plain: str) -> bool:
    """
    Xác thực mật khẩu thông minh:
    - Nếu đã băm bcrypt ($2b$ hoặc $2a$), kiểm tra bằng bcrypt.checkpw.
    - Hỗ trợ tương thích ngược với mật khẩu mẫu chưa băm (legacy fallback).
    """
    if not plain_password or not hashed_or_plain:
        return False

    # Trường hợp mật khẩu đã được băm bằng bcrypt
    if hashed_or_plain.startswith("$2b$") or hashed_or_plain.startswith("$2a$"):
        if bcrypt is not None:
            try:
                return bcrypt.checkpw(
                    plain_password.encode("utf-8"),
                    hashed_or_plain.encode("utf-8")
                )
            except Exception:
                return False
        return False

    if hashed_or_plain.startswith("sha256$"):
        return hashed_or_plain == ("sha256$" + hashlib.sha256(plain_password.encode("utf-8")).hexdigest())

    # Trường hợp mật khẩu legacy mẫu chưa qua băm
    return plain_password == hashed_or_plain


def create_access_token(data: Dict[str, Any], expires_delta: Optional[timedelta] = None) -> str:
    """Tạo JSON Web Token (JWT) có thời hạn sử dụng."""
    to_encode = data.copy()
    if expires_delta:
        expire = datetime.now(timezone.utc) + expires_delta
    else:
        expire = datetime.now(timezone.utc) + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)

    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, JWT_SECRET_KEY, algorithm=JWT_ALGORITHM)
    return encoded_jwt


def decode_access_token(token: str) -> Optional[Dict[str, Any]]:
    """Giải mã và xác thực chữ ký của JWT."""
    try:
        payload = jwt.decode(token, JWT_SECRET_KEY, algorithms=[JWT_ALGORITHM])
        return payload
    except jwt.PyJWTError:
        return None


def get_current_user_optional(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
) -> Optional[Dict[str, Any]]:
    """Dependency trích xuất user từ Bearer Token (không chặn nếu chưa đăng nhập)."""
    if not credentials or not credentials.credentials:
        return None
    if credentials.scheme.lower() != "bearer":
        return None
    return decode_access_token(credentials.credentials)


def require_authenticated_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
) -> Dict[str, Any]:
    """Dependency bắt buộc có JWT Bearer Token hợp lệ (hiển thị ổ khóa Authorize trên Swagger UI)."""
    user = get_current_user_optional(credentials)
    if not user or not user.get("email"):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Vui lòng đăng nhập để thực hiện thao tác này.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return user


def require_admin_user(
    user: Dict[str, Any] = Depends(require_authenticated_user),
) -> Dict[str, Any]:
    """Dependency bắt buộc tài khoản Quản trị viên (Admin JWT)."""
    email = str(user.get("email") or "").strip().lower()
    role = str(user.get("role") or "").strip().lower()
    if email != MASTER_ADMIN_EMAIL and role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Chỉ Quản trị viên (Admin) mới có quyền truy cập chức năng này.",
        )
    return user

