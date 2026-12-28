# 🤖 AgriTech — Hệ Tri Thức Cố Vấn AI Đa Cây Trồng (Lúa · Ngô · Cà chua · Táo · Nho)

Thư mục lưu trữ cơ sở tri thức bệnh học cây trồng và phác đồ thuốc BVTV theo danh mục Cục BVTV cho phân hệ Chatbot (`ml-service/app/services/gemini_service.py`) và Frontend (`client/src/diseases.json`).

## Cấu trúc các tệp trong thư mục

- **`chatbot_knowledge_base.json`**
  - Ý định hội thoại (`intents`: chào hỏi, giới thiệu, phân bón, tưới tiêu, an toàn 4 Đúng, nông nghiệp hữu cơ, cảm ơn, tạm biệt).
  - Tri thức bệnh học chi tiết cho **31 lớp bệnh & trạng thái lá cây trồng** (`9 lớp Lúa`, `4 lớp Ngô`, `10 lớp Cà chua`, `4 lớp Táo`, `4 lớp Nho`).
  - Bảng tra cứu **60 thuốc BVTV** theo danh mục Cục BVTV (`pesticides_reference_table`), **quy tắc tương kỵ phối trộn & luân phiên FRAC** (`compatibility_rules`) và các câu hỏi thường gặp (`faq`).
- **`diseases.json`**
  - Từ điển chuẩn **31 lớp bệnh lá cây trồng** dùng chung cho Backend (`GET /api/diseases`, `yolo_service.py`) và Frontend (`RecommendPage.jsx`, `OverviewPage.jsx`).
- **`CHATBOT_KNOWLEDGE_BASE.md`**
  - Tài liệu đặc tả kiến trúc tri thức và phác đồ xử lý 31 lớp bệnh lá cây trồng (Lúa, Ngô, Cà chua, Táo, Nho).
