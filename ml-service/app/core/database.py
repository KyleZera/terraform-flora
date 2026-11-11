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
            "target_resource": "yolo26",
            "details": {"model": "OpenCV Lesion Detector / YOLO26", "status": "ready"},
            "status": "success",
            "created_at": utc_now_iso()
        }
    ],
    "crops": [],
    "diagnoses": [],
    "disease_assistant_profiles": [],
    "growth_cycles": [],
    "growth_tasks": [],
    "growth_photos": [],
    "pesticide_library": [],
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
        if iid and iid not in seen_ids:
            seen_ids.add(iid)
            merged = dict(item)
            if iemail and iemail in prof_cache:
                merged.update({k: v for k, v in prof_cache[iemail].items() if v is not None and v != ""})
            combined.append(merged)

    return combined[:limit]


def safe_db_insert(table_name: str, record: Dict[str, Any]) -> Dict[str, Any]:
    inserted_record = dict(record)
    if "id" not in inserted_record or not inserted_record["id"]:
        inserted_record["id"] = str(uuid.uuid4())
    if "created_at" not in inserted_record:
        inserted_record["created_at"] = utc_now_iso()

    if is_supabase_connected and supabase_client:
        try:
            res = supabase_client.table(table_name).insert(inserted_record).execute()
            if res and res.data:
                return res.data[0]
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
        IN_MEMORY_STORES[table_name] = [r for r in store if str(r.get("id")) != str(record_id) and str(r.get("user_id")) != str(record_id)]
    else:
        IN_MEMORY_STORES[table_name] = [r for r in store if str(r.get("id")) != str(record_id)]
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
        if str(r.get("id")) == str(record_id):
            r.update(updates)
            found = True
            break
    if not found:
        store.append({"id": record_id, **updates})

    # Lưu vào disk cache bền vững để avatar và profile không bao giờ mất
    if table_name == "profiles":
        try:
            cache = load_profiles_cache()
            user_key = str(record_id)
            for r in store:
                if str(r.get("id")) == str(record_id) and r.get("email"):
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

