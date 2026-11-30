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
    if not matched and history:
        for turn in reversed(history):
            t_hist = turn.get("text") or turn.get("content") or ""
            if t_hist:
                h_match = find_matching_disease_in_kb(t_hist)
                if h_match:
                    matched = h_match
                    break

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
            async with httpx.AsyncClient(timeout=60.0) as client:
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
                    "• To prevent resistance, alternate with different FRAC groups such as Copper Hydroxide (Champion 77WP), Kasugamycin (Kasumin 2SL), or Isoprothiolane (Fujione 40EC)."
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
                    "• Nếu đã dùng nhóm Azole (Difenoconazole, Tebuconazole), hãy đổi sang nhóm khác như **Kasugamycin** (Kasumin 2SL - gốc kháng sinh sinh học), **Isoprothiolane** (Fujione 40EC), hoặc **Gốc đồng hữu cơ** để cắt đứt tình trạng lờn thuốc."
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
            "quick_replies": [
                "Có liệu pháp khác không",
                "Tư vấn liều lượng pha thuốc",
                "Thời gian cách ly an toàn (PHI)"
            ]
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


def gemini_multimodal_diagnose(
    img_bytes: bytes,
    crop_hint: Optional[str] = None,
    preliminary_disease: Optional[str] = None,
    preliminary_conf: Optional[float] = None,
) -> Optional[Dict[str, Any]]:
    """
    Chẩn đoán & Thẩm định thị giác đa phương thức (Multimodal Vision) qua Gemini API (Stage 3):
    - Nhận hình ảnh thực tế cùng kết quả dự đoán sơ bộ từ YOLOv11 + ViT-Base/16.
    - Thẩm định và xác nhận lại chính xác loại cây trồng, tên bệnh (hoặc lá khỏe mạnh),
      độ tin cậy, tỷ lệ tổn thương và phác đồ điều trị 4 đúng tại Việt Nam.
    """
    if not GEMINI_API_KEY or "your-" in GEMINI_API_KEY:
        return None

    try:
        img_b64 = base64.b64encode(img_bytes).decode("utf-8")
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{GEMINI_MODEL}:generateContent?key={GEMINI_API_KEY}"

        prelim_clauses = []
        if crop_hint and crop_hint not in ("auto", "Auto", "Cây trồng"):
            prelim_clauses.append(f"loài cây gợi ý: '{crop_hint}'")
        if preliminary_disease:
            conf_txt = f" (độ tự tin sơ bộ {preliminary_conf:.1f}%)" if preliminary_conf else ""
            prelim_clauses.append(f"mô hình YOLOv11 + ViT đang dự đoán sơ bộ là: '{preliminary_disease}'{conf_txt}")
        hint_clause = (
            f" Thông tin tham khảo từ mô hình thị giác giai đoạn 1-2 ({', '.join(prelim_clauses)})."
            if prelim_clauses else ""
        )

        prompt = (
            f"Bạn là chuyên gia giám định bệnh học thực vật và bảo vệ thực vật Việt Nam.{hint_clause} "
            "Hãy trực tiếp quan sát thật kỹ hình ảnh lá cây / quả đính kèm để thẩm định và chẩn đoán lại chính xác "
            "(nếu dự đoán sơ bộ của YOLOv11 + ViT đã đúng với hình ảnh thì xác nhận và làm rõ; nếu dự đoán sơ bộ bị lệch so với hình ảnh thực tế thì hãy sửa lại cho đúng loại cây và đúng bệnh trong ảnh). "
            "Trả về duy nhất chuỗi JSON chuẩn mực theo cấu trúc sau:\n"
            "{\n"
            '  "crop_name": "Tên loại cây trồng chính xác bằng tiếng Việt (ví dụ: Cà chua, Táo, Nho, Khoai tây, Ngô, Ớt chuông, Lúa, Sầu riêng, Cà phê...)",\n'
            '  "disease_name": "Tên bệnh hại chuẩn xác bằng tiếng Việt kèm tên tiếng Anh trong ngoặc (hoặc ghi \'<Tên cây> khỏe mạnh (Healthy)\' nếu lá hoàn toàn khỏe mạnh)",\n'
            '  "is_healthy": false,\n'
            '  "pathogen": "Tác nhân gây bệnh cụ thể (Tên khoa học của nấm / vi khuẩn / virus / côn trùng, hoặc \'Không có mầm bệnh\' nếu lá khỏe)",\n'
            '  "severity": "An toàn | Nhẹ | Trung bình | Cao | Nghiêm trọng",\n'
            '  "estimated_lesion_percentage": 14.5,\n'
            '  "spread_speed": "Không | Chậm | Trung bình | Nhanh | Rất nhanh",\n'
            '  "confidence": 94.5,\n'
            '  "symptoms": "Mô tả chi tiết đặc điểm vết bệnh quan sát thấy trên hình ảnh (màu sắc, hình dạng, viền, quầng vàng, hoại tử)",\n'
            '  "treatment": [\n'
            '    "Tên thuốc BVTV đặc trị 1 (Hoạt chất) - Liều lượng pha cụ thể theo lít nước / bình 16L",\n'
            '    "Tên thuốc BVTV luân phiên 2 (Hoạt chất) - Liều lượng pha cụ thể"\n'
            '  ],\n'
            '  "prevention": "Biện pháp canh tác, tỉa cành, vệ sinh đồng ruộng và cách ly phòng ngừa"\n'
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

        with httpx.Client(timeout=60.0) as client:
            res = client.post(url, json=payload)
            if res.status_code == 200:
                resp_json = res.json()
                candidates = resp_json.get("candidates", [])
                if candidates and "content" in candidates[0] and "parts" in candidates[0]["content"]:
                    raw_text = candidates[0]["content"]["parts"][0]["text"].strip()
                    diag_data = json.loads(raw_text)
                    if isinstance(diag_data, list):
                        diag_data = diag_data[0] if (diag_data and isinstance(diag_data[0], dict)) else {}
                    if isinstance(diag_data, dict) and diag_data:
                        diag_data["provider"] = "Three-Stage AI (YOLOv11 + ViT-Base/16 + Gemini Multimodal Vision)"
                        return diag_data
            else:
                log.warning(f"Gemini Vision API status {res.status_code}: {res.text}")
    except Exception as e:
        log.warning(f"Gemini Multimodal Vision inference error: {e}")

    return None
