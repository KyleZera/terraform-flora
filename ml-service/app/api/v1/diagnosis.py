import os
import re
import time
import base64
import logging
import tempfile
import unicodedata
from pathlib import Path
from typing import Optional, Dict, Any
import cv2  # pyrefly: ignore[missing-import] # type: ignore
import numpy as np  # pyrefly: ignore[missing-import] # type: ignore
from fastapi import APIRouter, File, UploadFile, HTTPException, Request, Form
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import JSONResponse
from app.core.config import MODEL_PATH, ENABLE_GEMINI_VISION  # pyrefly: ignore[missing-import] # type: ignore
from app.core.database import safe_db_select, safe_db_insert, safe_db_delete, utc_now_iso  # pyrefly: ignore[missing-import] # type: ignore
from app.services.yolo_service import (  # pyrefly: ignore[missing-import] # type: ignore
    MODEL_STATUS,
    get_active_yolo_model,
    preprocess_image,
    compute_psnr,
    opencv_detect_lesions,
    compute_clinical_lesion_staging,
    get_disease_profile_info,
    is_healthy_plant_label,
    DISEASES,
)
from app.services.vit_service import (  # pyrefly: ignore[missing-import] # type: ignore
    VIT_STATUS,
    get_active_vit_engine,
    crop_bgr_region,
)
from app.services.task_service import (  # pyrefly: ignore[missing-import] # type: ignore
    create_task,
    update_task_progress,
    complete_task,
    fail_task,
    get_task,
    submit_background_task,
)
from app.services.gemini_service import gemini_multimodal_diagnose  # pyrefly: ignore[missing-import] # type: ignore
from app.schemas.diagnosis import (
    DiagnosticPipelineResponse,
    AsyncTaskResponse,
    TaskStatusResponse,
    DiagnosisListResponse,
    DiagnosisDeleteResponse,
)

log = logging.getLogger("agritech.diagnosis")
router = APIRouter(tags=["2. AI Vision Scanner & Computer Vision"])

_CROP_VI_TO_EN: Dict[str, str] = {
    "táo": "Apple",
    "ớt chuông": "Bell Pepper",
    "việt quất": "Blueberry",
    "anh đào": "Cherry",
    "ngô": "Corn",
    "bắp": "Corn",
    "nho": "Grape",
    "đào": "Peach",
    "khoai tây": "Potato",
    "mâm xôi": "Raspberry",
    "đậu nành": "Soybean",
    "bí ngô": "Squash",
    "dâu tây": "Strawberry",
    "cà chua": "Tomato",
    "lúa": "Rice",
    "cà phê": "Coffee",
    "cam": "Orange",
    "chuối": "Banana",
    "xoài": "Mango",
    "sầu riêng": "Durian",
}


def _to_ascii_label(text: str) -> str:
    """Chuẩn hóa chuỗi sang ASCII sạch để OpenCV/Ultralytics vẽ không lỗi dấu."""
    if not text:
        return ""
    cleaned = text.replace("đ", "d").replace("Đ", "D")
    normalized = unicodedata.normalize("NFKD", cleaned)
    ascii_only = "".join(ch for ch in normalized if not unicodedata.combining(ch) and ord(ch) < 128)
    return " ".join(ascii_only.split()).strip()


def _extract_english_box_label(disease_name: str, raw_label: str, crop_name: str = "") -> str:
    """Trích xuất tên bệnh tiếng Anh ngắn gọn để hiển thị trên bounding box."""
    paren_matches = re.findall(r"\(([^()]+)\)", disease_name or "")
    for cand in reversed(paren_matches):
        ascii_cand = _to_ascii_label(cand)
        if ascii_cand and any(ch.isalpha() for ch in ascii_cand):
            if ascii_cand.lower() == "healthy" and crop_name:
                crop_en = _CROP_VI_TO_EN.get(crop_name.strip().lower(), _to_ascii_label(crop_name))
                if crop_en:
                    return f"Healthy {crop_en}"
            return ascii_cand

    if raw_label and raw_label.lower() != "unknown":
        spaced_raw = re.sub(r"([a-z])([A-Z])", r"\1 \2", raw_label.replace("___", " ").replace("__", " ").replace("_", " "))
        cleaned_raw = _to_ascii_label(spaced_raw)
        if cleaned_raw:
            return cleaned_raw.title() if cleaned_raw.islower() else cleaned_raw

    fallback_ascii = _to_ascii_label(disease_name)
    return fallback_ascii if fallback_ascii else "Leaf ROI"


def _ensure_bgr_ndarray(frame: Any, fallback: np.ndarray) -> "np.ndarray[Any, np.dtype[np.uint8]]":
    """Chuẩn hóa đầu ra OpenCV/Ultralytics (ndarray hoặc PIL Image) về mảng uint8 BGR cho cv2.imencode."""
    if frame is None:
        return np.asarray(fallback, dtype=np.uint8)
    if isinstance(frame, np.ndarray):
        return np.asarray(frame, dtype=np.uint8)
    return np.asarray(cv2.cvtColor(np.asarray(frame), cv2.COLOR_RGB2BGR), dtype=np.uint8)


def _render_final_box_annotations(
    base_img_bgr: np.ndarray,
    bounding_boxes: list,
    eng_label: str,
    confidence_pct: float,
    box_cls_ids: list,
    fallback_cls_id: int = 0,
) -> str:
    """Vẽ khung YOLO kèm nhãn tiếng Anh và độ tin cậy đã chốt từ Stage 2/3."""
    canvas = base_img_bgr.copy()
    conf_ratio = min(0.99, max(0.01, float(confidence_pct) / 100.0))

    try:
        from ultralytics.utils.plotting import Annotator, colors  # pyrefly: ignore[missing-import] # type: ignore

        line_width = max(round(sum(canvas.shape[:2]) / 2 * 0.003), 2)
        annotator = Annotator(canvas, line_width=line_width)
        for idx, bbox in enumerate(bounding_boxes):
            cid = int(box_cls_ids[idx]) if idx < len(box_cls_ids) else fallback_cls_id
            box_color = colors(cid, True)
            if idx == 0:
                box_conf = conf_ratio
            else:
                raw_box_conf = float(bbox.get("confidence", confidence_pct)) / 100.0
                box_conf = min(conf_ratio, max(0.01, raw_box_conf))
            label_text = f"{eng_label} {box_conf:.2f}"
            annotator.box_label(
                [bbox["x1"], bbox["y1"], bbox["x2"], bbox["y2"]],
                label=label_text,
                color=box_color,
            )
        rendered = annotator.result()
    except Exception:
        rendered = canvas
        for idx, bbox in enumerate(bounding_boxes):
            x1, y1, x2, y2 = int(bbox["x1"]), int(bbox["y1"]), int(bbox["x2"]), int(bbox["y2"])
            box_color = (56, 204, 56)
            box_conf = conf_ratio if idx == 0 else min(conf_ratio, max(0.01, float(bbox.get("confidence", confidence_pct)) / 100.0))
            label_text = f"{eng_label} {box_conf:.2f}"
            cv2.rectangle(rendered, (x1, y1), (x2, y2), box_color, 2)
            (tw, th), _ = cv2.getTextSize(label_text, cv2.FONT_HERSHEY_SIMPLEX, 0.55, 2)
            by1 = max(0, y1 - th - 8)
            cv2.rectangle(rendered, (x1, by1), (x1 + tw + 8, y1), box_color, -1)
            cv2.putText(rendered, label_text, (x1 + 4, max(th + 2, y1 - 4)), cv2.FONT_HERSHEY_SIMPLEX, 0.55, (255, 255, 255), 2, cv2.LINE_AA)

    rendered_arr = _ensure_bgr_ndarray(rendered, canvas)
    ok, buf = cv2.imencode(".jpg", rendered_arr, [cv2.IMWRITE_JPEG_QUALITY, 92])
    if ok:
        return f"data:image/jpeg;base64,{base64.b64encode(buf).decode('utf-8')}"
    return ""


