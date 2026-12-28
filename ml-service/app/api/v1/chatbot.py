from typing import Dict, Any, List, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field
from app.core import database as db  # pyrefly: ignore[missing-import] # type: ignore
from app.core.database import _ensure_uuid, utc_now_iso  # pyrefly: ignore[missing-import] # type: ignore
from app.core.security import require_authenticated_user  # pyrefly: ignore[missing-import] # type: ignore
from app.services.gemini_service import CHATBOT_KB, generate_gemini_chat_reply  # pyrefly: ignore[missing-import] # type: ignore
from app.schemas.chatbot import (
    ChatMessageRequest,
    ChatMessageResponse,
    KnowledgeBaseResponse,
)

router = APIRouter(tags=["3. AgriTech AI Advisor (Gemini LLM)"])


class ChatSessionSaveRequest(BaseModel):
    title: str = Field("Cuộc trò chuyện mới", max_length=200)
    messages: List[Dict[str, Any]] = Field(default_factory=list)
    context_snapshot: Dict[str, Any] = Field(default_factory=dict)
    diagnosis_id: Optional[str] = None


def _resolve_user_uuid(current_user: Dict[str, Any]) -> str:
    raw_sub = str(current_user.get("sub") or current_user.get("id") or current_user.get("email") or "")
    return _ensure_uuid(raw_sub)


@router.get(
    "/api/ai/chat/sessions",
    summary="Danh sách phiên hội thoại Cố vấn AI của người dùng (JSONB)",
    description="Tải lịch sử các phiên trò chuyện Cố vấn AI từ bảng chat_sessions trên Supabase PostgreSQL (yêu cầu JWT)."
)
def list_chat_sessions(current_user: Dict[str, Any] = Depends(require_authenticated_user)):
    user_uuid = _resolve_user_uuid(current_user)
    if db.is_supabase_connected and db.supabase_client:
        try:
            res = (
                db.supabase_client.table("chat_sessions")
                .select("*")
                .eq("user_id", user_uuid)
                .order("updated_at", desc=True)
                .limit(50)
                .execute()
            )
            if res and isinstance(res.data, list):
                return JSONResponse({"status": "ok", "sessions": res.data, "total": len(res.data)})
        except Exception:
            pass
    mem = [
        s for s in db.IN_MEMORY_STORES.get("chat_sessions", [])
        if str(s.get("user_id")) == user_uuid
    ]
    mem.sort(key=lambda x: str(x.get("updated_at") or ""), reverse=True)
    return JSONResponse({"status": "ok", "sessions": mem[:50], "total": len(mem)})


@router.put(
    "/api/ai/chat/sessions/{session_id}",
    summary="Lưu / đồng bộ phiên hội thoại Cố vấn AI (JSONB)",
    description="Lưu trọn bộ phiên trò chuyện (messages JSONB + context_snapshot JSONB) vào bảng chat_sessions."
)
def upsert_chat_session(
    session_id: str,
    payload: ChatSessionSaveRequest,
    current_user: Dict[str, Any] = Depends(require_authenticated_user),
):
    user_uuid = _resolve_user_uuid(current_user)
    sess_uuid = _ensure_uuid(session_id)
    now_iso = utc_now_iso()
    diag_uuid = _ensure_uuid(payload.diagnosis_id) if payload.diagnosis_id else None

    record: Dict[str, Any] = {
        "id": sess_uuid,
        "user_id": user_uuid,
        "title": (payload.title or "Cuộc trò chuyện mới").strip()[:200],
        "messages": payload.messages[-100:],
        "context_snapshot": payload.context_snapshot or {},
        "updated_at": now_iso,
    }
    if diag_uuid:
        record["diagnosis_id"] = diag_uuid

    if db.is_supabase_connected and db.supabase_client:
        try:
            db.supabase_client.table("chat_sessions").upsert(record).execute()
        except Exception:
            pass

    store = db.IN_MEMORY_STORES.setdefault("chat_sessions", [])
    existing = next((s for s in store if str(s.get("id")) == sess_uuid), None)
    if existing:
        existing.update(record)
    else:
        record["created_at"] = now_iso
        store.insert(0, record)

    return JSONResponse({"status": "ok", "session": record})


@router.delete(
    "/api/ai/chat/sessions/{session_id}",
    summary="Xóa phiên hội thoại Cố vấn AI",
)
def delete_chat_session(
    session_id: str,
    current_user: Dict[str, Any] = Depends(require_authenticated_user),
):
    user_uuid = _resolve_user_uuid(current_user)
    sess_uuid = _ensure_uuid(session_id)

    if db.is_supabase_connected and db.supabase_client:
        try:
            db.supabase_client.table("chat_sessions").delete().eq("id", sess_uuid).eq("user_id", user_uuid).execute()
        except Exception:
            pass

    store = db.IN_MEMORY_STORES.get("chat_sessions", [])
    db.IN_MEMORY_STORES["chat_sessions"] = [
        s for s in store if not (str(s.get("id")) == sess_uuid and str(s.get("user_id")) == user_uuid)
    ]
    return JSONResponse({"status": "ok", "deleted_id": sess_uuid})


@router.get(
    "/api/ai/knowledge-base",
    response_model=KnowledgeBaseResponse,
    summary="Truy xuất cơ sở tri thức AgriTech AI",
    description="Trả về toàn bộ cây tri thức nạp sẵn (Intents, phân loại 31 lớp bệnh lá cây trồng: Lúa, Ngô, Cà chua, Táo, Nho, danh mục 60 thuốc BVTV, quy tắc tương kỵ FRAC và câu hỏi thường gặp FAQ)."
)
async def get_ai_knowledge_base():
    """Trả về toàn bộ tri thức chatbot AgriTech AI (Intents, 31 lớp bệnh lá cây trồng, 60 thuốc BVTV, tương kỵ FRAC, FAQ)."""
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
    - Tự động nhận diện ngữ cảnh và đối chiếu 31 lớp bệnh lá cây trồng (Lúa, Ngô, Cà chua, Táo, Nho) & 60 thuốc BVTV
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

