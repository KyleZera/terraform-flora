import uuid
import json
import time
import logging
from datetime import datetime, timezone
from typing import Optional, List, Dict, Any

try:
    from app.core.config import SUPABASE_URL, SUPABASE_KEY, DELETED_USERS_FILE, USER_PROFILES_CACHE_FILE  # pyrefly: ignore[missing-import] # type: ignore
except ImportError:
    from .config import SUPABASE_URL, SUPABASE_KEY, DELETED_USERS_FILE, USER_PROFILES_CACHE_FILE  # pyrefly: ignore[missing-import] # type: ignore

log = logging.getLogger("agritech.db")


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


# ── 15 Bảng Hệ Thống Sạch (Đang Sử Dụng Thực Tế) ──────────────────────────────
CLEAN_TABLES = [
    "profiles",
    "admin_user_over",
    "admin_audit_logs",
    "crops",
    "diagnoses",
    "disease_assistant_profiles",
    "pesticide_library",
    "library_articles",
    "pest_map_zones",
    "shop_products",
    "shop_carts",
    "shop_orders",
    "community_posts",
    "community_comments",
    "chat_sessions",
]

# ── In-Memory Fallback Stores (Đảm bảo chạy offline không bao giờ bị sập) ─────────
PEST_MAP_ZONES_CACHE_FILE = USER_PROFILES_CACHE_FILE.parent / "pest_map_zones_cache.json"


def _load_initial_json(filename: str) -> List[Dict[str, Any]]:
    try:
        from pathlib import Path
        if filename == "vietnam_pest_map_zones.json" and PEST_MAP_ZONES_CACHE_FILE.exists():
            with open(PEST_MAP_ZONES_CACHE_FILE, "r", encoding="utf-8") as cf:
                cached_zones = json.load(cf)
                if isinstance(cached_zones, list) and len(cached_zones) > 0:
                    return cached_zones

        data_file = Path(__file__).resolve().parent.parent / "data" / filename
        if data_file.exists():
            with open(data_file, "r", encoding="utf-8") as f:
                content = json.load(f)
                if isinstance(content, list):
                    prefix = filename.split(".")[0]
                    for idx, item in enumerate(content):
                        if isinstance(item, dict) and not item.get("id"):
                            item["id"] = f"{prefix}-{idx+1}"
                    return content
    except Exception as e:
        log.warning(f"Could not load initial data from {filename}: {e}")
    return []


def _persist_pest_map_zones_cache() -> None:
    """Lưu bền vững danh sách trạm dịch tễ (bao gồm cả các ổ dịch mới do AI báo cáo) xuống đĩa."""
    try:
        zones = IN_MEMORY_STORES.get("pest_map_zones", [])
        with open(PEST_MAP_ZONES_CACHE_FILE, "w", encoding="utf-8") as f:
            json.dump(zones, f, ensure_ascii=False, indent=2)
    except Exception as e:
        log.warning(f"Failed to persist pest_map_zones cache: {e}")