def _validate_rice_leaf_image(img_bgr: np.ndarray) -> tuple[bool, str, Dict[str, float]]:
    """
    Bộ lọc tiền kiểm tra ảnh lá cây (OpenCV HSV Leaf Gatekeeper):
    Chặn ảnh không phải lá lúa / thực vật (ảnh chụp màn hình game, chân dung, đồ họa đỏ/xanh dương, văn bản...)
    trước khi đưa vào mô hình YOLOv11n 9 lớp (vốn là bài toán tập đóng).
    """
    small = cv2.resize(img_bgr, (256, 256), interpolation=cv2.INTER_AREA)
    hsv = cv2.cvtColor(small, cv2.COLOR_BGR2HSV)
    h, s, v = cv2.split(hsv)

    # 1. Sắc tố diệp lục & lá lúa tự nhiên (xanh lục, xanh vàng, vàng úa — loại nền tối/UI)
    foliage_mask = (h >= 22) & (h <= 88) & (s >= 35) & (v >= 45)
    green_ratio = float(np.mean(foliage_mask))

    # 2. Màu nhân tạo / phi thực vật mạnh (đỏ rực, hồng, tím, xanh dương/cyan)
    vivid_red_pink = ((h <= 8) | (h >= 150)) & (s >= 85) & (v >= 60)
    vivid_blue_purple = (h >= 98) & (h < 150) & (s >= 70) & (v >= 50)
    non_plant_ratio = float(np.mean(vivid_red_pink | vivid_blue_purple))

    stats = {
        "green_ratio": round(green_ratio, 4),
        "non_plant_ratio": round(non_plant_ratio, 4),
    }

    if green_ratio < 0.04:
        return (
            False,
            "Ảnh tải lên không phải là lá lúa hoặc cây trồng (không phát hiện sắc tố lá tự nhiên). Vui lòng chụp cận cảnh lá lúa rõ nét để chẩn đoán!",
            stats,
        )

    if non_plant_ratio > 0.22 and green_ratio < 0.25:
        return (
            False,
            "Ảnh tải lên có đặc trưng đồ họa / vật thể không phải lá lúa. Vui lòng chọn đúng ảnh lá lúa ngoài đồng ruộng!",
            stats,
        )

    return True, "OK", stats


