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

_FALLBACK_STATUS_CODES = {400, 404, 429, 500, 502, 503, 504}
_FALLBACK_GEMINI_MODELS = ("gemini-3.5-flash-lite", "gemini-2.5-flash", "gemini-2.5-flash-lite")


def _candidate_gemini_models() -> List[str]:
    """Trả về danh sách model Gemini theo thứ tự ưu tiên: model cấu hình -> các model dự phòng."""
    ordered: List[str] = []
    for m in (GEMINI_MODEL, *_FALLBACK_GEMINI_MODELS):
        m_clean = (m or "").strip()
        if m_clean and m_clean not in ordered:
            ordered.append(m_clean)
    return ordered


def _gemini_generate_url(model_name: str) -> str:
    return f"https://generativelanguage.googleapis.com/v1beta/models/{model_name}:generateContent?key={GEMINI_API_KEY}"


async def _post_gemini_async(payload: Dict[str, Any]) -> Optional[Dict[str, Any]]:
    """Gọi Gemini API bất đồng bộ kèm chuyển model dự phòng nhanh khi gặp 404/503/429 hoặc timeout."""
    async with httpx.AsyncClient(timeout=20.0) as client:
        for model_name in _candidate_gemini_models():
            url = _gemini_generate_url(model_name)
            try:
                res = await client.post(url, json=payload)
                if res.status_code == 200:
                    if model_name != GEMINI_MODEL:
                        log.info(f"Gemini fallback model '{model_name}' succeeded for chat.")
                    return res.json()
                log.warning(f"Gemini chat API ({model_name}) status {res.status_code}: {res.text[:250]}")
                if res.status_code in _FALLBACK_STATUS_CODES:
                    continue
                return None
            except Exception as e:
                log.warning(f"Gemini chat API ({model_name}) error: {e}")
                continue
    return None


def _post_gemini_sync(payload: Dict[str, Any]) -> Optional[Dict[str, Any]]:
    """Gọi Gemini API đồng bộ (Stage 3 Vision) kèm chuyển model dự phòng nhanh khi gặp 503/429 hoặc timeout."""
    with httpx.Client(timeout=12.0) as client:
        for model_name in _candidate_gemini_models():
            url = _gemini_generate_url(model_name)
            try:
                res = client.post(url, json=payload)
                if res.status_code == 200:
                    if model_name != GEMINI_MODEL:
                        log.info(f"Gemini Vision fallback model '{model_name}' succeeded.")
                    return res.json()
                log.warning(f"Gemini Vision API ({model_name}) status {res.status_code}: {res.text[:250]}")
                if res.status_code in _FALLBACK_STATUS_CODES:
                    continue
                return None
            except Exception as e:
                log.warning(f"Gemini Vision API ({model_name}) error: {e}")
                continue
    return None