IN_MEMORY_STORES: Dict[str, List[Dict[str, Any]]] = {
    "profiles": [
        {
            "id": "adm-master-thanhdt",
            "email": "thanhdt.243@gmail.com",
            "full_name": "KyleZera",
            "role": "admin",
            "password": "123456",
            "status": "active",
            "created_at": "2026-01-01T00:00:00.000Z"
        }
    ],
    "admin_user_over": [
        {
            "id": "adm-over-master",
            "user_id": "adm-master-thanhdt",
            "username": "KyleZera",
            "role": "admin",
            "password": "123456",
            "status": "active",
            "is_locked": False,
            "total_diagnoses": 12,
            "active_crops": 3,
            "risk_level": "low",
            "last_active_at": "2026-01-01T00:00:00.000Z"
        }
    ],
    "admin_audit_logs": [
        {
            "id": "log-1",
            "admin_name": "Admin Hệ Thống",
            "action": "SYSTEM_INIT",
            "target_resource": "schema",
            "details": {"message": "Khởi tạo hệ thống 10 bảng sạch AgriTech — TLA Group"},
            "status": "success",
            "created_at": utc_now_iso()
        },
        {
            "id": "log-2",
            "admin_name": "Admin Hệ Thống",
            "action": "MODEL_LOAD",
            "target_resource": "yolo11",
            "details": {"model": "OpenCV Lesion Detector / YOLO11", "status": "ready"},
            "status": "success",
            "created_at": utc_now_iso()
        }
    ],
    "crops": [],
    "diagnoses": [
        {
            "id": "diag-demo-01",
            "user_id": "usr-default",
            "crop_name": "Lúa",
            "raw_label": "Rice__LeafBlast",
            "disease_name": "Bệnh đạo ôn lá (Cháy lá lúa)",
            "confidence": 88.64,
            "box_count": 3,
            "bounding_boxes": [
                {"box": [112, 134, 198, 220], "confidence": 0.88, "label": "Rice__LeafBlast"},
                {"box": [245, 178, 310, 248], "confidence": 0.82, "label": "Rice__LeafBlast"}
            ],
            "annotated_image": "",
            "severity": "Nghiêm trọng",
            "pathogen": "Nấm Pyricularia oryzae (Magnaporthe oryzae)",
            "risk_level": "high",
            "spread_speed": "Rất nhanh",
            "symptoms": "Vết bệnh hình thoi (hình mắt én), tâm màu xám tro, viền nâu đỏ, hai đầu nhọn; nặng làm lá cháy rụi từng chòm.",
            "treatment": "Phun ngay thuốc đặc trị đạo ôn danh mục: Beam 75 WP (Tricyclazole) pha 15-20g/bình 16L hoặc Filia 525 SE (15-20ml/bình 16L) hoặc Fuan 40 EC.\nGiữ nước ruộng 3-5cm, ngưng bón đạm Urê hoàn toàn.",
            "recommendation": "Áp dụng phác đồ phòng trừ theo nguyên tắc 4 đúng.",
            "prevention": "Gieo sạ mật độ hợp lý, chọn giống ít nhiễm đạo ôn, bón phân cân đối N-P-K có Silic-Kali và thăm đồng thường xuyên.",
            "pesticide_type": "THUỐC TRỪ NẤM",
            "treatment_checklist": [
                "Ngưng bón phân đạm Urê ngay lập tức",
                "Phun Beam 75 WP hoặc Filia 525 SE vào sáng sớm hoặc chiều mát",
                "Kiểm tra lại vết bệnh sau 5-7 ngày để luân phiên Fuan 40 EC"
            ],
            "confidence_breakdown": {
                "texture": 82.0,
                "color": 82.8,
                "morphology": 79.5
            },
            "created_at": "2026-11-12T17:48:00.000Z"
        },
        {
            "id": "diag-demo-02",
            "user_id": "usr-default",
            "crop_name": "Lúa",
            "raw_label": "Rice__BrownSpot",
            "disease_name": "Bệnh đốm nâu lúa (Rice Brown Spot)",
            "confidence": 91.2,
            "box_count": 2,
            "bounding_boxes": [
                {"box": [80, 95, 175, 180], "confidence": 0.91, "label": "Rice__BrownSpot"}
            ],
            "annotated_image": "",
            "severity": "Cao",
            "pathogen": "Nấm Bipolaris oryzae (Cochliobolus miyabeanus)",
            "risk_level": "high",
            "spread_speed": "Trung bình",
            "symptoms": "Vết bệnh hình bầu dục màu nâu hạt mè, viền nâu sẫm có quầng vàng nhẹ; nặng làm lá khô cháy sớm và lép hạt.",
            "treatment": "Phun Amistar Top 325 SC (15-20ml/bình 16L) hoặc Tilt Super 300 EC (10-15ml/bình 16L) theo danh mục Cục BVTV.",
            "recommendation": "Bổ sung phân Kali và Silic, giữ ẩm ruộng ổn định.",
            "prevention": "Cải tạo đất phèn/nghèo dinh dưỡng, xử lý hạt giống trước khi sạ, bón cân đối N-P-K.",
            "pesticide_type": "THUỐC TRỪ NẤM",
            "treatment_checklist": [
                "Giữ mực nước ruộng ổn định, tránh khô hạn kéo dài",
                "Bổ sung Kali và trung vi lượng (Silic, Kẽm)",
                "Phun Amistar Top 325 SC hoặc Tilt Super 300 EC đúng liều"
            ],
            "confidence_breakdown": {
                "texture": 89.4,
                "color": 90.3,
                "morphology": 86.6
            },
            "created_at": "2026-11-12T16:30:00.000Z"
        }
    ],
    "disease_assistant_profiles": [],
    "pesticide_library": _load_initial_json("vietnam_pesticides_official.json"),
    "pest_map_zones": _load_initial_json("vietnam_pest_map_zones.json"),
    "library_articles": [],
    "chat_sessions": [],
}

# ── Supabase Client (Safe Initialization) ────────────────────────────────────
supabase_client = None
is_supabase_connected = False


def init_supabase():
    global supabase_client, is_supabase_connected
    if SUPABASE_URL and SUPABASE_KEY and "your-project" not in SUPABASE_URL and "your-supabase" not in SUPABASE_KEY:
        try:
            from supabase import create_client
            supabase_client = create_client(SUPABASE_URL, SUPABASE_KEY)
            # Safe probe query
            supabase_client.table("crops").select("id").limit(1).execute()
            is_supabase_connected = True
            log.info("✅ Supabase PostgreSQL connected successfully (10 clean tables active)")
        except Exception as e:
            is_supabase_connected = False
            log.warning(f"⚠️  Supabase reachable check failed (running in offline fallback mode): {e}")
    else:
        is_supabase_connected = False
        log.info("ℹ️  Running in SAFE OFFLINE MODE (No external Supabase credentials required)")


