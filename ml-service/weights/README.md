# 📦 Thư mục lưu trữ Trọng số Mô hình AI (YOLO26 Weights)

Thư mục này được hệ thống **AgriTech** tự động quét để nhận diện các mô hình tùy chỉnh:

---

### 1. Nơi đặt file trọng số:
- Bạn có thể đặt file `best.pt` trực tiếp tại:
  - `ml-service/best.pt` **(Được ưu tiên cao nhất)**
  - hoặc `ml-service/weights/best.pt`
  - hoặc `ml-service/weights/yolo26_custom.pt`

---

### 2. Cơ chế nhận diện tự động (Auto-Detection & Hot Reloading):
- Hệ thống backend AgriTech liên tục tự động quét các vị trí này.
- **Ngay khi bạn copy file `best.pt` vào đây**, hệ thống sẽ tự động chuyển sang sử dụng mô hình tùy chỉnh của bạn mà không cần khởi động lại server.
- Nếu không có file tùy chỉnh, hệ thống sẽ tự động dùng mô hình nền `ml-service/yolo26n.pt`.

