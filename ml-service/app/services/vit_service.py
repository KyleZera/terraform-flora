"""
AgriTech OS — Vision Transformer (ViT-Base/16-224) Classification & Explainable AI Service
Two-Stage Pipeline Stage 2: Fine-grained leaf disease classification + Self-Attention Heatmap.
100% Offline-ready via direct ViTConfig instantiation (no external HuggingFace download required).
"""

import base64
import json
import logging
import threading
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import cv2  # pyrefly: ignore[missing-import] # type: ignore
import numpy as np  # pyrefly: ignore[missing-import] # type: ignore
from PIL import Image

try:
    from app.core.config import BASE_DIR  # pyrefly: ignore[missing-import] # type: ignore
except ImportError:
    from ..core.config import BASE_DIR  # pyrefly: ignore[missing-import] # type: ignore

log = logging.getLogger("agritech.vit")

IMAGENET_MEAN = np.array([0.485, 0.456, 0.406], dtype=np.float32)
IMAGENET_STD = np.array([0.229, 0.224, 0.225], dtype=np.float32)

VIT_ENGINE: Optional["ViTClassifierEngine"] = None
VIT_STATUS: str = "Not Loaded"
LAST_LOADED_VIT_PATH: Optional[str] = None
LAST_LOADED_VIT_MTIME: float = 0.0
LAST_LOADED_NAMES_MTIME: float = 0.0


def find_vit_artifacts() -> Tuple[Optional[Path], Optional[Path]]:
    """
    Tự động tìm kiếm cặp trọng số ViT (vit_best.pt) và danh sách nhãn (class_names.json)
    trong ml-service/weights/ hoặc thư mục gốc dự án.
    """
    root_dir = BASE_DIR.parent
    search_dirs = [
        BASE_DIR / "weights",
        root_dir / "weights",
        BASE_DIR / "runs" / "vit",
        root_dir / "runs" / "vit",
    ]

    ckpt_names = ["vit_best.pt", "vit_best_fp16.pt", "vit.pt"]
    ckpt_path: Optional[Path] = None
    names_path: Optional[Path] = None

    for s_dir in search_dirs:
        if not s_dir.exists() or not s_dir.is_dir():
            continue
        for c_name in ckpt_names:
            cand = s_dir / c_name
            if cand.is_file():
                ckpt_path = cand
                break
        if ckpt_path is None and s_dir.name == "vit" and (s_dir / "best.pt").is_file():
            ckpt_path = s_dir / "best.pt"

        if ckpt_path is not None:
            local_names = s_dir / "class_names.json"
            if local_names.is_file():
                names_path = local_names
            break

    if names_path is None:
        for s_dir in search_dirs:
            cand = s_dir / "class_names.json"
            if cand.is_file():
                names_path = cand
                break

    return ckpt_path, names_path


def crop_bgr_region(img_bgr: np.ndarray, xyxy: List[float], margin: float = 0.06) -> np.ndarray:
    """Cắt vùng bounding box từ ảnh BGR kèm biên đệm nhỏ (margin) giống lúc train ViT."""
    h, w = img_bgr.shape[:2]
    x1, y1, x2, y2 = [float(v) for v in xyxy[:4]]
    bw = max(1.0, x2 - x1)
    bh = max(1.0, y2 - y1)
    pad_x = bw * margin
    pad_y = bh * margin

    cx1 = max(0, round(x1 - pad_x))
    cy1 = max(0, round(y1 - pad_y))
    cx2 = min(w, round(x2 + pad_x))
    cy2 = min(h, round(y2 + pad_y))

    if cx2 <= cx1 + 4 or cy2 <= cy1 + 4:
        return img_bgr
    return img_bgr[cy1:cy2, cx1:cx2].copy()