# Khởi tạo ngay khi nạp module
init_supabase()


# ── RAM Cache cho user_profiles_cache.json theo st_mtime (Tránh đọc ổ cứng liên tục) ──
_PROFILES_CACHE_MEM: Dict[str, Dict[str, Any]] = {}
_PROFILES_CACHE_MTIME: float = -1.0


def load_profiles_cache() -> Dict[str, Dict[str, Any]]:
    global _PROFILES_CACHE_MEM, _PROFILES_CACHE_MTIME
    if USER_PROFILES_CACHE_FILE.exists():
        try:
            mtime = USER_PROFILES_CACHE_FILE.stat().st_mtime
            if mtime != _PROFILES_CACHE_MTIME:
                with open(USER_PROFILES_CACHE_FILE, "r", encoding="utf-8") as f:
                    _PROFILES_CACHE_MEM = json.load(f)
                _PROFILES_CACHE_MTIME = mtime
            return dict(_PROFILES_CACHE_MEM)
        except Exception as e:
            log.warning(f"Failed to load user profiles cache: {e}")
    return {}


def save_profiles_cache(cache: Dict[str, Dict[str, Any]]) -> None:
    global _PROFILES_CACHE_MEM, _PROFILES_CACHE_MTIME
    try:
        with open(USER_PROFILES_CACHE_FILE, "w", encoding="utf-8") as f:
            json.dump(cache, f, ensure_ascii=False, indent=2)
        _PROFILES_CACHE_MEM = dict(cache)
        if USER_PROFILES_CACHE_FILE.exists():
            _PROFILES_CACHE_MTIME = USER_PROFILES_CACHE_FILE.stat().st_mtime
    except Exception as e:
        log.warning(f"Failed to save user profiles cache: {e}")


def _ensure_uuid(raw_id: Any) -> str:
    """Chuyển đổi bất kỳ ID chuỗi nào (ví dụ 'adm-master-thanhdt', 'pest_library-1') sang UUID chuẩn định danh."""
    if not raw_id:
        return str(uuid.uuid4())
    s = str(raw_id).strip()
    try:
        return str(uuid.UUID(s))
    except ValueError:
        return str(uuid.uuid5(uuid.NAMESPACE_OID, s))


def _normalize_supabase_row(table_name: str, row: Dict[str, Any]) -> Dict[str, Any]:
    """Bổ sung các trường tương thích ngược khi đọc dữ liệu từ Supabase về ứng dụng."""
    item = dict(row)
    if table_name == "pesticide_library":
        if "type" not in item and item.get("category"):
            item["type"] = item["category"]
        if "pesticide_type" not in item and item.get("category"):
            item["pesticide_type"] = item["category"]
        if "isolation_period" not in item and item.get("quarantine_period"):
            item["isolation_period"] = item["quarantine_period"]
        if "safety_guidelines" not in item and item.get("safety_instructions"):
            item["safety_guidelines"] = item["safety_instructions"]
    elif table_name == "disease_assistant_profiles":
        if "disease_name" not in item and item.get("name"):
            item["disease_name"] = item["name"]
        if "disease_code" not in item and item.get("raw_label"):
            item["disease_code"] = item["raw_label"]
    elif table_name == "admin_audit_logs":
        meta = item.get("metadata") if isinstance(item.get("metadata"), dict) else {}
        if "admin_name" not in item:
            item["admin_name"] = meta.get("admin_name", "Admin Hệ Thống")
        if "target_resource" not in item:
            item["target_resource"] = item.get("target_table", "system")
        if "details" not in item:
            item["details"] = meta.get("details", meta)
        if "status" not in item:
            item["status"] = meta.get("status", "success")
    elif table_name == "diagnoses":
        cb = item.get("confidence_breakdown") if isinstance(item.get("confidence_breakdown"), dict) else {}
        if item.get("lesion_percentage") is None and cb.get("lesion_percentage") is not None:
            item["lesion_percentage"] = cb["lesion_percentage"]
        if item.get("lesion_percentage") is None:
            bc = int(item.get("box_count") or 0)
            is_healthy = "healthy" in str(item.get("raw_label", "")).lower()
            item["lesion_percentage"] = 0.0 if (is_healthy or bc == 0) else round(
                min(45.0, max(2.4, bc * 2.5 if bc <= 10 else 12.0 + bc * 0.45)), 1
            )
        if item.get("stage_code") is None and cb.get("stage_code") is not None:
            item["stage_code"] = cb["stage_code"]
        if item.get("stage_code") is None:
            lp = float(item.get("lesion_percentage") or 0.0)
            item["stage_code"] = 0 if lp <= 0 else (1 if lp < 5 else (2 if lp < 15 else (3 if lp < 30 else 4)))
        if not item.get("severity_stage") and cb.get("severity_stage"):
            item["severity_stage"] = cb["severity_stage"]
        if not item.get("severity_stage"):
            stage_names = {
                0: "Cấp 0: Khỏe mạnh",
                1: "Cấp 1: Chớm nhiễm (Nhẹ < 5%)",
                2: "Cấp 2: Phát triển (Vừa 5% - 15%)",
                3: "Cấp 3: Bùng phát dịch (Nặng 15% - 30%)",
                4: "Cấp 4: Nguy kịch (Rất nặng > 30%)",
            }
            item["severity_stage"] = stage_names.get(int(item.get("stage_code") or 1), "Cấp 1: Chớm nhiễm (Nhẹ < 5%)")
        if not item.get("action_guidance") and cb.get("action_guidance"):
            item["action_guidance"] = cb["action_guidance"]
        if not item.get("lesion_staging") and item.get("lesion_percentage") is not None:
            item["lesion_staging"] = {
                "lesion_percentage": item.get("lesion_percentage", 0.0),
                "stage_code": item.get("stage_code", 1),
                "stage_name": item.get("severity_stage", ""),
                "action_guidance": item.get("action_guidance", ""),
            }
    elif table_name == "profiles":
        if "display_name" not in item and item.get("full_name"):
            item["display_name"] = item["full_name"]
    return item


