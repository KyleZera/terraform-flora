import uuid
import json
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


# ── 10 Bảng Sạch (Bố cục hệ thống) ───────────────────────────────────────────
CLEAN_TABLES = [
    "profiles",
    "admin_user_over",
    "admin_audit_logs",
    "crops",
    "diagnoses",
    "disease_assistant_profiles",
    "growth_cycles",
    "growth_tasks",
    "growth_photos",
    "pesticide_library",
    "library_articles"
]

# ── In-Memory Fallback Stores (Đảm bảo chạy offline không bao giờ bị sập) ─────────
def _load_initial_json(filename: str) -> List[Dict[str, Any]]:
    try:
        from pathlib import Path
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
            "crop_name": "Táo",
            "raw_label": "Apple___Apple_scab",
            "disease_name": "Ghẻ táo (Apple Scab)",
            "confidence": 83.64,
            "box_count": 3,
            "bounding_boxes": [
                {"box": [112, 134, 198, 220], "confidence": 0.88, "label": "Ghẻ táo (Apple Scab)"},
                {"box": [245, 178, 310, 248], "confidence": 0.82, "label": "Ghẻ táo (Apple Scab)"}
            ],
            "annotated_image": "",
            "severity": "Cao",
            "pathogen": "Nấm Venturia inaequalis",
            "risk_level": "high",
            "spread_speed": "Nhanh",
            "symptoms": "Vết đốm hình tròn màu xanh oliu sẫm hoặc đen xám trên bề mặt lá và quả.",
            "treatment": "Phun Score 250EC liều 0.3 - 0.5 ml/L nước khi phát hiện vết ghẻ non đầu tiên.\nLuân phiên Mancozeb 80WP (2g/L) hoặc Daconil 75WP (1.5g/L) để phòng ngừa nấm kháng thuốc.",
            "recommendation": "Áp dụng phác đồ phòng trừ theo nguyên tắc 4 đúng.",
            "prevention": "Thu gom lá rụng tiêu hủy vào mùa thu đông, tỉa cành tạo tán thông thoáng, tránh tưới phun mưa lên tán lá vào buổi chiều tối.",
            "pesticide_type": "THUỐC TRỪ NẤM",
            "treatment_checklist": [
                "Cắt tỉa cành nhiễm bệnh",
                "Phun Score 250EC vào sáng sớm",
                "Luân phiên Mancozeb 80WP sau 7 ngày"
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
            "raw_label": "Rice___Leaf_Blast",
            "disease_name": "Đạo ôn lá lúa (Rice Blast)",
            "confidence": 91.2,
            "box_count": 2,
            "bounding_boxes": [
                {"box": [80, 95, 175, 180], "confidence": 0.93, "label": "Đạo ôn lá"}
            ],
            "annotated_image": "",
            "severity": "Báo động đỏ",
            "pathogen": "Nấm Magnaporthe oryzae",
            "risk_level": "high",
            "spread_speed": "Rất nhanh",
            "symptoms": "Vết bệnh hình thoi, tâm xám trắng, mép viền nâu đậm.",
            "treatment": "Phun Beam 75WP liều 20g/bình 16L ngay khi xuất hiện chấm kim đạo ôn.",
            "recommendation": "Dừng bón phân đạm, rút nước thông thoáng.",
            "prevention": "Sử dụng giống kháng, bón cân đối NPK có bổ sung Silic và Kali.",
            "pesticide_type": "THUỐC TRỪ NẤM",
            "treatment_checklist": [
                "Ngắt nước ruộng nhiễm bệnh",
                "Dừng bón đạm hoàn toàn",
                "Phun Beam 75WP đẫm mặt lá"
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
    "growth_cycles": [],
    "growth_tasks": [],
    "growth_photos": [],
    "pesticide_library": _load_initial_json("vietnam_pesticides_official.json"),
    "pest_map_zones": _load_initial_json("vietnam_pest_map_zones.json"),
    "library_articles": []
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


def load_profiles_cache() -> Dict[str, Dict[str, Any]]:
    if USER_PROFILES_CACHE_FILE.exists():
        try:
            with open(USER_PROFILES_CACHE_FILE, "r", encoding="utf-8") as f:
                return json.load(f)
        except Exception as e:
            log.warning(f"Failed to load user profiles cache: {e}")
    return {}


def save_profiles_cache(cache: Dict[str, Dict[str, Any]]) -> None:
    try:
        with open(USER_PROFILES_CACHE_FILE, "w", encoding="utf-8") as f:
            json.dump(cache, f, ensure_ascii=False, indent=2)
    except Exception as e:
        log.warning(f"Failed to save user profiles cache: {e}")


def safe_db_select(table_name: str, query_filter: Optional[Dict[str, Any]] = None, limit: int = 100) -> List[Dict[str, Any]]:
    remote_data = []
    if is_supabase_connected and supabase_client:
        try:
            query = supabase_client.table(table_name).select("*")
            if query_filter:
                for k, v in query_filter.items():
                    query = query.eq(k, v)
            result = query.limit(limit).execute()
            if result and result.data:
                remote_data = result.data
        except Exception as e:
            log.warning(f"[Supabase Select Warning] Query failed on '{table_name}': {e}. Falling back to in-memory.")

    mem_data = IN_MEMORY_STORES.get(table_name, [])
    if query_filter:
        mem_data = [r for r in mem_data if all(r.get(k) == v for k, v in query_filter.items())]

    prof_cache = load_profiles_cache() if table_name == "profiles" else {}
    mem_by_id = {str(r.get("id")): r for r in mem_data if r.get("id")}
    mem_by_email = {str(r.get("email", "")).lower(): r for r in mem_data if r.get("email")}

    # Hợp nhất dữ liệu Supabase và in-memory, bảo tồn avatar và profile data
    seen_ids = set()
    combined = []
    for item in remote_data:
        iid = str(item.get("id")) if item.get("id") else None
        iemail = str(item.get("email", "")).lower()
        if iid:
            if iid in seen_ids:
                continue
            seen_ids.add(iid)

            merged = dict(item)
            if iid in mem_by_id:
                merged.update({k: v for k, v in mem_by_id[iid].items() if v is not None and v != ""})
            elif iemail and iemail in mem_by_email:
                merged.update({k: v for k, v in mem_by_email[iemail].items() if v is not None and v != ""})

            # Nạp avatar & profile fields từ disk cache nếu Supabase thiếu
            if iemail and iemail in prof_cache:
                merged.update({k: v for k, v in prof_cache[iemail].items() if v is not None and v != ""})
            elif iid and iid in prof_cache:
                merged.update({k: v for k, v in prof_cache[iid].items() if v is not None and v != ""})

            combined.append(merged)
        else:
            combined.append(item)

    for item in mem_data:
        iid = str(item.get("id")) if item.get("id") else None
        iemail = str(item.get("email", "")).lower()
        if iid:
            if iid not in seen_ids:
                seen_ids.add(iid)
                merged = dict(item)
                if iemail and iemail in prof_cache:
                    merged.update({k: v for k, v in prof_cache[iemail].items() if v is not None and v != ""})
                combined.append(merged)
        else:
            combined.append(dict(item))

    return combined[:limit]


DIAGNOSES_SUPABASE_COLUMNS = {
    "id", "user_id", "crop_name", "raw_label", "disease_name", "confidence",
    "box_count", "bounding_boxes", "image_url", "annotated_image", "severity",
    "pathogen", "risk_level", "spread_speed", "symptoms", "treatment",
    "recommendation", "prevention", "pesticide_type", "treatment_checklist",
    "confidence_breakdown", "top_predictions", "provider", "model", "created_at",
}


def safe_db_insert(table_name: str, record: Dict[str, Any]) -> Dict[str, Any]:
    inserted_record = dict(record)
    if "id" not in inserted_record or not inserted_record["id"]:
        inserted_record["id"] = str(uuid.uuid4())
    if "created_at" not in inserted_record:
        inserted_record["created_at"] = utc_now_iso()

    if is_supabase_connected and supabase_client:
        try:
            supa_payload = dict(inserted_record)
            if table_name == "diagnoses":
                supa_payload = {
                    k: v for k, v in inserted_record.items()
                    if k in DIAGNOSES_SUPABASE_COLUMNS
                }
                raw_uid = supa_payload.get("user_id")
                if raw_uid:
                    try:
                        supa_payload["user_id"] = str(uuid.UUID(str(raw_uid)))
                    except ValueError:
                        supa_payload["user_id"] = None

            res = supabase_client.table(table_name).insert(supa_payload).execute()
            if res and res.data:
                merged_saved = {**inserted_record, **res.data[0]}
                IN_MEMORY_STORES.setdefault(table_name, []).insert(0, merged_saved)
                return merged_saved
        except Exception as e:
            log.warning(f"[Supabase Insert Warning] Failed to insert into '{table_name}': {e}. Stored in-memory.")

    store = IN_MEMORY_STORES.setdefault(table_name, [])
    store.insert(0, inserted_record)
    return inserted_record


def safe_db_delete(table_name: str, record_id: str) -> bool:
    if is_supabase_connected and supabase_client:
        try:
            if table_name == "admin_user_over":
                try:
                    supabase_client.table(table_name).delete().or_(f"id.eq.{record_id},user_id.eq.{record_id}").execute()
                except Exception:
                    supabase_client.table(table_name).delete().eq("user_id", record_id).execute()
            else:
                supabase_client.table(table_name).delete().eq("id", record_id).execute()
        except Exception as e:
            log.warning(f"[Supabase Delete Warning] Failed to delete from '{table_name}' id={record_id}: {e}")

    store = IN_MEMORY_STORES.get(table_name, [])
    if table_name == "admin_user_over":
        IN_MEMORY_STORES[table_name] = [r for r in store if str(r.get("id")) != record_id and str(r.get("user_id")) != record_id]
    else:
        IN_MEMORY_STORES[table_name] = [r for r in store if str(r.get("id")) != record_id]
    return True


def safe_db_update(table_name: str, record_id: str, updates: Dict[str, Any]) -> bool:
    if is_supabase_connected and supabase_client and record_id:
        try:
            if table_name == "profiles":
                # Supabase schema chỉ chấp nhận các cột tồn tại trong database
                clean_supa_updates = {}
                for k, v in updates.items():
                    if k in ("full_name", "role", "status", "preferred_language", "password"):
                        clean_supa_updates[k] = v
                    elif k in ("avatar", "avatar_url") and v:
                        clean_supa_updates["avatar_url"] = v
                if clean_supa_updates:
                    supabase_client.table(table_name).update(clean_supa_updates).eq("id", record_id).execute()
            else:
                supabase_client.table(table_name).update(updates).eq("id", record_id).execute()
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


# ── Quản lý ID người dùng đã bị xóa ──────────────────────────────────────────


def get_deleted_user_ids() -> set:
    if DELETED_USERS_FILE.exists():
        try:
            with open(DELETED_USERS_FILE, "r", encoding="utf-8") as f:
                return set(json.load(f))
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
    return default_deleted


def save_deleted_user_ids(ids: set):
    try:
        with open(DELETED_USERS_FILE, "w", encoding="utf-8") as f:
            json.dump(list(ids), f, indent=2)
    except Exception as e:
        log.warning(f"Failed to save deleted users: {e}")

