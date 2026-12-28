# 🤖 Cơ Sở Tri Thức Cố Vấn AI Nông Nghiệp — AgriTech AI Advisor

Tài liệu đặc tả hệ tri thức bệnh học cây trồng (**Lúa · Ngô · Cà chua · Táo · Nho**) và quy trình tư vấn kỹ thuật cho phân hệ **AgriTech AI Advisor** (`chatbot_knowledge_base.json`, `diseases.json`, `gemini_service.py`).

---

## 1. Thông Tin Chung (System Info)
- **Tên phân hệ:** AgriTech AI Advisor
- **Cây trồng mục tiêu:** **Lúa** (*9 lớp*), **Ngô** (*4 lớp*), **Cà chua** (*10 lớp*), **Táo** (*4 lớp*), **Nho** (*4 lớp*) — tổng **31 lớp bệnh & trạng thái lá cây trồng (YOLOv11n ONNX Multi-Crop)**
- **Nguồn chuẩn thuốc BVTV:** Danh mục thuốc BVTV chuẩn Cục Bảo vệ Thực vật — **60 chế phẩm đặc trị** (Lúa, Ngô, Cà chua, Táo & Nho) kèm quy tắc tương kỵ phối trộn & luân phiên FRAC.
- **Nguyên tắc cốt lõi (4 Đúng + PHI):**
  1. **Đúng thuốc:** Chọn đúng nhóm nấm, vi khuẩn, virus hay sâu/nhện theo từng bệnh trên lá cây trồng.
  2. **Đúng lúc:** Phun khi vết bệnh mới chớm xuất hiện, vào sáng sớm hoặc chiều mát đứng gió.
  3. **Đúng liều lượng & nồng độ:** Tuân thủ đúng liều khuyến cáo bình 16L / 25L và định mức nước theo từng cây (**Lúa 450 L/ha · Ngô 500 L/ha · Cà chua 600 L/ha**).
  4. **Đúng cách & PHI:** Phun ướt đều 2 mặt lá và tuân thủ thời gian cách ly an toàn (PHI: 3–14 ngày tùy hoạt chất).

---

## 2. Cơ Chế Hoạt Động (Hybrid Online + Offline Fallback)
1. **Chế độ trực tuyến (Online — Gemini LLM + KB Grounding):**
   - Duy trì ngữ cảnh hội thoại đa lượt (`history` tối đa 10 lượt gần nhất) và ngữ cảnh ca bệnh vừa quét từ Vision Scanner.
   - Tự động nhận diện ngôn ngữ (`VI` / `EN`) và ground tri thức với **31 lớp bệnh lá cây trồng**, **60 thuốc BVTV** và **quy tắc tương kỵ gốc Đồng ↔ Fosetyl-Al / luân phiên FRAC**.
2. **Chế độ ngoại tuyến (Offline Knowledge Base & Intent Engine Fallback):**
   - Tự động đối chiếu ý định (`greetings`, `bot_identity`, `fertilizer_guide`, `irrigation_guide`, `pesticide_safety`, `organic_farming`, `thanks`, `farewell`), độ tin cậy thấp (`< 65%`), hoặc câu hỏi chuyên sâu về triệu chứng / liều pha / PHI / giải pháp sinh học IPM cho từng bệnh lá cây trồng.

---

## 3. Thư Viện 31 Lớp Trạng Thái & Bệnh Lá Cây Trồng (YOLOv11n ONNX Multi-Crop)

### 🌾 Lúa — `best.pt` (9 lớp)
| STT | Mã nhãn | Tên bệnh hại | Tác nhân | Thuốc khuyến nghị |
|---|---|---|---|---|
| 1 | `Rice__BacterialLeafBlight` | Bệnh bạc lá lúa (Cháy bìa lá) | Vi khuẩn *Xanthomonas oryzae* | **Starner 20 WP**, **Bion 50 WG**, **Sasumi 70 WP**, **Ditacin 8 L**, **Cuproxat 345 SC** |
| 2 | `Rice__BrownSpot` | Bệnh đốm nâu lúa | Nấm *Bipolaris oryzae* | **Vectra 200 EC**, **Fortamin 2 L**, **Carbenda 50 SC**, **Amistar Top 325 SC** |
| 3 | `Rice__Healthy` | Lá lúa khỏe mạnh | Không có mầm bệnh | Không cần phun thuốc; thăm đồng định kỳ 3–5 ngày/lần |
| 4 | `Rice__Hispa` | Sâu gai hại lúa | Bọ cánh cứng *Dicladispa armigera* | **Ofatox 400 WP**, **Sherzol 205 EC** |
| 5 | `Rice__LeafBlast` | Bệnh đạo ôn lá lúa | Nấm *Pyricularia oryzae* | **Beam 75 WP**, **Filia 525 SE**, **Fuan 40 EC**, **Kasai 21.2 WP**, **Kasumin 2 L** |
| 6 | `Rice__LeafScald` | Bệnh cháy lá lúa | Nấm *Microdochium oryzae* | **Antracol 70 WP**, **Bavistin 50 FL**, **Bemyl 50 WP**, **Nevo 330 EC** |
| 7 | `Rice__LeafSmut` | Bệnh than lá lúa | Nấm *Entyloma oryzae* | **Cuproxat 345 SC**, **Tilt Super 300 EC** |
| 8 | `Rice__NarrowBrownLeafSpot` | Bệnh đốm nâu hẹp lá lúa | Nấm *Cercospora janseana* | **Tilt Super 300 EC**, **Carbenda 50 SC**, **Anvil 5 SC** |
| 9 | `Rice__NeckBlast` | Bệnh đạo ôn cổ bông lúa | Nấm *Pyricularia oryzae* | **Beam 75 WP**, **Filia 525 SE**, **Kabim 30 WP**, **Fuan 40 EC** |

