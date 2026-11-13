import json
import base64
import logging
from pathlib import Path
from typing import Optional, Dict, Any, List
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


async def generate_gemini_chat_reply(
    message: str,
    context: str = "Cây trồng nông nghiệp",
    mode: str = "summary",
    lang: str = "vi",
    history: Optional[List[Dict[str, Any]]] = None
) -> Dict[str, Any]:
    """
    Hội thoại trực tiếp song ngữ (Tiếng Việt & English) với AgriTech AI Advisor (Multi-turn LLM reasoning).
    - Duy trì lịch sử đối thoại nhiều lượt (User / Model).
    - Persona chuẩn Cố vấn Nông nghiệp AgriTech AI Advisor, không nhắc tên mô hình nền tảng.
    - Grounding với 26 bệnh PlantDoc và danh mục hoạt chất bảo vệ thực vật.
    - Tự động nhận diện và phản hồi lưu loát theo ngôn ngữ của người dùng (VI hoặc EN).
    - Fallback mượt mà sang Intent Engine & Local KB khi mất mạng.
    """
    matched = find_matching_disease_in_kb(f"{context} {message}")

    is_en = (lang == "en") or any(
        w in message.lower().split() for w in ["hi", "hello", "what", "how", "why", "when", "where", "can", "is", "are", "tell", "explain", "pesticide", "disease", "treatment", "rice", "tomato", "fertilizer", "leaf"]
    )

    system_prompt = (
        "You are AgriTech AI Advisor — an intelligent, expert, and empathetic Agricultural & Crop Protection Consultant of the AgriTech OS ecosystem.\n"
        "- Official Persona: Always identify yourself as 'AgriTech AI Advisor'. Strictly NEVER mention any underlying AI foundation model names such as Gemini, Google, OpenAI, or LLMs in your response.\n"
        "- Multilingual Capability: You are fully bilingual (English & Vietnamese). Automatically respond in the user's language:\n"
        "  * If the user communicates in English (or lang is 'en'), respond in articulate, professional, practical, and natural English.\n"
        "  * If the user communicates in Vietnamese (or lang is 'vi'), respond in warm, practical, and helpful Vietnamese ('bà con nông dân', 'nhà nông').\n"
        "  * If the user switches languages mid-conversation, seamlessly adapt to their current language.\n"
        f"- Cultivation Context: {context}.\n"
        "- Scope of Expertise: Crop management (rice, tomatoes, coffee, durian, pepper, fruit trees, greenhouse vegetables), plant pathology (fungal, bacterial, viral diseases), pest outbreaks, balanced fertilization (NPK, micronutrients, bio-organic compost), soil conditioning, smart irrigation, and agricultural weather.\n"
        "- Response Style: Clean, beautiful Markdown with **bold** for key concepts and active chemical ingredients, bullet points for lists, and numbered steps for chronological procedures.\n"
        "- Pesticide Safety: When recommending crop protection solutions, always reinforce the 4 Rights principles (Right product, Right dosage, Right timing, Right method) and emphasize adherence to the Pre-Harvest Interval (PHI) for consumer safety."
    )

    if matched:
        system_prompt += (
            f"\n\n[AGRONOMIC REFERENCE DATA FOR DETECTED DISEASE]:\n"
            f"- Disease: {matched.get('disease_name')} on {matched.get('crop_name')}\n"
            f"- Pathogen: {matched.get('pathogen')} ({matched.get('pathogen_type')}) - Severity: {matched.get('severity')}\n"
            f"- Symptoms: {'; '.join(matched.get('symptoms', []))}\n"
            f"- Recommended Active Ingredients: {', '.join(matched.get('treatment', {}).get('chemical', []))}\n"
            f"- Pre-Harvest Interval (PHI): {matched.get('treatment', {}).get('phi_days', '7-14 days')}\n"
            f"- Prevention & Cultural Practices: {', '.join(matched.get('prevention', []))}\n"
            "Naturally interpret and synthesize this knowledge into your response in the requested language."
        )

    if mode == "checklist":
        system_prompt += "\n\nFormat the response as a concise [ ] Checklist."
    elif mode == "step_by_step":
        system_prompt += "\n\nFormat the response clearly into Step 1, Step 2, Step 3..."
    elif mode == "mistakes":
        system_prompt += "\n\nHighlight common farmer mistakes and actionable corrective measures."

    quick_replies = [
        "Dosage and dilution guide",
        "Pre-Harvest Interval (PHI) safety",
        "Biological and IPM prevention"
    ] if is_en else [
        "Tư vấn liều lượng pha thuốc",
        "Thời gian cách ly an toàn (PHI)",
        "Biện pháp phòng ngừa sinh học"
    ]

    # Xây dựng danh sách contents hội thoại nhiều lượt cho AI API
    contents: List[Dict[str, Any]] = []
    if history:
        for turn in history[-10:]:
            r = turn.get("role", "user")
            t = turn.get("text") or turn.get("content") or ""
            if not t:
                continue
            gemini_role = "user" if r in ("user", "human") else "model"
            if contents and contents[-1]["role"] == gemini_role:
                contents[-1]["parts"][0]["text"] += f"\n{t}"
            else:
                contents.append({"role": gemini_role, "parts": [{"text": t}]})

    # Đảm bảo lượt gửi cuối cùng là tin nhắn mới của người dùng
    if not contents or contents[-1]["role"] != "user" or contents[-1]["parts"][0]["text"] != message:
        if contents and contents[-1]["role"] == "user":
            ack_text = "I understand, please go ahead." if is_en else "Tôi hiểu rồi, bạn hãy tiếp tục."
            contents.append({"role": "model", "parts": [{"text": ack_text}]})
        contents.append({"role": "user", "parts": [{"text": message}]})

    # 1. ƯU TIÊN GỌI AI API
    if GEMINI_API_KEY and "your-" not in GEMINI_API_KEY:
        try:
            url = f"https://generativelanguage.googleapis.com/v1beta/models/{GEMINI_MODEL}:generateContent?key={GEMINI_API_KEY}"
            body_req = {
                "system_instruction": {
                    "parts": [{"text": system_prompt}]
                },
                "contents": contents,
                "generationConfig": {
                    "temperature": 0.7,
                    "maxOutputTokens": 3000,
                    "topP": 0.95
                }
            }
            async with httpx.AsyncClient(timeout=30.0) as client:
                res = await client.post(url, json=body_req)
                if res.status_code == 200:
                    resp_json = res.json()
                    candidates = resp_json.get("candidates", [])
                    if candidates and "content" in candidates[0] and "parts" in candidates[0]["content"]:
                        ans = candidates[0]["content"]["parts"][0]["text"]
                        return {
                            "status": "ok",
                            "reply": ans,
                            "source": "AgriTech AI Core",
                            "provider": "AgriTech AI Advisor",
                            "crop": matched.get("crop_name") if matched else None,
                            "quick_replies": quick_replies
                        }
                else:
                    log.warning(f"AI API returned status {res.status_code}: {res.text}")
        except Exception as e:
            log.warning(f"AI API request failed: {e}")

    # 2. FALLBACK NGOẠI TUYẾN KHI MẤT KẾT NỐI MẠNG
    matched_intent = find_matching_intent(message)
    if matched_intent and not matched:
        intent_resp = matched_intent.get("response", "").replace("AgroPro", "AgriTech AI Advisor")
        return {
            "status": "ok",
            "reply": intent_resp,
            "quick_replies": quick_replies,
            "source": "AgriTech Intent Engine (Offline)",
            "provider": "AgriTech AI Advisor",
            "intent": matched_intent.get("intent_key")
        }

    if matched:
        if is_en:
            reply_lines = [
                f"🌱 **{matched.get('disease_name')}** on **{matched.get('crop_name')}**",
                f"• **Pathogen:** {matched.get('pathogen')} ({matched.get('pathogen_type')})",
                f"• **Severity Level:** {matched.get('severity')}",
                f"• **Key Symptoms:** {'; '.join(matched.get('symptoms', []))}",
                f"• **Recommended Fungicides/Chemicals:** {', '.join(matched.get('treatment', {}).get('chemical', []))}",
                f"• **Pre-Harvest Interval (PHI):** {matched.get('treatment', {}).get('phi_days', '7-14 days')}",
                f"• **Cultural & Preventive Measures:** {'; '.join(matched.get('prevention', []))}"
            ]
        else:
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
            "source": "AgriTech Knowledge Base (Offline)",
            "provider": "AgriTech AI Advisor",
            "quick_replies": quick_replies
        }

    if is_en:
        return {
            "status": "ok",
            "reply": f"Hello! I am AgriTech AI Advisor. The system is currently in offline fallback mode. Regarding your question '{message}', I recommend inspecting both upper and lower leaf surfaces for spots or mold, and you can upload a leaf photo to our 'Vision Scanner' for instant automated diagnosis.",
            "source": "AgriTech Fallback Engine",
            "provider": "AgriTech AI Advisor",
            "quick_replies": quick_replies
        }

    return {
        "status": "ok",
        "reply": f"Chào bạn! Tôi là AgriTech AI Advisor. Hiện tại hệ thống đang chạy ở chế độ ngoại tuyến. Về câu hỏi '{message}', tôi khuyến nghị bạn nên kiểm tra kỹ triệu chứng trên lá và có thể sử dụng chức năng 'Vision Scanner' để AI quét tự động mầm bệnh nhé!",
        "source": "AgriTech Fallback Engine",
        "provider": "AgriTech AI Advisor",
        "quick_replies": quick_replies
    }


