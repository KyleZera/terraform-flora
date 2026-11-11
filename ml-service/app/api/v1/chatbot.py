from fastapi import APIRouter, Body
from fastapi.responses import JSONResponse
from app.services.gemini_service import CHATBOT_KB, generate_gemini_chat_reply  # pyrefly: ignore[missing-import] # type: ignore

router = APIRouter(tags=["AgroPro AI Chatbot"])


@router.get("/api/ai/knowledge-base")
async def get_ai_knowledge_base():
    """Trả về toàn bộ tri thức chatbot AgroPro AI (Intents, 26 bệnh, hoạt chất, quy trình, FAQ)."""
    return JSONResponse(CHATBOT_KB)


@router.post("/api/ai/chat")
async def ai_chat(payload: dict = Body(...)):
    """
    Trò chuyện với Cố vấn AI nông nghiệp AgroPro:
    - Hỗ trợ Intent Pattern Matching
    - Kết hợp tri thức chuyên sâu 26 bệnh PlantDoc
    - Gọi Google Gemini API để tạo lời khuyên cá nhân hóa
    """
    message = payload.get("message") or payload.get("text") or "Tư vấn cách chăm sóc cây trồng"
    context = payload.get("context", "Cây trồng nông nghiệp Việt Nam")
    mode = payload.get("mode", "summary")

    result = await generate_gemini_chat_reply(message=message, context=context, mode=mode)
    return JSONResponse(result)