def find_matching_disease_in_kb(query: str) -> Optional[Dict[str, Any]]:
    query_lower = query.lower().replace("gỉ sắt", "rỉ sắt")
    diseases_dict = CHATBOT_KB.get("crops_and_diseases", {})
    best_match = None
    best_score = 0

    disease_keywords = [
        # Lúa (9 lớp)
        "đạo ôn", "cổ bông", "bạc lá", "cháy bìa lá", "đốm nâu hẹp", "đốm nâu",
        "sâu gai", "bọ gai", "cháy lá", "than lá", "đốm than", "vàng lá", "khỏe mạnh",
        "leaf blast", "neck blast", "bacterial leaf blight", "brown spot", "narrow brown",
        "hispa", "leaf scald", "leaf smut", "healthy",
        # Ngô (4 lớp)
        "rỉ sắt", "đốm lá xám", "cháy lá lớn",
        "common rust", "gray leaf spot", "northern leaf blight",
        # Cà chua (10 lớp)
        "mốc sương", "đốm vòng", "đốm vi khuẩn", "mốc lá", "septoria",
        "đốm đích", "nhện đỏ", "xoăn vàng", "khảm virus", "khảm lá",
        "late blight", "early blight", "bacterial spot", "leaf mold",
        "target spot", "spider mites", "yellow leaf curl", "mosaic virus",
        # Táo (4 lớp)
        "ghẻ lá táo", "ghẻ táo", "thối đen lá táo", "đốm mắt ếch", "rỉ sắt lá táo",
        "apple scab", "apple black rot", "frogeye", "cedar rust", "apple cedar rust",
        # Nho (4 lớp)
        "thối đen lá nho", "sởi đen", "esca", "sọc hổ", "cháy lá nho", "isariopsis",
        "grape black rot", "grape esca", "black measles", "grape leaf blight"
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

        # Điểm cộng nhỏ khi khớp đúng loại cây trồng (không đủ để tự kích hoạt >= 40 nếu không có từ khóa bệnh)
        if c_name and c_name in query_lower:
            score += 20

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


def find_matching_pesticides_in_kb(query: str, max_items: int = 4) -> List[Dict[str, Any]]:
    """Truy xuất trực tiếp các chế phẩm thuốc BVTV khớp từ khóa từ danh mục 60 thuốc chuẩn (Context Grounding)."""
    if not query:
        return []
    q_low = query.lower()
    q_compact = q_low.replace(" ", "").replace("-", "")
    table = CHATBOT_KB.get("pesticides_reference_table", [])
    scored: List[tuple[int, Dict[str, Any]]] = []

    for item in table:
        name = str(item.get("name") or "")
        name_low = name.lower()
        name_compact = name_low.replace(" ", "").replace("-", "")
        first_token = name_low.split()[0] if name_low else ""
        active_low = str(item.get("active_ingredient") or "").lower()

        score = 0
        if name_low and name_low in q_low:
            score += 100
        elif name_compact and len(name_compact) >= 5 and name_compact in q_compact:
            score += 90
        elif first_token and len(first_token) >= 5 and first_token in q_low:
            score += 65
        elif first_token == "coc" and ("coc 85" in q_low or "coc85" in q_compact):
            score += 90
        elif "nano đồng" in name_low and ("nano đồng" in q_low or "nano dong" in q_low):
            score += 95

        # Khớp theo tên hoạt chất chính (ví dụ: myclobutanil, fosetyl, mancozeb, tebuconazole, captan...)
        for act_kw in (
            "myclobutanil", "thiophanate", "pyraclostrobin", "metiram", "mancozeb",
            "copper hydroxide", "copper oxychloride", "cuprous oxide", "fosetyl",
            "captan", "tebuconazole", "trifloxystrobin", "tricyclazole", "azoxystrobin",
            "difenoconazole", "chlorothalonil", "oxolinic", "metalaxyl", "propiconazole",
        ):
            if act_kw in q_low and act_kw in active_low:
                score += 45

        if score > 0:
            scored.append((score, item))

    scored.sort(key=lambda x: x[0], reverse=True)
    return [item for _, item in scored[:max_items]]


def _needs_compatibility_context(query: str, matched_pesticides: List[Dict[str, Any]]) -> bool:
    q_low = (query or "").lower()
    mix_keywords = (
        "pha chung", "phối trộn", "trộn chung", "tương kỵ", "tương ky", "kết tủa",
        "luân phiên", "frac", "chống kháng", "mix", "compatible", "incompatib",
        "gốc đồng", "fosetyl", "aliette", "phos-f", "phos f", "champion", "coc 85", "kocide", "norshield"
    )
    if any(k in q_low for k in mix_keywords):
        return True
    for p in matched_pesticides:
        ai_low = str(p.get("active_ingredient") or "").lower()
        if any(k in ai_low for k in ("copper", "đồng", "fosetyl", "mancozeb", "myclobutanil")):
            return True
    return False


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
    - Grounding với 9 lớp bệnh lá lúa (Rice Leaf Disease) và danh mục hoạt chất bảo vệ thực vật.
    - Tự động nhận diện và phản hồi lưu loát theo ngôn ngữ của người dùng (VI hoặc EN).
    - Fallback mượt mà sang Intent Engine & Local KB khi mất mạng.
    """
    matched = find_matching_disease_in_kb(message)
    matched_intent = find_matching_intent(message)
    if not matched and not matched_intent:
        matched = find_matching_disease_in_kb(f"{context} {message}")
        if not matched and history:
            for turn in reversed(history):
                t_hist = turn.get("text") or turn.get("content") or ""
                if t_hist:
                    h_match = find_matching_disease_in_kb(t_hist)
                    if h_match:
                        matched = h_match
                        break

    matched_pesticides = find_matching_pesticides_in_kb(f"{message} {context}", max_items=4)
    if not matched_pesticides and history:
        for turn in reversed(history[-4:]):
            t_hist = turn.get("text") or turn.get("content") or ""
            if t_hist:
                hp = find_matching_pesticides_in_kb(t_hist, max_items=3)
                if hp:
                    matched_pesticides = hp
                    break
    needs_compat = _needs_compatibility_context(f"{message} {context}", matched_pesticides)

    is_en = (lang == "en") or any(
        w in message.lower().split() for w in ["hi", "hello", "what", "how", "why", "when", "where", "can", "is", "are", "tell", "explain", "pesticide", "disease", "treatment", "rice", "corn", "tomato", "apple", "grape", "blast", "blight", "scab", "fertilizer", "leaf"]
    )

    system_prompt = (
        "You are AgriTech AI Advisor — a friendly, smart, and natural conversational AI assistant specializing in Vietnamese agriculture and multi-crop plant protection (AgriTech OS).\n"
        "- Conversational Style (VERY IMPORTANT): Talk naturally, warmly, and fluidly like a real human expert chatting 1-on-1. DO NOT sound robotic, stiff, or repetitive.\n"
        "  * Match the user's tone and length: if the user greets you casually or asks a short question, reply briefly and naturally first, then ask a helpful follow-up if needed. Don't dump a giant rigid template for simple questions.\n"
        "  * If the user asks about general topics, weather, farming tips, or follows up on earlier messages, answer naturally and thoughtfully while remembering the full conversation history.\n"
        "  * Avoid starting every message with the same cliché greeting or repeating canned disclaimers.\n"
        "- Identity: Call yourself 'AgriTech AI Advisor' (or 'mình' / 'tôi' naturally in Vietnamese). Never mention underlying model names like Gemini, Google, or OpenAI.\n"
        "- Language: Automatically reply in the exact language the user writes in (natural Vietnamese or natural English).\n"
        f"- Active Context: {context}.\n"
        "- Core Domain Knowledge: 5 crops · 31 leaf pathology classes supported by AgriTech OS: Rice (9 classes), Corn (4 classes), Tomato (10 classes), Apple (4 classes: Scab, Black Rot, Cedar Rust, Healthy), and Grape (4 classes: Black Rot, Esca, Leaf Blight, Healthy), grounded on 60 registered BVTV pesticides with dosage, PHI, FRAC rotation, and tank-mix compatibility safety.\n"
        "- Accuracy Rule: When pesticide reference data or compatibility rules are provided below, ALWAYS strictly follow those exact dosages, PHI days, and tank-mix warnings — never invent contradictory dosages.\n"
        "- Formatting: Use clean Markdown (**bold** key terms, bullet points only when listing steps or products). Only mention 4 Rights / PHI safety naturally when actually recommending pesticides — not on casual chat."
    )

    if matched:
        system_prompt += (
            f"\n\n[AGRONOMIC REFERENCE DATA FOR DETECTED DISEASE]:\n"
            f"- Disease: {matched.get('disease_name')} on {matched.get('crop_name')}\n"
            f"- Pathogen: {matched.get('pathogen')} ({matched.get('pathogen_type')}) - Severity: {matched.get('severity')}\n"
            f"- Symptoms: {'; '.join(matched.get('symptoms', []))}\n"
            f"- Recommended Pesticides: {', '.join(matched.get('treatment', {}).get('chemical', []))}\n"
            f"- Dosage / Notes: {matched.get('treatment', {}).get('dosage', '')}\n"
            f"- Pre-Harvest Interval (PHI): {matched.get('treatment', {}).get('phi_days', '7-14 days')}\n"
            f"- Prevention & Cultural Practices: {', '.join(matched.get('prevention', []))}\n"
            "Naturally interpret and synthesize this knowledge into your response in the requested language."
        )

    if matched_pesticides:
        pest_lines = [
            f"- {p.get('name')} | Hoạt chất: {p.get('active_ingredient')} | Cây: {p.get('target_crops')} | Đặc trị: {p.get('target_diseases')} | Liều lượng: {p.get('dosage')} | Cách ly (PHI): {p.get('phi_days')}"
            for p in matched_pesticides
        ]
        system_prompt += "\n\n[GROUNDED PESTICIDE CATALOG DATA (60 BVTV)]:\n" + "\n".join(pest_lines)

    if needs_compat:
        compat_rules = CHATBOT_KB.get("compatibility_rules", [])
        if compat_rules:
            rule_lines = []
            for r in compat_rules:
                if "copper_products" in r:
                    rule_lines.append(
                        f"- {r['rule']}: Gốc Đồng ({', '.join(r['copper_products'])}) KHÔNG pha chung với Fosetyl-Al ({', '.join(r['fosetyl_products'])}). Lý do: {r['reason']}"
                    )
                elif "duplicate_groups" in r:
                    rule_lines.append(
                        f"- {r['rule']}: {'; '.join(r['duplicate_groups'])}. Lý do: {r['reason']}"
                    )
            system_prompt += "\n\n[CRITICAL TANK-MIX COMPATIBILITY & FRAC ROTATION RULES]:\n" + "\n".join(rule_lines)

    if mode == "checklist":
        system_prompt += "\n\nFormat the response as a concise [ ] Checklist."
    elif mode == "step_by_step":
        system_prompt += "\n\nFormat the response clearly into Step 1, Step 2, Step 3..."
    elif mode == "mistakes":
        system_prompt += "\n\nHighlight common farmer mistakes and actionable corrective measures."

    # Gợi ý câu hỏi nhanh động theo ngữ cảnh bệnh / cây trồng / thuốc BVTV
    crop_label_qr = str(matched.get("crop_name") or "").strip() if matched else ""
    if is_en:
        if needs_compat or crop_label_qr in ("Táo", "Nho"):
            quick_replies = [
                "Check Copper vs Fosetyl-Al tank-mix safety",
                "How to rotate FRAC fungicide groups?",
                "Dosage & Pre-Harvest Interval (PHI)"
            ]
        elif matched_pesticides:
            first_p = matched_pesticides[0].get("name", "this pesticide")
            quick_replies = [
                f"Tank-mix compatibility for {first_p}",
                f"Exact dilution for 16L sprayer ({first_p})",
                "Alternative biological & IPM options"
            ]
        else:
            quick_replies = [
                "Dosage and dilution guide",
                "Pre-Harvest Interval (PHI) safety",
                "Biological and IPM prevention"
            ]
    else:
        if needs_compat or crop_label_qr in ("Táo", "Nho"):
            quick_replies = [
                "Kiểm tra tương kỵ gốc Đồng & Fosetyl-Al",
                "Cách luân phiên nhóm hoạt chất FRAC",
                f"Liều pha thuốc an toàn cho {crop_label_qr or 'cây trồng'}"
            ]
        elif matched_pesticides:
            first_p = matched_pesticides[0].get("name", "thuốc này")
            quick_replies = [
                f"{first_p} có pha chung thuốc khác được không?",
                f"Cách pha {first_p} cho bình 16 lít",
                "Thời gian cách ly an toàn (PHI)"
            ]
        elif crop_label_qr:
            quick_replies = [
                f"Tư vấn liều pha thuốc cho {crop_label_qr}",
                "Thời gian cách ly an toàn (PHI)",
                "Biện pháp phòng ngừa sinh học (IPM)"
            ]
        else:
            quick_replies = [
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

    # 1. ƯU TIÊN GỌI AI API (kèm retry & fallback model khi gặp 503/429)
    if GEMINI_API_KEY and "your-" not in GEMINI_API_KEY:
        try:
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
            resp_json = await _post_gemini_async(body_req)
            if resp_json:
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
        except Exception as e:
            log.warning(f"AI API request failed: {e}")

    # 2. FALLBACK NGOẠI TUYẾN KHI MẤT KẾT NỐI MẠNG HOẶC API QUÁ TẢI
    msg_l_offline = message.lower()
    is_low_conf_query = any(w in msg_l_offline for w in [
        "độ tin cậy", "tin cậy", "không chắc", "chưa chắc", "chụp lại",
        "confidence", "uncertain", "not sure", "retake"
    ])
    if is_low_conf_query:
        if is_en:
            prelim_en = f" (current preliminary label: **{matched.get('disease_name')}**)" if matched else ""
            low_conf_lines = [
                f"⚠️ **When AI confidence is low (< 65%)**{prelim_en}, the model is uncertain — usually due to blurry focus, glare/low light, or cluttered background leaves.",
                "",
                "**Recommended next steps:**",
                "1. **Retake a sharper close-up:** Frame 1 representative diseased leaf cleanly in natural daylight and scan again.",
                "2. **Inspect the YOLO11 ROI Box:** Check whether the bounding box actually aligns with the crop leaf/lesions rather than background edges.",
                "3. **Do not spray immediately:** Describe the field symptoms here (spot color, underside mold/powder, upper vs. lower leaves) or consult an agronomist before applying pesticides."
            ]
        else:
            prelim_vi = f" (kết quả sơ bộ hiện tại: **{matched.get('disease_name')}**)" if matched else ""
            low_conf_lines = [
                f"⚠️ **Khi độ tin cậy AI đang thấp (< 65%)**{prelim_vi}, mô hình đang phân vân — thường do ảnh hơi mờ, chói/thiếu sáng, hoặc có nhiều lá nền chồng lấn.",
                "",
                "**Các bước tiếp theo bạn nên làm:**",
                "1. **Chụp lại ảnh cận cảnh rõ nét hơn:** Đưa 1 chiếc lá có vết bệnh rõ nhất vào giữa khung hình dưới ánh sáng tự nhiên rồi quét lại.",
                "2. **Đối chiếu khung khoanh vùng YOLO11 ROI:** Kiểm tra xem khung khoanh có nằm đúng trên lá cây trồng / vết bệnh thật hay đang lệch sang nền.",
                "3. **Chưa vội phun thuốc ngay:** Bạn có thể mô tả thêm triệu chứng thực tế tại đây (màu vết bệnh, mặt dưới lá có lớp mốc/phấn không, bệnh ở lá non hay lá già) hoặc tham vấn kỹ sư nông nghiệp."
            ]
        return {
            "status": "ok",
            "reply": "\n".join(low_conf_lines),
            "source": "AgriTech Clinical Guidance",
            "provider": "AgriTech AI Advisor",
            "quick_replies": quick_replies
        }

    if matched_intent and not find_matching_disease_in_kb(message):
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
        msg_l = message.lower()
        is_alt_treatment = any(w in msg_l for w in [
            "khác", "thay thế", "sinh học", "hữu cơ", "thảo mộc", "còn cách", "liệu pháp", "phương pháp khác", "thuốc nào khác", "ipm", "alternative", "biological", "organic", "không dùng thuốc"
        ])
        is_dosage = any(w in msg_l for w in [
            "liều lượng", "pha", "bao nhiêu", "cách pha", "bình", "ml", "dosage", "dilution", "how much"
        ])
        is_phi = any(w in msg_l for w in [
            "cách ly", "phi", "thu hoạch", "an toàn", "bao lâu", "harvest", "interval"
        ])
        is_symptoms = any(w in msg_l for w in [
            "triệu chứng", "nguyên nhân", "dấu hiệu", "do đâu", "tại sao", "symptom", "cause"
        ])

        crop_vn = matched.get("crop_name", "cây trồng")
        disease_vn = matched.get("disease_name", "bệnh hại")

        if is_alt_treatment:
            if is_en:
                reply_lines = [
                    f"🌾 **Integrated & Alternative IPM Protocols for {disease_vn} on {crop_vn}**:",
                    f"Besides the standard chemical fungicides, here are highly effective non-chemical, biological, and cultural alternatives:",
                    "",
                    "1. **Biological Control Agents (Vi sinh & Nấm đối kháng):**",
                    "• **Trichoderma spp. (Trichoderma viride/harzianum):** Spray or soil-drench at 2-3g/L to colonize rhizosphere and parasitize fungal mycelium.",
                    "• **Bacillus subtilis:** Beneficial bacteria producing natural lipopeptide antibiotics, preventing spore germination.",
                    "• **Herbal Extracts:** Fermented garlic, chili, and ginger solution (diluted 1:100) acts as an anti-spore barrier and insect repellent.",
                    "",
                    "2. **Nutritional & Agronomic Cultivation Adjustments:**",
                    "• **Zero Pure Nitrogen (Urea):** Stop all nitrogen fertilization immediately during active outbreak stages.",
                    "• **Foliar Silicon (SiO2) & Potassium:** Apply potassium silicate or soluble silica foliar fertilizer to harden and thicken leaf cuticle walls against fungal penetration.",
                    "• **Water & Humidity Management:** Drain field surface water for 3-5 days to reduce microclimate humidity.",
                    "",
                    "3. **Chemical Rotation (Alternative Modes of Action):**",
                    "• To prevent resistance, alternate with registered rice active ingredients across FRAC modes of action such as Isoprothiolane (Fuan 40 EC), Tricyclazole (Beam 75 WP), Kasugamycin (Kasumin 2 L / Fortamin 2 L), Oxolinic acid (Starner 20 WP), or Tribasic Copper Sulfate (Cuproxat 345 SC)."
                ]
            else:
                reply_lines = [
                    f"🌾 **Giải pháp thay thế, sinh học & quản lý dịch hại tổng hợp (IPM) cho {disease_vn} trên {crop_vn}**:",
                    f"Bên cạnh các dòng thuốc hóa học thông thường, bạn hoàn toàn có thể áp dụng các liệu pháp thay thế an toàn, sinh học và kỹ thuật canh tác sau:",
                    "",
                    "1. **Liệu pháp Vi sinh & Nấm đối kháng (Sinh học an toàn):**",
                    "• **Nấm đối kháng Trichoderma (T. viride / T. harzianum):** Hòa nước phun hoặc tưới gốc (liều 20-30g / bình 16L). Bào tử nấm Trichoderma sẽ cạnh tranh dinh dưỡng, ký sinh và tiêu diệt sợi nấm bệnh trong đất và rơm rạ.",
                    "• **Vi khuẩn có ích Bacillus subtilis:** Tiết kháng sinh sinh học tự nhiên ức chế bào tử nấm nảy mầm, rất an toàn cho môi trường và không để lại dư lượng.",
                    "• **Dịch chiết thảo mộc (Gừng - Tỏi - Ớt ngâm rượu):** Pha tỷ lệ 1:100 phun sương mặt lá, tạo lớp màng bảo vệ hạn chế nấm và xua đuổi côn trùng chích hút.",
                    "",
                    "2. **Kỹ thuật Canh tác & Cân chỉnh Dinh dưỡng Cây trồng:**",
                    "• **Cắt giảm 100% phân đạm đơn (Urê):** Khi cây đang nhiễm bệnh, bón thừa đạm sẽ làm mô lá mềm mọng nước, khiến nấm lây lan bùng phát gấp 3 lần.",
                    "• **Bổ sung Phân bón lá Silic (SiO₂) & Canxi - Kali:** Phun phân bón lá Silic giúp làm dày và hóa gỗ lớp biểu bì ngoài của lá lúa/lá cây, tạo 'tấm khiên' cơ học ngăn sợi nấm chọc thủng vách tế bào.",
                    "• **Điều tiết ẩm độ:** Rút cạn nước ruộng phơi nứt chân chim (3-5 ngày) để triệt tiêu vi khí hậu ẩm ướt thuận lợi cho nấm bệnh.",
                    "",
                    "3. **Luân phiên Nhóm Hoạt chất Hóa học khác (Chống kháng thuốc):**",
                    "• Nếu đã dùng nhóm Azole/Strobilurin (Vectra 200 EC, Tilt Super 300 EC, Amistar Top 325 SC), hãy luân phiên sang nhóm hoạt chất khác theo danh mục Cục BVTV như **Isoprothiolane** (Fuan 40 EC), **Kasugamycin** (Kasumin 2 L / Fortamin 2 L), **Oxolinic acid** (Starner 20 WP), hoặc **Đồng** (Cuproxat 345 SC) để chống kháng thuốc."
                ]
            return {
                "status": "ok",
                "reply": "\n".join(reply_lines),
                "source": "AgriTech IPM & Biological Knowledge Base",
                "provider": "AgriTech AI Advisor",
                "quick_replies": [
                    "Cách ủ và phun nấm Trichoderma",
                    "Phân bón lá Silic tăng sức đề kháng",
                    "Khung giờ vàng phun thuốc an toàn"
                ]
            }

        elif is_dosage:
            chemicals = matched.get('treatment', {}).get('chemical', [])
            chem_str = ', '.join(chemicals) if chemicals else 'Thuốc bảo vệ thực vật đặc trị'
            if is_en:
                reply_lines = [
                    f"🧪 **Dilution & Dosage Protocol for {disease_vn} on {crop_vn}**:",
                    f"• **Recommended Formulations:** {chem_str}",
                    f"• **Standard 16L Backpack Sprayer:** Mix 15 - 20ml (or 20 - 30g) per 16L of clean water.",
                    f"• **25L Motorized Sprayer:** Mix 25 - 30ml (or 40 - 50g) per 25L of water.",
                    f"• **Water Volume per Hectare:** 400 - 500 Liters/ha (approx. 25-30 tanks 16L/ha).",
                    f"• **4 Rights Principle:** Spray thoroughly wetting both upper and lower canopy leaves during early mornings or late afternoons."
                ]
            else:
                reply_lines = [
                    f"🧪 **Hướng dẫn liều lượng pha bình chuẩn cho {disease_vn} trên {crop_vn}**:",
                    f"• **Thuốc đặc trị khuyến nghị:** {chem_str}",
                    f"• **Bình đeo vai 16 Lít:** Đong 15 – 20ml (hoặc 20 – 30g dạng bột) cho 1 bình 16L nước sạch.",
                    f"• **Bình gạt máy 25 Lít:** Đong 25 – 30ml (hoặc 40 – 50g dạng bột) cho 1 bình 25L nước.",
                    f"• **Lượng nước thuốc toàn vườn:** 400 – 500 Lít/ha (tương đương 25 – 30 bình 16L/ha).",
                    f"• **Nguyên tắc 4 Đúng:** Phun ướt đều cả mặt trên và mặt dưới tán lá, chỉnh béc phun dạng sương mịn, phun lúc sáng sớm (6-9h) hoặc chiều mát (16-18h)."
                ]
            return {
                "status": "ok",
                "reply": "\n".join(reply_lines),
                "source": "AgriTech Dosing & Application Engine",
                "provider": "AgriTech AI Advisor",
                "quick_replies": [
                    "Thời gian cách ly an toàn (PHI)",
                    "Có liệu pháp sinh học khác không",
                    "Khung giờ vàng phun thuốc"
                ]
            }

        elif is_phi:
            phi_val = matched.get('treatment', {}).get('phi_days', '7 - 14 ngày')
            if is_en:
                reply_lines = [
                    f"⏱️ **Pre-Harvest Interval (PHI) & Safety Guide for {disease_vn}**:",
                    f"• **Required Safety Interval (PHI):** {phi_val} before harvest.",
                    "• **Health & Food Safety:** Do not harvest fruits or leaves during the PHI window to ensure zero chemical residue for consumers.",
                    "• **Re-entry Interval:** Wait at least 24 - 48 hours after spraying before entering the field without protective gear."
                ]
            else:
                reply_lines = [
                    f"⏱️ **Thời gian cách ly an toàn (PHI) cho {disease_vn} trên {crop_vn}**:",
                    f"• **Thời gian cách ly bắt buộc (PHI):** **{phi_val}** tính từ lần phun thuốc cuối cùng đến ngày thu hoạch nông sản.",
                    "• **Đảm bảo an toàn thực phẩm:** Tuyệt đối không thu hoạch hoặc cắt tỉa trong thời gian cách ly để đảm bảo hoạt chất thuốc phân hủy hoàn toàn, không để lại dư lượng độc hại cho người tiêu dùng.",
                    "• **Thời gian tái nhập vườn:** Sau khi phun ít nhất 24 – 48 giờ mới vào vườn làm cỏ hoặc chăm sóc (khi vào cần mang ủng và găng tay bảo hộ)."
                ]
            return {
                "status": "ok",
                "reply": "\n".join(reply_lines),
                "source": "AgriTech Safety & PHI Regulations",
                "provider": "AgriTech AI Advisor",
                "quick_replies": [
                    "Tư vấn liều lượng pha bình 16L",
                    "Liệu pháp sinh học phòng ngừa",
                    "Các bước vệ sinh đồng ruộng"
                ]
            }

        elif is_symptoms:
            syms = matched.get('symptoms', [])
            sym_str = '; '.join(syms) if syms else 'Đốm hoại tử, vàng úa tế bào lá'
            if is_en:
                reply_lines = [
                    f"🔍 **Pathology & Diagnostic Indicators for {disease_vn} on {crop_vn}**:",
                    f"• **Causative Pathogen:** {matched.get('pathogen')} ({matched.get('pathogen_type')})",
                    f"• **Severity Classification:** {matched.get('severity')}",
                    f"• **Characteristic Symptoms:** {sym_str}",
                    "• **Environmental Triggers:** High humidity (>80%) and warm fluctuating temperatures foster rapid mycelial colonization."
                ]
            else:
                reply_lines = [
                    f"🔍 **Bệnh học & Dấu hiệu nhận biết {disease_vn} trên {crop_vn}**:",
                    f"• **Tác nhân gây bệnh:** {matched.get('pathogen')} ({matched.get('pathogen_type')})",
                    f"• **Mức độ gây hại:** Cấp độ {matched.get('severity')}",
                    f"• **Triệu chứng điển hình:** {sym_str}",
                    "• **Điều kiện bùng phát:** Độ ẩm không khí cao (>80%), sương mù kéo dài hoặc mưa xen kẽ nắng nóng, ruộng bón thừa đạm (Urê)."
                ]
            return {
                "status": "ok",
                "reply": "\n".join(reply_lines),
                "source": "AgriTech Agronomy Pathology Guide",
                "provider": "AgriTech AI Advisor",
                "quick_replies": [
                    "Có liệu pháp khác không",
                    "Thuốc đặc trị và liều lượng",
                    "Thời gian cách ly an toàn (PHI)"
                ]
            }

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

    # Fallback tra cứu trực tiếp danh mục 60 thuốc BVTV & quy tắc tương kỵ khi ngoại tuyến
    if matched_pesticides or needs_compat:
        lines: List[str] = []
        if matched_pesticides:
            lines.append("🧪 **Thông tin tra cứu từ danh mục 60 thuốc BVTV (AgriTech OS):**")
            for p in matched_pesticides:
                lines.append(
                    f"• **{p.get('name')}** ({p.get('active_ingredient')}) — Cây: {p.get('target_crops')} | "
                    f"Liều pha: **{p.get('dosage')}** | Cách ly (PHI): **{p.get('phi_days')}**"
                )
        if needs_compat:
            lines.append("")
            lines.append("⚠️ **Lưu ý tương kỵ phối trộn & luân phiên hoạt chất (FRAC):**")
            lines.append(
                "• **KHÔNG pha chung gốc Đồng** (Champion 57.6 DP, Champion 77 WP, COC 85, Kocide 53.8 DF, Norshield 86.2 WG, Nano Đồng) "
                "với **Fosetyl-Aluminium** (Aliette 800 WG, Phos-F 80 WP) vì gây kết tủa và cháy lá."
            )
            lines.append(
                "• **Luân phiên khác nhóm FRAC:** Tránh phun nối tiếp thuốc trùng hoạt chất (Manozeb = Byphan = Dithane M-45 [Mancozeb]; "
                "Rally 40 WSP = Eagle 20 EW [Myclobutanil])."
            )
        return {
            "status": "ok",
            "reply": "\n".join(lines).strip(),
            "source": "AgriTech Pesticide Catalog Grounding (Offline)",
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


_CROP_CLASS_CATALOG: Dict[str, List[str]] = {
    "lúa": [
        "Rice__BacterialLeafBlight — Bệnh bạc lá lúa (Bacterial Leaf Blight)",
        "Rice__BrownSpot — Bệnh đốm nâu lúa (Brown Spot)",
        "Rice__Healthy — Lá lúa khỏe mạnh (Healthy Rice)",
        "Rice__Hispa — Sâu gai hại lúa (Rice Hispa)",
        "Rice__LeafBlast — Bệnh đạo ôn lá lúa (Leaf Blast)",
        "Rice__LeafScald — Bệnh cháy lá lúa (Leaf Scald)",
        "Rice__LeafSmut — Bệnh than lá lúa (Leaf Smut)",
        "Rice__NarrowBrownLeafSpot — Bệnh đốm nâu hẹp lúa (Narrow Brown Leaf Spot)",
        "Rice__NeckBlast — Bệnh đạo ôn cổ bông lúa (Neck Blast)",
    ],
    "ngô": [
        "Corn__CommonRust — Bệnh gỉ sắt ngô (Common Rust)",
        "Corn__GrayLeafSpot — Bệnh đốm lá xám ngô (Gray Leaf Spot)",
        "Corn__NorthernLeafBlight — Bệnh cháy lá lớn ngô (Northern Leaf Blight)",
        "Corn__Healthy — Lá ngô khỏe mạnh (Healthy Corn)",
    ],
    "cà chua": [
        "Tomato__BacterialSpot — Bệnh đốm vi khuẩn cà chua (Bacterial Spot)",
        "Tomato__EarlyBlight — Bệnh đốm vòng cà chua (Early Blight)",
        "Tomato__LateBlight — Bệnh mốc sương cà chua (Late Blight)",
        "Tomato__LeafMold — Bệnh mốc lá cà chua (Leaf Mold)",
        "Tomato__SeptoriaLeafSpot — Bệnh đốm lá Septoria cà chua",
        "Tomato__SpiderMites — Nhện đỏ hại cà chua (Spider Mites)",
        "Tomato__TargetSpot — Bệnh đốm đích cà chua (Target Spot)",
        "Tomato__YellowLeafCurl — Bệnh xoăn vàng lá cà chua (TYLCV)",
        "Tomato__MosaicVirus — Bệnh khảm virus cà chua (Mosaic Virus)",
        "Tomato__Healthy — Lá cà chua khỏe mạnh (Healthy Tomato)",
    ],
    "táo": [
        "Apple__Scab — Bệnh ghẻ lá táo (Apple Scab: đốm xanh ô-liu đến nâu đen bề mặt mịn như nhung)",
        "Apple__BlackRot — Bệnh thối đen / đốm mắt ếch lá táo (Apple Black Rot / Frogeye Leaf Spot: đốm tròn màu nâu đỏ / nâu sẫm có viền tím-nâu rõ rệt, hay cháy khô đầu/mép lá)",
        "Apple__CedarRust — Bệnh gỉ sắt lá táo (Apple Cedar Rust: đốm tròn vàng cam sáng nổi rõ, giữa có chấm đen)",
        "Apple__Healthy — Lá táo khỏe mạnh (Healthy Apple)",
    ],
    "nho": [
        "Grape__BlackRot — Bệnh thối đen lá nho (Grape Black Rot: đốm tròn nâu đỏ viền sẫm, có chấm đen li ti ổ bào tử)",
        "Grape__Esca — Bệnh sởi đen / Esca lá nho (Grape Esca: dải sọc hổ vàng xen nâu đỏ giữa các gân lá)",
        "Grape__LeafBlight — Bệnh cháy lá nho (Grape Leaf Blight — Isariopsis: đốm đa giác nâu sẫm/tím đen liên kết thành mảng cháy)",
        "Grape__Healthy — Lá nho khỏe mạnh (Healthy Grape)",
    ],
}


def gemini_multimodal_diagnose(
    img_bytes: bytes,
    crop_hint: Optional[str] = None,
    preliminary_disease: Optional[str] = None,
    preliminary_conf: Optional[float] = None,
    allowed_labels: Optional[List[str]] = None,
) -> Optional[Dict[str, Any]]:
    """
    Hội chẩn thị giác đa phương thức (Second-Opinion Cross-Check) qua Gemini Vision API:
    - Kích hoạt khi YOLOv11n ONNX có độ tin cậy thấp (< 65%) trên ảnh vườn thực địa phức tạp,
      hoặc khi bật ENABLE_GEMINI_VISION=true.
    - Đối chiếu độc lập hình thái vết bệnh (màu sắc, viền đốm, ổ bào tử, hoại tử) với danh mục
      lớp bệnh chuẩn của cây trồng tương ứng.
    """
    if not GEMINI_API_KEY or "your-" in GEMINI_API_KEY:
        return None

    try:
        img_b64 = base64.b64encode(img_bytes).decode("utf-8")

        crop_clean = (crop_hint or "Lúa").strip()
        crop_key = crop_clean.lower()
        if "táo" in crop_key or "apple" in crop_key:
            crop_key, crop_clean = "táo", "Táo"
        elif "nho" in crop_key or "grape" in crop_key:
            crop_key, crop_clean = "nho", "Nho"
        elif "cà chua" in crop_key or "tomato" in crop_key:
            crop_key, crop_clean = "cà chua", "Cà chua"
        elif "ngô" in crop_key or "bắp" in crop_key or "corn" in crop_key:
            crop_key, crop_clean = "ngô", "Ngô"
        else:
            crop_key, crop_clean = "lúa", "Lúa"

        catalog_lines = _CROP_CLASS_CATALOG.get(crop_key, _CROP_CLASS_CATALOG["lúa"])
        if allowed_labels:
            allowed_str = ", ".join(allowed_labels)
        else:
            allowed_str = ", ".join(line.split(" — ")[0] for line in catalog_lines)

        prelim_clause = ""
        if preliminary_disease:
            conf_txt = f" (độ tin cậy thấp: {preliminary_conf:.1f}%)" if preliminary_conf else ""
            prelim_clause = (
                f" Mô hình YOLOv11n giai đoạn 1 dự đoán sơ bộ là '{preliminary_disease}'{conf_txt}, "
                "nhưng ảnh có thể là ảnh thực địa phức tạp nên dự đoán sơ bộ CÓ THỂ NHẦM. "
                "Hãy quan sát ĐỘC LẬP hình thái vết bệnh thực tế trong ảnh, KHÔNG đồng ý mù quáng với YOLO nếu triệu chứng không khớp."
            )

        prompt = (
            f"Bạn là chuyên gia bệnh học thực vật đang hội chẩn hình ảnh lá cây **{crop_clean}**.{prelim_clause}\n"
            f"Danh sách các lớp bệnh chuẩn của cây {crop_clean} trong hệ thống:\n"
            + "\n".join(f"- {item}" for item in catalog_lines)
            + "\n\nHãy phân tích kỹ màu sắc vết bệnh, đường viền, bề mặt vết và kiểu cháy khô lá, sau đó chọn CHÍNH XÁC 1 mã `raw_label` phù hợp nhất trong danh sách: "
            f"[{allowed_str}].\n"
            "Trả về duy nhất 1 đối tượng JSON hợp lệ theo cấu trúc sau:\n"
            "{\n"
            f'  "raw_label": "Một trong các mã: {allowed_str}",\n'
            f'  "crop_name": "{crop_clean}",\n'
            '  "disease_name": "Tên bệnh tiếng Việt kèm tiếng Anh trong ngoặc",\n'
            '  "is_healthy": false,\n'
            '  "confidence": 86.5,\n'
            '  "estimated_lesion_percentage": 15.0,\n'
            '  "reasoning": "Giải thích ngắn gọn 1-2 câu lý do chọn nhãn này dựa trên màu sắc/hình thái vết bệnh quan sát được"\n'
            "}\n"
            "Chỉ trả về JSON thuần, không kèm Markdown."
        )

        payload = {
            "contents": [{
                "parts": [
                    {"inlineData": {"mimeType": "image/jpeg", "data": img_b64}},
                    {"text": prompt}
                ]
            }],
            "generationConfig": {
                "temperature": 0.15,
                "maxOutputTokens": 600,
                "responseMimeType": "application/json"
            }
        }

        resp_json = _post_gemini_sync(payload)
        if resp_json:
            candidates = resp_json.get("candidates", [])
            if candidates and "content" in candidates[0] and "parts" in candidates[0]["content"]:
                raw_text = candidates[0]["content"]["parts"][0]["text"].strip()
                if raw_text.startswith("```"):
                    raw_text = raw_text.strip("`").removeprefix("json").strip()
                diag_data = json.loads(raw_text)
                if isinstance(diag_data, list):
                    diag_data = diag_data[0] if (diag_data and isinstance(diag_data[0], dict)) else {}
                if isinstance(diag_data, dict) and diag_data:
                    diag_data["provider"] = "Two-Stage AI (YOLOv11n ONNX + Gemini Vision Second-Opinion)"
                    return diag_data
    except Exception as e:
        log.warning(f"Gemini Multimodal Vision inference error: {e}")

    return None
