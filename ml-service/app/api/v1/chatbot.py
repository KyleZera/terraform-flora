from typing import Dict, Any
from fastapi import APIRouter
from fastapi.responses import JSONResponse
from app.services.gemini_service import CHATBOT_KB, generate_gemini_chat_reply  # pyrefly: ignore[missing-import] # type: ignore
from app.schemas.chatbot import (
    ChatMessageRequest,
    ChatMessageResponse,
    KnowledgeBaseResponse,
)

router = APIRouter(tags=["3. AgriTech AI Advisor (Gemini LLM)"])


@router.get(
    "/api/ai/knowledge-base",
    response_model=KnowledgeBaseResponse,
    summary="Truy xuất cơ sở tri thức AgriTech AI",
    description="Trả về toàn bộ cây tri thức nạp sẵn (Intents, phân loại 9 lớp bệnh lá lúa, danh mục hoạt chất bảo vệ thực vật, quy trình canh tác và câu hỏi thường gặp FAQ)."
)
async def get_ai_knowledge_base():
    """Trả về toàn bộ tri thức chatbot AgriTech AI (Intents, 9 lớp bệnh lá lúa, hoạt chất, quy trình, FAQ)."""
    return JSONResponse(CHATBOT_KB)


@router.post(
    "/api/ai/chat",
    response_model=ChatMessageResponse,
    summary="Hỏi đáp nông nghiệp song ngữ (VI / EN) với Cố vấn AI AgriTech",
    description="Hỗ trợ hội thoại tự nhiên song ngữ (Tiếng Việt & Tiếng Anh) đa lượt (multi-turn) kết hợp tri thức nông học chuyên sâu."
)
async def ai_chat(payload: ChatMessageRequest):
    """
    Trò chuyện với Cố vấn AI nông nghiệp AgriTech AI Advisor:
    - Hỗ trợ hội thoại song ngữ (Tiếng Việt và Tiếng Anh)
    - Tự động nhận diện ngữ cảnh và đối chiếu 9 lớp bệnh lá lúa (Rice Leaf Disease)
    - Duy trì lịch sử trò chuyện đa lượt (Multi-turn conversational context)
    """
    message = payload.message or "Tư vấn cách chăm sóc cây trồng"
    context = payload.context or "Cây trồng nông nghiệp"
    mode = payload.mode or "summary"
    lang = payload.lang or "vi"
    history = payload.history or []

    result = await generate_gemini_chat_reply(
        message=message,
        context=context,
        mode=mode,
        lang=lang,
        history=history
    )
    reply_dict: Dict[str, Any] = result if isinstance(result, dict) else {
        "status": "ok",
        "reply": "Chào bạn! Tôi là Cố vấn Nông nghiệp AgriTech AI Advisor. Hệ thống đã sẵn sàng hỗ trợ kỹ thuật canh tác cho bạn.",
        "source": "AgriTech AI Advisor",
        "provider": "AgriTech AI Advisor"
    }
    if "source" not in reply_dict:
        reply_dict["source"] = reply_dict.get("provider", "AgriTech AI Advisor")
    return JSONResponse(reply_dict)