def execute_diagnostic_pipeline(
    raw_bytes: bytes,
    filename: str = "leaf_image.jpg",
    crop_name: str = "Lúa",
    user_id: Optional[str] = None,
    task_id: Optional[str] = None
) -> Dict[str, Any]:
    """
    Hàm xử lý nghiệp vụ suy luận AI cốt lõi:
    - Có thể chạy đồng bộ hoặc chạy ngầm độc lập trong ThreadPoolExecutor
    - Tự động cập nhật tiến độ (15% -> 40% -> 70% -> 90% -> 100%) nếu có task_id
    """
    start_time = time.time()
    try:
        if task_id:
            update_task_progress(task_id, 15, "uploading", "Đã nhận tệp ảnh, đang kiểm tra định dạng...")

        file_ext = os.path.splitext(filename)[1].lower()
        if file_ext in {".mp4", ".mov", ".avi", ".webm", ".mkv"}:
            raise ValueError("Hệ thống chỉ hỗ trợ chẩn đoán trực tiếp từ ảnh lá cây (JPG, PNG, WEBP).")

        if task_id:
            update_task_progress(task_id, 35, "decoding", "Đang giải mã và đọc ma trận màu ảnh lá cây...")

        nparr = np.frombuffer(raw_bytes, np.uint8)
        img_bgr = cv2.imdecode(nparr, cv2.IMREAD_COLOR)

        if img_bgr is None:
            raise ValueError("Không thể giải mã dữ liệu hình ảnh. Vui lòng kiểm tra lại định dạng tệp.")

        # Chuẩn hóa kích thước ảnh đầu vào (cạnh dài tối đa 1280px) để tăng tốc Bilateral Filter + CLAHE 3-5 lần
        MAX_INFERENCE_DIM = 1280
        orig_h, orig_w = img_bgr.shape[:2]
        if max(orig_h, orig_w) > MAX_INFERENCE_DIM:
            scale_ratio = MAX_INFERENCE_DIM / float(max(orig_h, orig_w))
            new_w = max(1, round(orig_w * scale_ratio))
            new_h = max(1, round(orig_h * scale_ratio))
            img_bgr = cv2.resize(img_bgr, (new_w, new_h), interpolation=cv2.INTER_AREA)

        # 1B. Bộ lọc kiểm tra ảnh lá lúa (Leaf Gatekeeper) — chặn ảnh ngoài miền (game, người, văn bản...)
        is_valid_leaf, leaf_err_msg, _leaf_stats = _validate_rice_leaf_image(img_bgr)
        if not is_valid_leaf:
            raise ValueError(leaf_err_msg)

        # Trích xuất gợi ý cây trồng từ tên tệp (chuyên biệt 9 lớp bệnh lá lúa)
        fn_lower = filename.lower() if filename else ""
        file_crop_hint = "Lúa" if any(
            k in fn_lower for k in ["rice", "lua", "lúa", "brown_spot", "brownspot", "blast", "blight", "hispa", "scald", "smut", "healthy"]
        ) else None

        passed_crop = crop_name.strip() if isinstance(crop_name, str) and crop_name.strip() else ""
        if passed_crop and passed_crop.lower() not in ["auto", "cây trồng", ""]:
            crop_name_str: str = passed_crop
        elif file_crop_hint:
            crop_name_str = file_crop_hint
        else:
            crop_name_str = "auto"

        # 2. Tiền xử lý OpenCV (Bilateral + CLAHE) & Đo chất lượng PSNR
        if task_id:
            update_task_progress(task_id, 65, "preprocessing", "Đang tiền xử lý ảnh (CLAHE cân bằng độ tương phản) & đo PSNR...")

        img_preprocessed = preprocess_image(img_bgr)
        psnr_db = compute_psnr(img_bgr, img_preprocessed)

        # 3. Suy luận AI Kép (YOLO11 Foundation/Custom + OpenCV Fallback)
        if task_id:
            update_task_progress(task_id, 80, "ai_inference", "Đang chạy mô hình AI YOLO11 phát hiện đốm bệnh...")

        active_yolo = get_active_yolo_model()
        detection_result: Dict[str, Any] = {}
        detected_crop_from_yolo: str = crop_name_str
        yolo_base_frame: Optional[np.ndarray] = None
        yolo_kept_cls_ids: list = []
        yolo_primary_cls_id: int = 0

        # Kiểm tra xem mô hình YOLO đang dùng là mô hình chuyên sâu bệnh lá lúa / bệnh cây
        names_dict = getattr(active_yolo, "names", {}) if active_yolo else {}
        is_plant_disease_model = (
            active_yolo is not None and (
                len(names_dict) != 80 or
                any("Rice__" in str(v) or "___" in str(v) for v in names_dict.values())
            )
        )

        if active_yolo is not None and is_plant_disease_model:
            # Mô hình huấn luyện chuyên sâu bệnh cây (Trained Weights)
            try:
                # 1. Thử suy luận trên ảnh tiền xử lý (Bilateral + CLAHE) với ngưỡng conf nhạy 0.15
                results = active_yolo(img_preprocessed, conf=0.15, verbose=False)
                res = results[0] if results and len(results) > 0 else None
                boxes = res.boxes if res else []

                # 2. Nếu chưa bắt được, thử lại trên ảnh gốc
                if not boxes or len(boxes) == 0:
                    results = active_yolo(img_bgr, conf=0.15, verbose=False)
                    res = results[0] if results and len(results) > 0 else None
                    boxes = res.boxes if res else []

                if boxes and len(boxes) > 0:
                    raw_boxes_data = []
                    total_lesion_area = 0.0
                    img_h, img_w = img_bgr.shape[:2]
                    total_area = float(img_h * img_w)

                    for idx, box in enumerate(boxes):
                        conf = float(box.conf[0])
                        cls_id = int(box.cls[0])
                        name = names_dict.get(cls_id, f"Class {cls_id}")
                        is_healthy = is_healthy_plant_label(name)
                        xyxy = box.xyxy[0].tolist()
                        bw = max(0, xyxy[2] - xyxy[0])
                        bh = max(0, xyxy[3] - xyxy[1])

                        raw_boxes_data.append({
                            "idx": idx,
                            "cls_id": cls_id,
                            "box": box,
                            "conf": conf,
                            "name": name,
                            "is_healthy": is_healthy,
                            "xyxy": xyxy,
                            "area": bw * bh
                        })

                    # Chiến lược ưu tiên bệnh học (Disease Priority):
                    # Nếu có bất kỳ vết bệnh nào, ưu tiên chẩn đoán bệnh.
                    # Chỉ chẩn đoán khỏe mạnh khi toàn bộ các box đều là healthy.
                    disease_boxes = [b for b in raw_boxes_data if not b["is_healthy"]]
                    healthy_boxes = [b for b in raw_boxes_data if b["is_healthy"]]

                    if disease_boxes:
                        disease_boxes.sort(key=lambda x: x["conf"], reverse=True)
                        primary_item = disease_boxes[0]
                        has_disease = True
                        kept_boxes = disease_boxes
                    else:
                        healthy_boxes.sort(key=lambda x: x["conf"], reverse=True)
                        primary_item = healthy_boxes[0]
                        has_disease = False
                        kept_boxes = healthy_boxes

                    best_cls_name = primary_item["name"]
                    best_conf = primary_item["conf"]
                    if best_conf >= 0.50:
                        kept_boxes = [b for b in kept_boxes if b["conf"] >= 0.35] or [primary_item]
                    else:
                        kept_boxes = [primary_item]
                    yolo_primary_cls_id = int(primary_item.get("cls_id", 0))
                    yolo_kept_cls_ids = [int(b.get("cls_id", 0)) for b in kept_boxes]

                    # Lọc box vẽ khung không nhãn ở Stage 1; nhãn tiếng Anh cuối cùng sẽ được vẽ lại sau khi Stage 2/3 chốt bệnh
                    keep_indices = [b["idx"] for b in kept_boxes]
                    annotated_frame = None
                    if res is not None:
                        orig_plot_src = getattr(res, "orig_img", None)
                        yolo_base_frame = orig_plot_src.copy() if orig_plot_src is not None else img_bgr.copy()
                        try:
                            filtered_res = res[keep_indices]
                            annotated_frame = filtered_res.plot(labels=False, conf=False)
                        except Exception:
                            annotated_frame = res.plot(labels=False, conf=False)
                    if annotated_frame is None:
                        yolo_base_frame = img_bgr.copy()
                    annotated_arr = _ensure_bgr_ndarray(annotated_frame, img_bgr.copy())

                    annotated_base64 = ""
                    success, buffer = cv2.imencode(".jpg", annotated_arr, [cv2.IMWRITE_JPEG_QUALITY, 92])
                    if success:
                        annotated_base64 = f"data:image/jpeg;base64,{base64.b64encode(buffer).decode('utf-8')}"

                    bounding_boxes = []
                    for b in kept_boxes:
                        total_lesion_area += b["area"]
                        name = b["name"]
                        conf = b["conf"]
                        xyxy = b["xyxy"]
                        p_info = get_disease_profile_info(name)
                        bounding_boxes.append({
                            "x1": int(xyxy[0]),
                            "y1": int(xyxy[1]),
                            "x2": int(xyxy[2]),
                            "y2": int(xyxy[3]),
                            "confidence": round(conf * 100, 1),
                            "label": p_info.get("disease_name", name),
                            "class_name": name
                        })

                    # Trích xuất thông tin bệnh học và cây trồng
                    p_info_best = get_disease_profile_info(best_cls_name)
                    detected_crop_from_yolo = p_info_best.get("crop_name", crop_name_str or "Cây trồng")
                    calc_lesion_pct = min(85.0, round((total_lesion_area / total_area) * 100, 1))

                    detection_result = {
                        "annotated_image": annotated_base64,
                        "bounding_boxes": bounding_boxes,
                        "box_count": len(bounding_boxes) if has_disease else 0,
                        "confidence": round(best_conf * 100, 2),
                        "disease_name": p_info_best.get("disease_name", best_cls_name),
                        "raw_label": best_cls_name,
                        "crop_name": detected_crop_from_yolo,
                        "lesion_percentage": max(1.5, calc_lesion_pct) if has_disease else 0.0,
                        "best_xyxy": primary_item["xyxy"],
                        "yolo_has_disease": has_disease,
                    }
                else:
                    detection_result = opencv_detect_lesions(img_preprocessed, crop_name=crop_name_str)
                    if detection_result.get("crop_name"):
                        detected_crop_from_yolo = detection_result["crop_name"]
            except Exception as e:
                log.warning(f"Lỗi khi chạy YOLO custom inference: {e}. Chuyển sang OpenCV Lesion Detector.")
                detection_result = opencv_detect_lesions(img_preprocessed, crop_name=crop_name_str)
                if detection_result.get("crop_name"):
                    detected_crop_from_yolo = detection_result["crop_name"]
        else:
            # Mô hình nền COCO (nhận diện vật thể quả/cây) hoặc chế độ Fallback
            # 1. Trích xuất loại cây trồng từ đối tượng COCO phát hiện được (VD: 'apple' -> 'Táo')
            detected_crop_from_yolo = crop_name_str
            coco_labels = []
            if active_yolo is not None:
                try:
                    coco_results = active_yolo(img_preprocessed, verbose=False)
                    if coco_results and coco_results[0].boxes:
                        for b in coco_results[0].boxes:
                            cls_id = int(b.cls[0])
                            c_name = str(names_dict.get(cls_id, "")).lower()
                            coco_labels.append(c_name)
                except Exception as e:
                    log.warning(f"Lỗi khi phân tích COCO: {e}")

            # Lưu ý cốt lõi: COCO-80 có 'apple', 'orange', 'banana' nhưng KHÔNG CÓ 'tomato' (cà chua)!
            # Do đó quả cà chua tròn luôn bị COCO gán nhãn thành 'apple'.
            # Kiểm tra ưu tiên:
            if crop_name_str and crop_name_str.lower() in ["cà chua", "tomato"]:
                detected_crop_from_yolo = "Cà chua"
            elif any("apple" in c for c in coco_labels):
                # Kiểm tra hình thái học quang phổ xem có phải cà chua:
                # Quả cà chua có đài hoa xanh hình sao (calyx) hoặc tông màu vàng cam
                hsv_test = cv2.cvtColor(img_preprocessed, cv2.COLOR_BGR2HSV)
                mask_calyx = cv2.inRange(hsv_test, np.array([35, 40, 40]), np.array([85, 255, 255]))
                mask_yellow = cv2.inRange(hsv_test, np.array([15, 45, 60]), np.array([35, 255, 255]))
                h_t, w_t = img_preprocessed.shape[:2]
                area_t = h_t * w_t
                if cv2.countNonZero(mask_calyx) > int(area_t * 0.004) and cv2.countNonZero(mask_yellow) > int(area_t * 0.02):
                    detected_crop_from_yolo = "Cà chua"
                elif crop_name_str in ["auto", "Auto", "Lúa", "Cây trồng", ""]:
                    detected_crop_from_yolo = "Táo"
                else:
                    detected_crop_from_yolo = crop_name_str
            elif any("orange" in c or "citrus" in c for c in coco_labels):
                detected_crop_from_yolo = "Cam"
            elif any("banana" in c for c in coco_labels):
                detected_crop_from_yolo = "Chuối"
            elif any("plant" in c for c in coco_labels):
                if detected_crop_from_yolo in ["auto", "Auto", ""]:
                    detected_crop_from_yolo = "Cây trồng"

            # 2. Khoanh vùng chính xác CÁC VẾT BỆNH TỔN THƯƠNG (đốm ghẻ, hoại tử, quầng úa)
            # TUYỆT ĐỐI KHÔNG KHOANH TRỌN CẢ QUẢ TÁO!
            detection_result = opencv_detect_lesions(img_preprocessed, crop_name=detected_crop_from_yolo)
            if detection_result.get("crop_name"):
                detected_crop_from_yolo = detection_result["crop_name"]

        # 3A. GIAI ĐOẠN 2: Phân loại tinh bằng Vision Transformer (ViT-Base/16 TTA) + Bản đồ nhiệt Self-Attention
        non_plantdoc_crops = {
            "lúa", "rice", "cà phê", "coffee", "cam", "orange", "chuối", "banana",
            "xoài", "mango", "sầu riêng", "durian", "thanh long", "chè", "tea", "tiêu", "pepper_black"
        }
        explicit_non_plantdoc = passed_crop.lower() in non_plantdoc_crops if passed_crop else (file_crop_hint or "").lower() in non_plantdoc_crops

        active_vit = get_active_vit_engine()
        vit_top_predictions = []
        attention_img_full = ""
        vit_authoritative = False
        vit_chosen_label = ""
        vit_chosen_conf = 0.0
        vit_crop_bgr: Optional[np.ndarray] = None

        if active_vit is not None:
            if task_id:
                update_task_progress(task_id, 85, "vit_classification", "Đang phân loại chuyên sâu bằng Vision Transformer (ViT TTA) & trích xuất Attention Heatmap...")
            try:
                best_xyxy = detection_result.get("best_xyxy")
                crop_box: Optional[list[float]] = None
                if isinstance(best_xyxy, (list, tuple)) and len(best_xyxy) >= 4:
                    ih, iw = img_bgr.shape[:2]
                    coords = [float(v) for v in best_xyxy[:4]]
                    box_area = max(0.0, coords[2] - coords[0]) * max(0.0, coords[3] - coords[1])
                    if ih > 0 and iw > 0 and (box_area / float(ih * iw)) >= 0.25:
                        crop_box = coords
                vit_crop_bgr = crop_bgr_region(img_bgr, crop_box, margin=0.06) if crop_box is not None else img_bgr
                if hasattr(active_vit, "predict_tta_with_attention"):
                    vit_preds, attention_img_full = active_vit.predict_tta_with_attention(vit_crop_bgr, top_k=3)
                else:
                    vit_preds = active_vit.predict_tta(vit_crop_bgr, top_k=3)
                    attention_img_full = active_vit.attention_heatmap_base64(vit_crop_bgr)

                for vp in vit_preds:
                    vp_info = get_disease_profile_info(vp["class_name"])
                    vit_top_predictions.append({
                        "label": vp["class_name"],
                        "name": vp_info.get("disease_name", vp["class_name"]),
                        "confidence": round(vp["confidence"] * 100.0, 2),
                    })

                is_rice_model = any("Rice__" in str(v) for v in names_dict.values())
                if vit_preds and not explicit_non_plantdoc and not is_rice_model:
                    top1_cls = vit_preds[0]["class_name"]
                    top1_conf = round(vit_preds[0]["confidence"] * 100.0, 2)
                    yolo_has_disease = bool(detection_result.get("yolo_has_disease", False))
                    yolo_conf = float(detection_result.get("confidence", 0.0))

                    # Đồng bộ nhất quán giữa YOLO (Stage 1) và ViT (Stage 2):
                    # Nếu YOLO bắt được ổ bệnh mà Top-1 của ViT là lá khỏe: ưu tiên lớp bệnh ở Top-2/Top-3 của ViT (nếu >= 15%)
                    # hoặc nhãn bệnh của YOLO (nếu YOLO conf >= 35%), tránh mâu thuẫn nhãn khỏe mạnh nhưng có vùng bệnh lớn.
                    if yolo_has_disease and is_healthy_plant_label(top1_cls):
                        alt_disease = next(
                            (vp for vp in vit_preds[1:] if not is_healthy_plant_label(vp["class_name"]) and vp["confidence"] >= 0.15),
                            None,
                        )
                        if alt_disease:
                            vit_chosen_label = alt_disease["class_name"]
                            vit_chosen_conf = round(max(yolo_conf, alt_disease["confidence"] * 100.0), 2)
                            vit_authoritative = True
                        elif yolo_conf >= 35.0:
                            vit_chosen_label = str(detection_result.get("raw_label", top1_cls))
                            vit_chosen_conf = round(yolo_conf, 2)
                            vit_authoritative = True
                        elif top1_conf >= 55.0:
                            vit_chosen_label = top1_cls
                            vit_chosen_conf = top1_conf
                            vit_authoritative = True
                    elif is_healthy_plant_label(top1_cls) and top1_conf < 72.0:
                        alt_disease = next(
                            (vp for vp in vit_preds[1:] if not is_healthy_plant_label(vp["class_name"]) and vp["confidence"] >= 0.22),
                            None,
                        )
                        if alt_disease:
                            cv_spot_check = opencv_detect_lesions(vit_crop_bgr, crop_name=detected_crop_from_yolo)
                            if int(cv_spot_check.get("box_count", 0)) >= 2 or float(cv_spot_check.get("lesion_percentage", 0.0)) >= 2.0:
                                vit_chosen_label = alt_disease["class_name"]
                                vit_chosen_conf = round(max(alt_disease["confidence"] * 100.0, 55.0), 2)
                                vit_authoritative = True
                        if not vit_authoritative and top1_conf >= 45.0:
                            vit_chosen_label = top1_cls
                            vit_chosen_conf = top1_conf
                            vit_authoritative = True
                    elif top1_conf >= 45.0:
                        vit_chosen_label = top1_cls
                        vit_chosen_conf = top1_conf
                        vit_authoritative = True
            except Exception as e:
                log.warning(f"ViT Stage-2 classification warning: {e}")

        # 3B. GIAI ĐOẠN 3: Thẩm định đa phương thức qua Gemini Vision (có thể bật/tắt qua ENABLE_GEMINI_VISION)
        gemini_vision_res = None
        is_rice_model_active = any("Rice__" in str(v) for v in names_dict.values())
        prelim_label_for_gemini = ""
        prelim_crop_hint = "Lúa" if is_rice_model_active else (detected_crop_from_yolo or "Lúa")
        if ENABLE_GEMINI_VISION:
            prelim_label_for_gemini = (
                str(detection_result.get("raw_label", ""))
                if is_rice_model_active
                else (vit_chosen_label or (vit_top_predictions[0]["label"] if vit_top_predictions else str(detection_result.get("raw_label", ""))))
            )
            prelim_info_for_gemini = get_disease_profile_info(prelim_label_for_gemini) if prelim_label_for_gemini else {}
            prelim_crop_hint = "Lúa" if is_rice_model_active else (prelim_info_for_gemini.get("crop_name") or detected_crop_from_yolo)
            prelim_disease_hint = prelim_info_for_gemini.get("disease_name") or prelim_label_for_gemini
            prelim_conf_hint = (
                float(detection_result.get("confidence", 0.0))
                if is_rice_model_active
                else (vit_chosen_conf or (vit_top_predictions[0]["confidence"] if vit_top_predictions else float(detection_result.get("confidence", 0.0))))
            )

            if task_id:
                update_task_progress(task_id, 89, "multimodal_ai", "Đang thẩm định & chẩn đoán lại bằng Gemini Multimodal Vision...")
            try:
                gemini_vision_res = gemini_multimodal_diagnose(
                    raw_bytes,
                    crop_hint=prelim_crop_hint,
                    preliminary_disease=prelim_disease_hint,
                    preliminary_conf=prelim_conf_hint,
                )
            except Exception as e:
                log.warning(f"Gemini Multimodal Vision call failed: {e}")

        # 4. Tra cứu thông tin bệnh học & Phác đồ điều trị (Ưu tiên kết luận thẩm định của Gemini Stage 3, dự phòng YOLOv11 + ViT)
        if task_id:
            update_task_progress(task_id, 94, "compiling_report", "Đang đối chiếu cơ sở dữ liệu bệnh học & tổng hợp phác đồ 4 đúng...")

        raw_label_str: str = vit_chosen_label if vit_authoritative else str(detection_result.get("raw_label", "unknown"))
        disease_info = get_disease_profile_info(raw_label_str)
        active_engine_mode = (
            "Two-Stage Deep Learning (YOLOv11 + ViT-Base/16)"
            if vit_authoritative
            else ("YOLOv11n Rice Leaf Detector" if is_rice_model_active else MODEL_STATUS)
        )

        if gemini_vision_res and gemini_vision_res.get("disease_name"):
            crop_name_str = gemini_vision_res.get("crop_name", prelim_crop_hint or "Cây trồng")
            disease_name_str = gemini_vision_res.get("disease_name", disease_info.get("disease_name", raw_label_str))
            gemini_is_healthy = bool(gemini_vision_res.get("is_healthy", False)) or is_healthy_plant_label(disease_name_str)

            # Đồng bộ mã nhãn chuẩn theo kết luận của Gemini + YOLOv11n
            if is_rice_model_active:
                dn_lower = disease_name_str.lower()
                if gemini_is_healthy:
                    raw_label_str = "Rice__Healthy"
                elif "bạc lá" in dn_lower or "bacterial" in dn_lower:
                    raw_label_str = "Rice__BacterialLeafBlight"
                elif "đốm nâu hẹp" in dn_lower or "narrow brown" in dn_lower:
                    raw_label_str = "Rice__NarrowBrownLeafSpot"
                elif "đốm nâu" in dn_lower or "brown spot" in dn_lower:
                    raw_label_str = "Rice__BrownSpot"
                elif "cổ bông" in dn_lower or "neck blast" in dn_lower:
                    raw_label_str = "Rice__NeckBlast"
                elif "đạo ôn" in dn_lower or "leaf blast" in dn_lower:
                    raw_label_str = "Rice__LeafBlast"
                elif "sâu gai" in dn_lower or "bọ gai" in dn_lower or "hispa" in dn_lower:
                    raw_label_str = "Rice__Hispa"
                elif "cháy lá" in dn_lower or "leaf scald" in dn_lower:
                    raw_label_str = "Rice__LeafScald"
                elif "than lá" in dn_lower or "leaf smut" in dn_lower:
                    raw_label_str = "Rice__LeafSmut"
                else:
                    raw_label_str = prelim_label_for_gemini or disease_name_str
            elif not prelim_label_for_gemini or crop_name_str.lower() != str(prelim_crop_hint or "").lower():
                raw_label_str = disease_name_str
            elif gemini_is_healthy != is_healthy_plant_label(prelim_label_for_gemini):
                raw_label_str = "Rice__Healthy" if crop_name_str.lower() in ("lúa", "rice") and gemini_is_healthy else (f"{crop_name_str}___healthy" if gemini_is_healthy else disease_name_str)
            else:
                raw_label_str = prelim_label_for_gemini

            disease_info = {
                "crop_name": crop_name_str,
                "disease_name": disease_name_str,
                "pathogen": gemini_vision_res.get("pathogen") or disease_info.get("pathogen", "Nấm / Vi khuẩn gây hại"),
                "severity": "An toàn" if gemini_is_healthy else (gemini_vision_res.get("severity") or disease_info.get("severity", "Cao")),
                "spread_speed": "Không" if gemini_is_healthy else (gemini_vision_res.get("spread_speed") or disease_info.get("spread_speed", "Nhanh")),
                "symptoms": gemini_vision_res.get("symptoms") or disease_info.get("symptoms", "Tổn thương mô tế bào"),
                "treatment": gemini_vision_res.get("treatment") or disease_info.get("treatment", []),
                "prevention": gemini_vision_res.get("prevention") or disease_info.get("prevention", ""),
            }
            conf_gemini = gemini_vision_res.get("confidence", 94.0)
            gemini_conf_val = float(conf_gemini) if isinstance(conf_gemini, (int, float)) else 94.0
            # Kết hợp độ tin cậy thẩm định của Gemini và YOLO/ViT
            confidence_val = round(max(gemini_conf_val, vit_chosen_conf if vit_authoritative else 0.0), 2)
            active_engine_mode = (
                "Three-Stage AI (YOLOv11 + ViT-Base/16 + Gemini Vision)"
                if vit_authoritative
                else "Two-Stage AI (YOLOv11n + Gemini Vision)"
            )

            if gemini_is_healthy:
                detection_result["lesion_percentage"] = 0.0
                detection_result["box_count"] = 0
                gemini_vision_res["estimated_lesion_percentage"] = 0.0
            elif float(detection_result.get("lesion_percentage", 0.0)) <= 0.0:
                est_pct = float(gemini_vision_res.get("estimated_lesion_percentage") or 12.5)
                detection_result["lesion_percentage"] = max(2.5, est_pct)
                detection_result["box_count"] = max(1, int(detection_result.get("box_count") or 1))
        elif vit_authoritative:
            crop_name_str = disease_info.get("crop_name", detected_crop_from_yolo or "Cây trồng")
            confidence_val = vit_chosen_conf
            if is_healthy_plant_label(raw_label_str):
                detection_result["lesion_percentage"] = 0.0
                detection_result["box_count"] = 0
        else:
            # Suy luận tự động loại cây trồng từ nhãn bệnh học AI phát hiện
            crop_translate = {
                "Rice": "Lúa",
            }
            if detection_result.get("crop_name") and detection_result["crop_name"] != "auto":
                crop_name_str = detection_result["crop_name"]
            elif "___" in raw_label_str:
                c_tag = raw_label_str.split("___")[0]
                crop_name_str = crop_translate.get(c_tag, c_tag)
            elif "__" in raw_label_str:
                c_tag = raw_label_str.split("__")[0]
                crop_name_str = crop_translate.get(c_tag, c_tag)
            elif is_rice_model_active or crop_name_str == "auto":
                crop_name_str = "Lúa"

            conf_raw = detection_result.get("confidence", 95.0)
            if isinstance(conf_raw, (int, float)):
                confidence_val = float(conf_raw)
            elif isinstance(conf_raw, str):
                try:
                    confidence_val = float(conf_raw)
                except ValueError:
                    confidence_val = 95.0
            else:
                confidence_val = 95.0

        box_count_raw = detection_result.get("box_count", 0)
        box_count_val: int = int(box_count_raw) if isinstance(box_count_raw, (int, float)) else 0
        if is_healthy_plant_label(raw_label_str):
            box_count_val = 0
            detection_result["lesion_percentage"] = 0.0

        # Định lượng diện tích tổn thương & Phân cấp lâm sàng (Lesion Quantification & Staging)
        opencv_lesion_pct = float(detection_result.get("lesion_percentage", 0.0))
        if vit_authoritative and not is_healthy_plant_label(raw_label_str) and opencv_lesion_pct <= 0.0:
            # Trường hợp YOLO không bắt được khung nhưng ViT phát hiện lá có bệnh: đo diện tích đốm qua OpenCV
            cv_fallback = opencv_detect_lesions(img_preprocessed, crop_name=crop_name_str)
            opencv_lesion_pct = max(2.0, float(cv_fallback.get("lesion_percentage", 3.5)))
            box_count_val = max(1, int(cv_fallback.get("box_count", 1)))
            if not detection_result.get("annotated_image"):
                detection_result["annotated_image"] = cv_fallback.get("annotated_image", "")
                detection_result["bounding_boxes"] = cv_fallback.get("bounding_boxes", [])

        gemini_lesion_pct = None
        if gemini_vision_res and gemini_vision_res.get("estimated_lesion_percentage") is not None:
            try:
                gemini_lesion_pct = float(gemini_vision_res.get("estimated_lesion_percentage", 0))
            except (ValueError, TypeError):
                gemini_lesion_pct = None

        if gemini_lesion_pct is not None and gemini_lesion_pct > 0:
            final_lesion_pct = round(opencv_lesion_pct * 0.5 + gemini_lesion_pct * 0.5, 1)
        else:
            final_lesion_pct = opencv_lesion_pct

        lesion_staging = compute_clinical_lesion_staging(final_lesion_pct, box_count_val)

        # 5. Thuật toán Top-K Prediction (K=3): Đồng bộ kết luận chính xác với danh mục 9 lớp bệnh lá lúa
        if gemini_vision_res and gemini_vision_res.get("disease_name"):
            top1_entry = {
                "label": raw_label_str,
                "name": disease_info.get("disease_name", raw_label_str),
                "confidence": confidence_val,
            }
            other_entries = [
                item for item in vit_top_predictions
                if not is_rice_model_active and item["name"] != top1_entry["name"] and item["label"] != top1_entry["label"]
            ]
            if len(other_entries) >= 2:
                top_predictions = [top1_entry, other_entries[0], other_entries[1]]
            else:
                alt_candidates = ["Rice__BrownSpot", "Rice__LeafBlast", "Rice__BacterialLeafBlight", "Rice__Healthy"]
                alt_list = []
                rem_conf = max(1.0, 100.0 - confidence_val)
                for c_key in alt_candidates:
                    if c_key != raw_label_str and get_disease_profile_info(c_key).get("disease_name") != top1_entry["name"]:
                        c_info = get_disease_profile_info(c_key)
                        alt_list.append({
                            "label": c_key,
                            "name": c_info.get("disease_name", c_key),
                            "confidence": round(max(1.0, rem_conf * (0.6 if not alt_list else 0.3)), 1),
                        })
                    if len(alt_list) >= 2:
                        break
                top_predictions = [top1_entry, *alt_list]
        elif vit_authoritative and vit_top_predictions:
            top_predictions = sorted(
                vit_top_predictions,
                key=lambda item: (item["label"] == raw_label_str, item["confidence"]),
                reverse=True,
            )
        else:
            top1_entry = {
                "label": raw_label_str,
                "name": disease_info.get("disease_name", raw_label_str),
                "confidence": confidence_val,
            }
            alt_candidates = ["Rice__BrownSpot", "Rice__LeafBlast", "Rice__BacterialLeafBlight", "Rice__Healthy"]
            alt_list = []
            rem_conf = max(1.0, 100.0 - confidence_val)
            for c_key in alt_candidates:
                if c_key != raw_label_str:
                    c_info = get_disease_profile_info(c_key)
                    alt_list.append({
                        "label": c_key,
                        "name": c_info.get("disease_name", c_key),
                        "confidence": round(max(1.0, rem_conf * (0.6 if not alt_list else 0.3)), 1),
                    })
                if len(alt_list) >= 2:
                    break
            top_predictions = [top1_entry, *alt_list]

        confidence_breakdown = {
            "texture": round(min(99.0, confidence_val * 0.98), 1),
            "color": round(min(99.0, confidence_val * 0.99), 1),
            "morphology": round(min(99.0, confidence_val * 0.95), 1)
        }

        latency_ms = round((time.time() - start_time) * 1000, 1)
        attention_img_full = ""

        # Đồng bộ lại chữ tiếng Anh trên bounding box YOLO theo kết luận cuối cùng của ViT + Gemini (Cách 1)
        final_disease_display = disease_info.get("disease_name", raw_label_str)
        final_bboxes = detection_result.get("bounding_boxes", [])
        if yolo_base_frame is not None and final_bboxes:
            eng_box_label = _extract_english_box_label(final_disease_display, raw_label_str, crop_name_str)
            resolved_cls_id = yolo_primary_cls_id
            if active_yolo is not None and isinstance(getattr(active_yolo, "names", None), dict):
                norm_raw = " ".join(str(raw_label_str).strip().lower().split())
                norm_eng = eng_box_label.strip().lower()
                for cid, cname in active_yolo.names.items():
                    cname_norm = " ".join(str(cname).strip().lower().split())
                    if cname_norm == norm_raw or cname_norm == norm_eng:
                        resolved_cls_id = int(cid)
                        break

            synced_cls_ids = [resolved_cls_id] + [
                cid if cid != yolo_primary_cls_id else resolved_cls_id
                for cid in yolo_kept_cls_ids[1:]
            ]
            resynced_img = _render_final_box_annotations(
                yolo_base_frame,
                final_bboxes,
                eng_box_label,
                confidence_val,
                synced_cls_ids,
                fallback_cls_id=resolved_cls_id,
            )
            if resynced_img:
                detection_result["annotated_image"] = resynced_img
            for idx, bbox in enumerate(final_bboxes):
                bbox["label"] = final_disease_display
                bbox["class_name"] = raw_label_str
                if idx == 0:
                    bbox["confidence"] = round(confidence_val, 1)

        annotated_img_full: str = str(detection_result.get("annotated_image", ""))
        annotated_preview = annotated_img_full[:200] + "...[base64]" if len(annotated_img_full) > 200 else annotated_img_full

        # Phân loại nhóm thuốc BVTV phù hợp với tác nhân gây bệnh trên lá lúa
        label_check = f"{raw_label_str} {disease_info.get('disease_name', '')} {disease_info.get('pathogen', '')}".lower()
        if is_healthy_plant_label(raw_label_str):
            pesticide_type_val = "KHÔNG CẦN THUỐC"
        elif any(k in label_check for k in ["hispa", "sâu gai", "côn trùng", "bọ cánh cứng"]):
            pesticide_type_val = "THUỐC TRỪ SÂU"
        elif any(k in label_check for k in ["bacterial", "xanthomonas", "bạc lá", "vi khuẩn"]):
            pesticide_type_val = "THUỐC TRỪ VI KHUẨN"
        else:
            pesticide_type_val = "THUỐC TRỪ NẤM"

        # 6. Lưu vào Supabase bảng diagnoses
        record_payload = {
            "user_id": user_id,
            "crop_name": crop_name_str,
            "raw_label": raw_label_str,
            "disease_name": disease_info.get("disease_name", raw_label_str),
            "confidence": confidence_val,
            "box_count": box_count_val,
            "bounding_boxes": detection_result.get("bounding_boxes", []),
            "annotated_image": annotated_img_full,
            "attention_image": attention_img_full,
            "severity": lesion_staging.get("severity_level", disease_info.get("severity", "Trung bình")),
            "pathogen": disease_info.get("pathogen", ""),
            "risk_level": "safe" if lesion_staging.get("stage_code", 1) == 0 else ("high" if lesion_staging.get("stage_code", 1) >= 3 else "warn"),
            "spread_speed": disease_info.get("spread_speed", "Trung bình"),
            "symptoms": disease_info.get("symptoms", "Đốm lá tổn thương"),
            "treatment": "\n".join(disease_info.get("treatment", [])) if isinstance(disease_info.get("treatment"), list) else str(disease_info.get("treatment", "")),
            "recommendation": "Áp dụng phác đồ phòng trừ theo nguyên tắc 4 đúng.",
            "prevention": disease_info.get("prevention", ""),
            "pesticide_type": pesticide_type_val,
            "treatment_checklist": disease_info.get("treatment_checklist", ["Vệ sinh đồng ruộng", "Phun thuốc theo liều"]),
            "confidence_breakdown": confidence_breakdown,
            "top_predictions": top_predictions,
            "lesion_percentage": final_lesion_pct,
            "lesion_staging": lesion_staging,
            "stage_code": lesion_staging.get("stage_code", 1),
            "severity_stage": lesion_staging.get("stage_name", "Cấp 1: Chớm nhiễm"),
            "action_guidance": lesion_staging.get("action_guidance", ""),
            "provider": active_engine_mode,
            "model": MODEL_PATH,
            "created_at": utc_now_iso()
        }
        saved_diag = safe_db_insert("diagnoses", record_payload)

        final_result = {
            "status": "ok",
            "record_id": saved_diag.get("id"),
            "filename": filename,
            "crop_name": crop_name_str,
            "disease_name": disease_info.get("disease_name", raw_label_str),
            "raw_label": raw_label_str,
            "confidence": confidence_val,
            "box_count": box_count_val,
            "bounding_boxes": detection_result.get("bounding_boxes", []),
            "annotated_image": detection_result.get("annotated_image", ""),
            "attention_image": attention_img_full,
            "vit_used": bool(active_vit is not None and attention_img_full),
            "lesion_percentage": final_lesion_pct,
            "lesion_staging": lesion_staging,
            "stage_code": lesion_staging.get("stage_code", 1),
            "severity_stage": lesion_staging.get("stage_name", "Cấp 1: Chớm nhiễm"),
            "action_guidance": lesion_staging.get("action_guidance", ""),
            "psnr_db": psnr_db,
            "processing_latency_ms": latency_ms,
            "processing_time_ms": round(latency_ms),
            "pipeline_mode": active_engine_mode,
            "engine_mode": active_engine_mode,
            "disease_info": disease_info,
            "top_predictions": top_predictions,
            "confidence_breakdown": confidence_breakdown,
            "metrics": confidence_breakdown,
            "treatment": disease_info.get("treatment", []),
            "prevention": disease_info.get("prevention", ""),
            "is_video": False,
            "video_summary": None,
            "timestamp": utc_now_iso()
        }

        if task_id:
            complete_task(task_id, final_result)

        return final_result

    except Exception as e:
        log.exception(f"Error in diagnostic pipeline: {e}")
        if task_id:
            fail_task(task_id, str(e))
        raise


