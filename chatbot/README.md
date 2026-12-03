# 🤖 AgriTech — Hệ Tri Thức Cố Vấn AI Cây Lúa

Thư mục lưu trữ cơ sở tri thức bệnh học cây lúa và phác đồ thuốc BVTV theo danh mục VAAS cho phân hệ Chatbot (`ml-service/app/services/gemini_service.py`) và Frontend (`client/src/diseases.json`).

## Cấu trúc các tệp trong thư mục

- **`chatbot_knowledge_base.json`**
  - Ý định hội thoại (`intents`: chào hỏi, giới thiệu, phân bón, tưới tiêu, an toàn 4 Đúng, nông nghiệp hữu cơ, cảm ơn, tạm biệt).
  - Tri thức bệnh học chi tiết cho **9 lớp bệnh & trạng thái lá lúa** (`Rice__BacterialLeafBlight`, `Rice__BrownSpot`, `Rice__Healthy`, `Rice__Hispa`, `Rice__LeafBlast`, `Rice__LeafScald`, `Rice__LeafSmut`, `Rice__NarrowBrownLeafSpot`, `Rice__NeckBlast`).
  - Bảng tra cứu **28 thuốc hại lúa từ danh mục VAAS** (`pesticides_reference_table`) và các câu hỏi thường gặp (`faq`).
- **`diseases.json`**
  - Từ điển chuẩn 9 lớp bệnh lá lúa dùng chung cho Backend (`GET /api/diseases`, `yolo_service.py`) và Frontend (`RecommendPage.jsx`, `OverviewPage.jsx`).
- **`CHATBOT_KNOWLEDGE_BASE.md`**
  - Tài liệu đặc tả kiến trúc tri thức và phác đồ xử lý 9 bệnh lá lúa theo VAAS.
