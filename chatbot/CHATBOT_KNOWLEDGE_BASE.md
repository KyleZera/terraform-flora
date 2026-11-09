# 🌿 AgroPro AI — Cẩm Nang Tri Thức Cố Vấn Nông Nghiệp Thông Minh (Chatbot Knowledge Base)
> **Nền tảng:** AgriTech  
> **Bản quyền:** Thuộc về TLA Group  
> **Phiên bản:** 2.5.0  
> **Ngôn ngữ:** Tiếng Việt (vi-VN)  
> **Đối tượng phục vụ:** Bà con nông dân, kỹ sư nông nghiệp, cán bộ khuyến nông  

---

## 📌 MỤC LỤC
1. [Hồ Sơ & Quy Tắc Cốt Lõi Của Chatbot AgroPro](#1-hồ-sơ--quy-tắc-cốt-lõi-của-chatbot-agropro)
2. [Cơ Chế Phân Loại Ý Định (Pattern-Based Intent Architecture)](#2-cơ-chế-phân-loại-ý-định-pattern-based-intent-architecture)
3. [Nguyên Tắc 4 Đúng & Quản Lý Dịch Hại Tổng Hợp (IPM)](#3-nguyên-tắc-4-đúng--quản-lý-dịch-hại-tổng-hợp-ipm)
4. [Thư Viện 26 Loại Bệnh Hại Cây Trồng Chuẩn PlantDoc](#4-thư-viện-26-loại-bệnh-hại-cây-trồng-chuẩn-plantdoc)
   - [Nhóm Cây Ăn Quả (Táo, Nho, Cam Quýt, Đào, Dâu Tây)](#nhóm-cây-ăn-quả)
   - [Nhóm Cây Lương Thực & Công Nghiệp (Lúa, Ngô, Cà Phê)](#nhóm-cây-lương-thực--công-nghiệp)
   - [Nhóm Cây Rau Màu & Củ (Cà Chua, Khoai Tây, Ớt)](#nhóm-cây-rau-màu--củ)
5. [Bảng Tra Cứu Hoạt Chất & Thuốc BVTV Khuyến Cáo](#5-bảng-tra-cứu-hoạt-chất--thuốc-bvtv-khuyến-cáo)
6. [Quy Trình 4 Giai Đoạn Theo Dõi & Điều Trị (Day 1 - Day 14)](#6-quy-trình-4-giai-đoạn-theo-dõi--điều-trị-day-1---day-14)
7. [Các Chế Độ Phản Hồi Thông Minh Của Chatbot](#7-các-chế-độ-phản-hồi-thông-minh-của-chatbot)
8. [Hỏi Đáp Thường Gặp (FAQ) Cho Nhà Nông](#8-hỏi-đáp-thường-gặp-faq-cho-nhà-nông)

---

## 1. HỒ SƠ & QUY TẮC CỐT LÕI CỦA CHATBOT AGROPRO

- **Tên trợ lý:** AgroPro AI
- **Tính cách:** Tận tâm, am hiểu chuyên môn BVTV, nói năng bình dị, thực tế, dễ hiểu với nhà nông.
- **Quy tắc đạo đức & an toàn:**
  - Tuyệt đối không tư vấn các loại thuốc BVTV nằm trong danh mục cấm tại Việt Nam.
  - Luôn nhắc nhở bà con về **thời gian cách ly (PHI)** trước khi thu hoạch để bảo vệ sức khỏe người tiêu dùng.
  - Ưu tiên các giải pháp sinh học, canh tác phòng ngừa trước khi chỉ định thuốc hóa học.
  - Khi chẩn đoán cây có dấu hiệu bệnh nguy hiểm không thể trị dứt điểm (như Greening/HLB trên cam), hướng dẫn tiêu hủy an toàn để bảo vệ cả vùng trồng.

---

## 2. CƠ CHẾ PHÂN LOẠI Ý ĐỊNH (PATTERN-BASED INTENT ARCHITECTURE)

AgroPro áp dụng cơ chế phân loại ý định dựa trên mẫu câu (`patterns` -> `response` + `quick_replies`) giúp chatbot phản hồi tức thì (<10ms) cho các tình huống giao tiếp phổ biến mà không cần tiêu tốn tài nguyên LLM:

| Tên Ý Định (Intent) | Mẫu Câu Kích Hoạt (`patterns`) | Mục Đích Phản Hồi |
|---|---|---|
| **`greetings`** | `hello`, `hi`, `hey`, `namaste`, `xin chào`, `chào bạn`, `alo`, `good morning`... | Chào mừng thân thiện, giới thiệu các chủ đề bot có thể giúp kèm nút bấm gợi ý nhanh (`quick_replies`). |
| **`bot_identity`** | `bạn là ai`, `who are you`, `chức năng của bot`, `giới thiệu về bạn`... | Giới thiệu năng lực của AgroPro (Vision YOLO11, 26 bệnh PlantDoc, 4 chế độ phác đồ). |
| **`fertilizer_guide`**| `phân bón`, `bón phân thế nào`, `cách bón npk`, `bón lót`, `bón thúc`... | Hướng dẫn cân đối NPK, phân chuồng vi sinh, trung vi lượng Canxi-Bo. |
| **`irrigation_guide`**| `tưới nước`, `tưới tiêu`, `tưới nhỏ giọt`, `độ ẩm đất`, `ngập úng`... | Hướng dẫn duy trì ẩm độ 65-75%, thời điểm tưới sáng sớm, kỹ thuật tưới nhỏ giọt. |
| **`pesticide_safety`**| `nguyên tắc 4 đúng`, `thời gian cách ly`, `phi là gì`, `phối trộn thuốc`... | Hướng dẫn 4 đúng, đồ bảo hộ, thời gian cách ly (PHI) và an toàn pha chế. |
| **`organic_farming`** | `hữu cơ`, `sinh học`, `trichoderma`, `nano bạc`, `dầu khoáng`... | Giải pháp canh tác sinh học bền vững không để lại dư lượng hóa chất. |
| **`thanks`** | `cảm ơn`, `thank you`, `thanks`, `rất hữu ích`, `ok cảm ơn`... | Lời cảm ơn và chúc bà con một vụ mùa bội thu. |
| **`farewell`** | `tạm biệt`, `bye`, `goodbye`, `hẹn gặp lại`... | Chào tạm biệt lịch sự và nhắc nhở an toàn canh tác. |

---

## 3. NGUYÊN TẮC 4 ĐÚNG & QUẢN LÝ DỊCH HẠI TỔNG HỢP (IPM)

1. **Đúng thuốc:** Xác định chính xác tác nhân gây bệnh (nấm, vi khuẩn, tuyến trùng hay côn trùng chích hút) để chọn đúng hoạt chất đặc trị.
2. **Đúng lúc:** Phun thuốc khi mầm bệnh mới chớm xuất hiện hoặc khi dự báo thời tiết có độ ẩm, sương mù thuận lợi cho bệnh phát tán. Tránh phun khi hoa đang nở rộ hoặc giữa trưa nắng gắt.
3. **Đúng nồng độ & liều lượng:** Tuân thủ hướng dẫn trên bao bì. Không tự ý tăng liều gây cháy lá non và kích hoạt hiện tượng kháng thuốc.
4. **Đúng cách:** Chỉnh béc phun sương mịn, phun đều hai mặt lá (đặc biệt là mặt dưới lá nơi nấm và nhện ẩn nấp), phun xuôi theo chiều gió để bảo vệ an toàn cho người thao tác.

---

## 3. THƯ VIỆN 26 LOẠI BỆNH HẠI CÂY TRỒNG CHUẨN PLANTDOC

### NHÓM CÂY ĂN QUẢ

#### 1. Ghẻ Táo (Apple Scab) — `Apple___Apple_scab`
- **Tác nhân:** Nấm *Venturia inaequalis*.
- **Điều kiện phát sinh:** Mùa xuân ẩm ướt, nhiệt độ 15-22°C, lá ướt trên 9 tiếng liên tục.
- **Triệu chứng nhận diện:** Đốm tròn màu xanh ô-liu đến nâu sẫm trên lá non, sau chuyển màu đen như nhung sần sùi. Quả non bị nứt nẻ sần sùi, méo mó.
- **Phác đồ điều trị:**
  - Phun *Score 250EC* (Difenoconazole) liều 0.3 - 0.5 ml/L nước khi chớm xuất hiện vết ghẻ.
  - Luân phiên *Daconil 75WP* hoặc *Mancozeb 80WP* (2g/L) định kỳ 7-10 ngày/lần.
- **Biện pháp phòng ngừa:** Thu gom lá rụng và quả hỏng vụ trước đem tiêu hủy, tỉa thông thoáng tán cây.

#### 2. Thối Đen Táo (Black Rot) — `Apple___Black_rot`
- **Tác nhân:** Nấm *Botryosphaeria obtusa*.
- **Triệu chứng:** Đốm mắt ếch viền nâu sẫm tâm xám trên lá; vỏ thân cành nứt nẻ lở loét; quả thối đen khô quắt lại trên cành.
- **Phác đồ:** Cạo sạch vết loét trên cành và quét keo liền sẹo pha *Coc 85WP* hoặc *Champion 77WP*. Phun phòng bằng *Nativo 750WG* (0.3g/L).

#### 3. Rỉ Sắt Táo (Cedar Apple Rust) — `Apple___Cedar_apple_rust`
- **Tác nhân:** Nấm *Gymnosporangium juniperi-virginianae*.
- **Triệu chứng:** Đốm tròn vàng cam sáng ở mặt trên lá; mặt dưới lá có các u nhú hình nón phát tán bột phấn nâu cam.
- **Phác đồ:** Phun *Amistar Top 325SC* (0.5ml/L) hoặc *Anvil 5SC* (1ml/L). Loại bỏ cây tùng bách trong bán kính 1km quanh vườn.

#### 4. Thối Đen Nho (Grape Black Rot) — `Grape___Black_rot`
- **Tác nhân:** Nấm *Guignardia bidwellii*.
- **Triệu chứng:** Đốm nâu đỏ viền đen trên lá; quả non teo tóp, nhăn nheo, khô đen quắt cứng dính chặt trên chùm.
- **Phác đồ:** Phun *Score 250EC* (0.5ml/L) hoặc *Mancozeb 80WP*. Thực hiện bao chùm quả bằng túi chuyên dụng sau khi đậu quả.

#### 5. Bệnh Esca Nho (Black Measles) — `Grape___Esca`
- **Tác nhân:** Nấm phức hợp mạch dẫn (*Phaeomoniella chlamydospora*...).
- **Triệu chứng:** Lá có hoa văn sọc hổ (thịt lá khô vàng, gân lá xanh); quả có chấm đen sởi; ruột thân gỗ bị mục rỗng có vệt đen.
- **Phác đồ:** Không có thuốc trị khỏi hoàn toàn. Cắt hạ thân bệnh, quét keo chống thấm pha thuốc gốc đồng vào vết cắt tỉa cành to.

#### 6. Cháy Lá Nho (Grape Leaf Blight / Phomopsis) — `Grape___Leaf_blight`
- **Tác nhân:** Nấm *Pseudocercospora vitis / Phomopsis viticola*.
- **Triệu chứng:** Đốm nâu sẫm quầng vàng rải rác trên lá, vết nứt hình thoi trên cành non.
- **Phác đồ:** Phun *Antracol 70WP* (2.5g/L) hoặc *Ridomil Gold 68WG*.

#### 7. Vàng Lá Greening Cam Quýt (Citrus HLB) — `Orange___Haunglongbing`
- **Tác nhân:** Vi khuẩn nội bào *Candidatus Liberibacter asiaticus* (rầy chổng cánh truyền bệnh).
- **Mức độ:** CỰC KỲ NGUY HIỂM — KHÔNG CÓ THUỐC ĐẶC TRỊ KHỎI.
- **Triệu chứng:** Vàng lá lốm đốm không đối xứng; lá non mọc thẳng đứng tai thỏ, dày giòn; quả vẹo tâm, hạt lép đen, cùi chai sượng; rễ thối dần.
- **Quy trình xử lý:**
  1. Phun diệt triệt để rầy chổng cánh toàn vườn bằng *Actara 25WG* hoặc *Chess 50WG*.
  2. Đào bỏ toàn bộ gốc rễ cây bệnh đem đốt rải vôi bột khử trùng.
  3. Chỉ sử dụng 100% cây giống sạch bệnh có kiểm dịch. Nuôi kiến vàng hoặc trồng xen ổi để xua đuổi rầy.

#### 8. Đốm Vi Khuẩn Đào (Peach Bacterial Spot) — `Peach___Bacterial_spot`
- **Tác nhân:** Vi khuẩn *Xanthomonas arboricola pv. pruni*.
- **Triệu chứng:** Đốm ngậm nước xanh tối chuyển nâu tím, rụng tạo lỗ thủng như vết đạn (shot-hole). Quả nứt sâu ứa mủ dịch nhầy.
- **Phác đồ:** Phun kháng sinh nông nghiệp *Starner 20WP* hoặc *Kasumin 2SL* (1.5 - 2ml/L). Phun gốc đồng nhẹ vào mùa ngủ đông.

#### 9. Cháy Đốm Lá Dâu Tây (Strawberry Leaf Scorch) — `Strawberry___Leaf_scorch`
- **Tác nhân:** Nấm *Diplocarpon earlianum*.
- **Triệu chứng:** Đốm tím đỏ không có tâm trắng rải rác trên lá dâu; mép lá cháy cong vênh lên trên như lửa đốt.
- **Phác đồ:** Phun *Score 250EC* hoặc *Daconil 75WP*. Tỉa sạch lá già gốc, nâng cao luống hoặc trồng trên giàn giá thể thoát nước.

---

### NHÓM CÂY LƯƠNG THỰC & CÔNG NGHIỆP

#### 10. Gỉ Sắt Cà Phê (Coffee Leaf Rust) — `Coffee___Leaf_Rust`
- **Tác nhân:** Nấm *Hemileia vastatrix*.
- **Triệu chứng:** Bột phấn màu vàng cam gỉ sắt ở mặt dưới lá; mặt trên tương ứng bị vàng loang lổ. Bệnh nặng làm rụng lá hàng loạt trơ cành, khô chết nhánh.
- **Phác đồ:** Phun *Anvil 5SC* (liều 1.5 - 2L/ha) hoặc *Tilt Super 300EC*. Rửa vườn bằng *Champion 77WP* vào đầu mùa mưa. Rong tỉa cây che bóng cho thông thoáng.

#### 11. Đốm Xám Ngô (Grey Leaf Spot) — `Corn___Cercospora_leaf_spot`
- **Tác nhân:** Nấm *Cercospora zeae-maydis*.
- **Triệu chứng:** Vết đốm hình chữ nhật hẹp chạy song song dọc theo gân lá, màu xám tro hoặc nâu nhạt.
- **Phác đồ:** Phun *Amistar Top 325SC* (0.5ml/L) hoặc *Tilt 250EC*. Vùi lấp tàn dư sau thu hoạch.

#### 12. Rỉ Sắt Ngô (Common Corn Rust) — `Corn___Common_rust`
- **Tác nhân:** Nấm *Puccinia sorghi*.
- **Triệu chứng:** Vô số ổ mụn nhỏ hình bầu dục nổi gồ trên cả hai mặt lá, bên trong chứa đầy phấn màu nâu gạch đỏ.
- **Phác đồ:** Phun *Tilt Super 300EC* hoặc *Antracol 70WP* ở giai đoạn 6-8 lá và trước khi trỗ cờ.

#### 13. Cháy Lá Bắc Ngô (Northern Corn Leaf Blight) — `Corn___Northern_Leaf_Blight`
- **Tác nhân:** Nấm *Exserohilum turcicum*.
- **Triệu chứng:** Vết cháy hình thoi dài 5-15cm màu xám nhạt, viền nâu sẫm, khi ẩm có lớp mốc xám phủ lên.
- **Phác đồ:** Phun *Nativo 750WG* (6g/20L) hoặc *Amistar Top 325SC*. Bón cân đối N-P-K, tránh dư thừa đạm.

#### 14. Đốm Nâu Lúa (Rice Brownspot) — `Rice___Brownspot`
- **Tác nhân:** Nấm *Bipolaris oryzae*.
- **Triệu chứng:** Vết đốm tròn/bầu dục màu nâu như mắt én, tâm xám tro. Vỏ trấu bị đốm đen làm hạt lúa lửng lép.
- **Nguyên nhân chính:** Thường xảy ra trên chân đất phèn chua, đất cát nghèo dinh dưỡng.
- **Phác đồ:** Bón vôi khử chua đất (300-500kg/ha). Phun *Antracol 70WP* hoặc *Amistar Top 325SC* giai đoạn đẻ nhánh rộ và làm đòng.

---

### NHÓM CÂY RAU MÀU & CỦ

#### 15. Đốm Vi Khuẩn Ớt (Pepper Bacterial Spot) — `Pepper___Bacterial_spot`
- **Tác nhân:** Vi khuẩn *Xanthomonas campestris pv. vesicatoria*.
- **Triệu chứng:** Đốm ngậm nước mặt dưới lá, sau chuyển nâu sẫm góc cạnh; lá vàng rụng trơ cành; quả non có mụn sần sùi.
- **Phác đồ:** Phun *Kasuran 47WP* hoặc *Starner 20WP*. Phủ bạt nilon luống chống bắn bùn đất khi mưa.

#### 16. Cháy Lá Sớm Khoai Tây (Potato Early Blight) — `Potato___Early_blight`
- **Tác nhân:** Nấm *Alternaria solani*.
- **Triệu chứng:** Vết đốm màu nâu sẫm có các vòng tròn đồng tâm như bia bắn mục tiêu, lan từ lá già lên lá non.
- **Phác đồ:** Phun *Antracol 70WP* hoặc *Score 250EC*. Bón phân chuồng hoai mục và bổ sung Kali giai đoạn phình củ.

#### 17. Mốc Sương / Cháy Lá Muộn Khoai Tây (Potato Late Blight) — `Potato___Late_blight`
- **Tác nhân:** Nấm thủy sinh *Phytophthora infestans*.
- **Mức độ:** Cực kỳ nguy hiểm, có thể làm lụi tàn cả cánh đồng trong 3-5 ngày rét ẩm.
- **Triệu chứng:** Vết úng nước xanh tái lan nhanh thành mảng nâu đen nhũn nát; sáng sớm có lớp mốc tơ trắng như sương muối dưới mặt lá.
- **Phác đồ:** Phun dập dịch khẩn cấp bằng *Ridomil Gold 68WG* (50-60g/16L) hoặc *Infinito 687.5SC*. Vun luống thật cao ngăn bào tử ngấm xuống củ.

#### 18. Đốm Vi Khuẩn Cà Chua (Tomato Bacterial Spot) — `Tomato___Bacterial_spot`
- **Tác nhân:** Vi khuẩn *Xanthomonas vesicatoria*.
- **Triệu chứng:** Đốm nhỏ nâu đen góc cạnh có quầng vàng chanh nổi bật; quả xanh nổi mụn vảy đen sần sùi.
- **Phác đồ:** Phun *Kasumin 2SL* hoặc *Starner 20WP* luân phiên hỗn hợp gốc đồng nhẹ. Không tỉa cành khi lá còn ướt sương.

#### 19. Đốm Vòng / Cháy Lá Sớm Cà Chua (Tomato Early Blight) — `Tomato___Early_blight`
- **Tác nhân:** Nấm *Alternaria solani*.
- **Triệu chứng:** Vết bệnh tròn có các vân vòng đồng tâm rõ nét trên lá và cuống quả.
- **Phác đồ:** Vặt bỏ lá già sát đất; phun *Antracol 70WP* hoặc *Score 250EC*.

#### 20. Mốc Sương Cà Chua (Tomato Late Blight) — `Tomato___Late_blight`
- **Tác nhân:** Nấm thủy sinh *Phytophthora infestans*.
- **Triệu chứng:** Đốm thối ủng nước lan nhanh thành mảng đen nhũn; mặt dưới lá phủ mốc tơ trắng; thân loét đen gãy gục cành; quả non bị chai sượng đổi màu gỉ sắt thối ủng.
- **Phác đồ:** Ngừng tưới nước, phun *Ridomil Gold 68WG* hoặc *Aliette 800WG* đẫm 2 mặt lá và thân cành.

#### 21. Mốc Lá Cà Chua (Tomato Leaf Mold) — `Tomato___Leaf_Mold`
- **Tác nhân:** Nấm *Passalora fulva (Cladosporium fulvum)*.
- **Điều kiện:** Phổ biến trong nhà màng kín ẩm độ trên 85%.
- **Triệu chứng:** Mặt trên lá có đốm vàng nhạt; mặt dưới lá phủ lớp nhung mốc màu xanh ô-liu đến nâu xám.
- **Phác đồ:** Bật quạt thông gió nhà màng giữ độ ẩm dưới 80%; phun *Score 250EC* hoặc *Daconil 75WP* tập trung vào mặt dưới lá.

#### 22. Đốm Mắt Cua Septoria Cà Chua (Septoria Leaf Spot) — `Tomato___Septoria_leaf_spot`
- **Tác nhân:** Nấm *Septoria lycopersici*.
- **Triệu chứng:** Vô số chấm tròn nhỏ li ti đường kính 2mm; tâm xám trắng viền nâu sẫm, ở giữa có các chấm đen như đầu kim.
- **Phác đồ:** Phun *Mancozeb 80WP* hoặc *Amistar Top 325SC*. Cắt tỉa sạch tầng lá già cách đất 30cm.

#### 23. Nhện Đỏ Hại Cà Chua (Two-spotted Spider Mite) — `Tomato___Spider_mites`
- **Tác nhân:** Nhện nhỏ chích hút *Tetranychus urticae*.
- **Điều kiện:** Thời tiết khô nóng mùa khô 28-35°C.
- **Triệu chứng:** Mặt trên lá lấm tấm chấm vàng bạc; mặt dưới có mạng tơ mỏng li ti và các con nhện đỏ chuyển động; đọt non quăn queo, lá chuyển màu đồng thau khô rụng.
- **Phác đồ:**
  - Phun *Ortus 5SC* (diệt nhện lớn) phối hợp *Nissorun 5EC* (diệt trứng).
  - Luân phiên với *Abamectin 3.6EC* hoặc dầu khoáng sinh học *SK Enspray 99EC*.
  - **Lưu ý đặc biệt:** Tuyệt đối KHÔNG dùng thuốc trừ sâu gốc Cúc (Pyrethroid) vì sẽ làm bùng phát nhện gấp nhiều lần do giết hết thiên địch.

#### 24 - 26. Các Lớp Cây Trồng Khỏe Mạnh (Healthy)
- `Apple___healthy`, `Corn___healthy`, `Grape___healthy`:
  - Cây phát triển bình thường, phiến lá xanh bóng, quang hợp tốt.
  - Khuyến cáo: Không sử dụng thuốc trừ bệnh; chỉ cần bón phân cân đối, bổ sung trung vi lượng (Canxi, Bo, Kẽm) củng cố vách tế bào và duy trì chế độ tưới tiêu khoa học.

---

## 4. BẢNG TRA CỨU HOẠT CHẤT & THUỐC BVTV KHUYẾN CÁO

| Tên Thương Phẩm | Hoạt Chất Chính | Cơ Chế Tác Động | Nhóm Dịch Hại Đặc Trị | Liều Lượng Tiêu Chuẩn | PHI (Cách Ly) |
|---|---|---|---|---|---|
| **Amistar Top 325SC** | Azoxystrobin 200g/L + Difenoconazole 125g/L | Nội hấp, lưu dẫn 2 chiều | Đạo ôn, đốm nâu, rỉ sắt, thán thư, đốm xám | 0.5 ml/L nước (15-20ml/25L) | 10 - 14 ngày |
| **Ridomil Gold 68WG** | Metalaxyl-M 40g/kg + Mancozeb 640g/kg | Tiếp xúc + Thấm sâu | Mốc sương, sương mai, cháy lá muộn, lở cổ rễ | 50g/bình 16L | 7 - 14 ngày |
| **Antracol 70WP** | Propineb 700g/kg + Kẽm (Zn++ 158g/kg) | Bảo vệ bề mặt + Cung cấp kẽm | Đốm lá, rỉ sắt, thán thư, đốm nâu | 40-50g/bình 16L | 7 ngày |
| **Score 250EC** | Difenoconazole 250g/L | Nội hấp dập mầm bệnh | Ghẻ sẹo, đốm đen, thán thư, cháy đốm | 10-15ml/bình 20L | 7 - 14 ngày |
| **Tilt Super 300EC** | Difenoconazole 150g/L + Propiconazole 150g/L | Nội hấp mạnh mẽ | Gỉ sắt cà phê, lem lép hạt, rỉ sắt ngô | 15ml/bình 25L | 14 ngày |
| **Anvil 5SC** | Hexaconazole 50g/L | Lưu dẫn trừ nấm | Gỉ sắt, khô vằn, nấm hồng | 30-40ml/bình 25L | 14 ngày |
| **Starner 20WP / Kasuran**| Oxolinic acid / Kasugamycin + Copper | Kháng sinh diệt khuẩn | Đốm vi khuẩn, bạc lá, cháy bìa lá vi khuẩn | 20-30g/bình 16L | 5 - 7 ngày |
| **Ortus 5SC / Nissorun** | Fenpyroximate / Hexythiazox | Diệt nhện thành trùng & ung trứng | Nhện đỏ, nhện gié chích hút | 10-15ml/bình 16L | 5 - 7 ngày |

---

## 5. QUY TRÌNH 4 GIAI ĐOẠN THEO DÕI & ĐIỀU TRỊ (DAY 1 - DAY 14)

```mermaid
flowchart TD
    D1["NGÀY 1: CÁCH LY & VỆ SINH<br/>- Ngừng bón Urê & tưới tràn<br/>- Cắt tỉa cành lá bệnh đem đốt<br/>- Khử trùng dụng cụ"]
    D3["NGÀY 3: PHUN DẬP DỊCH ĐỢT 1<br/>- Dùng thuốc nội hấp đặc trị<br/>- Phun chiều mát ướt 2 mặt lá<br/>- Kiểm tra sau 48h"]
    D7["NGÀY 7: ĐÁNH GIÁ & ĐỔI THUỐC<br/>- Mép vết bệnh phải khô xám<br/>- Phun lần 2 hoạt chất khác nhóm<br/>- Chống kháng thuốc"]
    D14["NGÀY 14: PHỤC HỒI SINH HỌC<br/>- Bón phân hữu cơ vi sinh + Kali<br/>- Bổ sung nấm đối kháng Trichoderma<br/>- Cây ra đọt non sạch bệnh"]

    D1 --> D3 --> D7 --> D14
```

---

## 6. CÁC CHẾ ĐỘ PHẢN HỒI THÔNG MINH CỦA CHATBOT

1. **`summary` (Tóm tắt trọng tâm):**
   - Trình bày cô đọng tên bệnh, tác nhân, mức độ nguy hiểm và 3 hành động cấp bách cần làm ngay.
2. **`checklist` (Danh sách kiểm tra hiện trường):**
   - Định dạng ô kiểm `[ ]` từng việc cần làm: Kiểm tra độ ẩm đất -> Cắt tỉa -> Pha thuốc -> Phun mặt dưới lá -> Vệ sinh bình phun.
3. **`step_by_step` (Hướng dẫn từng bước chi tiết):**
   - Từng bước thực hiện cụ thể: Bước 1: Cách ly & vệ sinh -> Bước 2: Phun đúng kỹ thuật -> Bước 3: Phục hồi dinh dưỡng.
4. **`mistakes` (Cảnh báo sai lầm thường gặp):**
   - Liệt kê các thói quen tai hại như: Tăng liều tùy tiện, phun trưa nắng gắt, bón thêm đạm khi cây đang bệnh, không thay đổi luân phiên hoạt chất.

---

## 7. HỎI ĐÁP THƯỜNG GẶP (FAQ) CHO NHÀ NÔNG

**Hỏi: Đang phun thuốc mà trời bất ngờ đổ mưa thì phải làm sao?**  
*Trả lời:* Nếu sau khi phun thuốc nội hấp (lưu dẫn) được trên 2 tiếng thì thuốc đã thấm sâu vào mô cây, không cần phun lại. Nếu vừa phun xong dưới 1 tiếng mà mưa to làm trôi thuốc, cần đợi cây ráo nước rồi phun dặm lại với liều lượng bằng 50-70% liều ban đầu, hoặc chuyển sang dùng kèm chất trợ lực bám dính sinh học.

**Hỏi: Tại sao tôi phun thuốc trừ sâu thông thường mà nhện đỏ không chết mà lại nhiều hơn?**  
*Trả lời:* Các loại thuốc trừ sâu thông thường (nhất là gốc Cúc tổng hợp) không có tác dụng diệt nhện, mà lại tiêu diệt hết thiên địch tự nhiên của nhện đỏ (như bọ rùa, nhện bắt mồi). Đồng thời nhện đỏ có vòng đời siêu ngắn (5-7 ngày) nên sẽ nhân đàn bùng nổ mất kiểm soát. Bà con bắt buộc phải dùng thuốc đặc trị nhện đỏ (như Ortus, Nissorun, Abamectin) và phun ướt đẫm mặt dưới lá.

**Hỏi: Vườn bị bệnh đốm lá có nên tưới phân bón lá cho cây mau xanh không?**  
*Trả lời:* TUYỆT ĐỐI KHÔNG xịt phân bón lá có hàm lượng Đạm (N) cao khi cây đang nhiễm nấm hoặc vi khuẩn. Đạm làm tế bào lá mọng nước, vỏ lá mỏng đi, tạo môi trường cực kỳ thuận lợi cho nấm xâm nhập và phát tán gấp nhiều lần. Chỉ được bổ sung phân bón lá chứa Canxi, Silic hoặc Kali sau khi vết bệnh đã khô hoàn toàn.