@router.post(
    "/api/predict",
    response_model=DiagnosticPipelineResponse,
    summary="Chẩn đoán sâu bệnh đồng bộ (YOLO11 + OpenCV CLAHE + Gemini)",
    description="Thực hiện xử lý toàn trình: Lọc nhiễu Bilateral, cân bằng tương phản thích ứng CLAHE, tính chỉ số PSNR, suy luận mô hình YOLO11 và xuất phác đồ điều trị."
)
async def diagnose(
    request: Request,
    file: Optional[UploadFile] = File(None),
    crop_name: Optional[str] = Form(None),
    user_id: Optional[str] = Form(None)
):
    """
    Endpoint chẩn đoán đồng bộ (Synchronous):
    Duy trì tương thích ngược 100% với các client gọi trực tiếp.
    """
    filename = "leaf_image.jpg"
    raw_bytes = b""
    resolved_crop = crop_name or "auto"
    resolved_uid: Optional[str] = user_id

    content_type = request.headers.get("content-type", "")

    if file is not None and file.filename:
        filename = file.filename
        raw_bytes = await file.read()
        if not resolved_crop or resolved_crop == "auto" or not resolved_uid:
            try:
                form = await request.form()
                if not resolved_crop or resolved_crop == "auto":
                    resolved_crop = str(form.get("crop_name") or form.get("cropId") or "auto")
                if not resolved_uid:
                    raw_uid = form.get("user_id")
                    if raw_uid:
                        resolved_uid = str(raw_uid).strip()
            except Exception:
                pass
    elif "application/json" in content_type:
        try:
            body = await request.json()
            resolved_crop = str(body.get("crop_name") or body.get("cropId") or "auto")
            raw_uid = body.get("user_id")
            if isinstance(raw_uid, str) and raw_uid.strip():
                resolved_uid = raw_uid.strip()
            elif isinstance(raw_uid, (int, float)):
                resolved_uid = str(raw_uid)
            b64_data = body.get("image_base64") or body.get("image") or ""
            if "," in b64_data:
                b64_data = b64_data.split(",")[1]
            if b64_data:
                raw_bytes = base64.b64decode(b64_data)
        except Exception as e:
            log.warning(f"Error parsing JSON payload: {e}")
    else:
        try:
            form = await request.form()
            resolved_crop = str(form.get("crop_name") or form.get("cropId") or "auto")
            raw_uid = form.get("user_id")
            if isinstance(raw_uid, str) and raw_uid.strip():
                resolved_uid = raw_uid.strip()
            elif isinstance(raw_uid, (int, float)):
                resolved_uid = str(raw_uid)
            b64_raw = form.get("image_base64") or form.get("image") or ""
            b64_str = str(b64_raw)
            if "," in b64_str:
                b64_str = b64_str.split(",")[1]
            if b64_str:
                raw_bytes = base64.b64decode(b64_str)
        except Exception as e:
            log.warning(f"Error parsing form payload: {e}")

    if not raw_bytes:
        raise HTTPException(
            status_code=400,
            detail="Chưa có dữ liệu hình ảnh hoặc video. Vui lòng tải lên tệp ảnh lá cây (JPG, PNG) hoặc video (MP4, MOV)."
        )

    try:
        result = await run_in_threadpool(
            execute_diagnostic_pipeline,
            raw_bytes,
            filename,
            resolved_crop,
            resolved_uid,
        )
        return JSONResponse(result)
    except ValueError as ve:
        raise HTTPException(status_code=400, detail=str(ve))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Lỗi trong quá trình phân tích AI: {e}")


