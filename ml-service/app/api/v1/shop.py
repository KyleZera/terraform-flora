import json
import os
import random
import re
import uuid
from typing import Any, Dict, List, Optional
from fastapi import APIRouter, BackgroundTasks, HTTPException, Depends, status
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field

from app.core.security import require_admin_user, require_authenticated_user  # pyrefly: ignore[missing-import] # type: ignore
from app.services.email_service import send_order_confirmation_email  # pyrefly: ignore[missing-import] # type: ignore
from app.services.shop_ws import emit_shop_event, LOW_STOCK_THRESHOLD  # pyrefly: ignore[missing-import] # type: ignore
from app.core import database as db  # pyrefly: ignore[missing-import] # type: ignore
from app.core.config import SUPABASE_URL  # pyrefly: ignore[missing-import] # type: ignore
from app.core.database import (  # pyrefly: ignore[missing-import] # type: ignore
    safe_db_select,
    safe_db_insert,
    utc_now_iso,
)

router = APIRouter(tags=["7. Agricultural Storefront & Order Management"])

CACHE_DIR = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
PRODUCTS_CACHE_FILE = os.path.join(CACHE_DIR, "shop_products_cache.json")
ORDERS_CACHE_FILE = os.path.join(CACHE_DIR, "shop_orders_cache.json")

SEED_EXTRA_SUPPLIES: List[Dict[str, Any]] = [
    {
        "id": "prod-st25-seed",
        "name": "Giống Lúa ST25 Nguyên Chủng — Kháng Đạo ôn tốt (Bao 10kg)",
        "category": "Giống lúa",
        "price": 220000,
        "original_price": 245000,
        "unit": "Bao 10kg",
        "stock": 48,
        "sold_count": 356,
        "rating": 4.9,
        "badge": "Bán chạy",
        "is_featured": True,
        "target_crops": "Lúa nước (Vụ Đông Xuân & Hè Thu)",
        "target_diseases": ["Phòng bệnh đầu vụ", "Lá khỏe"],
        "manufacturer": "DNTN Hồ Quang Trí (Sóc Trăng)",
        "origin": "Việt Nam",
        "dosage": "Gieo sạ 80–100 kg/ha (cấy 40–50 kg/ha). Ngâm ủ 24–36 giờ trước khi sạ.",
        "isolation_period_days": 0,
        "description": "Giống lúa thơm đặc sản Sóc Trăng đạt chuẩn xác nhận, tỷ lệ nảy mầm > 90%, cứng cây, chống đổ ngã tốt.",
        "image_emoji": "🌾",
    },
    {
        "id": "prod-om18-seed",
        "name": "Giống Lúa OM18 Xác Nhận — Chịu phèn mặn ĐBSCL (Bao 10kg)",
        "category": "Giống lúa",
        "price": 195000,
        "original_price": 215000,
        "unit": "Bao 10kg",
        "stock": 37,
        "sold_count": 240,
        "rating": 4.8,
        "badge": "Nổi bật",
        "is_featured": False,
        "target_crops": "Lúa nước vùng phèn, mặn ĐBSCL",
        "target_diseases": ["Phòng bệnh đầu vụ"],
        "manufacturer": "Viện Lúa ĐBSCL (CLRRI)",
        "origin": "Việt Nam",
        "dosage": "Gieo sạ thưa 80–100 kg/ha. Xử lý giống bằng nước ấm 54°C (3 sôi 2 lạnh) để phòng bệnh đầu vụ.",
        "isolation_period_days": 0,
        "description": "Thời gian sinh trưởng 95–100 ngày, đẻ nhánh khỏe, gạo trong cơm dẻo, thích nghi rộng nhiều vùng sinh thái.",
        "image_emoji": "🌾",
    },
    {
        "id": "prod-npk-20-20-15",
        "name": "Phân bón NPK 20-20-15+TE Chuyên Lúa — Bón đón đòng (Bao 25kg)",
        "category": "Phân bón lúa",
        "price": 385000,
        "original_price": 420000,
        "unit": "Bao 25kg",
        "stock": 29,
        "sold_count": 176,
        "rating": 4.8,
        "badge": "Nổi bật",
        "is_featured": True,
        "target_crops": "Cây lúa (Giai đoạn đẻ nhánh & đón đòng)",
        "target_diseases": ["Đốm nâu", "Phục hồi sau bệnh"],
        "manufacturer": "Phân bón Đầu Trâu (Bình Điền)",
        "origin": "Việt Nam",
        "dosage": "Bón thúc 120–150 kg/ha (khoảng 12–15 kg/công 1.000m²) chia 2 đợt lúc 18–22 NSS và đón đòng 40–45 NSS.",
        "isolation_period_days": 0,
        "description": "Bổ sung cân đối Đạm–Lân–Kali và vi lượng Silic giúp cứng thân, dày lá, hạn chế xâm nhập của nấm đạo ôn và đốm nâu.",
        "image_emoji": "🌱",
    },
    {
        "id": "prod-kali-silic",
        "name": "Phân bón lá Kali-Silic Hữu Cơ — Tăng đề kháng lá lúa (Chai 500ml)",
        "category": "Phân bón lúa",
        "price": 115000,
        "original_price": 130000,
        "unit": "Chai 500ml",
        "stock": 72,
        "sold_count": 264,
        "rating": 4.9,
        "badge": "Bán chạy",
        "is_featured": False,
        "target_crops": "Cây lúa (Trước trỗ & phục hồi sau dịch)",
        "target_diseases": ["Đạo ôn lá", "Bạc lá lúa", "Phục hồi sau bệnh"],
        "manufacturer": "AgriTech Bio-Nutrition",
        "origin": "Việt Nam",
        "dosage": "Pha 25–30ml / bình 16L nước (500ml pha 300–400L nước/ha). Phun ướt đều 2 mặt lá vào sáng sớm hoặc chiều mát.",
        "isolation_period_days": 3,
        "description": "Tạo lớp biểu bì Silic vững chắc trên lá lúa, giúp đứng lá, tăng quang hợp và phục hồi nhanh sau khi phun thuốc trị bệnh.",
        "image_emoji": "💧",
    },
    {
        "id": "prod-sprayer-16l",
        "name": "Bình Phun Điện Nông Nghiệp 16L Pin Lithium — Béc phun sương mịn",
        "category": "Nông cụ & Phun xịt",
        "price": 690000,
        "original_price": 780000,
        "unit": "Bộ 16L",
        "stock": 11,
        "sold_count": 94,
        "rating": 4.8,
        "badge": "Sắp hết",
        "is_featured": True,
        "target_crops": "Phù hợp mọi ruộng lúa & hoa màu",
        "target_diseases": ["Phun thuốc BVTV"],
        "manufacturer": "Oshima Agri Equipment",
        "origin": "Nhật Bản (Công nghệ)",
        "dosage": "Sạc đầy pin Lithium 4–5 giờ trước khi ra đồng. Súc rửa sạch bình và béc phun bằng nước sạch ngay sau khi phun thuốc BVTV.",
        "isolation_period_days": 0,
        "description": "Áp suất ổn định giúp hạt thuốc mịn bám đều mặt dưới lá lúa, tiết kiệm 25% lượng thuốc, pin dùng liên tục 5 giờ.",
        "image_emoji": "🎒",
    },
]

