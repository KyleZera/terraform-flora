"""
AgriTech OS — Agronomy, Chemical Library & Regimens Pydantic Schemas
Crops catalog, pesticide library, technical articles, and treatment protocols.
"""

from typing import Optional, List, Dict, Any
from pydantic import BaseModel, Field


# ── Crops ─────────────────────────────────────────────────────────────────────
class CropCreateRequest(BaseModel):
    """Schema tạo mới cây trồng trong danh mục theo dõi."""
    name: str = Field(..., min_length=1, description="Tên loại cây trồng", examples=["Lúa Jasmine 85"])
    category: Optional[str] = Field("Lương thực", description="Nhóm cây trồng", examples=["Lương thực"])
    season: Optional[str] = Field("Đông Xuân", description="Mùa vụ thích hợp", examples=["Đông Xuân"])
    growth_days: Optional[int] = Field(95, description="Thời gian sinh trưởng (ngày)", examples=[95])
    description: Optional[str] = Field(None, examples=["Giống lúa thơm chất lượng cao ĐBSCL"])


class CropListResponse(BaseModel):
    """Danh sách các cây trồng trong hệ thống."""
    crops: List[Dict[str, Any]] = Field(default_factory=list)
    total: int = Field(..., examples=[12])


# ── Pesticides ────────────────────────────────────────────────────────────────
class PesticideCreateRequest(BaseModel):
    """Schema thêm thuốc BVTV mới vào thư viện."""
    name: str = Field(..., min_length=1, description="Tên thương mại của thuốc", examples=["Amistar Top 325SC"])
    active_ingredient: str = Field(..., description="Hoạt chất chính", examples=["Azoxystrobin 200g/l + Difenoconazole 125g/l"])
    target_crops: Optional[str] = Field(None, description="Cây trồng mục tiêu", examples=["Lúa, Cà chua, Khoai tây"])
    target_diseases: Optional[str] = Field(None, description="Bệnh hại đặc trị", examples=["Đốm vằn, Lem lép hạt, Đốm nâu"])
    dosage: Optional[str] = Field(None, description="Liều lượng khuyến cáo", examples=["0.4 - 0.5 lít/ha, pha 20ml/bình 25L"])
    isolation_period_days: Optional[int] = Field(14, description="Thời gian cách ly PHI (ngày)", examples=[14])
    manufacturer: Optional[str] = Field(None, examples=["Syngenta"])
    description: Optional[str] = Field(None, examples=["Thuốc trừ nấm phổ rộng, có tác dụng phòng và trị nội hấp lưu dẫn."])


class PesticideUpdateRequest(BaseModel):
    """Schema cập nhật thông tin thuốc BVTV."""
    name: Optional[str] = None
    active_ingredient: Optional[str] = None
    target_crops: Optional[str] = None
    target_diseases: Optional[str] = None
    dosage: Optional[str] = None
    isolation_period_days: Optional[int] = None
    manufacturer: Optional[str] = None
    description: Optional[str] = None


class PesticideListResponse(BaseModel):
    """Danh sách các loại thuốc BVTV được tra cứu."""
    pesticides: List[Dict[str, Any]] = Field(default_factory=list)
    total: int = Field(..., examples=[45])


class PesticideBulkImportRequest(BaseModel):
    """Schema import danh sách nhiều thuốc BVTV cùng lúc qua API."""
    items: List[PesticideCreateRequest] = Field(..., description="Danh sách các loại thuốc cần import")


# ── Pest Map Zones & Outbreaks ────────────────────────────────────────────────
class PestMapZoneCreateRequest(BaseModel):
    """Schema tạo vùng giám sát dịch bệnh trên bản đồ số nông nghiệp."""
    province: str = Field(..., description="Tên tỉnh / thành phố", examples=["Đồng Tháp"])
    region: str = Field("Đồng bằng sông Cửu Long", description="Vùng kinh tế / nông nghiệp", examples=["Đồng bằng sông Cửu Long"])
    crop: str = Field(..., description="Cây trồng chủ lực", examples=["Lúa Jasmine 85"])
    disease: str = Field(..., description="Dịch bệnh đang theo dõi", examples=["Đạo ôn cổ bông"])
    severity: str = Field("Trung bình", description="Mức độ nguy cơ: Thấp, Trung bình, Cao, Cảnh báo", examples=["Cao"])
    lat: float = Field(..., description="Vĩ độ (Latitude)", examples=[10.4578])
    lng: float = Field(..., description="Kinh độ (Longitude)", examples=[105.6322])
    affected_area_ha: Optional[float] = Field(0.0, description="Diện tích nhiễm (ha)", examples=[280.0])
    recommended_pesticide: Optional[str] = Field(None, description="Thuốc BVTV khuyến cáo", examples=["Beam 75WP (Tricyclazole)"])
    status: Optional[str] = Field("Đang theo dõi", description="Trạng thái kiểm soát", examples=["Đang theo dõi"])