### 🌽 Ngô — `corn_best.pt` (4 lớp)
| STT | Mã nhãn | Tên bệnh hại | Tác nhân | Thuốc khuyến nghị |
|---|---|---|---|---|
| 10 | `Corn__CommonRust` | Bệnh gỉ sắt ngô | Nấm *Puccinia sorghi* | **Nativo 750 WG**, **Tilt Super 300 EC**, **Amistar Top 325 SC** |
| 11 | `Corn__GrayLeafSpot` | Bệnh đốm lá xám ngô | Nấm *Cercospora zeae-maydis* | **Amistar Top 325 SC**, **Nativo 750 WG**, **Tilt Super 300 EC** |
| 12 | `Corn__Healthy` | Lá ngô khỏe mạnh | Không có mầm bệnh | Không cần phun thuốc; thăm ruộng định kỳ |
| 13 | `Corn__NorthernLeafBlight` | Bệnh cháy lá lớn ngô | Nấm *Exserohilum turcicum* | **Ridomil Gold 68 WG**, **Nativo 750 WG**, **Amistar Top 325 SC** |

### 🍅 Cà chua — `tomato_best.pt` (10 lớp)
| STT | Mã nhãn | Tên bệnh hại | Tác nhân | Thuốc khuyến nghị |
|---|---|---|---|---|
| 14 | `Tomato__BacterialSpot` | Bệnh đốm vi khuẩn cà chua | Vi khuẩn *Xanthomonas campestris* | **Anti XO 200 WP**, **Norshield 86.2 WG**, **Agrilife 100 SL** |
| 15 | `Tomato__EarlyBlight` | Bệnh đốm vòng cà chua | Nấm *Alternaria solani* | **Score 250 EC**, **Envio 250 SC**, **Thalonil 75 WP** |
| 16 | `Tomato__Healthy` | Lá cà chua khỏe mạnh | Không có mầm bệnh | Không cần phun thuốc; tưới gốc & tỉa lá già |
| 17 | `Tomato__LateBlight` | Bệnh mốc sương cà chua | Nấm *Phytophthora infestans* | **Phytocide 50 WP**, **Envio 250 SC**, **Thalonil 75 WP** |
| 18 | `Tomato__LeafMold` | Bệnh mốc lá cà chua | Nấm *Passalora fulva* | **Ortiva 600 SC**, **Score 250 EC**, **Thalonil 75 WP** |
| 19 | `Tomato__MosaicVirus` | Bệnh khảm virus cà chua | Virus *ToMV / TMV* | Không có thuốc đặc trị virus — cô lập & diệt môi giới |
| 20 | `Tomato__SeptoriaLeafSpot` | Bệnh đốm lá Septoria cà chua | Nấm *Septoria lycopersici* | **Thalonil 75 WP**, **Envio 250 SC**, **Score 250 EC** |
| 21 | `Tomato__SpiderMites` | Nhện đỏ hại cà chua | Nhện đỏ *Tetranychus urticae* | **Betakill 150 SC**, **Sherzol 205 EC** |
| 22 | `Tomato__TargetSpot` | Bệnh đốm mắt cua cà chua | Nấm *Corynespora cassiicola* | **Envio 250 SC**, **Azosaic 16ml**, **Score 250 EC** |
| 23 | `Tomato__YellowLeafCurlVirus` | Bệnh xoăn vàng lá virus cà chua | Virus *TYLCV* (bọ phấn trắng) | Diệt bọ phấn trắng (**Sherzol 205 EC**, **Ofatox 400 WP**) + bẫy dính vàng |

