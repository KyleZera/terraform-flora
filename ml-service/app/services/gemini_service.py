import json
import logging
from pathlib import Path
from typing import Optional, Dict, Any
import httpx
try:
    from app.core.config import BASE_DIR, GEMINI_API_KEY, GEMINI_MODEL  # pyrefly: ignore[missing-import] # type: ignore
except ImportError:
    from ..core.config import BASE_DIR, GEMINI_API_KEY, GEMINI_MODEL  # pyrefly: ignore[missing-import] # type: ignore

log = logging.getLogger("agritech.gemini")

CHATBOT_KB_PATH = BASE_DIR / "chatbot" / "chatbot_knowledge_base.json"
if not CHATBOT_KB_PATH.exists():
    CHATBOT_KB_PATH = BASE_DIR.parent / "chatbot" / "chatbot_knowledge_base.json"
if not CHATBOT_KB_PATH.exists():
    CHATBOT_KB_PATH = BASE_DIR / "chatbot_knowledge_base.json"


def load_chatbot_kb() -> dict:
    try:
        with open(CHATBOT_KB_PATH, "r", encoding="utf-8") as f:
            return json.load(f)
    except Exception as e:
        log.warning(f"Could not load chatbot knowledge base: {e}")
        return {}


CHATBOT_KB: dict = load_chatbot_kb()


def find_matching_disease_in_kb(query: str) -> Optional[Dict[str, Any]]:
    query_lower = query.lower().replace("gỉ sắt", "rỉ sắt")
    diseases_dict = CHATBOT_KB.get("crops_and_diseases", {})
    best_match = None
    best_score = 0

    disease_keywords = [
        "mốc sương", "sương mai", "rỉ sắt", "nhện đỏ", "thối đen",
        "ghẻ", "cháy lá sớm", "cháy lá muộn", "cháy lá bắc", "cháy lá",
        "mốc lá", "đốm mắt cua", "đốm nâu", "đốm xám", "esca", "greening",
        "vàng lá", "đốm vi khuẩn", "cháy đốm"
    ]

    for key, data in diseases_dict.items():
        score = 0
        d_name = data.get("disease_name", "").lower().replace("gỉ sắt", "rỉ sắt")
        c_name = data.get("crop_name", "").lower()
        clean_dname = d_name.split("(")[0].strip()

        if key.lower() in query_lower:
            score += 100
        if clean_dname in query_lower:
            score += 80

        # Ưu tiên khớp đúng loại cây trồng trước
        if c_name and c_name in query_lower:
            score += 60

        # So khớp từ khóa bệnh đặc trưng
        for kw in disease_keywords:
            if kw in query_lower and kw in d_name:
                score += 40

        # So khớp triệu chứng chi tiết
        symptoms_text = " ".join(data.get("symptoms", [])).lower()
        symptom_phrases = [
            "mốc trắng", "sương muối", "vân đồng tâm", "vòng đồng tâm", "mắt én",
            "sọc hổ", "bột phấn", "u nhú", "mụn cóc", "mụn vảy", "chích hút",
            "màng tơ", "lớp mốc", "thối đen", "ghẻ", "khô vằn", "úng nước",
            "hình thoi", "con thoi", "lỗ thủng", "đạn bắn", "rỉ sắt"
        ]
        for sp in symptom_phrases:
            if sp in query_lower and all(w in symptoms_text for w in sp.split()):
                score += 35

        if score > best_score:
            best_score = score
            best_match = data

    return best_match if best_score >= 40 else None


def find_matching_intent(query: str) -> Optional[Dict[str, Any]]:
    query_clean = query.strip().lower()
    intents = CHATBOT_KB.get("intents", {})

    for intent_key, intent_data in intents.items():
        patterns = intent_data.get("patterns", [])
        for p in patterns:
            p_lower = p.lower()
            if query_clean == p_lower or query_clean.startswith(p_lower + " ") or query_clean.endswith(" " + p_lower):
                res = dict(intent_data)
                res["intent_key"] = intent_key
                return res

    words = query_clean.split()
    if len(words) <= 8:
        for intent_key, intent_data in intents.items():
            patterns = intent_data.get("patterns", [])
            for p in patterns:
                p_lower = p.lower()
                if p_lower in query_clean:
                    res = dict(intent_data)
                    res["intent_key"] = intent_key
                    return res

    return None


