"""
AgriTech OS — Vision Transformer (ViT-Base/16-224) Classification & Explainable AI Service
Two-Stage Pipeline Stage 2: Fine-grained leaf disease classification + Self-Attention Heatmap.
100% Offline-ready via direct ViTConfig instantiation (no external HuggingFace download required).
"""

import base64
import json
import logging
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

    cx1 = max(0, int(round(x1 - pad_x)))
    cy1 = max(0, int(round(y1 - pad_y)))
    cx2 = min(w, int(round(x2 + pad_x)))
    cy2 = min(h, int(round(y2 + pad_y)))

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
        self.model.to(self.device)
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

    def _render_attention_heatmap_from_tensor(self, pil_img: Image.Image, first_view_attn: Any) -> str:
        """Tạo chuỗi Base64 bản đồ nhiệt Self-Attention từ ma trận attention của góc nhìn gốc."""
        if first_view_attn is None:
            attn_map = np.zeros((14, 14), dtype=np.float32)
        else:
            last_attn = first_view_attn.mean(dim=0)  # (seq_len, seq_len)
            cls_attn = last_attn[0, 1:]              # (num_patches,)
            grid_size = int(round(cls_attn.shape[0] ** 0.5))
            attn_map = cls_attn.reshape(grid_size, grid_size).detach().cpu().numpy().astype(np.float32)
            denom = float(attn_map.max() - attn_map.min())
            if denom > 1e-8:
                attn_map = (attn_map - float(attn_map.min())) / denom
            else:
                attn_map = np.zeros_like(attn_map)

        rgb_np = np.asarray(pil_img, dtype=np.uint8)
        h, w = rgb_np.shape[:2]
        min_side = min(h, w)
        if 0 < min_side < 320:
            scale = 320.0 / float(min_side)
            new_w, new_h = int(round(w * scale)), int(round(h * scale))
            rgb_np = cv2.resize(rgb_np, (new_w, new_h), interpolation=cv2.INTER_CUBIC)
            h, w = new_h, new_w

        attn_resized = cv2.resize(attn_map, (w, h), interpolation=cv2.INTER_CUBIC)
        attn_resized = np.clip(attn_resized, 0.0, 1.0)
        heatmap_bgr = cv2.applyColorMap((attn_resized * 255).astype(np.uint8), cv2.COLORMAP_JET)
        orig_bgr = cv2.cvtColor(rgb_np, cv2.COLOR_RGB2BGR)
        blended_bgr = cv2.addWeighted(orig_bgr, 0.55, heatmap_bgr, 0.45, 0)

        ok, buf = cv2.imencode(".jpg", blended_bgr, [cv2.IMWRITE_JPEG_QUALITY, 92])
        if not ok:
            return ""
        return f"data:image/jpeg;base64,{base64.b64encode(buf).decode('utf-8')}"

    def predict_tta_with_attention(self, image: Any, top_k: int = 3) -> Tuple[List[Dict[str, Any]], str]:
        """
        Gộp suy luận Test-Time Augmentation (4 góc nhìn) và trích xuất Self-Attention Heatmap
        chỉ trong 1 lần Forward Pass duy nhất để tiết kiệm ~25% thời gian CPU/GPU.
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

        attentions = getattr(outputs, "attentions", None)
        first_view_attn = attentions[-1][0] if attentions else None
        heatmap_b64 = self._render_attention_heatmap_from_tensor(pil_img, first_view_attn)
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

        attentions = getattr(outputs, "attentions", None)
        first_view_attn = attentions[-1][0] if attentions else None
        return self._render_attention_heatmap_from_tensor(pil_img, first_view_attn)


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
