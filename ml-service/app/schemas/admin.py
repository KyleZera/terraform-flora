"""
AgriTech OS — Admin Management & Auditing Pydantic Schemas
User role management, audit logging, model hot-reloading, security policies.
"""

from typing import Optional, List, Dict, Any
from pydantic import BaseModel, Field, model_validator


class AdminOverviewStats(BaseModel):
    """Số liệu thống kê toàn diện của toàn bộ hệ sinh thái AgriTech."""
    total_users: int = Field(..., description="Tổng số người dùng đã đăng ký", examples=[8])
    total_diagnoses: int = Field(..., description="Tổng số lượt quét bệnh học", examples=[42])
    total_growth_cycles: int = Field(..., description="Tổng số vụ mùa canh tác", examples=[6])
    total_pesticides: int = Field(..., description="Tổng số hoạt chất BVTV", examples=[35])
    total_articles: int = Field(..., description="Tổng số bài viết cẩm nang", examples=[18])
    system_status: str = Field("Online Healthy", examples=["Online Healthy"])
    active_model: str = Field(..., examples=["Two-Stage YOLOv11 + ViT-Base/16 (30 classes)"])
    supabase_status: str = Field(..., examples=["Connected"])


class AdminOverviewResponse(BaseModel):
    """Phản hồi thông tin tổng quan Admin."""
    overview: AdminOverviewStats


class AdminUserItem(BaseModel):
    """Thông tin chi tiết một người dùng trên bảng quản trị viên."""
    id: str = Field(..., examples=["usr-niko-farmer"])
    name: str = Field(..., examples=["Niko"])
    display_name: str = Field(..., examples=["Niko"])
    email: str = Field(..., examples=["niko0291995@gmail.com"])
    role: str = Field(..., description="admin | expert | user", examples=["user"])
    status: str = Field("active", examples=["active"])
    pronouns: Optional[str] = Field(None, examples=["He"])
    bio: Optional[str] = Field(None, examples=["Bà con nông dân chuyên canh tác lúa Jasmine"])
    avatar: Optional[str] = Field(None, examples=["https://api.dicebear.com/7.x/bottts/svg?seed=Niko"])
    avatar_url: Optional[str] = Field(None, examples=["https://api.dicebear.com/7.x/bottts/svg?seed=Niko"])
    is_locked: bool = Field(False, description="Trạng thái tài khoản có bị khóa không", examples=[False])
    is_master_admin: bool = Field(False, description="Là Quản trị viên tối cao không thể xóa hay hạ quyền", examples=[False])
    total_diagnoses: int = Field(0, examples=[2])
    active_crops: int = Field(0, examples=[3])
    created_at: Optional[str] = Field(None, examples=["2026-11-12T01:00:00Z"])


class AdminUsersListResponse(BaseModel):
    """Danh sách người dùng phục vụ trang Quản trị."""
    users: List[AdminUserItem] = Field(default_factory=list)
    total: int = Field(..., examples=[8])
    master_admin: str = Field(..., examples=["thanhdt.243@gmail.com"])


class AdminUserUpdateRequest(BaseModel):
    """Schema cập nhật phân quyền hoặc trạng thái người dùng."""
    action: Optional[str] = Field("UPDATE_USER", description="Tên hành động", examples=["TOGGLE_LOCK", "UPDATE_ROLE"])
    role: Optional[str] = Field(None, description="Vai trò mới (user/expert/admin)", examples=["expert"])
    is_locked: Optional[bool] = Field(None, description="Khóa hoặc mở khóa tài khoản", examples=[True])
    status: Optional[str] = Field(None, examples=["active", "suspended"])


class AdminPasswordChangeRequest(BaseModel):
    """Schema đổi mật khẩu quản trị viên Master Admin (băm bằng bcrypt)."""
    new_password: str = Field(..., min_length=4, description="Mật khẩu mới (tối thiểu 4 ký tự)", examples=["NewSecureAdminPass2026!"])

    @model_validator(mode="before")
    @classmethod
    def normalize_password_field(cls, data: Any) -> Any:
        if isinstance(data, dict):
            if "password" in data and "new_password" not in data:
                data["new_password"] = data["password"]
        return data


class ModelReloadResponse(BaseModel):
    """Phản hồi sau khi nạp lại trọng số AI YOLO11."""
    status: str = Field("ok", examples=["ok"])
    active_model: str = Field(..., examples=["Custom Trained YOLO11 (best.pt)"])
    model_path: str = Field(..., examples=["ml-service/best.pt"])
    has_custom_model: bool = Field(..., examples=[True])


class AuditLogListResponse(BaseModel):
    """Nhật ký kiểm toán hệ thống an toàn thông tin."""
    audit_logs: List[Dict[str, Any]] = Field(default_factory=list)
    total: int = Field(..., examples=[50])

