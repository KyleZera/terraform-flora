"""
AgriTech OS — Common Pydantic v2 Base Schemas
Shared models, pagination, and generic envelope responses.
"""

from typing import Generic, TypeVar, Optional, Any, Dict, List
from pydantic import BaseModel, Field

T = TypeVar("T")


class StandardResponse(BaseModel, Generic[T]):
    """Chuẩn hóa cấu trúc phản hồi API (Standard REST Envelope)."""
    status: str = Field("ok", description="Trạng thái phản hồi (ok, error, processing)", examples=["ok"])
    message: Optional[str] = Field(None, description="Thông điệp mô tả kết quả xử lý", examples=["Thao tác thành công!"])
    data: Optional[T] = Field(None, description="Dữ liệu payload nghiệp vụ")


class HealthCheckResponse(BaseModel):
    """Thông tin tình trạng hoạt động toàn diện của hệ thống Backend."""
    status: str = Field(..., examples=["healthy"])
    service: str = Field(..., examples=["AgriTech ML Service Backend"])
    version: str = Field(..., examples=["3.0.0"])
    architecture: str = Field(..., examples=["Modular Clean Architecture (Routers & Services)"])
    security: str = Field(..., examples=["Bcrypt Hashing + JWT Access Token"])
    active_model: str = Field(..., examples=["Two-Stage YOLOv11 + ViT-Base/16 (30 classes)"])
    active_model_path: str = Field(..., examples=["ml-service/best.pt"])
    has_custom_model: bool = Field(..., examples=[True])
    supabase_status: str = Field(..., examples=["Connected"])
    supabase_connected: bool = Field(..., examples=[True])
    server_timestamp: str = Field(..., examples=["2026-11-12T13:45:00Z"])
    registered_clean_tables: int = Field(..., examples=[8])

