#!/usr/bin/env python3
"""
AgriTech — YOLO11n Rice Leaf Disease Training Pipeline
Bản quyền thuộc về TLA Group © 2026

Script huấn luyện mô hình YOLO11n trên tập dữ liệu 9 lớp bệnh lá lúa.
Sau khi hoàn tất quá trình huấn luyện, script sẽ tự động copy file 'best.pt'
vào thư mục 'ml-service/weights/best.pt' để backend tự động nạp mà không cần can thiệp thủ công.
"""

import os
import sys
import shutil
import argparse
from pathlib import Path

def main():
    parser = argparse.ArgumentParser(description="AgriTech — YOLO11n Rice Leaf Disease Training Pipeline")
    parser.add_argument("--data", type=str, default="ai-pipeline/rice_leaf_yolo11.yaml", help="Đường dẫn file cấu hình YAML của dataset lá lúa")
    parser.add_argument("--epochs", type=int, default=100, help="Số epoch huấn luyện (mặc định: 100)")
    parser.add_argument("--imgsz", type=int, default=640, help="Kích thước ảnh đầu vào (mặc định: 640)")
    parser.add_argument("--batch", type=int, default=16, help="Kích thước batch (mặc định: 16)")
    parser.add_argument("--weights", type=str, default="ml-service/yolo11n.pt", help="Trọng số khởi tạo nền (mặc định: ml-service/yolo11n.pt)")
    parser.add_argument("--device", type=str, default="", help="Thiết bị chạy (e.g. '0', 'cpu', 'mps')")
    parser.add_argument("--project", type=str, default="runs/train", help="Thư mục lưu kết quả train")
    parser.add_argument("--name", type=str, default="agritech_yolo11n_rice", help="Tên phiên train")
    args = parser.parse_args()

    project_root = Path(__file__).resolve().parent.parent
    data_yaml_path = project_root / args.data if not Path(args.data).is_absolute() else Path(args.data)
    weights_path = project_root / args.weights if not Path(args.weights).is_absolute() else Path(args.weights)

    print("=" * 70)
    print("🌿 AGRITECH — TIẾN TRÌNH HUẤN LUYỆN YOLO11n (RICE LEAF DISEASE 9 CLASSES)")
    print(f"Bản quyền thuộc về TLA Group © 2026")
    print("=" * 70)
    print(f"📁 Dataset YAML:     {data_yaml_path}")
    print(f"⚙️  Trọng số nền:    {weights_path}")
    print(f"🔄 Epochs:           {args.epochs}")
    print(f"📦 Batch size:       {args.batch}")
    print(f"📐 Kích thước ảnh:   {args.imgsz}")
    print("=" * 70)

    if not data_yaml_path.exists():
        print(f"❌ Không tìm thấy file cấu hình dataset: {data_yaml_path}")
        print("💡 Gợi ý: Hãy chỉnh sửa đường dẫn 'path' trong 'ai-pipeline/rice_leaf_yolo11.yaml' trỏ đến thư mục ảnh lá lúa của bạn.")
        sys.exit(1)

    try:
        from ultralytics import YOLO
    except ImportError:
        print("❌ Chưa cài đặt thư viện 'ultralytics'. Hãy chạy: pip install ultralytics")
        sys.exit(1)

    # 1. Khởi tạo mô hình YOLO11
    model_src = str(weights_path) if weights_path.exists() else "yolo11n.pt"
    print(f"🚀 Nạp mô hình nền từ: {model_src}")
    model = YOLO(model_src)

    # 2. Bắt đầu huấn luyện
    print("\n⏳ Bắt đầu quá trình huấn luyện...")
    train_kwargs = {
        "data": str(data_yaml_path),
        "epochs": args.epochs,
        "imgsz": args.imgsz,
        "batch": args.batch,
        "project": str(project_root / args.project),
        "name": args.name,
        "exist_ok": True,
        "plots": True,
    }
    if args.device:
        train_kwargs["device"] = args.device

    results = model.train(**train_kwargs)

    # 3. Tự động sao chép best.pt vào ml-service
    output_dir = project_root / args.project / args.name / "weights"
    best_pt_output = output_dir / "best.pt"

    target_ml_service = project_root / "ml-service" / "best.pt"
    target_weights_dir = project_root / "ml-service" / "weights" / "best.pt"
    target_weights_dir.parent.mkdir(parents=True, exist_ok=True)

    if best_pt_output.exists():
        print("\n" + "=" * 70)
        print("🎉 HUẤN LUYỆN HOÀN TẤT THÀNH CÔNG!")
        print(f"📦 File trọng số tốt nhất: {best_pt_output}")

        shutil.copy2(best_pt_output, target_ml_service)
        shutil.copy2(best_pt_output, target_weights_dir)
        print(f"✅ Đã tự động sao chép sang: {target_ml_service}")
        print(f"✅ Đã tự động sao chép sang: {target_weights_dir}")
        print("🚀 Hệ thống AgriTech Backend sẽ tự động phát hiện và kích hoạt mô hình mới ngay lập tức!")
        print("=" * 70)
    else:
        print(f"\n⚠️  Không tìm thấy file: {best_pt_output}. Hãy kiểm tra thư mục {output_dir}")

if __name__ == "__main__":
    main()

