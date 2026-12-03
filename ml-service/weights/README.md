# 📦 Thư mục lưu trữ Trọng số Mô hình AI Bệnh Lá Lúa (YOLOv11n & YAML Config)

Thư mục này được hệ thống **AgriTech OS** tự động giám sát để nạp mô hình AI nhận diện **9 lớp bệnh lá lúa**:

1. `Rice__BacterialLeafBlight` — Bệnh bạc lá lúa (Cháy bìa lá)
2. `Rice__BrownSpot` — Bệnh đốm nâu lúa
3. `Rice__Healthy` — Lá lúa khỏe mạnh
4. `Rice__Hispa` — Sâu gai hại lúa
5. `Rice__LeafBlast` — Bệnh đạo ôn lá lúa
6. `Rice__LeafScald` — Bệnh cháy lá lúa
7. `Rice__LeafSmut` — Bệnh than lá lúa
8. `Rice__NarrowBrownLeafSpot` — Bệnh đốm nâu hẹp lá lúa
9. `Rice__NeckBlast` — Bệnh đạo ôn cổ bông lúa

### Tệp cấu hình đang kích hoạt
- **`ml-service/weights/best.pt`**: Trọng số YOLOv11n huấn luyện chuyên biệt cho bệnh lá lúa.
- **`ml-service/weights/data.yaml`**: Cấu hình 9 lớp nhãn đồng bộ trực tiếp với `best.pt`.
- **`ml-service/weights/class_names.json`**: Danh sách 9 lớp nhãn dạng JSON.