class ViTClassifierEngine:
    """
    Bộ suy luận Vision Transformer (google/vit-base-patch16-224):
    - Khởi tạo kiến trúc trực tiếp qua ViTConfig (hoạt động 100% offline).
    - Hỗ trợ Test-Time Augmentation (TTA 4 góc gom thành 1 batch duy nhất).
    - Trích xuất bản đồ nhiệt Self-Attention từ tầng Transformer cuối cùng.
    """

    def __init__(self, checkpoint_path: Path, class_names: List[str], imgsz: int = 224):
        import torch
        from transformers import ViTConfig, ViTForImageClassification

        self.checkpoint_path = checkpoint_path
        self.class_names = class_names
        self.imgsz = imgsz
        self._grad_lock = threading.Lock()

        if torch.cuda.is_available():
            self.device = torch.device("cuda")
        elif hasattr(torch.backends, "mps") and torch.backends.mps.is_available():
            self.device = torch.device("mps")
        else:
            self.device = torch.device("cpu")

        # Khởi tạo trực tiếp cấu trúc chuẩn google/vit-base-patch16-224 với eager attention
        # để luôn trích xuất được ma trận trọng số chú ý (attentions) trên mọi phiên bản transformers.
        config = ViTConfig(
            num_labels=len(class_names),
            image_size=imgsz,
            patch_size=16,
            num_channels=3,
            hidden_size=768,
            num_hidden_layers=12,
            num_attention_heads=12,
            intermediate_size=3072,
            hidden_act="gelu",
            hidden_dropout_prob=0.0,
            attention_probs_dropout_prob=0.0,
            layer_norm_eps=1e-12,
            qkv_bias=True,
            attn_implementation="eager",
        )
        self.model = ViTForImageClassification(config)

        raw_state = torch.load(str(checkpoint_path), map_location="cpu", weights_only=True)
        # Chuyển từ FP16 (nếu nén lưu đĩa) về FP32 để tính toán ổn định trên cả CPU/MPS/CUDA
        fp32_state = {
            k: (v.float() if torch.is_floating_point(v) else v)
            for k, v in raw_state.items()
        }
        self.model.load_state_dict(fp32_state, strict=True)
        model_ref: Any = self.model
        model_ref.to(self.device)
        self.model.eval()

    def _to_pil_rgb(self, image: Any) -> Image.Image:
        if isinstance(image, Image.Image):
            return image.convert("RGB")
        if isinstance(image, (str, Path)):
            return Image.open(image).convert("RGB")
        if isinstance(image, np.ndarray):
            rgb = cv2.cvtColor(image, cv2.COLOR_BGR2RGB)
            return Image.fromarray(rgb)
        raise TypeError(f"Unsupported image type for ViT inference: {type(image)}")

    def _pil_to_tensor(self, pil_img: Image.Image):
        import torch

        resized = pil_img.resize((self.imgsz, self.imgsz), Image.Resampling.BILINEAR)
        arr = np.asarray(resized, dtype=np.float32) / 255.0
        arr = (arr - IMAGENET_MEAN) / IMAGENET_STD
        arr = np.transpose(arr, (2, 0, 1))  # HWC -> CHW
        return torch.from_numpy(arr)

    def resolve_class_index(self, label_or_key: str) -> Optional[int]:
        """Ánh xạ tên lớp hoặc khóa diseases.json về chỉ số lớp (0..29) của ViT, trả None nếu ngoài 30 lớp."""
        if not label_or_key or not self.class_names:
            return None

        norm_target = " ".join(label_or_key.strip().lower().replace("_", " ").split())
        exact_norm_target = " ".join(label_or_key.strip().lower().split())

        for idx, cname in enumerate(self.class_names):
            cname_str = cname.strip().lower()
            if cname_str == exact_norm_target or " ".join(cname_str.replace("_", " ").split()) == norm_target:
                return idx

        try:
            from app.services.yolo_service import PLANTDOC_30_TO_DISEASE_KEY  # pyrefly: ignore[missing-import] # type: ignore
        except ImportError:
            try:
                from .yolo_service import PLANTDOC_30_TO_DISEASE_KEY  # pyrefly: ignore[missing-import] # type: ignore
            except ImportError:
                PLANTDOC_30_TO_DISEASE_KEY = {}

        for plantdoc_lbl, disease_key in PLANTDOC_30_TO_DISEASE_KEY.items():
            dk_norm = " ".join(disease_key.strip().lower().replace("_", " ").split())
            if disease_key.strip().lower() == exact_norm_target or dk_norm == norm_target:
                pd_norm = " ".join(plantdoc_lbl.strip().lower().replace("_", " ").split())
                for idx, cname in enumerate(self.class_names):
                    if " ".join(cname.strip().lower().replace("_", " ").split()) == pd_norm:
                        return idx

        return None

    @staticmethod
    def _normalize_map_percentile(raw_map: np.ndarray) -> np.ndarray:
        """Chuẩn hóa bản đồ 2D về [0, 1] bằng Percentile Clipping (2%–98.5%) để triệt tiêu sink ngoại lai."""
        lo = float(np.percentile(raw_map, 2.0))
        hi = float(np.percentile(raw_map, 98.5))
        if hi > lo + 1e-8:
            return np.clip((raw_map - lo) / (hi - lo), 0.0, 1.0).astype(np.float32)
        denom = float(raw_map.max() - raw_map.min())
        if denom > 1e-8:
            return ((raw_map - float(raw_map.min())) / denom).astype(np.float32)
        return np.zeros_like(raw_map, dtype=np.float32)

    @staticmethod
    def _build_border_damping_mask(grid_size: int) -> np.ndarray:
        """Khởi tạo mặt nạ suy giảm biên theo thứ tự từ rộng vào hẹp: toàn mảng -> 4 cạnh -> 4 góc 3x3 -> 4 góc 2x2 -> 4 đỉnh góc."""
        mask = np.ones((grid_size, grid_size), dtype=np.float32)
        if grid_size >= 4:
            mask[0, :] = 0.40
            mask[-1, :] = 0.40
            mask[:, 0] = 0.40
            mask[:, -1] = 0.40

            if grid_size >= 6:
                mask[:3, :3] = 0.35
                mask[:3, -3:] = 0.35
                mask[-3:, :3] = 0.35
                mask[-3:, -3:] = 0.35

            mask[:2, :2] = 0.15
            mask[:2, -2:] = 0.15
            mask[-2:, :2] = 0.15
            mask[-2:, -2:] = 0.15

            mask[0, 0] = 0.0
            mask[0, -1] = 0.0
            mask[-1, 0] = 0.0
            mask[-1, -1] = 0.0
        return mask

    @staticmethod
    def _build_soft_leaf_mask(orig_bgr: np.ndarray) -> np.ndarray:
        """
        Tạo mặt nạ vùng lá chính (HSV mô lá + vết khô xám sáng -> MORPH_CLOSE 7x7 -> MORPH_OPEN 7x7 cắt cầu lá nền -> giữ thành phần liên thông lớn nhất)
        và làm mượt về [0.15, 1.0] để loại bỏ lá nền phụ và mây trắng ở rìa khung YOLO.
        """
        h, w = orig_bgr.shape[:2]
        hsv = cv2.cvtColor(orig_bgr, cv2.COLOR_BGR2HSV)

        # Mô thực vật (xanh diệp lục / vàng / nâu bệnh)
        plant_mask = cv2.inRange(hsv, np.array([10, 18, 25]), np.array([95, 255, 255]))
        # Vùng khô xám sáng của vết cháy nặng (loại trừ nền tối V < 30 và bầu trời xanh dương H: 96..135)
        dry_lesion_mask = cv2.inRange(hsv, np.array([0, 0, 85]), np.array([180, 44, 255]))
        sky_mask = cv2.inRange(hsv, np.array([96, 35, 30]), np.array([135, 255, 255]))
        raw_mask = cv2.bitwise_and(cv2.bitwise_or(plant_mask, dry_lesion_mask), cv2.bitwise_not(sky_mask))

        k_morph = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7))
        closed_mask = cv2.morphologyEx(raw_mask, cv2.MORPH_CLOSE, k_morph, iterations=1)
        clean_mask = cv2.morphologyEx(closed_mask, cv2.MORPH_OPEN, k_morph, iterations=1)

        num_labels, labels, stats, _ = cv2.connectedComponentsWithStats(clean_mask, connectivity=8)
        if num_labels > 1:
            areas = stats[1:, cv2.CC_STAT_AREA]
            best_idx = int(np.argmax(areas)) + 1
            main_leaf = (labels == best_idx).astype(np.float32)
        else:
            main_leaf = (clean_mask > 0).astype(np.float32)

        if float(main_leaf.sum()) < 0.05 * float(h * w):
            return np.ones((h, w), dtype=np.float32)

        blurred = cv2.GaussianBlur(main_leaf, (15, 15), 0)
        return np.clip(0.15 + 0.85 * blurred, 0.15, 1.0).astype(np.float32)

    def _compute_rollout_map(
        self,
        attn_layers: List[Any],
        grad_layers: Optional[List[Any]] = None,
    ) -> np.ndarray:
        """
        Tính bản đồ chú ý 14x14 bằng Attention Rollout qua toàn bộ các tầng Transformer:
        - Nếu có grad_layers (2B): dùng ReLU(grad * attn) để lọc đóng góp dương theo đúng lớp bệnh.
        - Nếu không có grad_layers (2A): dùng trung bình các head trên từng tầng.
        """
        import torch

        if not attn_layers:
            return np.zeros((14, 14), dtype=np.float32)

        rollout = None
        for idx, layer_attn in enumerate(attn_layers):
            if grad_layers is not None and idx < len(grad_layers) and grad_layers[idx] is not None:
                weighted = torch.relu(grad_layers[idx] * layer_attn)
                a_mat = weighted.mean(dim=0)
            else:
                a_mat = layer_attn.mean(dim=0)

            eye = torch.eye(a_mat.shape[0], device=a_mat.device, dtype=a_mat.dtype)
            a_tilde = 0.5 * a_mat + 0.5 * eye
            row_sums = a_tilde.sum(dim=-1, keepdim=True).clamp(min=1e-6)
            a_tilde = a_tilde / row_sums
            rollout = a_tilde if rollout is None else torch.matmul(a_tilde, rollout)

        if rollout is None:
            return np.zeros((14, 14), dtype=np.float32)

        cls_attn = rollout[0, 1:]
        grid_size = int(round(cls_attn.shape[0] ** 0.5))
        attn_map = cls_attn.reshape(grid_size, grid_size).detach().cpu().numpy().astype(np.float32)
        attn_map = self._normalize_map_percentile(attn_map)
        attn_map = attn_map * self._build_border_damping_mask(grid_size)
        return self._normalize_map_percentile(attn_map)

    def _compute_layercam_map(self, target_hidden: Any) -> Optional[np.ndarray]:
        """Tính bản đồ LayerCAM 14x14 trên hidden_states[-2] để ôm trọn mảng cháy khô lớn đồng màu."""
        import torch

        if target_hidden is None or target_hidden.grad is None:
            return None

        patch_act = target_hidden[0, 1:, :].detach()
        patch_grad = target_hidden.grad[0, 1:, :].detach()
        cam_tokens = torch.relu(patch_grad * patch_act).sum(dim=-1)
        grid_size = int(round(cam_tokens.shape[0] ** 0.5))
        if grid_size * grid_size != cam_tokens.shape[0]:
            return None

        cam_map = cam_tokens.reshape(grid_size, grid_size).cpu().numpy().astype(np.float32)
        if float(cam_map.max()) <= 1e-8:
            return None
        cam_map = self._normalize_map_percentile(cam_map)
        cam_map = cam_map * self._build_border_damping_mask(grid_size)
        return self._normalize_map_percentile(cam_map)

    def _render_attention_heatmap_from_map(self, pil_img: Image.Image, attn_map: np.ndarray) -> str:
        """Phủ bản đồ nhiệt JET với làm mượt Gaussian, lọc lá chính và Soft-Alpha Blending."""
        rgb_np = np.asarray(pil_img, dtype=np.uint8)
        h, w = rgb_np.shape[:2]
        min_side = min(h, w)
        if 0 < min_side < 320:
            scale = 320.0 / float(min_side)
            new_w, new_h = round(w * scale), round(h * scale)
            rgb_np = cv2.resize(rgb_np, (new_w, new_h), interpolation=cv2.INTER_CUBIC)
            h, w = new_h, new_w

        orig_bgr = cv2.cvtColor(rgb_np, cv2.COLOR_RGB2BGR)
        attn_resized = cv2.resize(attn_map, (w, h), interpolation=cv2.INTER_CUBIC)
        attn_resized = np.clip(attn_resized, 0.0, 1.0)
        blur_k = max(11, (min(h, w) // 18) | 1)
        attn_resized = cv2.GaussianBlur(attn_resized, (blur_k, blur_k), 0)
        max_val = float(attn_resized.max())
        if max_val > 1e-8:
            attn_resized = np.clip(attn_resized / max_val, 0.0, 1.0)

        leaf_mask = self._build_soft_leaf_mask(orig_bgr)
        attn_resized = np.clip(attn_resized * leaf_mask, 0.0, 1.0)
        masked_max = float(attn_resized.max())
        if masked_max > 1e-8:
            attn_resized = np.clip(attn_resized / masked_max, 0.0, 1.0)

        heatmap_bgr = cv2.applyColorMap((attn_resized * 255).astype(np.uint8), cv2.COLORMAP_JET)

        threshold = 0.25
        max_alpha = 0.58
        alpha = np.clip((attn_resized - threshold) / (1.0 - threshold), 0.0, 1.0) * max_alpha
        alpha_3 = alpha[..., None]
        blended = orig_bgr.astype(np.float32) * (1.0 - alpha_3) + heatmap_bgr.astype(np.float32) * alpha_3
        blended_bgr = np.clip(blended, 0, 255).astype(np.uint8)

        ok, buf = cv2.imencode(".jpg", blended_bgr, [cv2.IMWRITE_JPEG_QUALITY, 92])
        if not ok:
            return ""
        return f"data:image/jpeg;base64,{base64.b64encode(buf).decode('utf-8')}"

    def _render_attention_heatmap_from_tensor(self, pil_img: Image.Image, first_view_attn: Any) -> str:
        """Tương thích ngược: tạo bản đồ nhiệt từ ma trận attention (ưu tiên dùng Attention Rollout)."""
        if first_view_attn is None:
            attn_map = np.zeros((14, 14), dtype=np.float32)
        elif isinstance(first_view_attn, (list, tuple)):
            attn_map = self._compute_rollout_map(list(first_view_attn))
        else:
            attn_map = self._compute_rollout_map([first_view_attn])
        return self._render_attention_heatmap_from_map(pil_img, attn_map)

    def grad_attention_heatmap_base64(
        self,
        image: Any,
        target_class_idx: Optional[int] = None,
    ) -> str:
        """
        Tạo bản đồ nhiệt XAI kết hợp LayerCAM (hidden_states[-2]) + Grad-Rollout (2B) cho target_class_idx;
        tự động fallback về 2A (Attention Rollout không gradient) nếu target_class_idx là None.
        """
        import torch

        pil_img = self._to_pil_rgb(image)
        if target_class_idx is not None and 0 <= target_class_idx < len(self.class_names):
            tensor = self._pil_to_tensor(pil_img).unsqueeze(0).to(self.device)
            with self._grad_lock:
                with torch.enable_grad():
                    self.model.zero_grad(set_to_none=True)
                    outputs = self.model(tensor, output_attentions=True, output_hidden_states=True)
                    attentions = getattr(outputs, "attentions", None) or ()
                    hidden_states = getattr(outputs, "hidden_states", None) or ()
                    target_hidden = hidden_states[-2] if len(hidden_states) >= 2 else None

                    for attn in attentions:
                        attn.retain_grad()
                    if target_hidden is not None:
                        target_hidden.retain_grad()

                    logits = outputs.logits if hasattr(outputs, "logits") else outputs
                    logits[0, int(target_class_idx)].backward()

                    attn_layers = [a[0].detach() for a in attentions]
                    grad_layers = [
                        a.grad[0].detach() if a.grad is not None else torch.zeros_like(a[0].detach())
                        for a in attentions
                    ]
                    layercam_map = self._compute_layercam_map(target_hidden)
                    self.model.zero_grad(set_to_none=True)

            rollout_map = self._compute_rollout_map(attn_layers, grad_layers)
            if layercam_map is not None and layercam_map.shape == rollout_map.shape:
                fused_map = self._normalize_map_percentile(0.60 * layercam_map + 0.40 * rollout_map)
            else:
                fused_map = rollout_map
            return self._render_attention_heatmap_from_map(pil_img, fused_map)

        tensor = self._pil_to_tensor(pil_img).unsqueeze(0).to(self.device)
        with torch.no_grad():
            outputs = self.model(tensor, output_attentions=True)
        attentions = getattr(outputs, "attentions", None) or ()
        attn_layers = [a[0] for a in attentions]
        attn_map = self._compute_rollout_map(attn_layers)
        return self._render_attention_heatmap_from_map(pil_img, attn_map)

    def predict_tta_with_attention(
        self,
        image: Any,
        top_k: int = 3,
        target_class_idx: Optional[int] = None,
    ) -> Tuple[List[Dict[str, Any]], str]:
        """
        Gộp suy luận Test-Time Augmentation (4 góc nhìn) và trích xuất Self-Attention Heatmap.
        Mặc định dùng Attention Rollout (2A); nếu truyền target_class_idx sẽ dùng Grad-Rollout (2B).
        """
        import torch

        pil_img = self._to_pil_rgb(image)
        w, h = pil_img.size
        views = [
            pil_img,
            pil_img.transpose(Image.Transpose.FLIP_LEFT_RIGHT),
            pil_img.transpose(Image.Transpose.FLIP_TOP_BOTTOM),
            pil_img.crop((w // 10, h // 10, max(w // 10 + 1, w * 9 // 10), max(h // 10 + 1, h * 9 // 10))),
        ]
        batch = torch.stack([self._pil_to_tensor(v) for v in views], dim=0).to(self.device)

        with torch.no_grad():
            outputs = self.model(batch, output_attentions=True)
            logits = outputs.logits if hasattr(outputs, "logits") else outputs
            avg_probs = torch.softmax(logits, dim=1).mean(dim=0)

        k = min(top_k, len(self.class_names))
        topk = avg_probs.topk(k)
        preds = [
            {
                "class_name": self.class_names[int(idx)],
                "confidence": float(conf),
            }
            for conf, idx in zip(topk.values.cpu(), topk.indices.cpu())
        ]

        if target_class_idx is not None and 0 <= target_class_idx < len(self.class_names):
            heatmap_b64 = self.grad_attention_heatmap_base64(pil_img, target_class_idx=target_class_idx)
        else:
            attentions = getattr(outputs, "attentions", None) or ()
            attn_layers = [a[0] for a in attentions]
            attn_map = self._compute_rollout_map(attn_layers)
            heatmap_b64 = self._render_attention_heatmap_from_map(pil_img, attn_map)
        return preds, heatmap_b64

    def predict_tta(self, image: Any, top_k: int = 3) -> List[Dict[str, Any]]:
        """
        Test-Time Augmentation (4 góc nhìn: gốc, lật ngang, lật dọc, crop tâm 80%)
        gộp chung vào 1 batch (4, 3, 224, 224) để tăng tốc suy luận.
        """
        import torch

        pil_img = self._to_pil_rgb(image)
        w, h = pil_img.size
        views = [
            pil_img,
            pil_img.transpose(Image.Transpose.FLIP_LEFT_RIGHT),
            pil_img.transpose(Image.Transpose.FLIP_TOP_BOTTOM),
            pil_img.crop((w // 10, h // 10, max(w // 10 + 1, w * 9 // 10), max(h // 10 + 1, h * 9 // 10))),
        ]
        batch = torch.stack([self._pil_to_tensor(v) for v in views], dim=0).to(self.device)

        with torch.no_grad():
            outputs = self.model(batch)
            logits = outputs.logits if hasattr(outputs, "logits") else outputs
            avg_probs = torch.softmax(logits, dim=1).mean(dim=0)

        k = min(top_k, len(self.class_names))
        topk = avg_probs.topk(k)
        return [
            {
                "class_name": self.class_names[int(idx)],
                "confidence": float(conf),
            }
            for conf, idx in zip(topk.values.cpu(), topk.indices.cpu())
        ]

    def attention_heatmap_base64(self, image: Any) -> str:
        """
        Trích xuất Self-Attention từ token [CLS] tới 14x14 patch ở tầng cuối cùng,
        phủ bản đồ nhiệt JET và xuất chuỗi Data URL Base64 JPEG sắc nét.
        """
        import torch

        pil_img = self._to_pil_rgb(image)
        tensor = self._pil_to_tensor(pil_img).unsqueeze(0).to(self.device)

        with torch.no_grad():
            outputs = self.model(tensor, output_attentions=True)

        attentions = getattr(outputs, "attentions", None) or ()
        attn_layers = [a[0] for a in attentions]
        attn_map = self._compute_rollout_map(attn_layers)
        return self._render_attention_heatmap_from_map(pil_img, attn_map)


def get_active_vit_engine() -> Optional[ViTClassifierEngine]:
    """
    Trả về instance ViTClassifierEngine đang hoạt động (Lazy + Hot-Reload khi cập nhật vit_best.pt).
    """
    global VIT_ENGINE, VIT_STATUS, LAST_LOADED_VIT_PATH, LAST_LOADED_VIT_MTIME, LAST_LOADED_NAMES_MTIME

    ckpt_path, names_path = find_vit_artifacts()
    if ckpt_path is None or names_path is None:
        VIT_ENGINE = None
        VIT_STATUS = "Unavailable (vit_best.pt or class_names.json missing)"
        return None

    ckpt_str = str(ckpt_path.resolve())
    ckpt_mtime = ckpt_path.stat().st_mtime
    names_mtime = names_path.stat().st_mtime

    if (
        VIT_ENGINE is None
        or ckpt_str != LAST_LOADED_VIT_PATH
        or ckpt_mtime > LAST_LOADED_VIT_MTIME
        or names_mtime > LAST_LOADED_NAMES_MTIME
    ):
        try:
            with open(names_path, "r", encoding="utf-8") as f:
                class_names = json.load(f)
            if not isinstance(class_names, list) or not class_names:
                raise ValueError(f"Invalid class_names.json at {names_path}")

            log.info(f"🔬 Đang nạp mô hình Vision Transformer từ: {ckpt_path}...")
            engine = ViTClassifierEngine(checkpoint_path=ckpt_path, class_names=class_names)
            VIT_ENGINE = engine
            LAST_LOADED_VIT_PATH = ckpt_str
            LAST_LOADED_VIT_MTIME = ckpt_mtime
            LAST_LOADED_NAMES_MTIME = names_mtime
            VIT_STATUS = f"ViT-Base/16 Custom Trained ({ckpt_path.name} — {len(class_names)} classes, {engine.device})"
            log.info(f"✅ ĐÃ KÍCH HOẠT MÔ HÌNH ViT PHÂN LOẠI CHUYÊN SÂU: {VIT_STATUS}")
        except Exception as e:
            log.warning(f"⚠️ Không thể nạp mô hình ViT từ {ckpt_path}: {e}")
            if VIT_ENGINE is None:
                VIT_STATUS = f"Load Error ({e})"

    return VIT_ENGINE
