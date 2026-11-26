# 📦 Thư mục lưu trữ Trọng số Mô hình AI & Cấu hình YAML (Trained Weights & Dataset YAML)

Thư mục này được hệ thống **AgriTech OS** tự động giám sát để nhận diện các mô hình AI và file cấu hình dataset do bạn tự huấn luyện:

---

### 1. Vị trí đặt file mô hình (.pt) và file dataset (.yaml / .json):
Bạn có thể đặt trực tiếp file trọng số (`.pt`), file cấu hình dataset (`.yaml`) và danh sách lớp ViT (`.json`) vào các vị trí sau:
* **Khuyến nghị nhất (Kiến trúc 2 giai đoạn YOLOv11 + ViT-Base/16):**
  * Mô hình phát hiện vùng bệnh (Stage 1): **`ml-service/weights/best.pt`** + **`ml-service/weights/data.yaml`**
  * Mô hình phân loại chuyên sâu & Attention Heatmap (Stage 2): **`ml-service/weights/vit_best.pt`** + **`ml-service/weights/class_names.json`**
* **Hoặc:** Đặt tại thư mục gốc:
  * `ml-service/best.pt` và `ml-service/data.yaml`
  * hoặc ngay tại thư mục gốc dự án: `best.pt` và `data.yaml`
* **Hoặc:** Thư mục huấn luyện mặc định của Ultralytics:
  * `runs/detect/**/weights/best.pt`

---

### 2. Định dạng chuẩn của file `data.yaml`:
File YAML có thể dùng định dạng danh sách (list) hoặc từ điển (dict):

```yaml
# Ví dụ định dạng list:
nc: 29
names: [
  'Apple___healthy', 'Apple___rust', 'Apple___scab', 'Bell_pepper___bacterial_spot',
  'Bell_pepper___healthy', 'Corn___common_rust', 'Potato___early_blight',
  'Tomato___bacterial_spot', 'Tomato___late_blight', ...
]
```

hoặc:

```yaml
# Ví dụ định dạng dict (cặp index: tên lớp):
nc: 26
names:
  0: Apple___Apple_scab
  1: Apple___Black_rot
  2: Corn___Common_rust
  3: Tomato___Bacterial_spot
  ...
```

---

### 3. Cơ chế Tự động Kích hoạt & Nạp nóng (Hot Reloading — Không cần khởi động lại):
* **Tự động nhận diện thời gian thực:** Backend liên tục theo dõi timestamp (`mtime`) của file `.pt` và file `.yaml`. Ngay khi bạn copy hoặc cập nhật file mới, hệ thống sẽ **tự động nạp nóng mô hình và đồng bộ nhãn mới ngay trong lượt chẩn đoán tiếp theo**.
* **Tự động đồng bộ nhãn lớp bệnh:** Hệ thống tự động đọc trường `names` trong file `.yaml` để gán chính xác danh sách nhãn lớp bệnh cho mô hình, đảm bảo độ chính xác tuyệt đối.
* **Tự động sinh phác đồ điều trị:** Dù lớp bệnh trong file YAML của bạn là gì, hệ thống đều tự động phân tích và xuất phác đồ hoạt chất điều trị (thuốc BVTV, liều lượng, thời gian cách ly PHI) tương ứng.
* **Ưu tiên vết bệnh lâm sàng (Disease Priority):** Tự động phát hiện và ưu tiên đốm bệnh tổn thương thay vì vùng lá xanh nền (`___healthy`), loại bỏ hoàn toàn các bounding box khỏe mạnh gây xung đột trên lá bệnh.
* **Dự phòng an toàn:** Khi chưa có file trained, hệ thống tự động chạy mô hình nền `yolo11n.pt` kết hợp Gemini Multimodal Vision + OpenCV.