async def generate_gemini_chat_reply(message: str, context: str = "Cây trồng nông nghiệp Việt Nam", mode: str = "summary") -> Dict[str, Any]:
    matched_intent = find_matching_intent(message)
    matched = find_matching_disease_in_kb(f"{context} {message}")

    if matched_intent and not matched:
        return {
            "status": "ok",
            "reply": matched_intent.get("response", ""),
            "quick_replies": matched_intent.get("quick_replies", []),
            "provider": "AgroPro Intent Engine",
            "intent": matched_intent.get("intent_key")
        }

    system_prompt = (
        f"Bạn là AgroPro — Cố vấn AI nông nghiệp thông minh của nền tảng AgriTech. "
        f"Ngữ cảnh hiện tại: {context}. "
        f"Hãy trả lời bằng tiếng Việt chuyên nghiệp, thực tế và dễ áp dụng cho nhà nông. "
    )

    if matched:
        system_prompt += (
            f"\n[DỮ LIỆU TRI THỨC AGROPRO KNOWLEDGE BASE]: "
            f"Bệnh: {matched.get('disease_name')}, Cây: {matched.get('crop_name')}, "
            f"Tác nhân: {matched.get('pathogen')} ({matched.get('pathogen_type')}), "
            f"Mức độ: {matched.get('severity')}. "
            f"Thuốc khuyến cáo: {', '.join(matched.get('treatment', {}).get('chemical', []))}. "
            f"Cách ly (PHI): {matched.get('treatment', {}).get('phi_days', '7-14 ngày')}. "
            f"Lưu ý canh tác: {', '.join(matched.get('prevention', []))}."
        )

    if mode == "checklist":
        system_prompt += "\nĐịnh dạng câu trả lời dạng [ ] Checklist các việc cần làm ngắn gọn."
    elif mode == "step_by_step":
        system_prompt += "\nĐịnh dạng câu trả lời rõ ràng theo từng Bước 1, Bước 2, Bước 3..."
    elif mode == "mistakes":
        system_prompt += "\nChỉ rõ các sai lầm phổ biến bà con hay mắc phải và cách khắc phục."
    else:
        system_prompt += "\nTóm tắt súc tích, gạch đầu dòng các ý trọng tâm nhất."

    if GEMINI_API_KEY and "your-" not in GEMINI_API_KEY:
        try:
            url = f"https://generativelanguage.googleapis.com/v1beta/models/{GEMINI_MODEL}:generateContent?key={GEMINI_API_KEY}"
            body_req = {
                "contents": [
                    {"role": "user", "parts": [{"text": f"{system_prompt}\n\nYêu cầu đặc biệt: Trả lời thật ngắn gọn, súc tích (dưới 150 từ), tập trung vào giải pháp và liều lượng.\n\nCâu hỏi: {message}"}]}
                ],
                "generationConfig": {
                    "temperature": 0.3,
                    "maxOutputTokens": 350,
                    "topP": 0.8
                }
            }
            async with httpx.AsyncClient(timeout=10.0) as client:
                res = await client.post(url, json=body_req)
                if res.status_code == 200:
                    resp_json = res.json()
                    ans = resp_json["candidates"][0]["content"]["parts"][0]["text"]
                    return {"status": "ok", "reply": ans, "provider": f"Google Gemini ({GEMINI_MODEL})"}
        except Exception as e:
            log.warning(f"Gemini API request failed: {e}")

    # Fallback phản hồi chuyên gia địa phương
    if matched:
        reply_lines = [
            f"🌱 **{matched.get('disease_name')}** trên cây **{matched.get('crop_name')}**",
            f"• **Tác nhân:** {matched.get('pathogen')} ({matched.get('pathogen_type')})",
            f"• **Mức độ nguy hại:** {matched.get('severity')}",
            f"• **Biểu hiện:** {'; '.join(matched.get('symptoms', []))}",
            f"• **Thuốc BVTV khuyến nghị:** {', '.join(matched.get('treatment', {}).get('chemical', []))}",
            f"• **Thời gian cách ly an toàn (PHI):** {matched.get('treatment', {}).get('phi_days', '7-14 ngày')}",
            f"• **Biện pháp phòng ngừa:** {'; '.join(matched.get('prevention', []))}"
        ]
        return {
            "status": "ok",
            "reply": "\n".join(reply_lines),
            "provider": "AgroPro Local Knowledge Base",
            "quick_replies": ["Cách phun thuốc 4 đúng", "Thời điểm phun hiệu quả", "Biện pháp sinh học thay thế"]
        }

    return {
        "status": "ok",
        "reply": f"Chào bạn! Tôi là AgroPro AI. Về câu hỏi '{message}', tôi khuyến nghị bạn nên kiểm tra kỹ mặt trước và mặt sau lá cây. Bạn có thể sử dụng tính năng 'Chẩn Đoán Bệnh AI' để tải ảnh hoặc video lá lên phân tích chính xác mầm bệnh.",
        "provider": "AgroPro Fallback Engine",
        "quick_replies": ["Chụp ảnh chẩn đoán bệnh", "Nguyên tắc 4 đúng khi dùng thuốc", "Lịch chăm sóc lúa và cà chua"]
    }

