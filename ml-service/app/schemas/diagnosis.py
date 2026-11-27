"""
AgriTech OS — Computer Vision & AI Diagnosis Pydantic Schemas
YOLO11 detection, OpenCV CLAHE metrics, Async Task Queue responses.
"""

from typing import Optional, List, Dict, Any
from pydantic import BaseModel, Field, ConfigDict


class BoundingBoxModel(BaseModel):
    """Thông tin hộp bao phát hiện đốm bệnh trên lá cây."""
    class_id: int = Field(..., description="ID lớp phân loại của mô hình YOLO", examples=[14])
    class_name: str = Field(..., description="Tên định danh tiếng Anh của mầm bệnh", examples=["Rice___Brownspot"])
    confidence: float = Field(..., description="Độ tin cậy phân loại (0.0 - 1.0)", examples=[0.945])
    box: List[float] = Field(..., description="Tọa độ [xmin, ymin, xmax, ymax]", examples=[[54.2, 120.5, 340.1, 480.0]])


class DiseaseInfoModel(BaseModel):
    """Bệnh học lâm sàng chi tiết của loại bệnh được phát hiện."""
    name_vi: str = Field(..., description="Tên bệnh hại chuẩn Tiếng Việt", examples=["Bệnh Đốm Nâu Hại Lúa"])
    pathogen: str = Field(..., description="Tác nhân gây bệnh (Nấm / Vi khuẩn / Virus)", examples=["Nấm Bipolaris oryzae (Cochliobolus miyabeanus)"])
    severity: str = Field(..., description="Mức độ nghiêm trọng đối với năng suất", examples=["Trung bình đến Nguy hiểm"])
    symptoms: str = Field(..., description="Triệu chứng nhận biết điển hình trên lá", examples=["Vết đốm hình bầu dục tròn, màu nâu sẫm, tâm màu xám tro."])
    treatment: List[str] = Field(default_factory=list, description="Phác đồ điều trị và hoạt chất đặc trị khuyến nghị")
    prevention: str = Field(..., description="Biện pháp phòng ngừa và canh tác bền vững")


class VideoSummaryModel(BaseModel):
    """Tóm tắt kết quả phân tích đa khung hình từ video."""
    duration_seconds: float = Field(..., examples=[4.5])
    total_frames: int = Field(..., examples=[135])
    sampled_frames_count: int = Field(..., examples=[10])
    key_frame_timestamp: str = Field(..., examples=["1.2s"])
    detected_in_video: List[str] = Field(default_factory=list, examples=[["Rice___Brownspot"]])


