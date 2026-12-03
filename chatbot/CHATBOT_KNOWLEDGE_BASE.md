# 🤖 Cơ Sở Tri Thức Cố Vấn AI Nông Nghiệp — AgriTech AI Advisor

Tài liệu đặc tả hệ tri thức bệnh học cây lúa và quy trình tư vấn kỹ thuật cho phân hệ **AgriTech AI Advisor** (`chatbot_knowledge_base.json`, `diseases.json`, `gemini_service.py`).

---

## 1. Thông Tin Chung (System Info)
- **Tên phân hệ:** AgriTech AI Advisor
- **Cây trồng mục tiêu:** Cây Lúa (*Oryza sativa*) — **9 lớp bệnh & trạng thái lá lúa (YOLOv11n)**
- **Nguồn chuẩn thuốc BVTV:** Danh mục thuốc BVTV hại lúa của Viện Khoa học Nông nghiệp Việt Nam (VAAS) — 28 chế phẩm đặc trị.
- **Nguyên tắc cốt lõi (4 Đúng + PHI):**
  1. **Đúng thuốc:** Chọn đúng nhóm nấm, vi khuẩn hay côn trùng theo từng bệnh trên lá lúa.
  2. **Đúng lúc:** Phun khi vết bệnh mới chớm xuất hiện, vào sáng sớm hoặc chiều mát đứng gió.
  3. **Đúng liều lượng & nồng độ:** Tuân thủ đúng liều khuyến cáo bình 16L / 25L và thể tích 400–500L/ha.
  4. **Đúng cách & PHI:** Phun ướt đều 2 mặt lá và tuân thủ thời gian cách ly an toàn (PHI: 7–14 ngày).

---

## 2. Cơ Chế Hoạt Động (Hybrid Online + Offline Fallback)
1. **Chế độ trực tuyến (Online — Gemini LLM + KB Grounding):**
   - Duy trì ngữ cảnh hội thoại đa lượt (`history` tối đa 10 lượt gần nhất) và ngữ cảnh ca bệnh vừa quét từ Vision Scanner.
   - Tự động nhận diện ngôn ngữ (`VI` / `EN`) và ground tri thức với 9 lớp bệnh lá lúa + danh mục thuốc VAAS.
2. **Chế độ ngoại tuyến (Offline Knowledge Base & Intent Engine Fallback):**
   - Tự động đối chiếu ý định (`greetings`, `bot_identity`, `fertilizer_guide`, `irrigation_guide`, `pesticide_safety`, `organic_farming`, `thanks`, `farewell`), độ tin cậy thấp (`< 65%`), hoặc câu hỏi chuyên sâu về triệu chứng / liều pha / PHI / giải pháp sinh học IPM cho từng bệnh lá lúa.

---

## 3. Thư Viện 9 Lớp Trạng Thái & Bệnh Lá Lúa (YOLOv11n)

| STT | Mã nhãn (`best.pt`) | Tên bệnh hại | Tác nhân | Thuốc VAAS khuyến nghị |
|---|---|---|---|---|
| 1 | `Rice__BacterialLeafBlight` | Bệnh bạc lá lúa (Cháy bìa lá) | Vi khuẩn *Xanthomonas oryzae pv. oryzae* | **Starner 20 WP**, **Bion 50 WG**, **Sasumi 70 WP**, **Ditacin 8 L**, **Cuproxat 345 SC** |
| 2 | `Rice__BrownSpot` | Bệnh đốm nâu lúa | Nấm *Bipolaris oryzae* | **Vectra 200 EC**, **Fortamin 2 L**, **Carbenda 50 SC**, **Amistar Top 325 SC** |
| 3 | `Rice__Healthy` | Lá lúa khỏe mạnh | Không có mầm bệnh | Không cần phun thuốc; thăm đồng định kỳ 3–5 ngày/lần |
| 4 | `Rice__Hispa` | Sâu gai hại lúa | Bọ cánh cứng *Dicladispa armigera* | **Ofatox 400 WP**, **Sherzol 205 EC** |
| 5 | `Rice__LeafBlast` | Bệnh đạo ôn lá lúa | Nấm *Pyricularia oryzae* | **Beam 75 WP**, **Filia 525 SE**, **Fuan 40 EC**, **Kasai 21.2 WP**, **Kasumin 2 L** |
| 6 | `Rice__LeafScald` | Bệnh cháy lá lúa | Nấm *Microdochium oryzae* | **Antracol 70 WP**, **Bavistin 50 FL**, **Bemyl 50 WP**, **Nevo 330 EC** |
| 7 | `Rice__LeafSmut` | Bệnh than lá lúa | Nấm *Entyloma oryzae* | **Cuproxat 345 SC**, **Tilt Super 300 EC** |
| 8 | `Rice__NarrowBrownLeafSpot` | Bệnh đốm nâu hẹp lá lúa | Nấm *Cercospora janseana* | **Tilt Super 300 EC**, **Carbenda 50 SC**, **Anvil 5 SC** |
| 9 | `Rice__NeckBlast` | Bệnh đạo ôn cổ bông lúa | Nấm *Pyricularia oryzae* | **Beam 75 WP**, **Filia 525 SE**, **Kabim 30 WP**, **Fuan 40 EC** |

---

## 4. Bảng Tra Cứu Nhóm Hoạt Chất Chính Theo VAAS

| Nhóm đối tượng | Thuốc thương phẩm | Hoạt chất | Thời gian cách ly (PHI) |
|---|---|---|---|
| **Trừ nấm Đạo ôn** | Beam 75 WP | Tricyclazole (min 95%) | 14 ngày |
| **Trừ nấm Đạo ôn (kép)** | Filia 525 SE | Tricyclazole + Propiconazole | 14 ngày |
| **Trừ nấm Đạo ôn** | Fuan 40 EC | Isoprothiolane (min 96%) | 14 ngày |
| **Trừ vi khuẩn Bạc lá** | Starner 20 WP | Oxolinic acid (min 93%) | 7 ngày |
| **Kích kháng Bạc lá** | Bion 50 WG | Acibenzolar-S-methyl (min 96%) | 7 ngày |
| **Sinh học Bạc lá** | Ditacin 8 L | Ningnanmycin | 7 ngày |
| **Trừ nấm Đốm nâu / Lá** | Vectra 200 EC | Bromuconazole (min 96%) | 14 ngày |
| **Trừ nấm Phổ rộng** | Tilt Super 300 EC | Propiconazole + Difenoconazole | 14 ngày |
| **Trừ nấm Phổ rộng** | Amistar Top 325 SC | Azoxystrobin + Difenoconazole | 10 ngày |
| **Trừ Sâu gai hại lúa** | Ofatox 400 WP | Fenitrothion + Trichlorfon | 14 ngày |
| **Trừ Sâu gai hại lúa** | Sherzol 205 EC | Phosalone + Cypermethrin | 14 ngày |
