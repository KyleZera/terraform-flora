from fastapi import APIRouter
from fastapi.responses import JSONResponse
from app.services.gemini_service import CHATBOT_KB, generate_gemini_chat_reply  # pyrefly: ignore[missing-import] # type: ignore
from app.schemas.chatbot import (
    ChatMessageRequest,
    ChatMessageResponse,
    KnowledgeBaseResponse,
)

router = APIRouter(tags=["AgroPro AI Chatbot"])


@router.get(
    "/api/ai/knowledge-base",
    response_model=KnowledgeBaseResponse,
    summary="Truy xuất cơ sở tri thức AgroPro AI",
    description="Trả về toàn bộ cây tri thức nạp sẵn (Intents, phân loại 26 bệnh PlantDoc, danh mục hoạt chất bảo vệ thực vật, quy trình canh tác và câu hỏi thường gặp FAQ)."
)
async def get_ai_knowledge_base():
    """Trả về toàn bộ tri thức chatbot AgroPro AI (Intents, 26 bệnh, hoạt chất, quy trình, FAQ)."""
    return JSONResponse(CHATBOT_KB)


@router.post(
    "/api/ai/chat",
    response_model=ChatMessageResponse,
    summary="Hỏi đáp nông nghiệp thông minh với Cố vấn AI AgroPro",
    description="Nhận câu hỏi ngôn ngữ tự nhiên từ bà con nông dân, tự động nhận diện ý định (Intent Matching) kết hợp mô hình Google Gemini để tạo lời khuyên cá nhân hóa."
)
async def ai_chat(payload: ChatMessageRequest):
    """
    Trò chuyện với Cố vấn AI nông nghiệp AgroPro:
    - Hỗ trợ Intent Pattern Matching
    - Kết hợp tri thức chuyên sâu 26 bệnh PlantDoc
    - Gọi Google Gemini API để tạo lời khuyên cá nhân hóa
    """
    message = payload.message or "Tư vấn cách chăm sóc cây trồng"
    context = payload.context or "Cây trồng nông nghiệp Việt Nam"
    mode = payload.mode or "summary"

    result = await generate_gemini_chat_reply(message=message, context=context, mode=mode)
    return JSONResponse(result)

