"""
AgriTech OS — AgroPro AI Chatbot Pydantic Schemas
Intent detection, multi-turn LLM reasoning, plant pathology advisor.
"""

from typing import Optional, Dict, Any, List
from pydantic import BaseModel, Field, model_validator


class ChatMessageRequest(BaseModel):
    """Schema dữ liệu gửi tin nhắn tới Cố vấn AI nông nghiệp AgriTech AI Advisor."""
    message: str = Field(..., min_length=1, description="Nội dung câu hỏi của người dùng", examples=["Lúa nhà tôi bị đốm nâu xám thì phun thuốc gì?"])
    context: Optional[str] = Field("Cây trồng nông nghiệp Việt Nam", description="Ngữ cảnh cây trồng hoặc điều kiện thời tiết vùng miền", examples=["Canh tác lúa Jasmine tại An Giang"])
    mode: Optional[str] = Field("summary", description="Chế độ phản hồi: summary (súc tích) hoặc detailed (chi tiết)", examples=["summary"])
    lang: Optional[str] = Field("vi", description="Ngôn ngữ hội thoại: vi (Tiếng Việt) hoặc en (English)", examples=["vi", "en"])
    history: Optional[List[Dict[str, Any]]] = Field(default_factory=list, description="Lịch sử đối thoại trước đó (multi-turn conversation)")

    @model_validator(mode="before")
    @classmethod
    def normalize_text_field(cls, data: Any) -> Any:
        if isinstance(data, dict):
            if "text" in data and "message" not in data:
                data["message"] = data["text"]
        return data


class ChatMessageResponse(BaseModel):
    """Phản hồi tư vấn kỹ thuật từ AgroPro AI kết hợp Gemini LLM."""
    reply: str = Field(..., description="Câu trả lời tư vấn bằng ngôn ngữ tự nhiên (Markdown)", examples=["Chào bạn, đối với bệnh Đốm Nâu trên lúa, bạn nên dùng hoạt chất Azoxystrobin..."])
    source: Optional[str] = Field("Google Gemini", description="Nguồn tri thức tạo câu trả lời (Gemini AI / Knowledge Base / Fallback)", examples=["Google Gemini Flash-Lite"])
    provider: Optional[str] = Field(None, description="Nhà cung cấp AI", examples=["Google Gemini (gemini-flash-lite-latest)"])
    intent: Optional[str] = Field(None, description="Ý định phát hiện được", examples=["disease_treatment"])
    crop: Optional[str] = Field(None, examples=["Lúa"])
    confidence: Optional[float] = Field(None, examples=[0.98])
    recommendations: List[str] = Field(default_factory=list)
    quick_replies: List[str] = Field(default_factory=list)


class KnowledgeBaseResponse(BaseModel):
    """Toàn bộ cơ sở tri thức tĩnh (9 lớp bệnh lá lúa, hoạt chất, FAQ) nạp sẵn."""
    version: str = Field("3.0.0", examples=["3.0.0"])
    system_name: str = Field("AgroPro AI Knowledge Base", examples=["AgroPro AI Knowledge Base"])
    intents: List[Dict[str, Any]] = Field(default_factory=list)
    diseases: List[Dict[str, Any]] = Field(default_factory=list)
    pesticides: List[Dict[str, Any]] = Field(default_factory=list)
    faqs: List[Dict[str, Any]] = Field(default_factory=list)