def _build_supabase_insert_payload(table_name: str, record: Dict[str, Any]) -> Optional[Dict[str, Any]]:
    """Ánh xạ payload ứng dụng sang đúng các cột thực tế đang tồn tại trên Supabase PostgreSQL."""
    if table_name == "pest_map_zones":
        # Bảng pest_map_zones chạy trực tiếp từ bộ nhớ/JSON (không tạo bảng riêng trên Supabase)
        return None

    rec_id = _ensure_uuid(record.get("id"))
    created_at = record.get("created_at") or utc_now_iso()

    if table_name == "diagnoses":
        cols = {
            "id", "user_id", "crop_name", "raw_label", "disease_name", "confidence",
            "box_count", "bounding_boxes", "image_url", "annotated_image", "severity",
            "pathogen", "risk_level", "spread_speed", "symptoms", "treatment",
            "recommendation", "prevention", "pesticide_type", "treatment_checklist",
            "confidence_breakdown", "top_predictions", "provider", "model", "created_at",
        }
        payload = {k: v for k, v in record.items() if k in cols}
        payload["id"] = rec_id
        # Bảo toàn các chỉ số định lượng tổn thương bên trong JSONB confidence_breakdown
        cb = dict(payload.get("confidence_breakdown") or {}) if isinstance(payload.get("confidence_breakdown"), dict) else {}
        if record.get("lesion_percentage") is not None:
            cb["lesion_percentage"] = record["lesion_percentage"]
        if record.get("stage_code") is not None:
            cb["stage_code"] = record["stage_code"]
        if record.get("severity_stage"):
            cb["severity_stage"] = record["severity_stage"]
        if record.get("action_guidance"):
            cb["action_guidance"] = record["action_guidance"]
        payload["confidence_breakdown"] = cb
        raw_uid = payload.get("user_id")
        if raw_uid:
            try:
                payload["user_id"] = str(uuid.UUID(str(raw_uid)))
            except ValueError:
                payload["user_id"] = None
        return payload

    if table_name == "profiles":
        return {
            "id": rec_id,
            "email": str(record.get("email", "")).strip().lower(),
            "full_name": record.get("full_name") or record.get("display_name") or "Người dùng AgriTech",
            "avatar_url": record.get("avatar_url") or record.get("avatar") or None,
            "role": record.get("role") if record.get("role") in ("user", "expert", "admin") else "user",
            "status": record.get("status", "active"),
            "preferred_language": record.get("preferred_language", "vi"),
            "created_at": created_at,
        }

    if table_name == "admin_user_over":
        raw_uid = record.get("user_id")
        return {
            "id": rec_id,
            "user_id": _ensure_uuid(raw_uid) if raw_uid else None,
            "is_locked": bool(record.get("is_locked", False)),
            "override_role": record.get("override_role") or record.get("role", "user"),
            "reason": record.get("reason") or record.get("username") or record.get("display_name") or "Active profile",
            "updated_at": utc_now_iso(),
        }

    if table_name == "admin_audit_logs":
        return {
            "id": rec_id,
            "action": str(record.get("action") or "SYSTEM_EVENT"),
            "target_table": str(record.get("target_table") or record.get("target_resource") or "profiles"),
            "target_id": str(record.get("target_id") or ""),
            "metadata": {
                "admin_name": record.get("admin_name", "Admin Hệ Thống"),
                "status": record.get("status", "success"),
                "details": record.get("details", {}),
            },
            "created_at": created_at,
        }

    if table_name == "crops":
        name_val = str(record.get("name") or "Cây trồng").strip()
        code_val = str(record.get("crop_code") or record.get("english_name") or name_val).lower().replace(" ", "_")
        return {
            "id": rec_id,
            "crop_code": code_val,
            "name": name_val,
            "scientific_name": record.get("scientific_name") or "",
            "description": record.get("description") or "",
            "standard_duration_days": int(record.get("standard_duration_days") or 90),
            "image_url": record.get("image_url") or record.get("icon_url") or None,
            "created_at": created_at,
        }

    if table_name == "pesticide_library":
        iso_days = record.get("isolation_period_days")
        iso_str = record.get("quarantine_period") or record.get("isolation_period") or (f"{iso_days} ngày" if iso_days is not None else "7 ngày")
        return {
            "id": rec_id,
            "name": str(record.get("name") or "Thuốc BVTV"),
            "active_ingredient": str(record.get("active_ingredient") or "Hoạt chất BVTV"),
            "category": str(record.get("category") or record.get("pesticide_type") or record.get("type") or "THUỐC TRỪ NẤM"),
            "description": record.get("description") or "",
            "target_crops": record.get("target_crops") or "",
            "target_diseases": record.get("target_diseases") or "",
            "dosage": record.get("dosage") or "",
            "quarantine_period": str(iso_str),
            "safety_instructions": record.get("safety_instructions") or record.get("safety_guidelines") or "Tuân thủ nguyên tắc 4 đúng và thời gian cách ly PHI.",
            "image_url": record.get("image_url") or None,
            "created_at": created_at,
        }

    if table_name == "disease_assistant_profiles":
        raw_sym = record.get("symptoms")
        sym_list = [raw_sym] if isinstance(raw_sym, str) and raw_sym else (raw_sym if isinstance(raw_sym, list) else [])
        raw_prot = record.get("protocols") or record.get("treatment_guidelines") or record.get("treatment") or []
        prot_list = [raw_prot] if isinstance(raw_prot, str) else (raw_prot if isinstance(raw_prot, list) else [])
        return {
            "id": rec_id,
            "raw_label": record.get("raw_label") or record.get("disease_code") or "",
            "name": record.get("name") or record.get("disease_name") or "Bệnh cây trồng",
            "crop_name": record.get("crop_name") or "Lúa",
            "type": record.get("type") or record.get("pathogen") or "Nấm / Vi khuẩn",
            "severity": record.get("severity") or "Trung bình",
            "description": record.get("description") or record.get("favorable_conditions") or "",
            "symptoms": sym_list,
            "quick_action": record.get("quick_action") or record.get("preventive_measures") or record.get("prevention") or "",
            "protocols": prot_list,
            "immediate_actions": record.get("immediate_actions") if isinstance(record.get("immediate_actions"), list) else [],
            "stage_plans": record.get("stage_plans") if isinstance(record.get("stage_plans"), list) else [],
            "recommended_pesticide": str(record.get("recommended_pesticide") or (prot_list[0] if prot_list else "Amistar Top 325 SC")),
            "created_at": created_at,
        }

    if table_name == "library_articles":
        return {
            "id": rec_id,
            "title": str(record.get("title") or "Bài viết kỹ thuật"),
            "category": str(record.get("category") or "Kỹ thuật canh tác"),
            "summary": record.get("summary") or "",
            "content": str(record.get("content") or ""),
            "crop_tag": record.get("crop_tag") or None,
            "disease_tag": record.get("disease_tag") or None,
            "read_time_minutes": int(record.get("read_time_minutes") or 5),
            "source_name": record.get("source_name") or record.get("author") or "Ban Cố Vấn Nông Nghiệp",
            "created_at": created_at,
        }

    return {**record, "id": rec_id}