_PESTICIDE_META_CACHE: Optional[List[Dict[str, Any]]] = None


def _infer_origin_from_manufacturer(manufacturer: str) -> str:
    m = (manufacturer or "").lower()
    if "syngenta" in m:
        return "Thụy Sĩ"
    if "bayer" in m or "basf" in m:
        return "Đức"
    if "dow" in m or "corteva" in m or "fmc" in m or "dupont" in m:
        return "Hoa Kỳ"
    if "sumitomo" in m or "hokko" in m or "nihon" in m or "kumiai" in m or "ishihara" in m or "oshima" in m or "nippon" in m:
        return "Nhật Bản"
    if "nufarm" in m:
        return "Malaysia / Úc"
    if "iqv" in m or "tây ban nha" in m:
        return "Tây Ban Nha"
    if "adama" in m:
        return "Israel"
    if "nordox" in m:
        return "Na Uy"
    if "upl" in m or "ấn độ" in m:
        return "Ấn Độ"
    if "shenzhen" in m:
        return "Trung Quốc"
    return "Việt Nam"


def _load_pesticide_meta_list() -> List[Dict[str, Any]]:
    global _PESTICIDE_META_CACHE
    if _PESTICIDE_META_CACHE is not None:
        return _PESTICIDE_META_CACHE
    meta_path = os.path.join(CACHE_DIR, "app", "data", "vietnam_pesticides_official.json")
    try:
        if os.path.exists(meta_path):
            with open(meta_path, "r", encoding="utf-8") as f:
                data = json.load(f)
                if isinstance(data, list):
                    _PESTICIDE_META_CACHE = data
                    return data
    except Exception:
        pass
    _PESTICIDE_META_CACHE = []
    return _PESTICIDE_META_CACHE


def _enrich_product_metadata(item: Dict[str, Any]) -> Dict[str, Any]:
    if item.get("description"):
        item["description"] = (
            str(item["description"])
            .replace(" theo danh mục thuốc trừ bệnh hại lúa VAAS", " theo danh mục thuốc trừ bệnh hại lúa")
            .replace(" theo danh mục VAAS", " theo danh mục Cục BVTV")
            .replace(" chuẩn VAAS", " chuẩn Cục BVTV")
            .replace(" (VAAS)", "")
            .replace("VAAS", "")
            .strip()
        )
    name_low = str(item.get("name") or "").lower()

    # 1. Khớp với danh mục vật tư phụ (Giống, Phân bón, Nông cụ)
    seed_match = next(
        (s for s in SEED_EXTRA_SUPPLIES if s["id"] == item.get("id") or s["name"].lower() == name_low),
        None,
    )
    if seed_match:
        for key in ("manufacturer", "origin", "dosage", "isolation_period_days", "target_crops"):
            if not item.get(key) and key in seed_match:
                item[key] = seed_match[key]
        return item

    # 2. Khớp với danh mục thuốc BVTV chính thức
    for p in _load_pesticide_meta_list():
        pname = str(p.get("name") or "").strip().lower()
        if pname and pname in name_low:
            raw_mfr = str(p.get("manufacturer") or "").replace("", "").strip()
            item.setdefault("manufacturer", raw_mfr or "Danh mục Cục BVTV")
            item.setdefault("origin", _infer_origin_from_manufacturer(raw_mfr))
            item.setdefault("dosage", str(p.get("dosage") or "").strip())
            item.setdefault("isolation_period_days", int(p.get("isolation_period_days") or 14))
            item.setdefault("target_crops", str(p.get("target_crops") or "Cây lúa (Lúa nước)"))
            item.setdefault("active_ingredient", str(p.get("active_ingredient") or "").strip())
            return item

    # 3. Giá trị mặc định cho sản phẩm Admin mới thêm
    raw_mfr = str(item.get("manufacturer") or "AgriTech OS (Chuẩn)")
    item.setdefault("manufacturer", raw_mfr)
    item.setdefault("origin", _infer_origin_from_manufacturer(raw_mfr))
    item.setdefault("target_crops", "Cây lúa (Lúa nước)")
    if "dosage" not in item or not item.get("dosage"):
        if "thuốc" in str(item.get("category") or "").lower():
            item["dosage"] = "Pha 15–25g (hoặc ml) / bình 16L nước, phun đều tán lá lúa."
        else:
            item["dosage"] = "Sử dụng theo khuyến cáo kỹ thuật in trên bao bì sản phẩm."
    if "isolation_period_days" not in item or item.get("isolation_period_days") is None:
        item["isolation_period_days"] = 14 if "thuốc" in str(item.get("category") or "").lower() else 0
    return item