### 🍎 Táo — `apple_best.onnx` (4 lớp)
| STT | Mã nhãn | Tên bệnh hại | Tác nhân | Thuốc khuyến nghị |
|---|---|---|---|---|
| 24 | `Apple__Scab` | Bệnh ghẻ lá táo (Apple Scab) | Nấm *Venturia inaequalis* | **Rally 40 WSP**, **Cabrio Top 600 WG**, **Manozeb 80 WP**, **Champion 57.6 DP** |
| 25 | `Apple__BlackRot` | Bệnh thối đen / đốm mắt ếch lá táo | Nấm *Botryosphaeria obtusa* | **Topsin M 70 WP**, **Cabrio Top 600 WG**, **Champion 57.6 DP**, **Imunox** |
| 26 | `Apple__CedarRust` | Bệnh gỉ sắt lá táo (Cedar Rust) | Nấm *Gymnosporangium* | **Eagle 20 EW**, **Rally 40 WSP**, **Cabrio Top 600 WG**, **Manozeb 80 WP** |
| 27 | `Apple__Healthy` | Lá táo khỏe mạnh | Không có mầm bệnh | Không cần phun thuốc; tỉa tán thông thoáng |

### 🍇 Nho — `grape_best.onnx` (4 lớp)
| STT | Mã nhãn | Tên bệnh hại | Tác nhân | Thuốc khuyến nghị |
|---|---|---|---|---|
| 28 | `Grape__BlackRot` | Bệnh thối đen lá nho | Nấm *Guignardia bidwellii* | **Nativo 750 WG**, **Folicur 250 EW**, **Merpan 80 WDG**, **Dithane M-45 80 WP** |
| 29 | `Grape__Esca` | Bệnh sởi đen / Esca lá nho | Phức hợp nấm gỗ *Phaeomoniella* | **COC 85**, **Champion 77 WP**, **Norshield 86.2 WG**, **Aliette 800 WG** *(đợt riêng, không pha gốc Đồng)* |
| 30 | `Grape__LeafBlight` | Bệnh cháy lá nho (Isariopsis) | Nấm *Pseudocercospora vitis* | **Dithane M-45 80 WP**, **Kocide 53.8 DF**, **Byphan 800 WP**, **Nano Đồng** |
| 31 | `Grape__Healthy` | Lá nho khỏe mạnh | Không có mầm bệnh | Không cần phun thuốc; tưới gốc & vệ sinh giàn nho |

---

## 4. Bảng Tra Cứu Nhóm Hoạt Chất Chính (Cục BVTV)

| Nhóm đối tượng | Thuốc thương phẩm | Hoạt chất | Thời gian cách ly (PHI) |
|---|---|---|---|
| **Trừ nấm Đạo ôn (Lúa)** | Beam 75 WP | Tricyclazole (min 95%) | 14 ngày |
| **Trừ nấm Đạo ôn kép (Lúa)** | Filia 525 SE | Tricyclazole + Propiconazole | 14 ngày |
| **Trừ vi khuẩn Bạc lá (Lúa)** | Starner 20 WP | Oxolinic acid (min 93%) | 7 ngày |
| **Sinh học Bạc lá (Lúa)** | Ditacin 8 L | Ningnanmycin | 7 ngày |
| **Trừ nấm Gỉ sắt / Đốm xám (Ngô)** | Nativo 750 WG | Tebuconazole + Trifloxystrobin | 14 ngày |
| **Trừ nấm Cháy lá lớn (Ngô)** | Ridomil Gold 68 WG | Metalaxyl-M + Mancozeb | 14 ngày |
| **Trừ nấm Phổ rộng (Lúa / Ngô)** | Amistar Top 325 SC | Azoxystrobin + Difenoconazole | 10 ngày |
| **Trừ nấm Mốc sương (Cà chua)** | Phytocide 50 WP | Dimethomorph 500g/kg | 7 ngày |
| **Trừ nấm Đốm vòng / Septoria (Cà chua)** | Score 250 EC / Thalonil 75 WP | Difenoconazole / Chlorothalonil | 7 ngày |
| **Trừ vi khuẩn Đốm cà chua** | Anti XO 200 WP / Norshield 86.2 WG | Oxolinic acid / Cuprous Oxide | 7 ngày |
| **Sinh học vi khuẩn (Cà chua)** | Agrilife 100 SL | Kasugamycin / Sinh học 100g/L | 3 ngày |
| **Trừ sâu / côn trùng môi giới** | Betakill 150 SC / Sherzol 205 EC | Indoxacarb / Phosalone + Cypermethrin | 14 ngày |