TABLES_ORDER_CREATED_AT = {
    "diagnoses",
    "admin_audit_logs",
    "library_articles",
}

# TTL Cache trong RAM (60 giây) cho các bảng danh mục đọc nhiều – ít sửa, tự động xóa khi ghi
CACHEABLE_CATALOG_TABLES = {
    "pesticide_library",
    "shop_products",
    "disease_assistant_profiles",
    "library_articles",
    "crops",
}
CATALOG_CACHE_TTL_SECONDS = 60.0
_SELECT_TTL_CACHE: Dict[str, tuple[float, List[Dict[str, Any]]]] = {}


def invalidate_table_cache(table_name: str) -> None:
    """Xóa cache TTL của bảng ngay lập tức khi có thao tác insert/update/delete."""
    _SELECT_TTL_CACHE.pop(table_name, None)


def safe_db_select(table_name: str, query_filter: Optional[Dict[str, Any]] = None, limit: int = 100) -> List[Dict[str, Any]]:
    can_use_cache = (table_name in CACHEABLE_CATALOG_TABLES) and (not query_filter)
    if can_use_cache:
        cached = _SELECT_TTL_CACHE.get(table_name)
        if cached and (time.monotonic() - cached[0]) < CATALOG_CACHE_TTL_SECONDS:
            return [dict(r) for r in cached[1][:limit]]

    remote_data = []
    supabase_queried_ok = False
    if is_supabase_connected and supabase_client and table_name != "pest_map_zones":
        try:
            query = supabase_client.table(table_name).select("*")
            if query_filter:
                for k, v in query_filter.items():
                    query = query.eq(k, v)
            if table_name in TABLES_ORDER_CREATED_AT:
                query = query.order("created_at", desc=True)
            result = query.limit(limit).execute()
            supabase_queried_ok = True
            if result and result.data:
                remote_data = [_normalize_supabase_row(table_name, r) for r in result.data]
        except Exception as e:
            log.warning(f"[Supabase Select Warning] Query failed on '{table_name}': {e}. Falling back to in-memory.")

    mem_data = IN_MEMORY_STORES.get(table_name, [])
    # Khi Supabase đang kết nối và trả về dữ liệu diagnoses thực, không trộn thêm mẫu offline cứng
    if table_name == "diagnoses" and supabase_queried_ok and len(remote_data) > 0:
        mem_data = [r for r in mem_data if not str(r.get("id", "")).startswith("diag-demo-")]
    if query_filter:
        mem_data = [r for r in mem_data if all(r.get(k) == v for k, v in query_filter.items())]

    prof_cache = load_profiles_cache() if table_name == "profiles" else {}
    deleted_profile_ids = get_deleted_user_ids() if table_name == "profiles" else set()
    mem_by_id = {str(r.get("id")): r for r in mem_data if r.get("id")}
    mem_by_email = {str(r.get("email", "")).lower(): r for r in mem_data if r.get("email")}

    # Hợp nhất dữ liệu Supabase và in-memory, bảo tồn avatar và profile data
    seen_ids = set()
    seen_emails = set()
    seen_names = set()
    combined = []
    for item in remote_data:
        iid = str(item.get("id")) if item.get("id") else None
        iemail = str(item.get("email", "")).lower()
        iname = str(item.get("name", "")).strip().lower() if table_name == "pesticide_library" else ""
        if table_name == "profiles" and iid and iid in deleted_profile_ids:
            continue
        if iid:
            if iid in seen_ids or (iemail and iemail in seen_emails):
                continue
            seen_ids.add(iid)
            if iemail:
                seen_emails.add(iemail)
            if iname:
                seen_names.add(iname)

            merged = dict(item)
            if iid in mem_by_id:
                merged.update({k: v for k, v in mem_by_id[iid].items() if v is not None and v != ""})
            elif iemail and iemail in mem_by_email:
                merged.update({k: v for k, v in mem_by_email[iemail].items() if v is not None and v != "" and k != "id"})

            # Nạp avatar & profile fields từ disk cache nếu Supabase thiếu
            if iemail and iemail in prof_cache:
                merged.update({k: v for k, v in prof_cache[iemail].items() if v is not None and v != "" and k != "id"})
            elif iid and iid in prof_cache:
                merged.update({k: v for k, v in prof_cache[iid].items() if v is not None and v != "" and k != "id"})

            combined.append(merged)
        else:
            if iname:
                seen_names.add(iname)
            combined.append(item)

    for item in mem_data:
        iid = str(item.get("id")) if item.get("id") else None
        iemail = str(item.get("email", "")).lower()
        iname = str(item.get("name", "")).strip().lower() if table_name == "pesticide_library" else ""
        if iname and iname in seen_names:
            continue
        if iid:
            norm_iid = _ensure_uuid(iid)
            if iid not in seen_ids and norm_iid not in seen_ids and not (iemail and iemail in seen_emails):
                seen_ids.add(iid)
                if iemail:
                    seen_emails.add(iemail)
                if iname:
                    seen_names.add(iname)
                merged = dict(item)
                if iemail and iemail in prof_cache:
                    merged.update({k: v for k, v in prof_cache[iemail].items() if v is not None and v != ""})
                combined.append(merged)
        else:
            if iname:
                seen_names.add(iname)
            combined.append(dict(item))

    if table_name == "profiles" and prof_cache:
        deleted_ids = get_deleted_user_ids()
        for cache_key, cache_val in prof_cache.items():
            if not isinstance(cache_val, dict):
                continue
            c_email = str(cache_val.get("email") or (cache_key if "@" in str(cache_key) else "")).strip().lower()
            if not c_email or c_email in seen_emails:
                continue
            c_id = _ensure_uuid(str(cache_val.get("id") or f"cache-{c_email}"))
            if c_id in deleted_ids or c_id in seen_ids:
                continue
            hydrated = {
                "id": c_id,
                "email": c_email,
                "full_name": cache_val.get("full_name") or cache_val.get("display_name") or c_email.split("@")[0],
                "display_name": cache_val.get("display_name") or cache_val.get("full_name") or c_email.split("@")[0],
                "role": cache_val.get("role") or "user",
                "status": cache_val.get("status") or "active",
                **{k: v for k, v in cache_val.items() if v is not None and v != ""},
            }
            if query_filter and not all(str(hydrated.get(k, "")).lower() == str(v).lower() for k, v in query_filter.items()):
                continue
            seen_ids.add(c_id)
            seen_emails.add(c_email)
            combined.append(hydrated)

    if table_name in TABLES_ORDER_CREATED_AT:
        combined.sort(key=lambda r: str(r.get("created_at") or ""), reverse=True)

    if can_use_cache:
        _SELECT_TTL_CACHE[table_name] = (time.monotonic(), [dict(r) for r in combined])

    return combined[:limit]