class DiagnosticPipelineResponse(BaseModel):
    """Kết quả chẩn đoán toàn diện từ hệ thống AI Vision Pipeline."""
    model_config = ConfigDict(extra="allow")

    status: str = Field("ok", examples=["ok"])
    disease_name: str = Field(..., description="Tên bệnh nhận diện chính thức", examples=["Rice___Brownspot"])
    disease_name_vi: str = Field(..., description="Tên tiếng Việt", examples=["Bệnh Đốm Nâu Hại Lúa"])
    confidence: float = Field(..., description="Độ tin cậy tổng thể (%)", examples=[94.5])
    psnr_db: float = Field(..., description="Chỉ số chất lượng ảnh sau lọc CLAHE (dB)", examples=[34.2])
    processing_time_ms: int = Field(..., description="Thời gian suy luận toàn trình (ms)", examples=[185])
    pipeline_mode: str = Field(..., description="Chế độ pipeline thực thi", examples=["Two-Stage Deep Learning (YOLOv11 + ViT-Base/16 — 30 classes)"])
    bounding_boxes: List[BoundingBoxModel] = Field(default_factory=list)
    annotated_image: Optional[str] = Field(None, description="Ảnh trực quan hóa hộp bounding box (Base64 Data URL)")
    attention_image: Optional[str] = Field(None, description="Ảnh bản đồ nhiệt vùng chú ý Vision Transformer (ViT Self-Attention Heatmap Base64 Data URL)")
    vit_used: Optional[bool] = Field(False, description="Cho biết phân loại tinh giai đoạn 2 bằng Vision Transformer có được kích hoạt")
    lesion_percentage: Optional[float] = Field(None, description="Tỷ lệ diện tích bề mặt lá bị tổn thương (%)", examples=[14.5])
    lesion_staging: Optional[Dict[str, Any]] = Field(None, description="Thông tin phân cấp lâm sàng 4 cấp độ")
    stage_code: Optional[int] = Field(None, description="Mã cấp độ (0, 1, 2, 3, 4)", examples=[2])
    severity_stage: Optional[str] = Field(None, description="Tên cấp độ lâm sàng", examples=["Cấp 2: Phát triển (Vừa 5% - 15%)"])
    action_guidance: Optional[str] = Field(None, description="Hướng dẫn xử lý lâm sàng theo cấp độ")
    disease_info: DiseaseInfoModel
    top_predictions: List[Dict[str, Any]] = Field(default_factory=list)
    confidence_breakdown: Dict[str, Any] = Field(default_factory=dict)
    treatment: List[str] = Field(default_factory=list)
    prevention: str = Field("")
    is_video: bool = Field(False)
    video_summary: Optional[VideoSummaryModel] = None
    timestamp: str = Field(..., examples=["2026-11-12T13:45:00Z"])


class AsyncTaskResponse(BaseModel):
    """Phản hồi nhanh khi tiếp nhận tác vụ nặng vào hàng đợi bất đồng bộ."""
    status: str = Field("processing", examples=["processing"])
    task_id: str = Field(..., description="Mã định danh tác vụ để client tra cứu tiến độ", examples=["task_e839f20a_1731420000"])
    progress: int = Field(15, description="Tiến độ khởi tạo ban đầu (%)", examples=[15])
    step: str = Field("queued", examples=["queued"])
    message: str = Field(..., examples=["Nhiệm vụ phân tích AI đã được tiếp nhận và đang chạy ngầm..."])
    filename: str = Field(..., examples=["leaf_rice_field.jpg"])


class TaskStatusResponse(BaseModel):
    """Trạng thái tiến trình của tác vụ AI chạy ngầm."""
    task_id: str = Field(..., examples=["task_e839f20a_1731420000"])
    task_type: str = Field("ai_diagnosis", examples=["ai_diagnosis"])
    status: str = Field(..., description="queued | processing | completed | failed", examples=["completed"])
    progress: int = Field(..., description="Tiến độ thực thi từ 0 đến 100 (%)", examples=[100])
    step: str = Field(..., description="Tên bước xử lý hiện tại", examples=["finished"])
    message: str = Field(..., examples=["Phân tích AI hoàn tất!"])
    filename: Optional[str] = Field(None, examples=["leaf_rice_field.jpg"])
    created_at: str = Field(..., examples=["2026-11-12T13:45:00Z"])
    updated_at: str = Field(..., examples=["2026-11-12T13:45:02Z"])
    result: Optional[Dict[str, Any]] = Field(None, description="Kết quả phân tích khi status là completed")
    error: Optional[str] = Field(None, description="Chi tiết lỗi nếu status là failed")


class DiagnosisListResponse(BaseModel):
    """Danh sách lịch sử các lượt quét và chẩn đoán trước đó."""
    history: List[Dict[str, Any]] = Field(default_factory=list)
    diagnoses: List[Dict[str, Any]] = Field(default_factory=list)
    total: int = Field(..., examples=[24])


class DiagnosisDeleteResponse(BaseModel):
    """Phản hồi sau khi xóa bản ghi chẩn đoán."""
    status: str = Field("ok", examples=["ok"])
    deleted: str = Field(..., description="ID bản ghi đã xóa", examples=["diag-12345"])

