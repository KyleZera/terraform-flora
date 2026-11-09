# 🤖 AgriTech — Chatbot Knowledge Base & AI Advisor

Thư mục này chứa toàn bộ cơ sở tri thức (Knowledge Base) và cấu hình ý định (Intents) cho Cố vấn AI Nông nghiệp **AgriTech**.

Bản quyền thuộc về **TLA Group** © 2026.

---

## 📁 Cấu trúc thư mục

- [`chatbot_knowledge_base.json`](chatbot_knowledge_base.json):
  - **8 nhóm Intent phản hồi nhanh:** `greetings`, `bot_identity`, `disease_consultation`, `fertilizer_guidance`, `irrigation_advice`, `pesticide_safety`, `thanks`, `farewell`.
  - **26 lớp bệnh cây trồng chuẩn PlantDoc:** Táo, Cà phê, Ngô, Nho, Cam, Đào, Ớt, Khoai tây, Dâu tây, Cà chua, Lúa.
  - **Thư viện hoạt chất BVTV & phân bón an toàn.**
  - **Quy trình canh tác chuẩn & FAQ thường gặp.**

- [`diseases.json`](diseases.json):
  - Từ điển tiếng Việt chi tiết cho 26 lớp bệnh PlantDoc (triệu chứng, tác nhân gây bệnh, phác đồ điều trị, biện pháp phòng ngừa).

- [`CHATBOT_KNOWLEDGE_BASE.md`](CHATBOT_KNOWLEDGE_BASE.md):
  - Sổ tay kỹ thuật hướng dẫn chi tiết cách thức hoạt động của Intent Matching, thuật toán chấm điểm triệu chứng và kết nối mô hình Google Gemini API.
