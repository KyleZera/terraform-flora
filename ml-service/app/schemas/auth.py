"""
AgriTech OS — Authentication & User Profile Pydantic Schemas
Strict validation, bcrypt password rules, JWT token representation.
"""

from typing import Optional, Dict, Any, List
from pydantic import BaseModel, Field, model_validator

# Chuẩn Regex kiểm tra định dạng email theo RFC 5322 (tương thích Swagger OpenAPI mà không cần email-validator)
EMAIL_REGEX = r"^[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+$"


class UserRegisterRequest(BaseModel):
    """Schema dữ liệu yêu cầu đăng ký tài khoản mới."""
    email: str = Field(..., pattern=EMAIL_REGEX, description="Địa chỉ email hợp lệ của người dùng", examples=["farmer.an@flora.vn"])
    password: str = Field(..., min_length=4, description="Mật khẩu bảo mật (tối thiểu 4 ký tự)", examples=["Secret@1234"])
    name: Optional[str] = Field(None, description="Họ và tên hiển thị của người dùng", examples=["Nguyễn Văn An"])
    role: Optional[str] = Field("user", description="Vai trò mặc định (user/farmer/expert)", examples=["user"])

    @model_validator(mode="before")
    @classmethod
    def normalize_fields(cls, data: Any) -> Any:
        if isinstance(data, dict):
            # Tương thích với các client cũ gửi trường 'pass' hoặc 'full_name'
            if "pass" in data and "password" not in data:
                data["password"] = data["pass"]
            if "full_name" in data and "name" not in data:
                data["name"] = data["full_name"]
        return data


class UserLoginRequest(BaseModel):
    """Schema dữ liệu yêu cầu đăng nhập hệ thống."""
    email: str = Field(..., pattern=EMAIL_REGEX, description="Địa chỉ email đã đăng ký", examples=["thanhdt.243@gmail.com"])
    password: Optional[str] = Field(None, description="Mật khẩu người dùng", examples=["123456"])
    name: Optional[str] = Field(None, description="Tên định danh (nếu có)", examples=["KyleZera"])
    role: Optional[str] = Field(None, description="Vai trò (nếu có)", examples=["admin"])
    is_quick_admin: Optional[bool] = Field(False, description="Cờ đăng nhập nhanh Master Admin từ giao diện", examples=[False])

    @model_validator(mode="before")
    @classmethod
    def normalize_fields(cls, data: Any) -> Any:
        if isinstance(data, dict):
            if "pass" in data and "password" not in data:
                data["password"] = data["pass"]
        return data


class UserProfileUpdateRequest(BaseModel):
    """Schema cập nhật hồ sơ cá nhân người dùng."""
    email: Optional[str] = Field(None, pattern=EMAIL_REGEX, description="Email người dùng cần cập nhật", examples=["farmer.an@flora.vn"])
    display_name: str = Field(..., min_length=1, description="Tên hiển thị mới (Display Name)", examples=["Bác Năm Nông Dân"])
    pronouns: Optional[str] = Field(None, description="Đại từ xưng hô (He/Him, She/Her, v.v.)", examples=["He/Him"])
    bio: Optional[str] = Field(None, description="Tiểu sử / Giới thiệu bản thân", examples=["Chuyên canh tác lúa Jasmine và rau màu sạch"])
    avatar: Optional[str] = Field(None, description="Đường dẫn URL ảnh đại diện hoặc chuỗi Base64 Data URL", examples=["https://api.dicebear.com/7.x/bottts/svg?seed=Niko"])

    @model_validator(mode="before")
    @classmethod
    def normalize_fields(cls, data: Any) -> Any:
        if isinstance(data, dict):
            if "name" in data and "display_name" not in data:
                data["display_name"] = data["name"]
            if "avatar_url" in data and "avatar" not in data:
                data["avatar"] = data["avatar_url"]
        return data


class UserChangePasswordRequest(BaseModel):
    """Schema đổi mật khẩu cho người dùng đã đăng nhập."""
    email: Optional[str] = Field(None, pattern=EMAIL_REGEX, description="Email người dùng (nếu không lấy từ JWT)")
    current_password: str = Field(..., min_length=1, description="Mật khẩu hiện tại")
    new_password: str = Field(..., min_length=6, description="Mật khẩu mới (tối thiểu 6 ký tự)")


class UserPublicProfile(BaseModel):
    """Thông tin hồ sơ công khai của người dùng (loại trừ mật khẩu bảo mật)."""
    id: str = Field(..., description="Định danh duy nhất UUID", examples=["usr-89a1c-1234"])
    email: str = Field(..., description="Email người dùng", examples=["farmer.an@flora.vn"])
    full_name: Optional[str] = Field(None, examples=["Nguyễn Văn An"])
    display_name: Optional[str] = Field(None, examples=["Nguyễn Văn An"])
    role: str = Field("user", description="Vai trò người dùng trong hệ sinh thái", examples=["user"])
    status: str = Field("active", examples=["active"])
    pronouns: Optional[str] = Field(None, examples=["He/Him"])
    bio: Optional[str] = Field(None, examples=["Nông dân sản xuất giỏi Đồng Tháp"])
    avatar: Optional[str] = Field(None, examples=["https://api.dicebear.com/7.x/bottts/svg?seed=Niko"])
    avatar_url: Optional[str] = Field(None, examples=["https://api.dicebear.com/7.x/bottts/svg?seed=Niko"])
    created_at: Optional[str] = Field(None, examples=["2026-11-12T01:00:00Z"])


class AuthTokenResponse(BaseModel):
    """Phản hồi sau khi xác thực thành công (cấp JWT Token)."""
    status: str = Field("ok", examples=["ok"])
    user: Dict[str, Any] = Field(..., description="Thông tin người dùng đã xác thực (không chứa password)")
    access_token: str = Field(..., description="JWT Bearer Token sử dụng cho Authorization header", examples=["eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."])
    token: str = Field(..., description="Token tương thích ngược cho các client cũ")
    token_type: str = Field("bearer", examples=["bearer"])
    role: Optional[str] = Field(None, examples=["user", "admin"])
    email_notified: Optional[bool] = Field(None, description="Trạng thái đã gửi email kích hoạt", examples=[True])
    email_message: Optional[str] = Field(None, examples=["Đã gửi email thông báo kích hoạt đến farmer.an@flora.vn"])


class ProfileUpdateResponse(BaseModel):
    """Phản hồi sau khi cập nhật hồ sơ thành công."""
    status: str = Field("ok", examples=["ok"])
    message: str = Field(..., examples=["Cập nhật hồ sơ cá nhân thành công!"])
    profile: Dict[str, Any] = Field(..., description="Dữ liệu hồ sơ sau khi cập nhật")


class WorkspaceSummaryResponse(BaseModel):
    """Thống kê hoạt động cá nhân hóa tại màn hình Workspace."""
    user_id: Optional[str] = Field(None, examples=["usr-niko-farmer"])
    total_scans: int = Field(..., description="Tổng số lượt quét AI", examples=[12])
    total_cycles: int = Field(..., description="Số chu kỳ sinh trưởng đang theo dõi", examples=[3])
    library_articles_count: int = Field(..., description="Số bài viết kỹ thuật trong thư viện", examples=[15])
    saved_articles: int = Field(..., examples=[15])
    recent_diagnoses: List[Dict[str, Any]] = Field(default_factory=list, description="Danh sách 5 kết quả chẩn đoán gần nhất")
    crop_health_status: str = Field("Khỏe mạnh đồng đều", examples=["Khỏe mạnh đồng đều"])