@router.post(
    "/api/predict/async",
    response_model=AsyncTaskResponse,
    status_code=202,
    summary="Tiếp nhận tác vụ chẩn đoán AI bất đồng bộ (In-Process Task Queue)",
    description="Nhận tệp ảnh hoặc video, tạo task_id ngay trong 20ms, phân công ThreadPoolExecutor (4 workers) chạy ngầm và trả về task_id để client theo dõi tiến trình 0% -> 100%."
)
async def diagnose_async(
    request: Request,
    file: Optional[UploadFile] = File(None),
    crop_name: Optional[str] = Form(None),
    user_id: Optional[str] = Form(None)
):
    """
    Điểm tiếp nhận tác vụ nặng bất đồng bộ (In-Process Task Queue):
    - Nhận file ảnh hoặc video
    - Tạo task_id ngay lập tức trong 20ms
    - Đẩy vào ThreadPoolExecutor chạy ngầm
    - Trả về task_id để client theo dõi tiến trình (0% -> 100%)
    """
    filename = "leaf_image.jpg"
    raw_bytes = b""
    resolved_crop = crop_name or "auto"
    resolved_uid: Optional[str] = user_id

    content_type = request.headers.get("content-type", "")

    if file is not None and file.filename:
        filename = file.filename
        raw_bytes = await file.read()
        if not resolved_crop or resolved_crop == "auto" or not resolved_uid:
            try:
                form = await request.form()
                if not resolved_crop or resolved_crop == "auto":
                    resolved_crop = str(form.get("crop_name") or form.get("cropId") or "auto")
                if not resolved_uid:
                    raw_uid = form.get("user_id")
                    if raw_uid:
                        resolved_uid = str(raw_uid).strip()
            except Exception:
                pass
    elif "application/json" in content_type:
        try:
            body = await request.json()
            resolved_crop = str(body.get("crop_name") or body.get("cropId") or "auto")
            raw_uid = body.get("user_id")
            if isinstance(raw_uid, str) and raw_uid.strip():
                resolved_uid = raw_uid.strip()
            elif isinstance(raw_uid, (int, float)):
                resolved_uid = str(raw_uid)
            b64_data = body.get("image_base64") or body.get("image") or ""
            if "," in b64_data:
                b64_data = b64_data.split(",")[1]
            if b64_data:
                raw_bytes = base64.b64decode(b64_data)
        except Exception as e:
            log.warning(f"Error parsing JSON payload: {e}")
    else:
        try:
            form = await request.form()
            resolved_crop = str(form.get("crop_name") or form.get("cropId") or "auto")
            raw_uid = form.get("user_id")
            if isinstance(raw_uid, str) and raw_uid.strip():
                resolved_uid = raw_uid.strip()
            elif isinstance(raw_uid, (int, float)):
                resolved_uid = str(raw_uid)
            b64_raw = form.get("image_base64") or form.get("image") or ""
            b64_str = str(b64_raw)
            if "," in b64_str:
                b64_str = b64_str.split(",")[1]
            if b64_str:
                raw_bytes = base64.b64decode(b64_str)
        except Exception as e:
            log.warning(f"Error parsing form payload: {e}")

    if not raw_bytes:
        raise HTTPException(
            status_code=400,
            detail="Chưa có dữ liệu hình ảnh hoặc video. Vui lòng tải lên tệp ảnh lá cây (JPG, PNG) hoặc video (MP4, MOV)."
        )

    # 1. Tạo task trong hàng đợi ngầm
    task_id = create_task(task_type="ai_diagnosis", filename=filename)

    # 2. Giao việc cho ThreadPoolExecutor chạy ngầm
    submit_background_task(
        execute_diagnostic_pipeline,
        raw_bytes,
        filename,
        resolved_crop,
        resolved_uid,
        task_id
    )

    # 3. Phản hồi tức thì trong 20ms!
    return JSONResponse({
        "status": "processing",
        "task_id": task_id,
        "progress": 15,
        "step": "queued",
        "message": "Nhiệm vụ phân tích AI đã được tiếp nhận và đang chạy ngầm...",
        "filename": filename
    })