PRODUCT_IMAGE_KEYWORDS: List[tuple] = [
    ("beam 75", "/products/beam-75-wp.webp"),
    ("filia 525", "/products/filia-525-se.webp"),
    ("fuan 40", "/products/fuan-40-ec.webp"),
    ("kasumin", "/products/kasumin-2-l.webp"),
    ("kasai", "/products/kasai-21-2-wp.webp"),
    ("kabim", "/products/kabim-30-wp.webp"),
    ("difusan", "/products/difusan-40-ec.webp"),
    ("starner", "/products/starner-20-wp.webp"),
    ("bion 50", "/products/bion-50-wg.webp"),
    ("sasumi", "/products/sasumi-70-wp.webp"),
    ("ditacin", "/products/ditacin-8-l.webp"),
    ("xanthomix", "/products/xanthomix-20-wp.webp"),
    ("tp - zep", "/products/tp-zep-18-ec.webp"),
    ("tp-zep", "/products/tp-zep-18-ec.webp"),
    ("carbenda", "/products/carbenda-50-sc.webp"),
    ("antracol", "/products/antracol-70-wp.webp"),
    ("tilt super", "/products/tilt-super-300-ec.webp"),
    ("amistar top", "/products/amistar-top-325-sc.webp"),
    ("nevo 330", "/products/nevo-330-ec.webp"),
    ("anvil 5", "/products/anvil-5-sc.webp"),
    ("bemyl", "/products/bemyl-50-wp.webp"),
    ("benomyl", "/products/bemyl-50-wp.webp"),
    ("bavistin", "/products/bavistin-50-fl.webp"),
    ("validacin", "/products/validacin-5-l.webp"),
    ("ofatox", "/products/ofatox-400-wp.webp"),
    ("sherzol", "/products/sherzol-205-ec.webp"),
    ("nativo", "/products/nativo-750-wg.webp"),
    ("ridomil", "/products/ridomil-gold-68-wg.webp"),
    ("betakill", "/products/betakill-150-sc.webp"),
    ("tiktot", "/products/tiktot-60-ec.webp"),
    ("topzaza", "/products/topzaza-9-se.webp"),
    ("envitein", "/products/envitein-50-sc.webp"),
    ("envio", "/products/envio-250-sc.webp"),
    ("ortiva", "/products/ortiva-600-sc.webp"),
    ("azosaic", "/products/azosaic-16ml.webp"),
    ("phytocide", "/products/phytocide-50-wp.webp"),
    ("thalonil", "/products/thalonil-75-wp.webp"),
    ("anti xo", "/products/anti-xo-200-wp.webp"),
    ("score 250", "/products/score-250-ec.webp"),
    ("norshield", "/products/norshield-86-2-wg.webp"),
    ("agrilife", "/products/agrilife-100-sl.webp"),
    ("rally 40", "/products/rally-40-wsp.webp"),
    ("topsin m", "/products/topsin-m-70-wp.webp"),
    ("cabrio top", "/products/cabrio-top-600-wg.webp"),
    ("carbio top", "/products/cabrio-top-600-wg.webp"),
    ("manozeb", "/products/manozeb-80-wp.webp"),
    ("champion 57.6", "/products/champion-57-6-dp.webp"),
    ("imunox", "/products/imunox.webp"),
    ("eagle 20", "/products/eagle-20-ew.webp"),
    ("folicur", "/products/folicur-250-ew.webp"),
    ("coc 85", "/products/coc-85.webp"),
    ("byphan", "/products/byphan-800-wp.webp"),
    ("aliette", "/products/aliette-800-wg.webp"),
    ("merpan", "/products/merpan-80-wdg.webp"),
    ("phos-f", "/products/phos-f-80-wp.webp"),
    ("phos f", "/products/phos-f-80-wp.webp"),
    ("kocide", "/products/kocide-53-8-df.webp"),
    ("nano đồng", "/products/nano-dong.webp"),
    ("nano dong", "/products/nano-dong.webp"),
    ("champion 77", "/products/champion-77-wp.webp"),
    ("dithane", "/products/dithane-m-45-80-wp.webp"),
    ("st25", "/products/st25-seed.webp"),
    ("om18", "/products/om18-seed.webp"),
    ("npk 20-20-15", "/products/npk-20-20-15.webp"),
    ("kali-silic", "/products/kali-silic-500ml.webp"),
    ("bình phun điện", "/products/sprayer-16l.webp"),
]


def _to_storage_or_local_url(path: str) -> str:
    if not path:
        return ""
    if path.startswith(("http://", "https://")):
        return path
    if db.is_supabase_connected and SUPABASE_URL and path.startswith("/products/"):
        filename = path.split("/products/")[-1].strip("/")
        if filename:
            return f"{SUPABASE_URL.rstrip('/')}/storage/v1/object/public/products/{filename}"
    return path


def _resolve_product_image(name: str, existing_url: str = "") -> str:
    if existing_url:
        return _to_storage_or_local_url(existing_url)
    n_low = (name or "").lower()
    for kw, url in PRODUCT_IMAGE_KEYWORDS:
        if kw in n_low:
            return _to_storage_or_local_url(url)
    return ""