class PestMapDiagnosisReportRequest(BaseModel):
    """Schema báo cáo ca bệnh từ kết quả Chẩn đoán AI lên Bản đồ dịch tễ số."""
    province: str = Field(..., description="Tỉnh / Thành phố ghi nhận ca bệnh", examples=["Đồng Tháp"])
    region: Optional[str] = Field(None, description="Vùng sinh thái nông nghiệp", examples=["Đồng bằng sông Cửu Long"])
    crop: str = Field(..., description="Cây trồng được chẩn đoán", examples=["Lúa"])
    disease: str = Field(..., description="Tên bệnh do AI nhận diện", examples=["Đốm nâu lúa (Brown Spot)"])
    severity: Optional[str] = Field("Cao", description="Mức độ nguy cơ: Thấp, Trung bình, Cao, Cảnh báo", examples=["Cao"])
    lat: Optional[float] = Field(None, description="Vĩ độ GPS (tùy chọn, tự động tra theo tỉnh nếu trống)")
    lng: Optional[float] = Field(None, description="Kinh độ GPS (tùy chọn, tự động tra theo tỉnh nếu trống)")
    affected_area_ha: Optional[float] = Field(5.0, description="Diện tích ghi nhận nhiễm (ha)", examples=[5.0])
    recommended_pesticide: Optional[str] = Field(None, description="Thuốc BVTV khuyến cáo từ AI", examples=["Amistar Top 325SC"])
    lesion_percentage: Optional[float] = Field(None, description="Tỷ lệ tổn thương lá (%) từ AI", examples=[28.5])
    confidence: Optional[float] = Field(None, description="Độ tin cậy AI (%)", examples=[96.4])
    merge_existing: Optional[bool] = Field(True, description="Cộng dồn vào trạm cùng tỉnh nếu trùng bệnh hoặc tạo điểm cảnh báo mới")



class PestMapZoneBulkImportRequest(BaseModel):
    """Schema import danh sách các vùng bản đồ dịch hại qua API."""
    zones: List[PestMapZoneCreateRequest] = Field(..., description="Danh sách các điểm tọa độ vùng giám sát")


class PestMapZoneListResponse(BaseModel):
    """Danh sách các vùng giám sát dịch hại trên bản đồ số."""
    zones: List[Dict[str, Any]] = Field(default_factory=list)
    total: int = Field(..., examples=[7])


# ── Library Articles ──────────────────────────────────────────────────────────
class LibraryArticleCreateRequest(BaseModel):
    """Schema đăng bài viết kỹ thuật & cẩm nang nông nghiệp mới."""
    title: str = Field(..., min_length=1, description="Tiêu đề bài viết", examples=["Kỹ thuật nhận biết và phòng trị bệnh Đốm Nâu trên lúa"])
    category: Optional[str] = Field("BẢO VỆ THỰC VẬT", description="Chuyên mục bài viết", examples=["BẢO VỆ THỰC VẬT"])
    summary: Optional[str] = Field(None, description="Tóm tắt nội dung bài viết", examples=["Hướng dẫn nhận biết triệu chứng, nguyên nhân và biện pháp phòng trừ dứt điểm bệnh đốm nâu."])
    content: str = Field(..., min_length=1, description="Nội dung chi tiết định dạng Markdown hoặc văn bản")
    author: Optional[str] = Field("Viện Nghiên cứu BVTV", examples=["Ban Cố vấn Khoa học AgriTech"])


class LibraryArticleUpdateRequest(BaseModel):
    """Schema cập nhật bài viết kỹ thuật."""
    title: Optional[str] = None
    category: Optional[str] = None
    summary: Optional[str] = None
    content: Optional[str] = None
    author: Optional[str] = None


class LibraryArticleListResponse(BaseModel):
    """Danh mục các bài viết kỹ thuật trong thư viện cẩm nang."""
    articles: List[Dict[str, Any]] = Field(default_factory=list)
    library: List[Dict[str, Any]] = Field(default_factory=list)
    total: int = Field(..., examples=[18])


# ── Recommendations & Regimens ────────────────────────────────────────────────
class RecommendationScoreRequest(BaseModel):
    """Schema yêu cầu chấm điểm độ tương đồng phác đồ điều trị."""
    crop_name: Optional[str] = Field(None, description="Tên cây trồng hiện tại", examples=["Lúa"])
    symptoms: List[str] = Field(default_factory=list, description="Danh sách các triệu chứng quan sát được", examples=[["đốm nâu", "cháy viền lá", "vàng lá chân"]])


class RecommendationScoreResponse(BaseModel):
    """Kết quả đề xuất phác đồ điều trị có độ tương thích cao nhất."""
    status: str = Field("ok", examples=["ok"])
    best_match: Dict[str, Any]
    match_score: int = Field(..., description="Độ tương đồng thuật toán (0 - 100)", examples=[95])
    protocols: List[str] = Field(default_factory=list)
    immediate_actions: List[str] = Field(default_factory=list)
    stage_plans: List[Dict[str, Any]] = Field(default_factory=list)
    recommended_pesticide: str = Field(..., examples=["Amistar Top 325SC"])
    ranked_candidates: List[Dict[str, Any]] = Field(default_factory=list)


class RecommendationAiToolRequest(BaseModel):
    """Schema gọi công cụ AI nâng cao cho bệnh học."""
    tool_type: str = Field("priority_summary", description="priority_summary | safety_check | schedule_monitor", examples=["priority_summary"])
    disease_name: str = Field("Bệnh hại lá", description="Tên bệnh hại", examples=["Đốm nâu hại lúa"])
    crop_name: str = Field("Cây nông nghiệp", description="Tên loại cây", examples=["Lúa"])


class RecommendationAiToolResponse(BaseModel):
    """Phản hồi phân tích từ công cụ AI BVTV chuyên sâu."""
    status: str = Field("ok", examples=["ok"])
    tool_type: str = Field(..., examples=["priority_summary"])
    content: str = Field(..., description="Nội dung phân tích định dạng Markdown")