def _persist_profile_cache_entry(record: Dict[str, Any]) -> None:
    """Lưu thông tin hồ sơ (bao gồm id, email, password hash, avatar, bio, pronouns) vào disk cache bền vững."""
    try:
        user_key = str(record.get("email") or record.get("id") or "").strip().lower()
        if not user_key:
            return
        cache = load_profiles_cache()
        user_entry = cache.get(user_key, {})
        for k in ("id", "email", "full_name", "display_name", "pronouns", "bio", "avatar", "avatar_url", "password", "role", "status", "created_at"):
            val = record.get(k)
            if val is not None and val != "":
                user_entry[k] = val
        cache[user_key] = user_entry
        save_profiles_cache(cache)
    except Exception as err:
        log.warning(f"Failed to persist profile cache to disk: {err}")


def safe_db_insert(table_name: str, record: Dict[str, Any]) -> Dict[str, Any]:
    invalidate_table_cache(table_name)
    inserted_record = dict(record)
    if "id" not in inserted_record or not inserted_record["id"]:
        inserted_record["id"] = str(uuid.uuid4())
    else:
        inserted_record["id"] = _ensure_uuid(inserted_record["id"])
    if "created_at" not in inserted_record:
        inserted_record["created_at"] = utc_now_iso()

    if is_supabase_connected and supabase_client:
        supa_payload = _build_supabase_insert_payload(table_name, inserted_record)
        if supa_payload is not None:
            try:
                res = supabase_client.table(table_name).insert(supa_payload).execute()
                if res and res.data:
                    normalized = _normalize_supabase_row(table_name, res.data[0])
                    merged_saved = {**inserted_record, **normalized}
                    IN_MEMORY_STORES.setdefault(table_name, []).insert(0, merged_saved)
                    if table_name == "profiles":
                        _persist_profile_cache_entry(merged_saved)
                    return merged_saved
            except Exception as e:
                log.warning(f"[Supabase Insert Warning] Failed to insert into '{table_name}': {e}. Stored in-memory.")

    store = IN_MEMORY_STORES.setdefault(table_name, [])
    store.insert(0, inserted_record)
    if table_name == "pest_map_zones":
        _persist_pest_map_zones_cache()
    elif table_name == "profiles":
        _persist_profile_cache_entry(inserted_record)
    return inserted_record