def _pesticide_to_product(p: Dict[str, Any], idx: int) -> Dict[str, Any]:
    name = str(p.get("name") or f"Thuốc BVTV #{idx + 1}").strip()
    active = str(p.get("active_ingredient") or "").strip()
    ptype = str(p.get("type") or "THUỐC TRỪ NẤM").upper()
    raw_diseases = str(p.get("target_diseases") or "")
    dosage = str(p.get("dosage") or "").strip()
    desc = str(p.get("description") or "").strip()

    upper_name = name.upper()
    if any(k in upper_name for k in ("WP", "WG", "DF", "SP", "WDG")):
        unit = "Gói 100g"
        base_price = 85000 + (idx % 7) * 15000
    elif any(k in upper_name for k in ("GR", "G ")):
        unit = "Bao 1kg"
        base_price = 110000 + (idx % 5) * 18000
    else:
        unit = "Chai 250ml"
        base_price = 125000 + (idx % 8) * 18000

    if "VI KHUẨN" in ptype or "BACTER" in ptype:
        emoji = "🧫"
    elif "SÂU" in ptype or "RẦY" in ptype or "INSECT" in ptype:
        emoji = "🛡️"
    else:
        emoji = "🧪"

    disease_tags = [
        d.strip()
        for d in raw_diseases.replace("Đặc trị", "").replace("hại lúa", "").replace("(", ",").replace(")", "").split(",")
        if d.strip()
    ][:4]

    stock = 14 if idx % 9 == 4 else (32 + (idx * 7) % 55)
    sold = 120 + ((idx * 37) % 290)
    badge = "Sắp hết" if stock <= 18 else ("Bán chạy" if sold >= 280 else ("Nổi bật" if idx < 8 else ""))

    full_desc = desc
    if active:
        full_desc = f"Hoạt chất: {active}. " + full_desc
    if dosage:
        full_desc = full_desc + f" Liều lượng: {dosage}."

    crops_low = str(p.get("target_crops") or "").lower()
    if ("táo" in crops_low or "apple" in crops_low) and "lúa" not in crops_low:
        prod_category = "Thuốc đặc trị táo"
        prod_id = f"prod-apple-{idx + 1}"
    elif ("nho" in crops_low or "grape" in crops_low) and "lúa" not in crops_low and "cà chua" not in crops_low:
        prod_category = "Thuốc đặc trị nho"
        prod_id = f"prod-grape-{idx + 1}"
    elif ("cà chua" in crops_low or "tomato" in crops_low) and "lúa" not in crops_low:
        prod_category = "Thuốc đặc trị cà chua"
        prod_id = f"prod-tomato-{idx + 1}"
    elif ("ngô" in crops_low or "corn" in crops_low) and "lúa" not in crops_low:
        prod_category = "Thuốc đặc trị ngô"
        prod_id = f"prod-corn-{idx + 1}"
    else:
        prod_category = "Thuốc đặc trị lúa"
        prod_id = f"prod-vaas-{idx + 1}"

    return {
        "id": prod_id,
        "pesticide_id": str(p.get("id") or ""),
        "name": f"{name} ({unit})",
        "category": prod_category,
        "price": base_price,
        "original_price": round(base_price * 1.12 / 1000) * 1000,
        "unit": unit,
        "stock": stock,
        "sold_count": sold,
        "rating": round(4.7 + (idx % 3) * 0.1, 1),
        "badge": badge,
        "is_featured": idx < 8,
        "target_diseases": disease_tags or [raw_diseases] if raw_diseases else ["Bệnh lá lúa"],
        "description": full_desc.strip(),
        "image_emoji": emoji,
        "image_url": _resolve_product_image(name),
    }


def _build_default_products() -> List[Dict[str, Any]]:
    pesticides = safe_db_select("pesticide_library", limit=100)
    seen = set()
    pesticide_products: List[Dict[str, Any]] = []
    for idx, p in enumerate(pesticides):
        pname = str(p.get("name") or "").strip().lower()
        if not pname or pname in seen:
            continue
        seen.add(pname)
        pesticide_products.append(_pesticide_to_product(p, len(pesticide_products)))
    return pesticide_products + list(SEED_EXTRA_SUPPLIES)


def _sync_product_to_supabase(prod: Dict[str, Any]) -> None:
    _invalidate_products_cache()
    if db.is_supabase_connected and db.supabase_client:
        try:
            row = {k: prod.get(k) for k in ("id", "name", "category", "price", "original_price", "unit", "stock", "sold_count", "rating", "badge", "is_featured", "target_diseases", "description", "image_emoji") if k in prod}
            row["updated_at"] = utc_now_iso()
            db.supabase_client.table("shop_products").upsert(row).execute()
        except Exception:
            pass


def _sync_order_to_supabase(order: Dict[str, Any]) -> None:
    if db.is_supabase_connected and db.supabase_client:
        try:
            row = {k: order.get(k) for k in ("id", "order_code", "user_id", "user_email", "customer_name", "customer_phone", "shipping_address", "note", "payment_method", "payment_status", "status", "subtotal", "shipping_fee", "total_amount", "items", "created_at") if k in order}
            row["updated_at"] = utc_now_iso()
            db.supabase_client.table("shop_orders").upsert(row).execute()
        except Exception:
            pass


_PRODUCTS_TTL_CACHE: Dict[str, Any] = {"ts": 0.0, "data": None}
_PRODUCTS_TTL_SECONDS = 60.0


def _invalidate_products_cache() -> None:
    _PRODUCTS_TTL_CACHE["ts"] = 0.0
    _PRODUCTS_TTL_CACHE["data"] = None


def _load_products() -> List[Dict[str, Any]]:
    import time as _time
    now = _time.monotonic()
    if _PRODUCTS_TTL_CACHE["data"] is not None and (now - _PRODUCTS_TTL_CACHE["ts"]) < _PRODUCTS_TTL_SECONDS:
        return [dict(item) for item in _PRODUCTS_TTL_CACHE["data"]]

    if db.is_supabase_connected and db.supabase_client:
        try:
            res = db.supabase_client.table("shop_products").select("*").limit(200).execute()
            if res and isinstance(res.data, list) and len(res.data) > 0:
                _PRODUCTS_TTL_CACHE["ts"] = now
                _PRODUCTS_TTL_CACHE["data"] = [dict(item) for item in res.data]
                return res.data
            if res and isinstance(res.data, list) and len(res.data) == 0:
                items = _build_default_products()
                for item in items:
                    _sync_product_to_supabase(item)
                _save_json_list(PRODUCTS_CACHE_FILE, items)
                _PRODUCTS_TTL_CACHE["ts"] = now
                _PRODUCTS_TTL_CACHE["data"] = [dict(item) for item in items]
                return items
        except Exception:
            pass
    if os.path.exists(PRODUCTS_CACHE_FILE):
        try:
            with open(PRODUCTS_CACHE_FILE, "r", encoding="utf-8") as f:
                data = json.load(f)
                if isinstance(data, list) and len(data) >= 20:
                    _PRODUCTS_TTL_CACHE["ts"] = now
                    _PRODUCTS_TTL_CACHE["data"] = [dict(item) for item in data]
                    return data
        except Exception:
            pass
    items = _build_default_products()
    _save_json_list(PRODUCTS_CACHE_FILE, items)
    _PRODUCTS_TTL_CACHE["ts"] = now
    _PRODUCTS_TTL_CACHE["data"] = [dict(item) for item in items]
    return items