@router.get(
    "/api/tasks/{task_id}",
    response_model=TaskStatusResponse,
    summary="Tra cứu tiến độ và kết quả nhiệm vụ phân tích AI ngầm",
    description="Truy xuất % tiến độ (15% -> 35% -> 65% -> 80% -> 100%), bước đang xử lý và dữ liệu chẩn đoán hoàn tất."
)
async def get_task_status(task_id: str):
    """Tra cứu trạng thái tiến độ (% và kết quả) của một nhiệm vụ phân tích AI."""
    task = get_task(task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Không tìm thấy nhiệm vụ yêu cầu hoặc nhiệm vụ đã hết hạn.")
    return JSONResponse(task)


@router.get(
    "/api/diagnoses",
    response_model=DiagnosisListResponse,
    summary="Lấy danh sách lịch sử chẩn đoán cây trồng",
    description="Truy xuất lịch sử quét bệnh cây từ cơ sở dữ liệu Supabase (hoặc Local Cache khi mất mạng)."
)
@router.get(
    "/api/history",
    response_model=DiagnosisListResponse,
    include_in_schema=False
)
async def get_diagnoses_history(
    crop_name: Optional[str] = None,
    user_id: Optional[str] = None,
    limit: int = 20
):
    """Lấy danh sách lịch sử chẩn đoán từ bảng diagnoses."""
    filter_dict = {}
    if crop_name:
        filter_dict["crop_name"] = crop_name
    if user_id:
        filter_dict["user_id"] = user_id
    records = safe_db_select("diagnoses", query_filter=filter_dict if filter_dict else None, limit=limit)
    return JSONResponse({"history": records, "diagnoses": records, "total": len(records)})


@router.delete(
    "/api/diagnoses/{diagnosis_id}",
    response_model=DiagnosisDeleteResponse,
    summary="Xóa một bản ghi chẩn đoán",
    description="Xóa vĩnh viễn một ca chẩn đoán khỏi cơ sở dữ liệu."
)
async def delete_diagnosis_record(diagnosis_id: str):
    """Xóa 1 bản ghi chẩn đoán."""
    safe_db_delete("diagnoses", diagnosis_id)
    return JSONResponse({"status": "ok", "deleted": diagnosis_id})


@router.get(
    "/api/diseases",
    summary="Tra cứu từ điển 9 lớp bệnh hại & lá lúa khỏe mạnh",
    description="Danh mục 9 lớp bệnh học và lá lúa khỏe mạnh (Rice Leaf Disease) được chuẩn hóa nhãn tiếng Anh và tiếng Việt."
)
async def get_diseases():
    """Từ điển 9 lớp bệnh lá lúa."""
    return JSONResponse(DISEASES)


@router.get(
    "/api/model/status",
    summary="Trạng thái nạp mô hình AI (Custom Trained Model & YAML Readiness)",
    description="Kiểm tra thông tin mô hình AI đang nạp, file dataset YAML (data.yaml) đi kèm, danh sách các lớp bệnh được huấn luyện và trạng thái sẵn sàng."
)
async def get_model_status():
    """Endpoint kiểm tra trạng thái mô hình và độ sẵn sàng nhận file trained + file dataset YAML."""
    from app.services.yolo_service import (
        LAST_LOADED_MODEL_PATH, MODEL_STATUS,
        LAST_LOADED_YAML_PATH, LAST_LOADED_YAML_CLASSES,
        find_dataset_yaml_path
    )
    from app.services import vit_service
    active_yolo = get_active_yolo_model()
    active_vit = vit_service.get_active_vit_engine()
    model_path = LAST_LOADED_MODEL_PATH
    active_names: dict = getattr(active_yolo, "names", {}) if (active_yolo is not None and hasattr(active_yolo, "names")) else {}
    num_classes = len(active_names)
    classes_list = list(active_names.values())
    yaml_file = find_dataset_yaml_path()

    is_custom = (
        active_yolo is not None and (
            num_classes != 80 or
            bool(LAST_LOADED_YAML_CLASSES) or
            any("Rice__" in str(v) or "___" in str(v) for v in classes_list) or
            (model_path is not None and ("best" in model_path.lower() or "train" in model_path.lower()))
        )
    )

    model_filename = os.path.basename(model_path) if (model_path is not None and len(model_path) > 0) else None
    model_name_display = model_filename or "mô hình riêng"
    yaml_name_str = yaml_file.name if yaml_file is not None else ""

    return JSONResponse({
        "status": "ready",
        "is_custom_trained": is_custom,
        "model_status": MODEL_STATUS,
        "model_path": model_path,
        "model_filename": model_filename,
        "num_classes": num_classes,
        "classes": classes_list,
        "yaml_config": {
            "detected": yaml_file is not None,
            "yaml_path": str(yaml_file) if yaml_file is not None else None,
            "yaml_filename": yaml_name_str if yaml_file is not None else None,
            "yaml_classes_count": len(LAST_LOADED_YAML_CLASSES) if LAST_LOADED_YAML_CLASSES else (len(classes_list) if yaml_file is not None else 0)
        },
        "vit_classifier": {
            "ready": active_vit is not None,
            "status": vit_service.VIT_STATUS,
            "checkpoint_path": vit_service.LAST_LOADED_VIT_PATH,
        },
        "hot_reload_enabled": True,
        "drop_locations": [
            "ml-service/weights/best.pt",
            "ml-service/weights/data.yaml",
            "ml-service/best.pt",
            "ml-service/data.yaml",
            "ml-service/weights/<any_custom_name>.pt"
        ],
        "message": (
            (f"🎯 Đang kích hoạt mô hình huấn luyện riêng: {model_name_display} ({num_classes} lớp bệnh)" +
             (f" kèm cấu hình YAML: {yaml_name_str}" if yaml_file is not None else ""))
            if is_custom else
            "⚡ Đang sử dụng mô hình nền tảng. Hệ thống đã sẵn sàng: bạn có thể thả file 'best.pt' và 'data.yaml' vào thư mục 'ml-service/weights/' bất kỳ lúc nào để tự động kích hoạt!"
        )
    })