def safe_db_delete(table_name: str, record_id: str) -> bool:
    invalidate_table_cache(table_name)
    uuid_id = _ensure_uuid(record_id)
    if is_supabase_connected and supabase_client and table_name != "pest_map_zones":
        try:
            if table_name == "admin_user_over":
                try:
                    supabase_client.table(table_name).delete().or_(f"id.eq.{uuid_id},user_id.eq.{uuid_id}").execute()
                except Exception:
                    supabase_client.table(table_name).delete().eq("user_id", uuid_id).execute()
            else:
                supabase_client.table(table_name).delete().eq("id", uuid_id).execute()
        except Exception as e:
            log.warning(f"[Supabase Delete Warning] Failed to delete from '{table_name}' id={record_id}: {e}")

    store = IN_MEMORY_STORES.get(table_name, [])
    if table_name == "admin_user_over":
        IN_MEMORY_STORES[table_name] = [
            r for r in store
            if str(r.get("id")) not in (record_id, uuid_id) and str(r.get("user_id")) not in (record_id, uuid_id)
        ]
    else:
        IN_MEMORY_STORES[table_name] = [r for r in store if str(r.get("id")) not in (record_id, uuid_id)]
    if table_name == "pest_map_zones":
        _persist_pest_map_zones_cache()
    return True