def _load_json_list(path: str, default_items: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    if os.path.exists(path):
        try:
            with open(path, "r", encoding="utf-8") as f:
                data = json.load(f)
                if isinstance(data, list):
                    return data
        except Exception:
            pass
    _save_json_list(path, default_items)
    return list(default_items)


def _save_json_list(path: str, items: List[Dict[str, Any]]) -> None:
    if path == PRODUCTS_CACHE_FILE:
        _invalidate_products_cache()
    try:
        with open(path, "w", encoding="utf-8") as f:
            json.dump(items, f, ensure_ascii=False, indent=2)
    except Exception:
        pass


def _atomic_decrement_stock(prod: Dict[str, Any], qty: int) -> bool:
    """Trừ tồn kho nguyên tử qua Supabase RPC decrement_product_stock (chống Race Condition).
    Tự động fallback sang cập nhật cục bộ nếu Supabase chưa sẵn sàng hoặc chưa tạo RPC."""
    if qty <= 0:
        return False

    if db.is_supabase_connected and db.supabase_client:
        try:
            res = db.supabase_client.rpc(
                "decrement_product_stock",
                {"p_id": str(prod["id"]), "p_qty": qty},
            ).execute()
            rows = res.data if res and isinstance(res.data, list) else []
            if len(rows) > 0:
                row = rows[0]
                prod["stock"] = int(row.get("new_stock", max(0, int(prod.get("stock", 0)) - qty)))
                prod["sold_count"] = int(row.get("new_sold_count", int(prod.get("sold_count", 0)) + qty))
                return True
            # RPC chạy thành công nhưng trả về rỗng => stock trong DB không đủ (Race Condition bị chặn)
            return False
        except Exception as e:
            print(f"[Shop Atomic Stock] RPC decrement_product_stock fallback: {e}")

    # Fallback khi chạy offline hoặc chưa chạy SQL RPC trên Supabase
    available = int(prod.get("stock", 0))
    if qty > available:
        return False
    prod["stock"] = available - qty
    prod["sold_count"] = int(prod.get("sold_count", 0)) + qty
    _sync_product_to_supabase(prod)
    return True


def _atomic_increment_stock(prod: Dict[str, Any], qty: int) -> None:
    """Hoàn tồn kho nguyên tử qua Supabase RPC increment_product_stock (khi hủy đơn / rollback)."""
    if qty <= 0:
        return

    if db.is_supabase_connected and db.supabase_client:
        try:
            res = db.supabase_client.rpc(
                "increment_product_stock",
                {"p_id": str(prod["id"]), "p_qty": qty},
            ).execute()
            rows = res.data if res and isinstance(res.data, list) else []
            if len(rows) > 0:
                row = rows[0]
                prod["stock"] = int(row.get("new_stock", int(prod.get("stock", 0)) + qty))
                prod["sold_count"] = int(row.get("new_sold_count", max(0, int(prod.get("sold_count", 0)) - qty)))
                return
        except Exception as e:
            print(f"[Shop Atomic Stock] RPC increment_product_stock fallback: {e}")

    prod["stock"] = int(prod.get("stock", 0)) + qty
    prod["sold_count"] = max(0, int(prod.get("sold_count", 0)) - qty)
    _sync_product_to_supabase(prod)


class ProductCreateRequest(BaseModel):
    name: str = Field(..., min_length=2)
    category: str = Field("Thuốc đặc trị lúa")
    price: int = Field(..., gt=0)
    original_price: Optional[int] = None
    unit: str = Field("Gói / Chai")
    stock: int = Field(50, ge=0)
    badge: Optional[str] = Field("Mới")
    is_featured: bool = Field(False)
    target_diseases: List[str] = Field(default_factory=list)
    description: str = Field("")
    image_emoji: str = Field("🧪")


class ProductUpdateRequest(BaseModel):
    name: Optional[str] = None
    category: Optional[str] = None
    price: Optional[int] = Field(None, gt=0)
    original_price: Optional[int] = None
    unit: Optional[str] = None
    stock: Optional[int] = Field(None, ge=0)
    badge: Optional[str] = None
    is_featured: Optional[bool] = None
    target_diseases: Optional[List[str]] = None
    description: Optional[str] = None


class OrderItemInput(BaseModel):
    product_id: str
    quantity: int = Field(..., ge=1, le=999)


class CreateOrderRequest(BaseModel):
    user_id: Optional[str] = None
    user_email: Optional[str] = None
    customer_name: str = Field(..., min_length=2)
    customer_phone: str = Field(..., min_length=8)
    shipping_address: str = Field(..., min_length=5)
    note: Optional[str] = ""
    payment_method: str = Field("COD")
    items: List[OrderItemInput] = Field(..., min_length=1)


class OrderStatusUpdateRequest(BaseModel):
    status: str = Field(..., description="pending | processing | shipping | completed | cancelled")
    payment_status: Optional[str] = None


@router.get("/api/shop/products", summary="Danh sách sản phẩm cửa hàng vật tư nông nghiệp")
async def list_shop_products(
    category: Optional[str] = None,
    q: Optional[str] = None,
    filter: Optional[str] = None,
    disease: Optional[str] = None,
    sort: Optional[str] = None,
):
    products = _load_products()
    result = []
    for p in products:
        item = dict(p)
        item["image_url"] = _resolve_product_image(str(item.get("name") or ""), str(item.get("image_url") or ""))
        _enrich_product_metadata(item)
        result.append(item)

    if category and category.lower() not in ("all", "tất cả"):
        cat_lower = category.strip().lower()
        result = [p for p in result if str(p.get("category", "")).lower() == cat_lower]

    if q and q.strip():
        kw = q.strip().lower()
        result = [
            p for p in result
            if kw in str(p.get("name", "")).lower()
            or kw in str(p.get("description", "")).lower()
            or kw in str(p.get("category", "")).lower()
            or any(kw in str(d).lower() for d in (p.get("target_diseases") or []))
        ]

    if disease and disease.strip():
        dkw = disease.strip().lower()
        result = [
            p for p in result
            if any(dkw in str(d).lower() or str(d).lower() in dkw for d in (p.get("target_diseases") or []))
        ]

    if filter == "featured":
        result = [p for p in result if p.get("is_featured")]
    elif filter == "bestseller":
        result.sort(key=lambda x: int(x.get("sold_count", 0)), reverse=True)
    elif filter == "low_stock":
        result = [p for p in result if int(p.get("stock", 0)) <= 20]

    if sort == "price_asc":
        result.sort(key=lambda x: int(x.get("price", 0)))
    elif sort == "price_desc":
        result.sort(key=lambda x: int(x.get("price", 0)), reverse=True)

    categories = sorted(list({str(p.get("category", "")) for p in products if p.get("category")}))
    return JSONResponse({
        "status": "ok",
        "total": len(result),
        "categories": categories,
        "products": result,
    })


@router.post("/api/shop/products", status_code=status.HTTP_201_CREATED, dependencies=[Depends(require_admin_user)], summary="Admin thêm sản phẩm mới")
async def create_shop_product(payload: ProductCreateRequest):
    products = _load_products()
    new_prod = {
        "id": f"prod-{uuid.uuid4().hex[:8]}",
        "name": payload.name.strip(),
        "category": payload.category.strip(),
        "price": payload.price,
        "original_price": payload.original_price or int(payload.price * 1.1),
        "unit": payload.unit.strip(),
        "stock": payload.stock,
        "sold_count": 0,
        "rating": 5.0,
        "badge": payload.badge or "Mới",
        "is_featured": payload.is_featured,
        "target_diseases": payload.target_diseases,
        "description": payload.description.strip(),
        "image_emoji": payload.image_emoji or "🧪",
        "created_at": utc_now_iso(),
    }
    products.insert(0, new_prod)
    _save_json_list(PRODUCTS_CACHE_FILE, products)
    _sync_product_to_supabase(new_prod)
    safe_db_insert("admin_audit_logs", {
        "admin_name": "Admin Store",
        "action": f"SHOP_CREATE_PRODUCT: {new_prod['name']}",
        "target_resource": "shop_products",
        "details": {"id": new_prod["id"], "price": new_prod["price"]},
        "status": "success",
        "created_at": utc_now_iso(),
    })
    emit_shop_event("PRODUCT_UPDATED", {"action": "create", "product_id": new_prod["id"], "name": new_prod["name"]}, channel="store")
    return JSONResponse({"status": "ok", "product": new_prod}, status_code=201)


@router.put("/api/shop/products/{product_id}", dependencies=[Depends(require_admin_user)], summary="Admin cập nhật sản phẩm")
async def update_shop_product(product_id: str, payload: ProductUpdateRequest):
    products = _load_products()
    target = next((p for p in products if str(p.get("id")) == product_id), None)
    if not target:
        raise HTTPException(status_code=404, detail="Không tìm thấy sản phẩm.")

    updates = payload.model_dump(exclude_none=True)
    target.update(updates)
    _save_json_list(PRODUCTS_CACHE_FILE, products)
    _sync_product_to_supabase(target)
    emit_shop_event("PRODUCT_UPDATED", {"action": "update", "product_id": product_id, "name": target.get("name", ""), "price": target.get("price"), "stock": target.get("stock")}, channel="store")
    return JSONResponse({"status": "ok", "product": target})


@router.delete("/api/shop/products/{product_id}", dependencies=[Depends(require_admin_user)], summary="Admin xóa sản phẩm")
async def delete_shop_product(product_id: str):
    products = _load_products()
    new_list = [p for p in products if str(p.get("id")) != product_id]
    if len(new_list) == len(products):
        raise HTTPException(status_code=404, detail="Không tìm thấy sản phẩm.")
    _save_json_list(PRODUCTS_CACHE_FILE, new_list)
    if db.is_supabase_connected and db.supabase_client:
        try:
            db.supabase_client.table("shop_products").delete().eq("id", product_id).execute()
        except Exception:
            pass
    emit_shop_event("PRODUCT_UPDATED", {"action": "delete", "product_id": product_id}, channel="store")
    return JSONResponse({"status": "ok", "deleted_id": product_id})


@router.get("/api/shop/orders", summary="Danh sách đơn hàng (theo user hoặc toàn hệ thống cho Admin)")
async def list_shop_orders(
    user_id: Optional[str] = None,
    user_email: Optional[str] = None,
    status_filter: Optional[str] = None,
    q: Optional[str] = None,
    current_user: Dict[str, Any] = Depends(require_authenticated_user),
):
    orders = _load_json_list(ORDERS_CACHE_FILE, [])
    if db.is_supabase_connected and db.supabase_client:
        try:
            res = db.supabase_client.table("shop_orders").select("*").order("created_at", desc=True).limit(200).execute()
            if res and isinstance(res.data, list):
                orders = res.data
        except Exception:
            pass
    result = list(orders)

    caller_role = str(current_user.get("role") or "").strip().lower()
    caller_email = str(current_user.get("email") or "").strip().lower()
    is_admin = caller_role == "admin"

    if not is_admin:
        result = [
            o for o in result
            if caller_email and str(o.get("user_email", "")).strip().lower() == caller_email
        ]
    elif user_id or user_email:
        uid = (user_id or "").strip()
        uemail = (user_email or "").strip().lower()
        result = [
            o for o in result
            if (uid and str(o.get("user_id", "")) == uid)
            or (uemail and str(o.get("user_email", "")).strip().lower() == uemail)
        ]

    if status_filter and status_filter.lower() not in ("all", "tất cả"):
        sf = status_filter.strip().lower()
        result = [o for o in result if str(o.get("status", "")).lower() == sf]

    if q and q.strip():
        kw = q.strip().lower()
        result = [
            o for o in result
            if kw in str(o.get("order_code", "")).lower()
            or kw in str(o.get("customer_name", "")).lower()
            or kw in str(o.get("customer_phone", "")).lower()
        ]

    valid_orders = [o for o in result if o.get("status") != "cancelled"]
    total_gmv = sum(int(o.get("total_amount", 0)) for o in valid_orders)
    summary = {
        "total_gmv": total_gmv,
        "total_orders": len(result),
        "pending_count": sum(1 for o in result if o.get("status") == "pending"),
        "shipping_count": sum(1 for o in result if o.get("status") == "shipping"),
        "completed_count": sum(1 for o in result if o.get("status") == "completed"),
    }
    return JSONResponse({"status": "ok", "summary": summary, "orders": result})


@router.post("/api/shop/orders", status_code=status.HTTP_201_CREATED, summary="Đặt hàng vật tư nông nghiệp (COD)")
async def create_shop_order(payload: CreateOrderRequest, background_tasks: BackgroundTasks):
    clean_phone = re.sub(r"[\s.\-]", "", payload.customer_phone or "")
    if not re.match(r"^0\d{9}$", clean_phone):
        raise HTTPException(
            status_code=400,
            detail="Số điện thoại không hợp lệ. Vui lòng nhập đúng 10 chữ số bắt đầu bằng số 0 (VD: 0912345678)."
        )

    products = _load_products()
    prod_map = {str(p["id"]): p for p in products}

    # Gộp các sản phẩm trùng product_id trong cùng 1 đơn trước khi kiểm tra tồn kho
    aggregated_qty: Dict[str, int] = {}
    for req_item in payload.items:
        pid = req_item.product_id
        aggregated_qty[pid] = aggregated_qty.get(pid, 0) + req_item.quantity

    order_items: List[Dict[str, Any]] = []
    subtotal = 0

    for pid, total_qty in aggregated_qty.items():
        prod = prod_map.get(pid)
        if not prod:
            raise HTTPException(status_code=404, detail=f"Sản phẩm {pid} không tồn tại.")
        available = int(prod.get("stock", 0))
        if total_qty > available:
            raise HTTPException(
                status_code=400,
                detail=f"Sản phẩm '{prod['name']}' chỉ còn {available} trong kho."
            )
        line_total = int(prod["price"]) * total_qty
        subtotal += line_total
        order_items.append({
            "product_id": prod["id"],
            "name": prod["name"],
            "unit": prod.get("unit", ""),
            "price": int(prod["price"]),
            "quantity": total_qty,
            "line_total": line_total,
            "image_emoji": prod.get("image_emoji", "🧪"),
        })

    # Trừ tồn kho nguyên tử (Atomic RPC) & hoàn kho nếu món sau hết hàng do tranh chấp đồng thời
    decremented_items: List[Dict[str, Any]] = []
    for item in order_items:
        prod = prod_map[item["product_id"]]
        if not _atomic_decrement_stock(prod, item["quantity"]):
            for prev_item in decremented_items:
                _atomic_increment_stock(prod_map[prev_item["product_id"]], prev_item["quantity"])
            _save_json_list(PRODUCTS_CACHE_FILE, products)
            raise HTTPException(
                status_code=400,
                detail=f"Sản phẩm '{prod['name']}' vừa hết hàng hoặc không đủ tồn kho. Vui lòng thử lại."
            )
        decremented_items.append(item)
    _save_json_list(PRODUCTS_CACHE_FILE, products)

    shipping_fee = 0 if subtotal >= 500000 else 30000
    total_amount = subtotal + shipping_fee
    order_code = f"TF-2026-{random.randint(100000, 999999)}"

    new_order = {
        "id": str(uuid.uuid4()),
        "order_code": order_code,
        "user_id": payload.user_id or "",
        "user_email": (payload.user_email or "").strip().lower(),
        "customer_name": payload.customer_name.strip(),
        "customer_phone": clean_phone,
        "shipping_address": payload.shipping_address.strip(),
        "note": (payload.note or "").strip(),
        "payment_method": payload.payment_method or "COD",
        "payment_status": "unpaid",
        "status": "pending",
        "subtotal": subtotal,
        "shipping_fee": shipping_fee,
        "total_amount": total_amount,
        "items": order_items,
        "created_at": utc_now_iso(),
    }

    orders = _load_json_list(ORDERS_CACHE_FILE, [])
    orders.insert(0, new_order)
    _save_json_list(ORDERS_CACHE_FILE, orders)
    _sync_order_to_supabase(new_order)

    safe_db_insert("admin_audit_logs", {
        "admin_name": payload.customer_name.strip(),
        "action": f"SHOP_CREATE_ORDER: {order_code}",
        "target_resource": "shop_orders",
        "details": {"order_code": order_code, "total_amount": total_amount, "items_count": len(order_items)},
        "status": "success",
        "created_at": utc_now_iso(),
    })

    email_queued = "@" in str(new_order.get("user_email") or "")
    if email_queued:
        background_tasks.add_task(send_order_confirmation_email, new_order)

    # Post-commit WebSocket broadcasts: store inventory + admin new order + low-stock alerts
    updated_stocks = [
        {"product_id": it["product_id"], "stock": int(prod_map[it["product_id"]].get("stock", 0))}
        for it in order_items
    ]
    emit_shop_event("INVENTORY_UPDATED", {"items": updated_stocks, "reason": "order_created"}, channel="store")
    emit_shop_event("NEW_ORDER_CREATED", {
        "order_id": new_order["id"],
        "order_code": order_code,
        "customer_name": new_order["customer_name"],
        "user_email": new_order["user_email"],
        "total_amount": total_amount,
    }, channel="admin_store")
    for it in order_items:
        cur_stock = int(prod_map[it["product_id"]].get("stock", 0))
        if cur_stock < LOW_STOCK_THRESHOLD:
            emit_shop_event("LOW_STOCK_ALERT", {
                "product_id": it["product_id"],
                "name": it["name"],
                "stock": cur_stock,
                "threshold": LOW_STOCK_THRESHOLD,
            }, channel="admin_store")

    return JSONResponse({"status": "ok", "order": new_order, "email_queued": email_queued}, status_code=201)


@router.patch("/api/shop/orders/{order_id}/status", dependencies=[Depends(require_admin_user)], summary="Admin cập nhật trạng thái đơn hàng")
async def update_order_status(order_id: str, payload: OrderStatusUpdateRequest):
    allowed = {"pending", "processing", "shipping", "completed", "cancelled"}
    new_status = payload.status.strip().lower()
    if new_status not in allowed:
        raise HTTPException(status_code=400, detail=f"Trạng thái không hợp lệ. Chỉ chấp nhận: {', '.join(sorted(allowed))}")

    orders = _load_json_list(ORDERS_CACHE_FILE, [])
    target = next((o for o in orders if str(o.get("id")) == order_id or str(o.get("order_code")) == order_id), None)

    if not target and db.is_supabase_connected and db.supabase_client:
        try:
            res = db.supabase_client.table("shop_orders").select("*").eq("id", order_id).limit(1).execute()
            if not (res and res.data):
                res = db.supabase_client.table("shop_orders").select("*").eq("order_code", order_id).limit(1).execute()
            if res and isinstance(res.data, list) and len(res.data) > 0:
                target = res.data[0]
                orders.insert(0, target)
        except Exception:
            pass

    if not target:
        raise HTTPException(status_code=404, detail="Không tìm thấy đơn hàng.")

    prev_status = str(target.get("status") or "").strip().lower()

    # Tự động hoàn kho nguyên tử khi Admin hủy đơn, hoặc trừ lại kho nếu khôi phục từ đơn đã hủy
    if prev_status != "cancelled" and new_status == "cancelled":
        products = _load_products()
        prod_map = {str(p["id"]): p for p in products}
        for item in (target.get("items") or []):
            pid = str(item.get("product_id") or "")
            qty = int(item.get("quantity") or 0)
            if pid in prod_map and qty > 0:
                _atomic_increment_stock(prod_map[pid], qty)
        _save_json_list(PRODUCTS_CACHE_FILE, products)
    elif prev_status == "cancelled" and new_status != "cancelled":
        products = _load_products()
        prod_map = {str(p["id"]): p for p in products}
        restored_items: List[Dict[str, Any]] = []
        for item in (target.get("items") or []):
            pid = str(item.get("product_id") or "")
            qty = int(item.get("quantity") or 0)
            if pid in prod_map and qty > 0:
                if not _atomic_decrement_stock(prod_map[pid], qty):
                    for prev_item in restored_items:
                        _atomic_increment_stock(prod_map[str(prev_item["product_id"])], int(prev_item["quantity"]))
                    _save_json_list(PRODUCTS_CACHE_FILE, products)
                    raise HTTPException(
                        status_code=400,
                        detail=f"Không thể khôi phục đơn vì '{prod_map[pid]['name']}' không đủ tồn kho."
                    )
                restored_items.append({"product_id": pid, "quantity": qty})
        _save_json_list(PRODUCTS_CACHE_FILE, products)

    target["status"] = new_status
    if payload.payment_status:
        target["payment_status"] = payload.payment_status.strip().lower()
    elif new_status == "completed":
        target["payment_status"] = "paid"
    target["updated_at"] = utc_now_iso()

    _save_json_list(ORDERS_CACHE_FILE, orders)
    _sync_order_to_supabase(target)

    safe_db_insert("admin_audit_logs", {
        "admin_name": "Admin Store",
        "action": f"SHOP_UPDATE_ORDER: {target.get('order_code')} -> {new_status}",
        "target_resource": "shop_orders",
        "details": {"order_id": order_id, "prev_status": prev_status, "status": new_status},
        "status": "success",
        "created_at": utc_now_iso(),
    })

    buyer_email = str(target.get("user_email") or "").strip().lower()
    if (prev_status != "cancelled" and new_status == "cancelled") or (prev_status == "cancelled" and new_status != "cancelled"):
        emit_shop_event("INVENTORY_UPDATED", {"order_code": str(target.get("order_code") or ""), "reason": f"status_{new_status}"}, channel="store")
    if buyer_email:
        emit_shop_event("ORDER_STATUS_UPDATED", {
            "order_id": str(target.get("id") or order_id),
            "order_code": str(target.get("order_code") or ""),
            "status": new_status,
            "user_email": buyer_email,
        }, channel="user", target_email=buyer_email)

    return JSONResponse({"status": "ok", "order": target})


@router.post("/api/shop/orders/{order_id}/cancel", summary="Khách hàng hủy đơn hàng khi còn chờ xác nhận (tự hoàn tồn kho)")
async def cancel_shop_order(order_id: str, current_user: Dict[str, Any] = Depends(require_authenticated_user)):
    orders = _load_json_list(ORDERS_CACHE_FILE, [])
    target = next((o for o in orders if str(o.get("id")) == order_id or str(o.get("order_code")) == order_id), None)

    if not target and db.supabase_client:
        try:
            res = db.supabase_client.table("shop_orders").select("*").eq("id", order_id).limit(1).execute()
            if res.data and isinstance(res.data, list):
                target = res.data[0]
                orders.insert(0, target)
        except Exception:
            pass

    if not target:
        raise HTTPException(status_code=404, detail="Không tìm thấy đơn hàng.")

    req_email = str(current_user.get("email") or "").strip().lower()
    req_role = str(current_user.get("role") or "").strip().lower()
    order_email = str(target.get("user_email") or "").strip().lower()
    is_admin = req_role == "admin"
    if not is_admin and order_email and req_email != order_email:
        raise HTTPException(status_code=403, detail="Bạn không có quyền hủy đơn hàng này.")

    current_status = str(target.get("status") or "").strip().lower()
    if current_status != "pending":
        raise HTTPException(
            status_code=400,
            detail="Chỉ có thể hủy đơn hàng khi đang ở trạng thái Chờ xác nhận."
        )

    # Hoàn lại tồn kho nguyên tử cho từng sản phẩm trong đơn
    products = _load_products()
    prod_map = {str(p["id"]): p for p in products}
    for item in (target.get("items") or []):
        pid = str(item.get("product_id") or "")
        qty = int(item.get("quantity") or 0)
        if pid in prod_map and qty > 0:
            _atomic_increment_stock(prod_map[pid], qty)
    _save_json_list(PRODUCTS_CACHE_FILE, products)

    target["status"] = "cancelled"
    target["updated_at"] = utc_now_iso()
    _save_json_list(ORDERS_CACHE_FILE, orders)
    _sync_order_to_supabase(target)

    safe_db_insert("admin_audit_logs", {
        "admin_name": req_email or target.get("customer_name", "Khách hàng"),
        "action": f"SHOP_CANCEL_ORDER: {target.get('order_code')}",
        "target_resource": "shop_orders",
        "details": {"order_id": order_id, "restored_items": len(target.get("items") or [])},
        "status": "success",
        "created_at": utc_now_iso(),
    })

    emit_shop_event("INVENTORY_UPDATED", {"order_code": str(target.get("order_code") or ""), "reason": "order_cancelled"}, channel="store")
    emit_shop_event("ORDER_STATUS_UPDATED", {
        "order_id": str(target.get("id") or order_id),
        "order_code": str(target.get("order_code") or ""),
        "status": "cancelled",
        "user_email": str(target.get("user_email") or "").strip().lower(),
    }, channel="admin_store")

    return JSONResponse({"status": "ok", "order": target, "message": "Đã hủy đơn hàng và hoàn lại tồn kho."})