def gemini_multimodal_diagnose(img_bytes: bytes, crop_hint: Optional[str] = None) -> Optional[Dict[str, Any]]:
    """
    Chẩn đoán thị giác đa phương thức (Multimodal Vision) qua Gemini API:
    - Nhận diện không giới hạn mọi loại cây trồng nông nghiệp (kể cả ngoài PlantDoc: Sầu riêng, Thanh long, Xoài, Tiêu...).
    - Định danh chính xác căn bệnh, mầm bệnh nấm/khuẩn, mức độ nguy hại và phác đồ điều trị 4 đúng tại Việt Nam.
    """
    if not GEMINI_API_KEY or "your-" in GEMINI_API_KEY:
        return None

    try:
        img_b64 = base64.b64encode(img_bytes).decode("utf-8")
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{GEMINI_MODEL}:generateContent?key={GEMINI_API_KEY}"

        hint_clause = f" Gợi ý loại cây trồng có thể là: '{crop_hint}'." if crop_hint and crop_hint not in ("Lúa", "Cây trồng") else ""

        prompt = (
            f"Bạn là chuyên gia giám định bệnh học thực vật và bảo vệ thực vật Việt Nam.{hint_clause} "
            "Hãy quan sát kỹ các đốm bệnh tổn thương trên mô lá hoặc vỏ quả trong hình ảnh đính kèm, "
            "sau đó trả về duy nhất chuỗi JSON chuẩn mực theo cấu trúc sau:\n"
            "{\n"
            '  "crop_name": "Tên loại cây trồng (tiếng Việt, ví dụ: Sầu riêng, Thanh long, Táo, Lúa, Cà chua...)",\n'
            '  "disease_name": "Tên bệnh hại chuẩn xác (tiếng Việt kèm tên tiếng Anh/khoa học nếu có)",\n'
            '  "pathogen": "Tác nhân gây bệnh (Tên nấm / vi khuẩn / virus / thiếu vi lượng cụ thể)",\n'
            '  "severity": "Nhẹ | Trung bình | Cao",\n'
            '  "estimated_lesion_percentage": 14.5,\n'
            '  "spread_speed": "Chậm | Trung bình | Nhanh",\n'
            '  "confidence": 92.5,\n'
            '  "symptoms": "Mô tả ngắn gọn về đặc điểm vết bệnh (màu sắc, hình dạng, quầng úa, hoại tử)",\n'
            '  "treatment": [\n'
            '    "Tên thuốc BVTV 1 (Hoạt chất) - Liều lượng pha cụ thể theo lít nước",\n'
            '    "Tên thuốc BVTV luân phiên 2 - Liều lượng pha cụ thể"\n'
            '  ],\n'
            '  "prevention": "Biện pháp canh tác, tỉa cành, thu dọn tàn dư và cách ly phòng ngừa"\n'
            "}\n"
            "Chỉ trả về nội dung JSON hợp lệ, không thêm lời dẫn giải Markdown."
        )

        payload = {
            "contents": [{
                "parts": [
                    {"inlineData": {"mimeType": "image/jpeg", "data": img_b64}},
                    {"text": prompt}
                ]
            }],
            "generationConfig": {
                "temperature": 0.2,
                "maxOutputTokens": 1500,
                "responseMimeType": "application/json"
            }
        }

        with httpx.Client(timeout=25.0) as client:
            res = client.post(url, json=payload)
            if res.status_code == 200:
                resp_json = res.json()
                candidates = resp_json.get("candidates", [])
                if candidates and "content" in candidates[0] and "parts" in candidates[0]["content"]:
                    raw_text = candidates[0]["content"]["parts"][0]["text"].strip()
                    diag_data = json.loads(raw_text)
                    diag_data["provider"] = "AgriTech Multimodal Vision (Gemini + OpenCV)"
                    return diag_data
            else:
                log.warning(f"Gemini Vision API status {res.status_code}: {res.text}")
    except Exception as e:
        log.warning(f"Gemini Multimodal Vision inference error: {e}")

    return None

    return None