def safe_db_update(table_name: str, record_id: str, updates: Dict[str, Any]) -> bool:
    invalidate_table_cache(table_name)
    uuid_id = _ensure_uuid(record_id)
    if is_supabase_connected and supabase_client and record_id and table_name != "pest_map_zones":
        try:
            if table_name == "profiles":
                # Supabase schema chỉ chấp nhận các cột tồn tại trong database
                clean_supa_updates = {}
                for k, v in updates.items():
                    if k in ("full_name", "role", "status", "preferred_language"):
                        clean_supa_updates[k] = v
                    elif k == "display_name" and v and "full_name" not in updates:
                        clean_supa_updates["full_name"] = v
                    elif k in ("avatar", "avatar_url") and v:
                        clean_supa_updates["avatar_url"] = v
                if clean_supa_updates:
                    supabase_client.table(table_name).update(clean_supa_updates).eq("id", uuid_id).execute()
            elif table_name == "admin_user_over":
                clean_over = {}
                if "is_locked" in updates:
                    clean_over["is_locked"] = bool(updates["is_locked"])
                if "role" in updates or "override_role" in updates:
                    clean_over["override_role"] = updates.get("override_role") or updates.get("role")
                if clean_over:
                    clean_over["updated_at"] = utc_now_iso()
                    supabase_client.table(table_name).update(clean_over).eq("id", uuid_id).execute()
            else:
                supabase_client.table(table_name).update(updates).eq("id", uuid_id).execute()
        except Exception as e:
            log.warning(f"[Supabase Update Warning] Failed to update '{table_name}' id={record_id}: {e}")

    store = IN_MEMORY_STORES.get(table_name, [])
    found = False
    for r in store:
        if str(r.get("id")) == record_id:
            r.update(updates)
            found = True
            break
    if not found:
        store.append({"id": record_id, **updates})

    if table_name == "pest_map_zones":
        _persist_pest_map_zones_cache()

    # Lưu vào disk cache bền vững để avatar và profile không bao giờ mất
    if table_name == "profiles":
        try:
            cache = load_profiles_cache()
            user_key = record_id
            for r in store:
                if str(r.get("id")) == record_id and r.get("email"):
                    user_key = str(r.get("email")).lower()
                    break
            user_entry = cache.get(user_key, {})
            user_entry.update({k: v for k, v in updates.items() if v is not None and v != ""})
            cache[user_key] = user_entry
            save_profiles_cache(cache)
        except Exception as err:
            log.warning(f"Failed to persist profile cache to disk: {err}")

    return True


def safe_db_count(table_name: str) -> int:
    """Đếm nhanh số lượng bản ghi của bảng mà không cần tải toàn bộ payload (VD: ảnh Base64 trong diagnoses)."""
    if is_supabase_connected and supabase_client and table_name != "pest_map_zones":
        try:
            res = supabase_client.table(table_name).select("id", count="exact").limit(1).execute()
            if res and getattr(res, "count", None) is not None:
                return int(res.count)
        except Exception:
            pass
    return len(IN_MEMORY_STORES.get(table_name, []))


# ── Quản lý ID người dùng đã bị xóa (RAM Cache theo st_mtime) ─────────────────
_DELETED_USERS_MEM: Optional[set] = None
_DELETED_USERS_MTIME: float = -1.0


def get_deleted_user_ids() -> set:
    global _DELETED_USERS_MEM, _DELETED_USERS_MTIME
    if DELETED_USERS_FILE.exists():
        try:
            mtime = DELETED_USERS_FILE.stat().st_mtime
            if _DELETED_USERS_MEM is None or mtime != _DELETED_USERS_MTIME:
                with open(DELETED_USERS_FILE, "r", encoding="utf-8") as f:
                    _DELETED_USERS_MEM = set(json.load(f))
                _DELETED_USERS_MTIME = mtime
            return set(_DELETED_USERS_MEM)
        except Exception:
            pass
    default_deleted = {
        "14644aeb-55e1-4d95-b9ce-a3d8c2f0fd9e",
        "21e1b528-3772-4096-8954-0c341ef5cc2b",
        "52abd298-af61-4da5-b8e1-5fccaaa89ef5",
        "b8a425a1-3795-4ccd-8401-9d5ed51f0807",
        "35557870-a72c-405c-89ad-be57aec19c03",
    }
    save_deleted_user_ids(default_deleted)
    return set(default_deleted)


def save_deleted_user_ids(ids: set):
    global _DELETED_USERS_MEM, _DELETED_USERS_MTIME
    try:
        with open(DELETED_USERS_FILE, "w", encoding="utf-8") as f:
            json.dump(list(ids), f, indent=2)
        _DELETED_USERS_MEM = set(ids)
        if DELETED_USERS_FILE.exists():
            _DELETED_USERS_MTIME = DELETED_USERS_FILE.stat().st_mtime
    except Exception as e:
        log.warning(f"Failed to save deleted users: {e}")

