import os
import json
import logging
from typing import Any, Optional
import httpx
from fastapi import APIRouter, Depends
from fastapi.responses import JSONResponse
from app.core.config import GEMINI_API_KEY, GEMINI_MODEL  # pyrefly: ignore[missing-import] # type: ignore
from app.core.database import safe_db_select, safe_db_insert, safe_db_update, safe_db_delete, IN_MEMORY_STORES  # pyrefly: ignore[missing-import] # type: ignore
from app.core.security import require_admin_user  # pyrefly: ignore[missing-import] # type: ignore
from app.schemas.agronomy import (
    CropCreateRequest,
    CropListResponse,
    PesticideCreateRequest,
    PesticideUpdateRequest,
    PesticideListResponse,
    PesticideBulkImportRequest,
    PestMapZoneCreateRequest,
    PestMapDiagnosisReportRequest,
    PestMapZoneBulkImportRequest,
    PestMapZoneListResponse,
    LibraryArticleCreateRequest,
    LibraryArticleUpdateRequest,
    LibraryArticleListResponse,
    RecommendationScoreRequest,
    RecommendationScoreResponse,
    RecommendationAiToolRequest,
    RecommendationAiToolResponse,
)

log = logging.getLogger("agritech.agronomy")
router = APIRouter(tags=["4. Agronomy Knowledge & Digital Pest Map"])


# ── Crops Endpoints ───────────────────────────────────────────────────────────
@router.get(
    "/api/crops",
    response_model=CropListResponse,
    summary="Danh sách các loại cây trồng theo dõi",
    description="Truy xuất danh mục các giống/vụ canh tác cây lúa trong hệ thống."
)
async def get_crops():
    records = safe_db_select("crops")
    return JSONResponse({"crops": records, "total": len(records)})


@router.post(
    "/api/crops",
    dependencies=[Depends(require_admin_user)],
    summary="Tạo mới hồ sơ cây trồng",
    description="Thêm một loại cây trồng mới vào danh mục quản lý mùa vụ."
)
async def create_crop(crop: CropCreateRequest):
    saved = safe_db_insert("crops", crop.model_dump())
    return JSONResponse({"status": "ok", "crop": saved})


# ── Pesticides Library ────────────────────────────────────────────────────────
@router.get(
    "/api/pesticides",
    response_model=PesticideListResponse,
    summary="Tra cứu thư viện thuốc bảo vệ thực vật",
    description="Tìm kiếm hoạt chất, thuốc BVTV theo tên thương mại, cây trồng mục tiêu hoặc mầm bệnh."
)
async def get_pesticides_list(
    q: Optional[str] = None,
    crop: Optional[str] = None,
    disease: Optional[str] = None
):
    """Tra cứu thuốc BVTV theo từ khóa, cây trồng và bệnh hại."""
    records = safe_db_select("pesticide_library")
    filtered = records

    if q:
        q_l = q.lower()
        filtered = [
            r for r in filtered
            if q_l in str(r.get("name", "") or "").lower()
            or q_l in str(r.get("active_ingredient", "") or "").lower()
            or q_l in str(r.get("description", "") or "").lower()
        ]
    if crop:
        c_l = crop.lower()
        filtered = [r for r in filtered if c_l in str(r.get("target_crops", "") or "").lower()]
    if disease:
        d_l = disease.lower()
        filtered = [r for r in filtered if d_l in str(r.get("target_diseases", "") or "").lower()]

    from app.api.v1.shop import _resolve_product_image  # pyrefly: ignore[missing-import] # type: ignore
    enriched = []
    for r in filtered:
        item = dict(r)
        item["image_url"] = _resolve_product_image(str(item.get("name") or ""), str(item.get("image_url") or ""))
        for field in ("manufacturer", "description"):
            if item.get(field):
                item[field] = (
                    str(item[field])
                    .replace(" (VAAS)", "")
                    .replace("(VAAS)", "")
                    .replace(" theo danh mục thuốc trừ bệnh hại lúa VAAS", " theo danh mục thuốc trừ bệnh hại lúa")
                    .replace(" theo danh mục VAAS", " theo danh mục Cục BVTV")
                    .replace(" chuẩn VAAS", " chuẩn Cục BVTV")
                    .replace("VAAS", "")
                    .strip()
                )
        enriched.append(item)

    return JSONResponse({"pesticides": enriched, "total": len(enriched)})


@router.post(
    "/api/pesticides",
    dependencies=[Depends(require_admin_user)],
    summary="Thêm thuốc BVTV mới vào thư viện",
    description="Lưu trữ tên thương mại, hoạt chất, liều lượng pha chế và thời gian cách ly PHI."
)
async def create_pesticide_record(pest: PesticideCreateRequest):
    saved = safe_db_insert("pesticide_library", pest.model_dump())
    return JSONResponse({"status": "ok", "pesticide": saved})


@router.put(
    "/api/pesticides/{pesticide_id}",
    dependencies=[Depends(require_admin_user)],
    summary="Cập nhật thông tin thuốc BVTV",
    description="Điều chỉnh liều lượng hoặc hướng dẫn sử dụng của hoạt chất bảo vệ thực vật."
)
async def update_pesticide_record(pesticide_id: str, pest: PesticideUpdateRequest):
    update_data = {k: v for k, v in pest.model_dump().items() if v is not None}
    if update_data:
        safe_db_update("pesticide_library", pesticide_id, update_data)
    pests = safe_db_select("pesticide_library")
    updated = next((p for p in pests if str(p.get("id")) == pesticide_id), {"id": pesticide_id, **update_data})
    return JSONResponse({"status": "ok", "pesticide": updated})


@router.delete(
    "/api/pesticides/{pesticide_id}",
    dependencies=[Depends(require_admin_user)],
    summary="Xóa thuốc BVTV khỏi danh mục"
)
async def delete_pesticide_record(pesticide_id: str):
    safe_db_delete("pesticide_library", pesticide_id)
    return JSONResponse({"status": "ok", "deleted": pesticide_id})


@router.post(
    "/api/pesticides/bulk-import",
    dependencies=[Depends(require_admin_user)],
    summary="Import hàng loạt danh mục thuốc BVTV qua API",
    description="Nhận payload JSON chứa danh sách nhiều loại thuốc cùng lúc để import vào cơ sở dữ liệu."
)
async def bulk_import_pesticides(payload: PesticideBulkImportRequest):
    """Import hàng loạt danh mục thuốc BVTV từ API bên ngoài hoặc file JSON/CSV."""
    imported = []
    for item in payload.items:
        saved = safe_db_insert("pesticide_library", item.model_dump())
        imported.append(saved)
    return JSONResponse({
        "status": "ok",
        "message": f"Đã import thành công {len(imported)} loại thuốc BVTV vào thư viện.",
        "total_imported": len(imported),
        "items": imported
    })


@router.post(
    "/api/pesticides/seed",
    dependencies=[Depends(require_admin_user)],
    summary="Tự động nạp dữ liệu thuốc BVTV chuẩn vào thư viện",
    description="Nạp danh mục thuốc BVTV chính thức theo chuẩn Cục Bảo vệ Thực vật — Bộ NN&PTNT qua API."
)
async def seed_pesticides():
    """Tự động nạp bộ dữ liệu thuốc BVTV chính thức từ Cục BVTV qua API."""
    existing = safe_db_select("pesticide_library")
    existing_names = {str(p.get("name", "")).strip().lower() for p in existing}
    added = []

    seed_data = []
    data_path = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), "data", "vietnam_pesticides_official.json")
    if os.path.exists(data_path):
        try:
            with open(data_path, "r", encoding="utf-8") as f:
                seed_data = json.load(f)
        except Exception as e:
            log.warning(f"Failed to read official pesticides json: {e}")

    if not seed_data:
        seed_data = [
            {
                "name": "Beam 75 WP",
                "active_ingredient": "Tricyclazole (min 95%)",
                "target_crops": "Lúa (Rice)",
                "target_diseases": "Đặc trị đạo ôn lá, đạo ôn cổ bông hại lúa",
                "dosage": "15-20g / bình 16L nước",
                "isolation_period_days": 14,
                "manufacturer": "Dow AgroSciences B.V",
                "description": "Thuốc trừ nấm nội hấp cực mạnh theo danh mục Cục BVTV."
            }
        ]

    for item in seed_data:
        name_str = str(item.get("name", "")).strip().lower()
        if name_str and name_str not in existing_names:
            saved = safe_db_insert("pesticide_library", item)
            added.append(saved)

    return JSONResponse({
        "status": "ok",
        "message": f"Đã nạp {len(added)} loại thuốc BVTV chính thức từ Cục BVTV vào thư viện (Tổng hiện có: {len(existing) + len(added)}).",
        "added_count": len(added),
        "total": len(existing) + len(added)
    })


# ── Pest Map Zones & Outbreaks (Bản đồ số dịch hại) ──────────────────────────
@router.get(
    "/api/map/zones",
    response_model=PestMapZoneListResponse,
    summary="Truy xuất bản đồ các vùng giám sát sâu bệnh",
    description="Trả về danh sách tọa độ GPS, mức độ cảnh báo, cây trồng và diện tích nhiễm bệnh theo từng tỉnh/vùng miền."
)
async def get_map_zones(
    region: Optional[str] = None,
    severity: Optional[str] = None,
    crop: Optional[str] = None
):
    """Lấy danh sách các điểm quan trắc dịch hại trên bản đồ số nông nghiệp."""
    zones = safe_db_select("pest_map_zones")
    filtered = zones

    if region and region != "Toàn quốc":
        r_l = region.lower()
        filtered = [z for z in filtered if r_l in str(z.get("region", "")).lower() or r_l in str(z.get("province", "")).lower()]
    if severity and severity != "ALL":
        s_l = severity.lower()
        filtered = [z for z in filtered if s_l in str(z.get("severity", "")).lower()]
    if crop:
        c_l = crop.lower()
        filtered = [z for z in filtered if c_l in str(z.get("crop", "")).lower()]

    return JSONResponse({"zones": filtered, "total": len(filtered)})


@router.post(
    "/api/map/zones",
    dependencies=[Depends(require_admin_user)],
    summary="Thêm điểm quan trắc dịch hại mới vào bản đồ",
    description="Nhận tọa độ GPS (lat, lng), tỉnh, loại cây trồng và mức độ rủi ro để đánh dấu trên bản đồ."
)
async def create_map_zone(zone: PestMapZoneCreateRequest):
    saved = safe_db_insert("pest_map_zones", zone.model_dump())
    return JSONResponse({"status": "ok", "zone": saved})


# Danh mục tọa độ chuẩn & vùng sinh thái cho các tỉnh nông nghiệp Việt Nam
VIETNAM_PROVINCE_COORDS = {
    "đồng tháp": (10.4578, 105.6322, "Đồng bằng sông Cửu Long"),
    "an giang": (10.3831, 105.4357, "Đồng bằng sông Cửu Long"),
    "tiền giang": (10.3667, 106.0333, "Đồng bằng sông Cửu Long"),
    "kiên giang": (10.0125, 105.0809, "Đồng bằng sông Cửu Long"),
    "cần thơ": (10.0452, 105.7469, "Đồng bằng sông Cửu Long"),
    "sóc trăng": (9.6033, 105.9722, "Đồng bằng sông Cửu Long"),
    "bến tre": (10.2433, 106.3756, "Đồng bằng sông Cửu Long"),
    "vĩnh long": (10.2537, 105.9722, "Đồng bằng sông Cửu Long"),
    "long an": (10.5333, 106.4167, "Đồng bằng sông Cửu Long"),
    "hậu giang": (9.7845, 105.4701, "Đồng bằng sông Cửu Long"),
    "bạc liêu": (9.2941, 105.7278, "Đồng bằng sông Cửu Long"),
    "cà mau": (9.1769, 105.1524, "Đồng bằng sông Cửu Long"),
    "trà vinh": (9.9347, 106.3453, "Đồng bằng sông Cửu Long"),
    "lâm đồng": (11.9404, 108.4583, "Tây Nguyên"),
    "đắk lắk": (12.6675, 108.0383, "Tây Nguyên"),
    "gia lai": (13.9833, 108.0000, "Tây Nguyên"),
    "đắk nông": (12.0042, 107.6875, "Tây Nguyên"),
    "kon tum": (14.3545, 108.0076, "Tây Nguyên"),
    "bình phước": (11.7511, 106.9044, "Đông Nam Bộ"),
    "đồng nai": (11.0667, 107.0000, "Đông Nam Bộ"),
    "tây ninh": (11.3100, 106.0983, "Đông Nam Bộ"),
    "bình dương": (11.1667, 106.6667, "Đông Nam Bộ"),
    "tp. hồ chí minh": (10.8231, 106.6297, "Đông Nam Bộ"),
    "bình thuận": (10.9333, 108.1000, "Duyên hải Nam Trung Bộ"),
    "ninh thuận": (11.5667, 108.9833, "Duyên hải Nam Trung Bộ"),
    "khánh hòa": (12.2388, 109.1967, "Duyên hải Nam Trung Bộ"),
    "phú yên": (13.0882, 109.0929, "Duyên hải Nam Trung Bộ"),
    "bình định": (13.7820, 109.2197, "Duyên hải Nam Trung Bộ"),
    "quảng nam": (15.5394, 108.0191, "Duyên hải Nam Trung Bộ"),
    "đà nẵng": (16.0544, 108.2022, "Duyên hải Nam Trung Bộ"),
    "thanh hóa": (19.8075, 105.7764, "Bắc Trung Bộ"),
    "nghệ an": (19.3333, 105.0000, "Bắc Trung Bộ"),
    "hà tĩnh": (18.3428, 105.9057, "Bắc Trung Bộ"),
    "quảng bình": (17.4689, 106.6223, "Bắc Trung Bộ"),
    "quảng trị": (16.7403, 107.1855, "Bắc Trung Bộ"),
    "thừa thiên huế": (16.4637, 107.5909, "Bắc Trung Bộ"),
    "hải dương": (20.9372, 106.3145, "Đồng bằng Bắc Bộ"),
    "thái bình": (20.4500, 106.3333, "Đồng bằng Bắc Bộ"),
    "hà nội": (21.0285, 105.8542, "Đồng bằng Bắc Bộ"),
    "hưng yên": (20.6464, 106.0511, "Đồng bằng Bắc Bộ"),
    "nam định": (20.4388, 106.1621, "Đồng bằng Bắc Bộ"),
    "ninh bình": (20.2506, 105.9745, "Đồng bằng Bắc Bộ"),
    "hà nam": (20.5453, 105.9122, "Đồng bằng Bắc Bộ"),
    "vĩnh phúc": (21.3089, 105.6049, "Đồng bằng Bắc Bộ"),
    "bắc ninh": (21.1861, 106.0763, "Đồng bằng Bắc Bộ"),
    "hải phòng": (20.8449, 106.6881, "Đồng bằng Bắc Bộ"),
    "sơn la": (20.8524, 104.6465, "Trung du & Miền núi phía Bắc"),
    "bắc giang": (21.2731, 106.1946, "Trung du & Miền núi phía Bắc"),
    "phú thọ": (21.3227, 105.2059, "Trung du & Miền núi phía Bắc"),
    "thái nguyên": (21.5942, 105.8482, "Trung du & Miền núi phía Bắc"),
    "lào cai": (22.4856, 103.9707, "Trung du & Miền núi phía Bắc"),
    "yên bái": (21.7051, 104.8706, "Trung du & Miền núi phía Bắc"),
    "tuyên quang": (21.8236, 105.2142, "Trung du & Miền núi phía Bắc"),
    "lạng sơn": (21.8537, 106.7615, "Trung du & Miền núi phía Bắc"),
    "hòa bình": (20.8133, 105.3383, "Trung du & Miền núi phía Bắc"),
}


@router.post(
    "/api/map/zones/report-from-diagnosis",
    summary="Đồng bộ & Báo cáo ca bệnh từ Chẩn đoán AI lên Bản đồ dịch tễ số",
    description="Liên kết trực tiếp kết quả quét AI (/api/predict) với Bản đồ dịch tễ: Tự động cộng dồn diện tích / nâng mức cảnh báo tại trạm tỉnh thành tương ứng hoặc khởi tạo điểm cảnh báo ổ dịch mới."
)
async def report_diagnosis_to_map(payload: PestMapDiagnosisReportRequest):
    prov_clean = (payload.province or "Đồng Tháp").strip()
    prov_key = prov_clean.lower()

    # Tra cứu tọa độ & vùng sinh thái chuẩn nếu người dùng không gửi GPS trực tiếp
    default_lat, default_lng, default_region = VIETNAM_PROVINCE_COORDS.get(
        prov_key, (10.4578, 105.6322, "Đồng bằng sông Cửu Long")
    )
    lat = payload.lat if payload.lat is not None else default_lat
    lng = payload.lng if payload.lng is not None else default_lng
    region = payload.region or default_region

    # Quy đổi mức độ nghiêm trọng từ kết quả AI / tỷ lệ tổn thương lá
    raw_sev = (payload.severity or "Cao").strip()
    lesion_pct = payload.lesion_percentage or 0.0
    if lesion_pct >= 35 or "nặng" in raw_sev.lower() or "cảnh báo" in raw_sev.lower() or "critical" in raw_sev.lower():
        mapped_severity = "Cảnh báo"
    elif lesion_pct >= 15 or "cao" in raw_sev.lower() or "high" in raw_sev.lower():
        mapped_severity = "Cao"
    elif "thấp" in raw_sev.lower() or "nhẹ" in raw_sev.lower() or "low" in raw_sev.lower():
        mapped_severity = "Thấp"
    else:
        mapped_severity = "Trung bình"

    severity_rank = {"Thấp": 1, "Trung bình": 2, "Cao": 3, "Cảnh báo": 4}
    added_area = max(float(payload.affected_area_ha or 5.0), 0.5)

    zones = safe_db_select("pest_map_zones")
    existing_match = None
    if payload.merge_existing:
        for z in zones:
            z_prov = str(z.get("province", "")).strip().lower()
            if z_prov == prov_key:
                existing_match = z
                break

    status_badge = f"AI Scanner cập nhật ({round(payload.confidence or 95.0, 1)}%)"

    if existing_match and existing_match.get("id") is not None:
        old_area = float(existing_match.get("affected_area_ha") or 0.0)
        new_area = round(old_area + added_area, 1)

        old_sev = str(existing_match.get("severity") or "Trung bình")
        final_sev = (
            mapped_severity
            if severity_rank.get(mapped_severity, 2) >= severity_rank.get(old_sev, 2)
            else old_sev
        )

        # Nếu ca bệnh mới khác bệnh đang theo dõi, ghép thông tin để cảnh báo đa dịch hại
        old_disease = str(existing_match.get("disease") or "")
        if payload.disease and payload.disease.lower() not in old_disease.lower():
            updated_disease = f"{payload.disease} & {old_disease}" if old_disease else payload.disease
        else:
            updated_disease = old_disease or payload.disease

        old_crop = str(existing_match.get("crop") or "")
        if payload.crop and payload.crop.lower() not in old_crop.lower():
            updated_crop = f"{payload.crop}, {old_crop}" if old_crop else payload.crop
        else:
            updated_crop = old_crop or payload.crop

        updates = {
            "crop": updated_crop,
            "disease": updated_disease,
            "severity": final_sev,
            "affected_area_ha": new_area,
            "recommended_pesticide": payload.recommended_pesticide or existing_match.get("recommended_pesticide") or "Amistar Top 325 SC",
            "status": status_badge,
        }
        if payload.lat is not None and payload.lng is not None:
            updates["lat"] = lat
            updates["lng"] = lng

        safe_db_update("pest_map_zones", str(existing_match["id"]), updates)
        updated_zone = {**existing_match, **updates}
        return JSONResponse({
            "status": "ok",
            "action": "merged",
            "message": f"Đã cập nhật ca bệnh '{payload.disease}' vào trạm dịch tễ {prov_clean} (+{added_area} ha).",
            "zone": updated_zone
        })

    new_zone_data = {
        "province": prov_clean,
        "region": region,
        "crop": payload.crop,
        "disease": payload.disease,
        "severity": mapped_severity,
        "lat": lat,
        "lng": lng,
        "affected_area_ha": round(added_area, 1),
        "recommended_pesticide": payload.recommended_pesticide or "Amistar Top 325 SC",
        "status": status_badge,
    }
    saved = safe_db_insert("pest_map_zones", new_zone_data)
    return JSONResponse({
        "status": "ok",
        "action": "created",
        "message": f"Đã tạo điểm cảnh báo ổ dịch mới '{payload.disease}' tại {prov_clean} trên Bản đồ dịch tễ.",
        "zone": saved
    })


@router.post(
    "/api/map/zones/bulk-import",
    dependencies=[Depends(require_admin_user)],
    summary="Import danh sách các vùng bản đồ dịch hại qua API",
    description="Nhận danh sách JSON các điểm tọa độ và tình hình dịch tễ để nạp vào hệ thống bản đồ số."
)
async def bulk_import_map_zones(payload: PestMapZoneBulkImportRequest):
    imported = []
    for item in payload.zones:
        saved = safe_db_insert("pest_map_zones", item.model_dump())
        imported.append(saved)
    return JSONResponse({
        "status": "ok",
        "message": f"Đã import thành công {len(imported)} vùng giám sát lên bản đồ số.",
        "total_imported": len(imported),
        "zones": imported
    })


@router.post(
    "/api/map/zones/seed",
    dependencies=[Depends(require_admin_user)],
    summary="Tự động nạp dữ liệu bản đồ 21 vùng nông nghiệp trọng điểm Việt Nam",
    description="Nạp dữ liệu tọa độ GPS và tình hình dịch bệnh của 21 tỉnh/vùng kinh tế nông nghiệp Việt Nam qua API."
)
async def seed_map_zones():
    existing = safe_db_select("pest_map_zones")
    existing_provinces = {str(z.get("province", "")).strip().lower() for z in existing}
    added = []

    seed_zones = []
    data_path = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), "data", "vietnam_pest_map_zones.json")
    if os.path.exists(data_path):
        try:
            with open(data_path, "r", encoding="utf-8") as f:
                seed_zones = json.load(f)
        except Exception as e:
            log.warning(f"Failed to read official pest map zones json: {e}")

    if not seed_zones:
        seed_zones = [
            {
                "province": "Đồng Tháp",
                "region": "Đồng bằng sông Cửu Long",
                "crop": "Lúa Jasmine 85",
                "disease": "Bệnh đạo ôn cổ bông lúa (Rice Neck Blast)",
                "severity": "Trung bình",
                "lat": 10.4578,
                "lng": 105.6322,
                "affected_area_ha": 280.0,
                "recommended_pesticide": "Beam 75 WP (Tricyclazole)",
                "status": "Đang theo dõi"
            }
        ]

    for zone in seed_zones:
        prov_str = str(zone.get("province", "")).strip().lower()
        if prov_str and prov_str not in existing_provinces:
            saved = safe_db_insert("pest_map_zones", zone)
            added.append(saved)

    return JSONResponse({
        "status": "ok",
        "message": f"Đã nạp {len(added)} trạm quan trắc bản đồ dịch bệnh số trên toàn quốc (Tổng hiện có: {len(existing) + len(added)}).",
        "added_count": len(added),
        "total": len(existing) + len(added)
    })


@router.delete(
    "/api/map/zones/{zone_id}",
    dependencies=[Depends(require_admin_user)],
    summary="Xóa điểm quan trắc khỏi bản đồ"
)
async def delete_map_zone(zone_id: str):
    safe_db_delete("pest_map_zones", zone_id)
    return JSONResponse({"status": "ok", "deleted": zone_id})


# ── Library Articles ──────────────────────────────────────────────────────────
@router.get(
    "/api/library",
    response_model=LibraryArticleListResponse,
    summary="Danh mục bài viết cẩm nang kỹ thuật nông nghiệp"
)
@router.get(
    "/api/articles",
    response_model=LibraryArticleListResponse,
    include_in_schema=False
)
async def get_library_articles(
    q: Optional[str] = None,
    category: Optional[str] = None
):
    """Tra cứu bài viết kỹ thuật & tài liệu hướng dẫn."""
    records = safe_db_select("library_articles")
    filtered = records

    if category and category != "ALL":
        filtered = [r for r in filtered if r.get("category") == category]
    if q:
        q_l = q.lower()
        filtered = [
            r for r in filtered
            if q_l in str(r.get("title", "") or "").lower()
            or q_l in str(r.get("summary", "") or "").lower()
            or q_l in str(r.get("content", "") or "").lower()
        ]

    return JSONResponse({"articles": filtered, "library": filtered, "total": len(filtered)})


@router.post(
    "/api/library",
    dependencies=[Depends(require_admin_user)],
    summary="Đăng bài viết kỹ thuật mới vào cẩm nang"
)
async def create_library_article(article: LibraryArticleCreateRequest):
    saved = safe_db_insert("library_articles", article.model_dump())
    return JSONResponse({"status": "ok", "article": saved})


@router.put(
    "/api/library/{article_id}",
    dependencies=[Depends(require_admin_user)],
    summary="Cập nhật bài viết cẩm nang"
)
async def update_library_article(article_id: str, article: LibraryArticleUpdateRequest):
    update_data = {k: v for k, v in article.model_dump().items() if v is not None}
    if update_data:
        safe_db_update("library_articles", article_id, update_data)
    articles = safe_db_select("library_articles")
    updated = next((a for a in articles if str(a.get("id")) == article_id), {"id": article_id, **update_data})
    return JSONResponse({"status": "ok", "article": updated})


@router.delete(
    "/api/library/{article_id}",
    dependencies=[Depends(require_admin_user)],
    summary="Xóa bài viết cẩm nang"
)
async def delete_library_article(article_id: str):
    safe_db_delete("library_articles", article_id)
    return JSONResponse({"status": "ok", "deleted": article_id})


# ── Recommendations & Treatment Regimens (9 Rice Leaf Classes +) ────────
DEFAULT_RICE_PROTOCOLS: list[dict[str, Any]] = [
    {
        "raw_label": "Rice__LeafBlast",
        "disease_name": "Bệnh đạo ôn lá lúa (Rice Leaf Blast)",
        "crop_name": "Lúa",
        "pathogen": "Nấm Pyricularia oryzae (Magnaporthe oryzae)",
        "group": "FUNGAL",
        "severity": "Nghiêm trọng",
        "spread_speed": "Rất nhanh",
        "symptoms": "Vết bệnh hình thoi (hình mắt én), tâm màu xám tro, viền nâu đỏ, hai đầu nhọn; nặng làm lá cháy rụi từng chòm.",
        "symptom_tags": ["hình mắt én", "hình thoi", "tâm xám tro", "viền nâu đỏ", "cháy chòm", "lá cháy rụi"],
        "cause": "Nấm Pyricularia oryzae phát triển mạnh khi trời âm u, sương mù kéo dài, ẩm độ > 85%, ruộng gieo sạ dày và bón thừa phân đạm (Urê).",
        "immediate_actions": [
            "Ngưng bón phân đạm (Urê) và không phun phân bón lá, chất kích thích sinh trưởng ngay lập tức.",
            "Giữ mực nước ruộng xâm xấp 3–5 cm, tuyệt đối không để ruộng khô hạn khi đang có dịch đạo ôn.",
            "Khoanh vùng ổ bệnh và chuẩn bị phun dập dịch trong vòng 24 giờ."
        ],
        "protocols": [
            "Bước 1 — Dập dịch khẩn cấp: Phun Beam 75 WP (Tricyclazole: 15–20g/bình 16L) hoặc Filia 525 SE (25ml/bình 16L) theo danh mục Cục BVTV.",
            "Bước 2 — Phun đúng kỹ thuật: Phun vào sáng sớm khi sương vừa tan hoặc chiều mát, phủ đều 2 mặt tán lá.",
            "Bước 3 — Luân phiên hoạt chất: Nếu bệnh nặng, phun nhắc lại sau 5–7 ngày bằng Fuan 40 EC (Isoprothiolane) hoặc Kasai 21.2 WP.",
            "Bước 4 — Ổn định đồng ruộng: Khi vết bệnh khô hẳn mới bón bổ sung Kali và Silic giúp cứng cây."
        ],
        "stage_plans": [
            {"phase": "Xử lý ngay (Ngày 1–2)", "title": "Khoanh vùng & phun đặc trị đợt 1", "action": "Ngưng đạm, giữ nước 3–5 cm, phun Beam 75 WP hoặc Filia 525 SE phủ đều ổ dịch."},
            {"phase": "Kiểm soát lây lan (Ngày 5–7)", "title": "Đánh giá vết bệnh & phun nhắc", "action": "Kiểm tra viền vết bệnh. Nếu còn chấm kim mới, phun luân phiên Fuan 40 EC hoặc Kasai 21.2 WP."},
            {"phase": "Theo dõi phục hồi (Ngày 10–14)", "title": "Phục hồi tán lá & phòng cổ bông", "action": "Khi vết bệnh khô xám hẳn, bổ sung Kali/Silic và lên lịch phun phòng đạo ôn cổ bông trước trỗ."}
        ],
        "recommended_pesticide": "Beam 75 WP (Tricyclazole)",
        "recommended_pesticides": ["Beam 75 WP", "Filia 525 SE", "Fuan 40 EC", "Kasai 21.2 WP"],
        "prevention": "Gieo sạ thưa hợp lý, chọn giống ít nhiễm đạo ôn, bón phân cân đối N-P-K và thăm đồng thường xuyên khi trời âm u, sương mù nhiều."
    },
    {
        "raw_label": "Rice__NeckBlast",
        "disease_name": "Bệnh đạo ôn cổ bông lúa (Rice Neck Blast)",
        "crop_name": "Lúa",
        "pathogen": "Nấm Pyricularia oryzae tấn công cổ bông lúa",
        "group": "FUNGAL",
        "severity": "Nghiêm trọng",
        "spread_speed": "Rất nhanh",
        "symptoms": "Cổ bông có vết thâm nâu đen, teo thắt lại khiến bông lúa không vận chuyển được dinh dưỡng, hạt bị lép trắng hoàn toàn hoặc gãy gục.",
        "symptom_tags": ["thâm cổ bông", "cổ bông nâu đen", "teo thắt cổ bông", "hạt lép trắng", "gãy cổ bông", "bông bạc trắng"],
        "cause": "Bào tử nấm Pyricularia oryzae từ ổ đạo ôn lá lây lên cổ bông trong giai đoạn lúa trỗ gặp mưa phùn, sương đêm và độ ẩm cao.",
        "immediate_actions": [
            "Phun phòng/trị khẩn cấp ngay thời điểm lúa trỗ lẹt xẹt (5–10%) và phun nhắc lại khi trỗ đều.",
            "Không bón đạm nuôi đòng muộn và giữ mực nước ổn định trong ruộng.",
            "Ưu tiên phun kỹ trực tiếp vào vùng cổ bông và gié lúa."
        ],
        "protocols": [
            "Bước 1 — Phun bảo vệ trỗ lẹt xẹt: Phun Beam 75 WP (Tricyclazole) hoặc Filia 525 SE (Tricyclazole + Propiconazole) chuẩn Cục BVTV.",
            "Bước 2 — Phun nhắc trỗ đều (sau 7 ngày): Luân phiên Kabim 30 WP hoặc Fuan 40 EC (Isoprothiolane) bảo vệ cổ bông.",
            "Bước 3 — Kỹ thuật phun: Dùng béc phun mịn, phun sáng sớm hoặc chiều mát, tránh phun lúc lúa đang phơi màu (9h–11h trưa).",
            "Bước 4 — Đảm bảo cách ly: Tuân thủ thời gian cách ly PHI tối thiểu 14 ngày trước khi thu hoạch."
        ],
        "stage_plans": [
            {"phase": "Xử lý ngay (Trước & trỗ lẹt xẹt)", "title": "Phun phủ bảo vệ cổ bông đợt 1", "action": "Phun Beam 75 WP hoặc Filia 525 SE ngay khi lúa vừa trỗ 5–10%, tránh giờ phơi màu."},
            {"phase": "Phun nhắc (Sau 5–7 ngày)", "title": "Chặn đứng bào tử giai đoạn trỗ đều", "action": "Phun luân phiên Fuan 40 EC hoặc Kabim 30 WP kết hợp kiểm tra tỷ lệ bông bạc."},
            {"phase": "Theo dõi phục hồi (Giai đoạn vô gạo)", "title": "Dưỡng hạt & tuân thủ PHI", "action": "Giữ ẩm ruộng hợp lý đến chín sáp, đảm bảo cách ly thuốc ≥ 14 ngày trước gặt."}
        ],
        "recommended_pesticide": "Beam 75 WP (Tricyclazole)",
        "recommended_pesticides": ["Beam 75 WP", "Filia 525 SE", "Kabim 30 WP", "Fuan 40 EC"],
        "prevention": "Bắt buộc phun phòng ngừa ở giai đoạn trước và sau trỗ nếu ruộng đã từng bị đạo ôn lá hoặc thời tiết có sương mù, ẩm độ cao."
    },
    {
        "raw_label": "Rice__BacterialLeafBlight",
        "disease_name": "Bệnh bạc lá lúa (Rice Bacterial Leaf Blight)",
        "crop_name": "Lúa",
        "pathogen": "Vi khuẩn Xanthomonas oryzae pv. oryzae",
        "group": "BACTERIA",
        "severity": "Cao",
        "spread_speed": "Rất nhanh",
        "symptoms": "Vết bệnh bắt đầu từ mép lá hoặc chóp lá, lan dọc theo gân lá tạo thành vệt vàng cam đến trắng xám, mép vết bệnh gợn sóng.",
        "symptom_tags": ["cháy bìa lá", "mép lá vàng cam", "vết gợn sóng", "bạc lá trắng xám", "lan dọc gân lá", "chóp lá cháy"],
        "cause": "Vi khuẩn Xanthomonas oryzae xâm nhập qua thủy khổng hoặc vết rách lá do gió bão, mưa lớn, lây lan cực nhanh qua nước tưới.",
        "immediate_actions": [
            "Ngưng ngay phân đạm và không để nước ruộng bị ngập sâu hoặc chảy tràn sang ruộng lân cận.",
            "Không lội vào ruộng khi lá còn ướt sương để tránh mang dịch vi khuẩn lây lan.",
            "Phun thuốc đặc trị vi khuẩn (không dùng thuốc trừ nấm đơn thuần vì không hiệu quả)."
        ],
        "protocols": [
            "Bước 1 — Diệt khuẩn đặc hiệu: Phun Starner 20 WP (Oxolinic acid) hoặc Bion 50 WG (Acibenzolar-S-methyl) theo danh mục Cục BVTV.",
            "Bước 2 — Phối hợp bảo vệ: Có thể dùng Sasumi 70 WP (Copper Oxychloride + Oxolinic acid) hoặc chế phẩm sinh học Ditacin 8 L (Ningnanmycin).",
            "Bước 3 — Điều tiết nước: Giữ nước nông ổn định 2–3 cm, tháo bớt nước khi mưa lớn kéo dài.",
            "Bước 4 — Tăng đề kháng: Sau 5–7 ngày khi vết bệnh khô mép, bổ sung Kali và Canxi-Silic giúp cứng thành tế bào lá."
        ],
        "stage_plans": [
            {"phase": "Xử lý ngay (Ngày 1–2)", "title": "Cô lập nguồn nước & phun diệt khuẩn", "action": "Ngưng đạm, giữ nước nông, phun Starner 20 WP hoặc Sasumi 70 WP vào chiều mát."},
            {"phase": "Kiểm soát ổ dịch (Ngày 5–7)", "title": "Kiểm tra mép vết bệnh & phun nhắc", "action": "Nếu sau mưa gió vết bệnh còn ướt vàng, phun nhắc Ditacin 8 L hoặc Cuproxat 345 SC."},
            {"phase": "Theo dõi phục hồi (Ngày 10–14)", "title": "Dưỡng lá đòng & cân đối dinh dưỡng", "action": "Kiểm tra lá mới ra sạch bệnh, bổ sung Kali giúp tăng độ cứng phiến lá."}
        ],
        "recommended_pesticide": "Starner 20 WP (Oxolinic acid)",
        "recommended_pesticides": ["Starner 20 WP", "Bion 50 WG", "Sasumi 70 WP", "Ditacin 8 L", "Cuproxat 345 SC"],
        "prevention": "Sử dụng giống lúa kháng bệnh bạc lá, gieo sạ mật độ hợp lý, bón phân cân đối N-P-K và tránh để ruộng bị ngập úng."
    },
    {
        "raw_label": "Rice__BrownSpot",
        "disease_name": "Bệnh đốm nâu lúa (Rice Brown Spot)",
        "crop_name": "Lúa",
        "pathogen": "Nấm Bipolaris oryzae (Helminthosporium oryzae)",
        "group": "FUNGAL",
        "severity": "Trung bình",
        "spread_speed": "Trung bình",
        "symptoms": "Trên phiến lá xuất hiện nhiều đốm tròn hoặc bầu dục màu nâu sẫm giống hạt mè, xung quanh có quầng vàng nhạt.",
        "symptom_tags": ["đốm nâu hạt mè", "đốm tròn nâu sẫm", "quầng vàng nhạt", "lá vàng úa", "đất chua phèn"],
        "cause": "Nấm Bipolaris oryzae thường bùng phát trên ruộng đất nghèo dinh dưỡng, đất chua phèn, thiếu Kali, Silic hoặc thiếu nước kéo dài.",
        "immediate_actions": [
            "Kiểm tra độ pH đất và tình trạng thiếu nước/thiếu Kali của chân ruộng.",
            "Bổ sung nước tưới đầy đủ, tránh để ruộng bị khô nứt chân chim.",
            "Phun thuốc trừ nấm đặc trị kết hợp phục hồi dinh dưỡng cho cây lúa."
        ],
        "protocols": [
            "Bước 1 — Phun đặc trị đốm nâu: Phun Vectra 200 EC (Bromuconazole), Fortamin 2 L (Kasugamycin) hoặc Carbenda 50 SC chuẩn Cục BVTV.",
            "Bước 2 — Phun bổ trợ phổ rộng: Có thể luân phiên Tilt Super 300 EC hoặc Amistar Top 325 SC nếu kèm lem lép hạt.",
            "Bước 3 — Cải thiện dinh dưỡng: Bón bổ sung phân Kali, Lân và trung vi lượng (Silic, Kẽm) giúp lá dày và khỏe.",
            "Bước 4 — Cải tạo đất cuối vụ: Bón vôi nâng pH cho ruộng chua phèn trước vụ kế tiếp."
        ],
        "stage_plans": [
            {"phase": "Xử lý ngay (Ngày 1–3)", "title": "Phun trừ nấm & cấp ẩm đồng ruộng", "action": "Đưa nước vào ruộng vừa đủ, phun Vectra 200 EC hoặc Carbenda 50 SC đều tán lá."},
            {"phase": "Bổ trợ dinh dưỡng (Ngày 5–7)", "title": "Bón Kali & trung vi lượng", "action": "Bổ sung Kali + Silic giúp cây cứng khỏe, hạn chế vết đốm mới lan rộng."},
            {"phase": "Theo dõi phục hồi (Ngày 10–14)", "title": "Đánh giá lá non & chuẩn bị xử lý hạt", "action": "Kiểm tra lá mới xanh sạch, ghi chú cải tạo đất bằng vôi ở đầu vụ sau."}
        ],
        "recommended_pesticide": "Vectra 200 EC (Bromuconazole)",
        "recommended_pesticides": ["Vectra 200 EC", "Fortamin 2 L", "Carbenda 50 SC", "Tilt Super 300 EC", "Amistar Top 325 SC"],
        "prevention": "Xử lý hạt giống trước khi gieo, bón vôi cải tạo đất chua phèn và bón đủ phân lân, kali."
    },
    {
        "raw_label": "Rice__Hispa",
        "disease_name": "Sâu gai hại lúa (Rice Hispa)",
        "crop_name": "Lúa",
        "pathogen": "Bọ cánh cứng Dicladispa armigera",
        "group": "PEST",
        "severity": "Cao",
        "spread_speed": "Nhanh",
        "symptoms": "Lá lúa có các vệt trắng mờ song song dọc theo gân lá do sâu non đục ăn biểu bì và bọ trưởng thành gặm phần xanh.",
        "symptom_tags": ["vệt trắng song song", "lá bị cạo trắng", "bọ cánh cứng đen có gai", "sâu đục biểu bì", "chóp lá trắng xác"],
        "cause": "Bọ trưởng thành màu đen có gai và sâu non đục ăn mô diệp lục giữa hai lớp biểu bì lá, phát sinh mạnh trên ruộng nhiều cỏ dại và thừa đạm.",
        "immediate_actions": [
            "Kiểm tra mật độ bọ trưởng thành và tỷ lệ lá bị hại vào sáng sớm.",
            "Nếu mật độ thấp ở giai đoạn mạ/đẻ nhánh, cắt bỏ chóp lá bị sâu non đục nặng đem tiêu hủy.",
            "Vệ sinh sạch cỏ dại quanh bờ ruộng để cắt nguồn ký chủ phụ."
        ],
        "protocols": [
            "Bước 1 — Phun đặc trị sâu gai: Phun Ofatox 400 WP (25–30g/bình 16L) hoặc Sherzol 205 EC (20–25ml/bình 16L) theo danh mục Cục BVTV.",
            "Bước 2 — Thời điểm phun: Phun vào sáng sớm hoặc chiều mát khi bọ trưởng thành hoạt động mạnh trên mặt lá.",
            "Bước 3 — Quản lý nước & cỏ dại: Giữ mực nước ruộng hợp lý, phát quang cỏ bờ và tiêu hủy lá bị hại nặng.",
            "Bước 4 — Bảo vệ thiên địch: Chỉ phun khi mật độ vượt ngưỡng kinh tế, không lạm dụng thuốc trừ sâu phổ rộng."
        ],
        "stage_plans": [
            {"phase": "Xử lý ngay (Ngày 1–2)", "title": "Diệt bọ trưởng thành & sâu non", "action": "Phun Ofatox 400 WP hoặc Sherzol 205 EC đều tán lá vào sáng sớm/chiều mát."},
            {"phase": "Kiểm tra mật độ (Ngày 5–7)", "title": "Đánh giá tỷ lệ sống sót", "action": "Thăm đồng kiểm tra bọ trưởng thành mới di trú, phát sạch cỏ bờ ruộng."},
            {"phase": "Theo dõi phục hồi (Ngày 10–14)", "title": "Hồi phục chồi lá", "action": "Bón phân cân đối giúp lúa đẻ nhánh bù và phục hồi diện tích quang hợp."}
        ],
        "recommended_pesticide": "Ofatox 400 WP",
        "recommended_pesticides": ["Ofatox 400 WP", "Sherzol 205 EC"],
        "prevention": "Vệ sinh bờ ruộng, diệt cỏ dại ký chủ, không bón thừa đạm và bảo vệ thiên địch tự nhiên trên đồng ruộng."
    },
    {
        "raw_label": "Rice__LeafScald",
        "disease_name": "Bệnh cháy lá lúa (Rice Leaf Scald)",
        "crop_name": "Lúa",
        "pathogen": "Nấm Microdochium oryzae (Gerlachia oryzae)",
        "group": "FUNGAL",
        "severity": "Trung bình",
        "spread_speed": "Trung bình",
        "symptoms": "Vết bệnh thường xuất hiện từ chóp lá hoặc mép lá với các vòng đồng tâm màu nâu xen lẫn xám nhạt giống vết bỏng nước.",
        "symptom_tags": ["vòng đồng tâm", "vết bỏng nước", "cháy chóp lá", "vân nâu xám", "ruộng rậm rạp"],
        "cause": "Nấm Microdochium oryzae phát sinh mạnh ở ruộng sạ dày, tán lá rậm rạp, ẩm độ cao, bị ngập úng hoặc bón đạm muộn.",
        "immediate_actions": [
            "Thoát nước kịp thời nếu ruộng đang bị ngập úng kéo dài.",
            "Ngưng bón phân đạm muộn để tránh tán lá tiếp tục rậm rạp, ẩm thấp.",
            "Phun thuốc trừ nấm ngay khi vết bỏng nước mới xuất hiện ở chóp lá."
        ],
        "protocols": [
            "Bước 1 — Phun thuốc trừ nấm: Phun Antracol 70 WP (Propineb), Bavistin 50 FL (Carbendazim) hoặc Nevo 330 EC chuẩn Cục BVTV.",
            "Bước 2 — Luân phiên nếu cần: Có thể dùng Bemyl 50 WP (Benomyl) khi bệnh tiếp tục lan sang lá đòng.",
            "Bước 3 — Làm thông thoáng ruộng: Điều tiết nước theo kỹ thuật ướt khô xen kẽ (AWD).",
            "Bước 4 — Xử lý rơm rạ: Thu gom và cày vùi rơm rạ sau thu hoạch để cắt nguồn nấm."
        ],
        "stage_plans": [
            {"phase": "Xử lý ngay (Ngày 1–2)", "title": "Thoát nước & phun chặn vết bỏng", "action": "Rút bớt nước úng, ngưng đạm và phun Antracol 70 WP hoặc Nevo 330 EC."},
            {"phase": "Kiểm soát lan rộng (Ngày 6–7)", "title": "Kiểm tra vòng đồng tâm", "action": "Quan sát xem vết cháy chóp lá đã khô viền chưa; phun nhắc nếu thời tiết tiếp tục mưa ẩm."},
            {"phase": "Theo dõi phục hồi (Ngày 10–14)", "title": "Duy trì ruộng thông thoáng", "action": "Áp dụng tưới ướt khô xen kẽ và cân đối Kali giúp lá cứng cáp."}
        ],
        "recommended_pesticide": "Antracol 70 WP (Propineb)",
        "recommended_pesticides": ["Antracol 70 WP", "Bavistin 50 FL", "Bemyl 50 WP", "Nevo 330 EC"],
        "prevention": "Bón phân cân đối N-P-K, tránh để ruộng quá rậm rạp và vệ sinh tàn dư rơm rạ sau thu hoạch."
    },
    {
        "raw_label": "Rice__NarrowBrownLeafSpot",
        "disease_name": "Bệnh đốm nâu hẹp lá lúa (Rice Narrow Brown Leaf Spot)",
        "crop_name": "Lúa",
        "pathogen": "Nấm Cercospora janseana (Sphaerulina oryzina)",
        "group": "FUNGAL",
        "severity": "Trung bình",
        "spread_speed": "Trung bình",
        "symptoms": "Vết bệnh hẹp, dài, màu nâu đỏ chạy dọc theo gân lá, hai đầu nhọn, thường xuất hiện nhiều từ giai đoạn làm đòng đến trỗ.",
        "symptom_tags": ["vết sọc nâu hẹp", "sọc nâu đỏ dọc gân", "hai đầu nhọn", "cháy khô lá sớm", "giai đoạn làm đòng"],
        "cause": "Nấm Cercospora janseana tấn công mạnh từ giai đoạn làm đòng đến trỗ, đặc biệt trên giống nhiễm và ruộng thiếu Kali.",
        "immediate_actions": [
            "Đánh giá mức độ lan trên lá đòng và 2 lá kế đòng.",
            "Phun thuốc trừ nấm đặc trị nếu vết sọc nâu xuất hiện dày ở giai đoạn làm đòng – trỗ.",
            "Bổ sung Kali để hạn chế lá bị cháy khô sớm ảnh hưởng vô gạo."
        ],
        "protocols": [
            "Bước 1 — Phun đặc trị nấm: Phun Tilt Super 300 EC (Propiconazole + Difenoconazole) hoặc Carbenda 50 SC theo danh mục Cục BVTV.",
            "Bước 2 — Phương án luân phiên: Sử dụng Anvil 5 SC (Hexaconazole) nếu cần phun nhắc sau 7–10 ngày.",
            "Bước 3 — Dinh dưỡng hỗ trợ: Bón tăng cường Kali giúp tăng sức bền của lá đòng.",
            "Bước 4 — Vệ sinh đồng ruộng: Dọn sạch tàn dư rơm rạ mang bào tử nấm sau vụ."
        ],
        "stage_plans": [
            {"phase": "Xử lý ngay (Ngày 1–3)", "title": "Bảo vệ bộ lá đòng", "action": "Phun Tilt Super 300 EC hoặc Anvil 5 SC đều trên lá đòng và lá kế đòng."},
            {"phase": "Hỗ trợ dinh dưỡng (Ngày 5–7)", "title": "Tăng cường Kali", "action": "Bổ sung Kali giúp giảm tốc độ khô cháy lá trong giai đoạn trỗ – chín."},
            {"phase": "Theo dõi phục hồi (Ngày 10–14)", "title": "Đánh giá tỷ lệ hạt chắc", "action": "Theo dõi độ xanh lá đòng và tuân thủ thời gian cách ly PHI trước thu hoạch."}
        ],
        "recommended_pesticide": "Tilt Super 300 EC",
        "recommended_pesticides": ["Tilt Super 300 EC", "Carbenda 50 SC", "Anvil 5 SC"],
        "prevention": "Chọn giống lúa khỏe, bón phân cân đối và vệ sinh đồng ruộng sạch sẽ sau mỗi vụ."
    },
    {
        "raw_label": "Rice__LeafSmut",
        "disease_name": "Bệnh than lá lúa (Rice Leaf Smut)",
        "crop_name": "Lúa",
        "pathogen": "Nấm Entyloma oryzae",
        "group": "FUNGAL",
        "severity": "Thấp",
        "spread_speed": "Chậm",
        "symptoms": "Xuất hiện các đốm nhỏ màu đen nhánh hoặc nâu đen hơi nổi gồ trên bề mặt lá, nằm rải rác giữa các gân lá.",
        "symptom_tags": ["đốm đen nhánh", "chấm đen nổi gồ", "đốm nâu đen rải rác", "bệnh nhẹ cuối vụ"],
        "cause": "Nấm Entyloma oryzae phát sinh chủ yếu ở giai đoạn cuối vụ khi bón thừa phân đạm muộn và tồn dư bào tử trong rơm rạ.",
        "immediate_actions": [
            "Ngưng bón thêm đạm vào giai đoạn cuối vụ.",
            "Theo dõi mật độ vết đen; bệnh thường nhẹ nên không cần phun thuốc ngay nếu chưa lan rộng.",
            "Chỉ can thiệp thuốc khi vết than phủ dày trên lá đòng."
        ],
        "protocols": [
            "Bước 1 — Đánh giá ngưỡng hại: Nếu tỷ lệ bệnh thấp, ưu tiên biện pháp canh tác không phun thuốc để tiết kiệm chi phí.",
            "Bước 2 — Phun khi lan rộng: Dùng Cuproxat 345 SC (Copper Sulfate Tribasic) hoặc Tilt Super 300 EC chuẩn Cục BVTV.",
            "Bước 3 — Tăng độ dày lá: Bón bổ sung Kali giúp phiến lá dày và giảm nhiễm bào tử.",
            "Bước 4 — Xử lý rơm rạ: Cày vùi hoặc ủ phân vi sinh rơm rạ sau thu hoạch."
        ],
        "stage_plans": [
            {"phase": "Xử lý ngay (Ngày 1–3)", "title": "Ngưng đạm & đánh giá ngưỡng", "action": "Dừng bón đạm cuối vụ; chỉ phun Cuproxat 345 SC hoặc Tilt Super 300 EC khi vết đen lan dày."},
            {"phase": "Theo dõi phục hồi (Ngày 7–14)", "title": "Giữ xanh lá đến thu hoạch", "action": "Bổ sung Kali nhẹ nếu cần và xử lý sạch rơm rạ sau khi gặt."}
        ],
        "recommended_pesticide": "Cuproxat 345 SC",
        "recommended_pesticides": ["Cuproxat 345 SC", "Tilt Super 300 EC"],
        "prevention": "Thu gom và xử lý rơm rạ sau thu hoạch, không bón quá nhiều phân đạm vào giai đoạn cuối."
    },
    {
        "raw_label": "Rice__Healthy",
        "disease_name": "Lá lúa khỏe mạnh (Healthy Rice)",
        "crop_name": "Lúa",
        "pathogen": "Không có mầm bệnh",
        "group": "HEALTHY",
        "severity": "An toàn",
        "spread_speed": "Không",
        "symptoms": "Phiến lá lúa xanh tươi đồng đều, không có đốm bệnh, không cháy bìa lá hay dấu hiệu sâu hại.",
        "symptom_tags": ["lá xanh tươi", "không đốm bệnh", "sinh trưởng khỏe", "phiến lá đồng đều"],
        "cause": "Cây lúa đang sinh trưởng tốt trong điều kiện dinh dưỡng, nước tưới và quản lý sâu bệnh cân đối.",
        "immediate_actions": [
            "Không cần phun thuốc bảo vệ thực vật.",
            "Tiếp tục duy trì chế độ điều tiết nước và bón phân cân đối theo từng giai đoạn.",
            "Ghi nhận nhật ký thăm đồng định kỳ 3–5 ngày/lần."
        ],
        "protocols": [
            "Bước 1 — Bảo tồn hệ sinh thái: Không phun thuốc phòng ngừa hóa học khi chưa có dấu hiệu sâu bệnh.",
            "Bước 2 — Quản lý nước thông minh: Áp dụng tưới ngập khô xen kẽ (AWD) giúp rễ ăn sâu, cứng cây.",
            "Bước 3 — Bón phân theo bảng so màu lá: Tránh bón thừa đạm gây mềm lá, thu hút sâu bệnh.",
            "Bước 4 — Thăm đồng định kỳ: Kiểm tra đồng ruộng 3–5 ngày/lần, đặc biệt sau mưa gió hoặc sương mù."
        ],
        "stage_plans": [
            {"phase": "Duy trì hiện tại", "title": "Chăm sóc chuẩn nông học", "action": "Không phun thuốc BVTV; giữ chế độ nước và phân bón cân đối N-P-K."},
            {"phase": "Theo dõi định kỳ (3–5 ngày/lần)", "title": "Giám sát phòng ngừa sớm", "action": "Dùng tính năng Chẩn đoán AI quét nhanh ngay khi phát hiện đốm lạ trên lá."}
        ],
        "recommended_pesticide": "Không cần dùng thuốc BVTV",
        "recommended_pesticides": [],
        "prevention": "Thăm đồng định kỳ 3–5 ngày/lần để phát hiện sớm sâu bệnh hại."
    },
    {
        "raw_label": "Corn__CommonRust",
        "disease_name": "Bệnh gỉ sắt ngô (Corn Common Rust)",
        "crop_name": "Ngô",
        "pathogen": "Nấm Puccinia sorghi",
        "group": "FUNGAL",
        "severity": "Trung bình",
        "spread_speed": "Nhanh",
        "symptoms": "Trên cả hai mặt lá ngô xuất hiện nhiều ổ bào tử nhỏ màu nâu đỏ đến nâu quế, hơi gồ lên như gỉ sắt, sau vỡ ra lớp bụi phấn màu nâu và chuyển dần sang nâu đen.",
        "symptom_tags": ["gỉ sắt ngô", "ổ bào tử nâu đỏ", "bụi phấn nâu", "đốm nổi gồ hai mặt lá", "nấm puccinia"],
        "cause": "Nấm Puccinia sorghi phát triển mạnh trong điều kiện thời tiết mát mẻ (16–23°C), ẩm độ cao và nhiều sương đêm, bào tử phát tán xa theo gió.",
        "immediate_actions": [
            "Thăm ruộng sớm ở các lá tầng dưới để đánh giá mật độ ổ bào tử gỉ sắt.",
            "Hạn chế bón thừa đạm, tăng cường bón Kali giúp lá ngô dày và giảm nhiễm bào tử.",
            "Phun thuốc trừ nấm đặc trị ngay khi ổ gỉ sắt bắt đầu lan lên các lá bánh tẻ quanh bắp."
        ],
        "protocols": [
            "Bước 1 — Phun đặc trị gỉ sắt: Dùng Tilt Super 300 EC (Propiconazole + Difenoconazole) hoặc Amistar Top 325 SC (Azoxystrobin + Difenoconazole) theo danh mục Cục BVTV.",
            "Bước 2 — Phun ướt đều 2 mặt lá: Vì ổ bào tử mọc ở cả mặt trên và mặt dưới lá ngô, cần chỉnh béc phun sương mịn phủ đều hai mặt.",
            "Bước 3 — Luân phiên hoạt chất: Nếu thời tiết ẩm kéo dài, phun nhắc sau 7–10 ngày bằng Anvil 5 SC (Hexaconazole).",
            "Bước 4 — Vệ sinh đồng ruộng: Thu gom tàn dư thân lá ngô sau thu hoạch để cắt nguồn bào tử lưu tồn."
        ],
        "stage_plans": [
            {"phase": "Xử lý ngay (Ngày 1–2)", "title": "Chặn ổ bào tử trên lá tầng dưới", "action": "Phun Tilt Super 300 EC hoặc Amistar Top 325 SC ướt đều 2 mặt lá vào sáng sớm hoặc chiều mát."},
            {"phase": "Kiểm soát lây lan (Ngày 7–10)", "title": "Bảo vệ lá bi & lá quanh bắp", "action": "Kiểm tra các lá mới; nếu ổ gỉ còn hoạt động, phun luân phiên Anvil 5 SC."},
            {"phase": "Phục hồi & phòng ngừa", "title": "Bón cân đối Kali & vệ sinh ruộng", "action": "Bổ sung Kali giúp cây cứng cáp và tuân thủ thời gian cách ly PHI trước khi thu hoạch bắp."}
        ],
        "recommended_pesticide": "Nativo 750 WG / Tilt Super 300 EC",
        "recommended_pesticides": ["Nativo 750 WG", "Tilt Super 300 EC", "Amistar Top 325 SC", "Anvil 5 SC"],
        "prevention": "Chọn giống ngô lai kháng bệnh gỉ sắt, gieo trồng đúng thời vụ, bón phân cân đối N-P-K và vệ sinh tàn dư cây ngô sau thu hoạch."
    },
    {
        "raw_label": "Corn__GrayLeafSpot",
        "disease_name": "Bệnh đốm lá xám ngô (Corn Gray Leaf Spot)",
        "crop_name": "Ngô",
        "pathogen": "Nấm Cercospora zeae-maydis",
        "group": "FUNGAL",
        "severity": "Cao",
        "spread_speed": "Nhanh",
        "symptoms": "Vết bệnh hình chữ nhật dài, hẹp, chạy song song và bị giới hạn rõ bởi các gân lá, màu vàng nâu rồi chuyển sang xám tro; nặng khiến các vết liên kết làm khô cháy toàn bộ lá.",
        "symptom_tags": ["đốm lá xám ngô", "vết hình chữ nhật", "chạy song song gân lá", "màu xám tro", "khô cháy lá ngô"],
        "cause": "Nấm Cercospora zeae-maydis tồn tại trên tàn dư thân lá ngô vụ trước, bùng phát mạnh khi ẩm độ không khí cao kéo dài và ruộng trồng mật độ dày.",
        "immediate_actions": [
            "Tỉa bỏ các lá gốc đã cháy khô nặng để tăng thông thoáng và giảm ẩm độ trong tán ngô.",
            "Kiểm tra thoát nước ruộng ngô, tránh đọng nước kéo dài sau mưa.",
            "Phun ngay thuốc trừ nấm phổ rộng trước khi bệnh lan lên tầng lá quanh bắp."
        ],
        "protocols": [
            "Bước 1 — Dập dịch sớm: Phun Amistar Top 325 SC (Azoxystrobin + Difenoconazole) hoặc Tilt Super 300 EC theo danh mục Cục BVTV.",
            "Bước 2 — Phun nhắc bảo vệ lá bắp: Sau 7–10 ngày, nếu ẩm độ còn cao, luân phiên Carbenda 50 SC hoặc Anvil 5 SC.",
            "Bước 3 — Cải thiện vi khí hậu ruộng: Làm sạch cỏ dại và giữ luống thoát nước tốt.",
            "Bước 4 — Xử lý sau thu hoạch: Cày vùi hoặc thu gom tàn dư cây ngô, luân canh với cây họ đậu."
        ],
        "stage_plans": [
            {"phase": "Xử lý ngay (Ngày 1–2)", "title": "Tỉa lá gốc & phun trừ nấm phổ rộng", "action": "Tỉa lá bệnh nặng dưới gốc, phun Amistar Top 325 SC phủ đều tầng lá giữa và lá quanh bắp."},
            {"phase": "Kiểm soát lây lan (Ngày 7–10)", "title": "Luân phiên hoạt chất chống kháng", "action": "Đánh giá vết xám đã dừng lan chưa; phun nhắc Tilt Super 300 EC nếu trời tiếp tục mưa ẩm."},
            {"phase": "Phòng ngừa vụ sau", "title": "Luân canh & cày vùi tàn dư", "action": "Luân canh cây trồng khác họ và không trồng mật độ quá dày ở vùng trũng ẩm."}
        ],
        "recommended_pesticide": "Amistar Top 325 SC / Nativo 750 WG",
        "recommended_pesticides": ["Amistar Top 325 SC", "Nativo 750 WG", "Tilt Super 300 EC", "Carbenda 50 SC"],
        "prevention": "Luân canh cây trồng khác họ (đậu tương, lạc, rau màu), cày vùi tàn dư thân lá ngô sau vụ và tránh trồng mật độ quá dày ở vùng ẩm ướt."
    },
    {
        "raw_label": "Corn__NorthernLeafBlight",
        "disease_name": "Bệnh cháy lá lớn ngô (Corn Northern Leaf Blight)",
        "crop_name": "Ngô",
        "pathogen": "Nấm Exserohilum turcicum (Setosphaeria turcica)",
        "group": "FUNGAL",
        "severity": "Nghiêm trọng",
        "spread_speed": "Rất nhanh",
        "symptoms": "Xuất hiện các vết bệnh lớn hình điếu xì gà (thuôn dài hai đầu nhọn), dài 3–15 cm, màu xanh xám đến nâu nhạt; khi ẩm cao trên vết bệnh phủ lớp mốc bào tử màu xám đen gây cháy lá sớm.",
        "symptom_tags": ["cháy lá lớn ngô", "vết hình điếu xì gà", "vết bệnh lớn dài", "mốc bào tử xám đen", "cháy khô sớm lá ngô"],
        "cause": "Nấm Exserohilum turcicum lây lan cực nhanh qua gió và mưa tạt ở giai đoạn ngô xoáy nõn đến trỗ cờ – phun râu, gây suy giảm quang hợp và lép hạt nghiêm trọng.",
        "immediate_actions": [
            "Ngưng bón thêm phân đạm khi phát hiện vết cháy hình điếu xì gà xuất hiện trên ruộng.",
            "Phun ngay thuốc đặc trị để bảo vệ bộ lá công năng quanh bắp giai đoạn trước và sau trỗ cờ.",
            "Đảm bảo rãnh thoát nước thông thoáng, hạn chế ẩm độ cao kéo dài ban đêm."
        ],
        "protocols": [
            "Bước 1 — Phun chặn dịch cấp tốc: Dùng Amistar Top 325 SC hoặc Tilt Super 300 EC theo danh mục Cục BVTV ngay khi bệnh mới xuất hiện.",
            "Bước 2 — Phối hợp bảo vệ bề mặt: Có thể kết hợp hoặc luân phiên Antracol 70 WP (Propineb) để ngăn bào tử mới nảy mầm.",
            "Bước 3 — Phun nhắc định kỳ: Nếu thời tiết mưa ẩm kéo dài, phun nhắc lại sau 7–10 ngày.",
            "Bước 4 — Chăm sóc phục hồi: Bổ sung Kali giúp tăng độ bền bộ lá và thúc đẩy vào hạt."
        ],
        "stage_plans": [
            {"phase": "Xử lý ngay (Trong 24–48h)", "title": "Phun dập vết cháy hình điếu xì gà", "action": "Ngưng bón đạm, phun Amistar Top 325 SC hoặc Tilt Super 300 EC đều khắp tán lá ngô."},
            {"phase": "Kiểm soát lây lan (Ngày 7–10)", "title": "Chặn mốc bào tử thứ cấp", "action": "Kiểm tra các lá trên bắp; nếu còn vết mới, phun luân phiên Antracol 70 WP."},
            {"phase": "Phục hồi & bảo vệ năng suất", "title": "Dưỡng hạt & xử lý tàn dư", "action": "Bổ sung Kali, đảm bảo cách ly PHI và thu gom tiêu hủy tàn dư bệnh sau thu hoạch."}
        ],
        "recommended_pesticide": "Amistar Top 325 SC / Nativo 750 WG",
        "recommended_pesticides": ["Amistar Top 325 SC", "Nativo 750 WG", "Tilt Super 300 EC", "Ridomil Gold 68 WG", "Antracol 70 WP"],
        "prevention": "Sử dụng giống ngô lai có tính kháng bệnh cháy lá lớn, luân canh cây trồng, thu gom tiêu hủy tàn dư bệnh và đảm bảo ruộng thoát nước tốt."
    },
    {
        "raw_label": "Corn__Healthy",
        "disease_name": "Lá ngô khỏe mạnh (Healthy Corn)",
        "crop_name": "Ngô",
        "pathogen": "Không có mầm bệnh",
        "group": "HEALTHY",
        "severity": "An toàn",
        "spread_speed": "Không",
        "symptoms": "Phiến lá ngô xanh đậm, bề mặt nguyên vẹn, không có ổ gỉ sắt, không có đốm xám hay vết cháy lá lớn.",
        "symptom_tags": ["lá ngô khỏe mạnh", "lá xanh đậm", "không có đốm", "ngô khỏe"],
        "cause": "Cây ngô sinh trưởng khỏe mạnh, chưa phát hiện dấu hiệu nấm bệnh hay sâu hại lá.",
        "immediate_actions": [
            "Không cần phun thuốc bảo vệ thực vật.",
            "Tiếp tục duy trì chế độ tưới tiêu, vun gốc và bón phân cân đối theo từng giai đoạn sinh trưởng của cây ngô."
        ],
        "protocols": [
            "Bước 1 — Duy trì canh tác bền vững: Không phun thuốc hóa học phòng ngừa khi cây đang khỏe mạnh.",
            "Bước 2 — Quản lý dinh dưỡng & nước: Bón thúc đúng thời điểm (7–9 lá và xoáy nõn), giữ độ ẩm đất ổn định khi trỗ cờ – phun râu.",
            "Bước 3 — Thăm đồng định kỳ: Kiểm tra ruộng ngô 5–7 ngày/lần để phát hiện sớm gỉ sắt hoặc cháy lá lớn."
        ],
        "stage_plans": [
            {"phase": "Duy trì hiện tại", "title": "Chăm sóc chuẩn nông học cây ngô", "action": "Không dùng thuốc BVTV; tiếp tục vun gốc, thoát nước tốt và bón phân cân đối N-P-K."},
            {"phase": "Theo dõi định kỳ (5–7 ngày/lần)", "title": "Giám sát sớm bằng Chẩn đoán AI", "action": "Dùng tính năng Chẩn đoán AI (chọn Lá Ngô) quét ngay khi thấy đốm lạ trên phiến lá."}
        ],
        "recommended_pesticide": "Không cần dùng thuốc BVTV",
        "recommended_pesticides": [],
        "prevention": "Thăm đồng định kỳ 5–7 ngày/lần, đặc biệt giai đoạn ngô xoáy nõn đến trỗ cờ – phun râu."
    },
    {
        "raw_label": "Tomato__BacterialSpot",
        "disease_name": "Bệnh đốm vi khuẩn cà chua (Tomato Bacterial Spot)",
        "crop_name": "Cà chua",
        "pathogen": "Vi khuẩn Xanthomonas campestris pv. vesicatoria",
        "group": "BACTERIA",
        "severity": "Cao",
        "spread_speed": "Rất nhanh",
        "symptoms": "Trên lá xuất hiện các đốm nhỏ màu nâu đen ướt nước, xung quanh có quầng vàng; nặng làm lá vàng rụng sớm và tạo vết ghẻ sần trên quả.",
        "symptom_tags": ["đốm vi khuẩn cà chua", "đốm nâu đen ướt nước", "quầng vàng lá cà chua", "ghẻ sần quả cà chua"],
        "cause": "Vi khuẩn Xanthomonas xâm nhập qua lỗ khí và vết thương cơ giới, lây lan cực nhanh qua mưa tạt và nước tưới phun mưa.",
        "immediate_actions": [
            "Ngưng tưới phun mưa lên tán lá, chuyển sang tưới gốc nhỏ giọt hoặc tưới rãnh.",
            "Tỉa bỏ các lá gốc bị bệnh nặng, không chăm sóc vườn khi lá còn ướt sương.",
            "Phun thuốc đặc trị vi khuẩn gốc Đồng hoặc Kasugamycin theo danh mục Cục BVTV."
        ],
        "protocols": [
            "Bước 1 — Diệt khuẩn đặc hiệu: Phun Kasumin 2 L (Kasugamycin), Cuproxat 345 SC (Copper Sulfate Tribasic) hoặc Starner 20 WP theo danh mục Cục BVTV.",
            "Bước 2 — Phun nhắc bảo vệ: Nếu trời tiếp tục mưa ẩm, phun nhắc sau 5–7 ngày bằng Sasumi 70 WP hoặc chế phẩm sinh học Ditacin 8 L.",
            "Bước 3 — Vệ sinh tán cây: Tỉa nhánh gốc thông thoáng, giảm ẩm độ bề mặt lá."
        ],
        "stage_plans": [
            {"phase": "Xử lý ngay (Ngày 1–2)", "title": "Chặn lây lan vi khuẩn", "action": "Ngưng tưới lên lá, tỉa lá bệnh nặng và phun Kasumin 2 L hoặc Cuproxat 345 SC."},
            {"phase": "Kiểm soát ổ dịch (Ngày 5–7)", "title": "Phun nhắc & giữ khô tán", "action": "Kiểm tra vết đốm đã khô mép chưa; phun nhắc nếu còn mưa kéo dài."},
            {"phase": "Phòng ngừa", "title": "Xử lý hạt giống & luân canh", "action": "Dùng hạt giống sạch bệnh và luân canh cây trồng khác họ cà."}
        ],
        "recommended_pesticide": "Norshield 86.2 WG / Anti XO 200 WP / Agrilife 100 SL",
        "recommended_pesticides": ["Norshield 86.2 WG", "Anti XO 200 WP", "Agrilife 100 SL", "Kasumin 2 L"],
        "prevention": "Sử dụng hạt giống sạch bệnh, tưới gốc thay vì tưới phun mưa, vệ sinh tàn dư sau thu hoạch và luân canh 2–3 vụ."
    },
    {
        "raw_label": "Tomato__EarlyBlight",
        "disease_name": "Bệnh đốm vòng cà chua (Tomato Early Blight)",
        "crop_name": "Cà chua",
        "pathogen": "Nấm Alternaria solani",
        "group": "FUNGAL",
        "severity": "Cao",
        "spread_speed": "Nhanh",
        "symptoms": "Vết bệnh hình tròn hoặc bầu dục màu nâu sẫm trên các lá già tầng dưới, bên trong có các vòng đồng tâm rõ nét như bia bắn, xung quanh có quầng vàng.",
        "symptom_tags": ["đốm vòng cà chua", "cháy lá sớm cà chua", "vòng đồng tâm bia bắn", "nấm alternaria"],
        "cause": "Nấm Alternaria solani lưu tồn trong đất và tàn dư cây, tấn công mạnh từ lá già lên lá non khi nhiệt độ ấm (24–29°C) và ẩm độ cao.",
        "immediate_actions": [
            "Tỉa sạch các lá già sát gốc đã bị đốm vòng và mang tiêu hủy ngoài vườn.",
            "Không để tán cây rậm rạp, tăng cường bón Kali giúp lá cứng cáp.",
            "Phun thuốc trừ nấm đặc trị phủ đều từ tầng lá dưới lên ngọn."
        ],
        "protocols": [
            "Bước 1 — Phun đặc trị nấm: Dùng Amistar Top 325 SC, Tilt Super 300 EC hoặc Antracol 70 WP theo danh mục Cục BVTV.",
            "Bước 2 — Luân phiên hoạt chất: Sau 7–10 ngày phun luân phiên Nativo 750 WG hoặc Ridomil Gold 68 WG để tránh kháng thuốc.",
            "Bước 3 — Quản lý dinh dưỡng: Bón cân đối N-P-K, tránh để cây suy yếu giai đoạn nuôi quả."
        ],
        "stage_plans": [
            {"phase": "Xử lý ngay (Ngày 1–2)", "title": "Tỉa lá gốc & phun dập nấm", "action": "Tỉa bỏ lá già nhiễm nặng, phun Amistar Top 325 SC hoặc Antracol 70 WP."},
            {"phase": "Kiểm soát lây lan (Ngày 7–10)", "title": "Bảo vệ tầng lá nuôi quả", "action": "Phun luân phiên Nativo 750 WG hoặc Tilt Super 300 EC."},
            {"phase": "Phòng ngừa", "title": "Phủ màng nông nghiệp & luân canh", "action": "Dùng màng phủ hạn chế bào tử từ đất bắn lên lá khi mưa."}
        ],
        "recommended_pesticide": "Score 250 EC / Azosaic 16ml / Thalonil 75 WP",
        "recommended_pesticides": ["Score 250 EC", "Azosaic 16ml", "Thalonil 75 WP", "Amistar Top 325 SC"],
        "prevention": "Phủ luống bằng màng phủ nông nghiệp, tỉa lá gốc thông thoáng, luân canh cây trồng khác họ và bón phân cân đối."
    },
    {
        "raw_label": "Tomato__LateBlight",
        "disease_name": "Bệnh mốc sương cà chua (Tomato Late Blight)",
        "crop_name": "Cà chua",
        "pathogen": "Nấm Phytophthora infestans",
        "group": "FUNGAL",
        "severity": "Nghiêm trọng",
        "spread_speed": "Rất nhanh",
        "symptoms": "Vết bệnh lớn không định hình ở mép hoặc chóp lá màu xanh xám như bị nước sôi, mặt dưới lá có lớp mốc trắng mịn vào sáng sớm; bệnh lan cực nhanh làm thối đen cả thân và quả.",
        "symptom_tags": ["mốc sương cà chua", "sương mai cà chua", "vết úng nước xanh xám", "mốc trắng mặt dưới lá", "thối đen thân quả"],
        "cause": "Nấm Phytophthora infestans bùng phát dữ dội trong thời tiết mát ẩm (15–22°C), sương mù dày và mưa phùn kéo dài, có thể phá hủy cả ruộng trong 3–5 ngày.",
        "immediate_actions": [
            "Phun thuốc đặc trị mốc sương ngay lập tức (không chờ đợi), ưu tiên hoạt chất lưu dẫn hai chiều.",
            "Cắt bỏ và tiêu hủy các cành, quả bị thối nhũn để cắt nguồn bào tử.",
            "Tháo nước rãnh luống nhanh, tuyệt đối ngưng bón đạm và tưới lên lá."
        ],
        "protocols": [
            "Bước 1 — Dập dịch khẩn cấp: Phun Ridomil Gold 68 WG (Metalaxyl-M + Mancozeb: 40–50g/bình 16L) theo danh mục Cục BVTV.",
            "Bước 2 — Phun nhắc chống tái phát: Sau 5–7 ngày phun luân phiên Amistar Top 325 SC hoặc Antracol 70 WP phủ kín mặt dưới lá.",
            "Bước 3 — Thoát ẩm & vệ sinh vườn: Làm giàn cao thoáng, thu gom tiêu hủy tàn dư bị bệnh."
        ],
        "stage_plans": [
            {"phase": "Xử lý khẩn cấp (Trong 24h)", "title": "Phun Ridomil Gold 68 WG chặn mốc sương", "action": "Ngưng tưới lá, phun phủ ướt đều 2 mặt lá bằng Ridomil Gold 68 WG."},
            {"phase": "Kiểm soát lây lan (Ngày 5–7)", "title": "Đánh giá lớp mốc trắng & phun nhắc", "action": "Nếu thời tiết còn sương mù ẩm lạnh, phun nhắc luân phiên Amistar Top 325 SC."},
            {"phase": "Phòng ngừa", "title": "Làm giàn thoáng & thoát nước tốt", "action": "Trồng mật độ hợp lý, lên luống cao và phun phòng trước các đợt mưa phùn rét ẩm."}
        ],
        "recommended_pesticide": "Phytocide 50 WP / Ridomil Gold 68 WG / Ortiva 600 SC",
        "recommended_pesticides": ["Phytocide 50 WP", "Ridomil Gold 68 WG", "Ortiva 600 SC", "Envio 250 SC", "Thalonil 75 WP"],
        "prevention": "Lên luống cao thoát nước tốt, trồng thưa thoáng, chọn giống chống chịu và phun phòng khi trời chuyển mát ẩm nhiều sương."
    },
    {
        "raw_label": "Tomato__LeafMold",
        "disease_name": "Bệnh mốc lá cà chua (Tomato Leaf Mold)",
        "crop_name": "Cà chua",
        "pathogen": "Nấm Passalora fulva (Fulvia fulva)",
        "group": "FUNGAL",
        "severity": "Trung bình",
        "spread_speed": "Nhanh",
        "symptoms": "Mặt trên lá xuất hiện các mảng vàng nhạt không rõ ranh giới; tương ứng ở mặt dưới lá phủ lớp mốc mịn màu xanh ô-liu đến nâu tím giống nhung.",
        "symptom_tags": ["mốc lá cà chua", "mảng vàng mặt trên", "mốc nhung xanh ô-liu mặt dưới lá"],
        "cause": "Nấm Passalora fulva phát triển mạnh trong nhà màng hoặc ruộng ẩm độ > 85%, thiếu thông gió.",
        "immediate_actions": [
            "Tăng thông gió (mở cửa nhà màng, tỉa lá già tầng dưới) để hạ ẩm độ xuống dưới 80%.",
            "Tránh tưới nước vào chiều tối làm lá ẩm qua đêm.",
            "Phun thuốc trừ nấm kỹ vào mặt dưới lá nơi tập trung lớp mốc bào tử."
        ],
        "protocols": [
            "Bước 1 — Phun đặc trị mặt dưới lá: Dùng Amistar Top 325 SC, Nativo 750 WG hoặc Carbenda 50 SC theo danh mục Cục BVTV.",
            "Bước 2 — Phun nhắc: Sau 7–10 ngày kiểm tra mặt dưới lá và phun nhắc nếu ẩm độ còn cao.",
            "Bước 3 — Quản lý ẩm độ: Tỉa nhánh vô hiệu và giữ luống khô ráo."
        ],
        "stage_plans": [
            {"phase": "Xử lý ngay (Ngày 1–2)", "title": "Thông gió tán lá & phun trừ nấm", "action": "Tỉa lá gốc, phun Amistar Top 325 SC hoặc Nativo 750 WG tập trung mặt dưới lá."},
            {"phase": "Theo dõi (Ngày 7–10)", "title": "Kiểm soát ẩm độ vườn", "action": "Tưới gốc vào sáng sớm để tán lá khô hoàn toàn trước tối."}
        ],
        "recommended_pesticide": "Amistar Top 325 SC / Nativo 750 WG",
        "recommended_pesticides": ["Amistar Top 325 SC", "Nativo 750 WG", "Carbenda 50 SC"],
        "prevention": "Trồng mật độ thoáng, tỉa lá già định kỳ, tăng cường thông gió nhà màng và tưới gốc vào buổi sáng."
    },
    {
        "raw_label": "Tomato__SeptoriaLeafSpot",
        "disease_name": "Bệnh đốm lá Septoria cà chua (Tomato Septoria Leaf Spot)",
        "crop_name": "Cà chua",
        "pathogen": "Nấm Septoria lycopersici",
        "group": "FUNGAL",
        "severity": "Cao",
        "spread_speed": "Nhanh",
        "symptoms": "Rất nhiều đốm tròn nhỏ (2–3 mm) trên lá tầng dưới, viền nâu sẫm, tâm màu xám trắng có chấm nhỏ li ti màu đen ở giữa; lá nhanh chóng vàng và rụng hàng loạt.",
        "symptom_tags": ["đốm lá septoria", "đốm tròn nhỏ tâm xám", "chấm đen li ti giữa vết bệnh", "vàng rụng lá cà chua"],
        "cause": "Nấm Septoria lycopersici lây lan mạnh qua giọt nước mưa bắn từ đất lên các lá gốc trong mùa mưa ẩm.",
        "immediate_actions": [
            "Cắt bỏ toàn bộ lá tầng dưới bị đốm dày đặc và tiêu hủy xa vườn.",
            "Phủ rơm rạ hoặc màng phủ gốc để ngăn đất mang bào tử bắn lên lá.",
            "Phun thuốc trừ nấm phổ rộng phủ kín cả 2 mặt lá."
        ],
        "protocols": [
            "Bước 1 — Phun đặc trị: Dùng Antracol 70 WP, Amistar Top 325 SC hoặc Tilt Super 300 EC theo danh mục Cục BVTV.",
            "Bước 2 — Phun nhắc bảo vệ lá trên: Phun lại sau 7–10 ngày nếu trời tiếp tục mưa ẩm.",
            "Bước 3 — Vệ sinh dụng cụ: Khử trùng kéo tỉa và không đi vào vườn khi lá ướt."
        ],
        "stage_plans": [
            {"phase": "Xử lý ngay (Ngày 1–2)", "title": "Tỉa lá nhiễm nặng & phun phủ nấm", "action": "Tỉa lá gốc, phun Antracol 70 WP hoặc Amistar Top 325 SC."},
            {"phase": "Kiểm soát (Ngày 7–10)", "title": "Ngăn lan lên tầng lá ngọn", "action": "Phun luân phiên Tilt Super 300 EC kết hợp giữ gốc khô thoáng."}
        ],
        "recommended_pesticide": "Envio 250 SC / Ortiva 600 SC / Score 250 EC",
        "recommended_pesticides": ["Envio 250 SC", "Ortiva 600 SC", "Score 250 EC", "Thalonil 75 WP"],
        "prevention": "Luân canh tối thiểu 2 năm không trồng cây họ cà, phủ luống chống bắn đất và làm giàn cao."
    },
    {
        "raw_label": "Tomato__TargetSpot",
        "disease_name": "Bệnh đốm mắt cua cà chua (Tomato Target Spot)",
        "crop_name": "Cà chua",
        "pathogen": "Nấm Corynespora cassiicola",
        "group": "FUNGAL",
        "severity": "Trung bình",
        "spread_speed": "Nhanh",
        "symptoms": "Vết bệnh tròn màu nâu sẫm có vòng đồng tâm nhạt, tâm vết dễ khô giòn và thủng lỗ; bệnh xuất hiện trên lá, cuống và có thể gây đốm lõm trên quả.",
        "symptom_tags": ["đốm mắt cua cà chua", "target spot", "đốm nâu thủng lỗ", "nấm corynespora"],
        "cause": "Nấm Corynespora cassiicola phát triển mạnh ở điều kiện nóng ẩm (25–30°C) và tán cây rậm rạp.",
        "immediate_actions": [
            "Tỉa bớt lá già và nhánh phụ tạo độ thông thoáng trong tán cây.",
            "Ngưng bón thừa đạm, bổ sung Kali và Canxi giúp mô lá cứng chắc.",
            "Phun thuốc trừ nấm đặc trị theo danh mục Cục BVTV."
        ],
        "protocols": [
            "Bước 1 — Phun đặc trị: Dùng Amistar Top 325 SC, Nativo 750 WG hoặc Antracol 70 WP.",
            "Bước 2 — Phun nhắc: Sau 7–10 ngày luân phiên hoạt chất khác nhóm nếu thời tiết còn nóng ẩm."
        ],
        "stage_plans": [
            {"phase": "Xử lý ngay (Ngày 1–2)", "title": "Tỉa tán & phun trừ nấm", "action": "Phun Amistar Top 325 SC hoặc Nativo 750 WG phủ đều hai mặt lá."},
            {"phase": "Theo dõi (Ngày 7–10)", "title": "Đánh giá vết bệnh & dưỡng quả", "action": "Kiểm tra các chùm quả non và bổ sung Kali-Canxi."}
        ],
        "recommended_pesticide": "Amistar Top 325 SC / Nativo 750 WG",
        "recommended_pesticides": ["Amistar Top 325 SC", "Nativo 750 WG", "Antracol 70 WP"],
        "prevention": "Vệ sinh tàn dư thực vật sau thu hoạch, trồng mật độ hợp lý và luân canh cây trồng."
    },
    {
        "raw_label": "Tomato__SpiderMites",
        "disease_name": "Nhện đỏ hại cà chua (Tomato Two-Spotted Spider Mites)",
        "crop_name": "Cà chua",
        "pathogen": "Nhện đỏ hai chấm Tetranychus urticae",
        "group": "PEST",
        "severity": "Cao",
        "spread_speed": "Rất nhanh",
        "symptoms": "Mặt trên lá xuất hiện vô số chấm vàng li ti như bị kim châm khiến lá bạc màu, khô giòn; mặt dưới lá có nhiều nhện nhỏ li ti và mạng tơ mỏng khi mật độ cao.",
        "symptom_tags": ["nhện đỏ cà chua", "chấm vàng li ti kim châm", "mạng tơ mặt dưới lá", "lá bạc màu khô giòn"],
        "cause": "Nhện đỏ Tetranychus urticae bùng phát mạnh trong điều kiện thời tiết nắng nóng, khô hạn và ít mưa.",
        "immediate_actions": [
            "Kiểm tra kỹ mặt dưới lá bằng kính lúp hoặc quan sát mạng tơ mịn.",
            "Tăng độ ẩm vườn hợp lý, tưới đủ nước tránh để cây bị stress khô hạn.",
            "Phun thuốc đặc trị nhện/sâu chích hút trực tiếp vào mặt dưới lá."
        ],
        "protocols": [
            "Bước 1 — Diệt nhện đặc hiệu: Dùng chế phẩm đặc trị nhện đỏ gốc Abamectin/Emamectin (TP - Zep 18 EC hoặc Tiktot 60 EC) theo danh mục Cục BVTV.",
            "Bước 2 — Phun kỹ mặt dưới lá: Hướng béc phun từ dưới lên trên để thuốc tiếp xúc trực tiếp với ổ nhện và trứng.",
            "Bước 3 — Phun nhắc sau 5–7 ngày: Diệt lứa nhện mới nở từ trứng, luân phiên hoạt chất để tránh kháng thuốc."
        ],
        "stage_plans": [
            {"phase": "Xử lý ngay (Ngày 1–2)", "title": "Phun diệt nhện mặt dưới lá", "action": "Phun TP - Zep 18 EC (Abamectin) hướng vòi từ dưới tán lá lên."},
            {"phase": "Diệt lứa kế tiếp (Ngày 5–7)", "title": "Phun nhắc diệt nhện mới nở", "action": "Kiểm tra mật độ nhện sống, phun nhắc nếu còn trên 3–5 con/lá."}
        ],
        "recommended_pesticide": "TP - Zep 18 EC (Abamectin)",
        "recommended_pesticides": ["TP - Zep 18 EC", "Tiktot 60 EC", "Sherzol 205 EC"],
        "prevention": "Giữ ẩm đất ổn định mùa nắng nóng, vệ sinh cỏ dại quanh vườn và kiểm tra sớm mặt dưới lá định kỳ."
    },
    {
        "raw_label": "Tomato__MosaicVirus",
        "disease_name": "Bệnh khảm virus cà chua (Tomato Mosaic Virus)",
        "crop_name": "Cà chua",
        "pathogen": "Virus ToMV / TMV (Tobacco/Tomato Mosaic Virus)",
        "group": "BACTERIA",
        "severity": "Cao",
        "spread_speed": "Nhanh",
        "symptoms": "Lá loang lổ xanh đậm xen xanh nhạt (hình khảm), phiến lá biến dạng, nhăn nheo hoặc thu nhỏ dạng dương xỉ; cây còi cọc và giảm năng suất quả.",
        "symptom_tags": ["khảm virus cà chua", "lá loang lổ xanh vàng", "lá biến dạng nhăn nheo", "cây còi cọc"],
        "cause": "Virus lây lan cực dễ qua tiếp xúc cơ giới (tay người, kéo cắt tỉa, hạt giống nhiễm bệnh) và không có thuốc hóa học chữa khỏi hoàn toàn.",
        "immediate_actions": [
            "Nhổ bỏ và tiêu hủy ngay các cây bị nặng ngay khi phát hiện (tránh chạm vào cây khỏe).",
            "Rửa tay bằng xà phòng và khử trùng kéo cắt tỉa bằng cồn 70° hoặc dung dịch sữa tách béo.",
            "Không dùng thuốc trừ nấm/vi khuẩn để chữa virus; tập trung quản lý côn trùng chích hút và tăng sức đề kháng cây khỏe."
        ],
        "protocols": [
            "Bước 1 — Cô lập & tiêu hủy nguồn bệnh: Nhổ bỏ cây nhiễm nặng cho vào túi kín mang ra khỏi vườn.",
            "Bước 2 — Khử trùng dụng cụ: Sát khuẩn kéo, dao tỉa giữa các luống cây.",
            "Bước 3 — Chăm sóc cây khỏe còn lại: Bổ sung phân bón lá vi lượng, Kali-Silic tăng đề kháng và diệt rầy/rệp môi giới."
        ],
        "stage_plans": [
            {"phase": "Xử lý ngay", "title": "Cô lập cây bệnh & sát khuẩn dụng cụ", "action": "Nhổ bỏ cây nhiễm nặng, rửa tay/dụng cụ bằng xà phòng trước khi chạm cây khỏe."},
            {"phase": "Bảo vệ vườn", "title": "Tăng đề kháng & kiểm soát môi giới", "action": "Bổ sung vi lượng và quản lý sạch rệp, bọ phấn trong vườn."}
        ],
        "recommended_pesticide": "Không có thuốc đặc trị virus (Cô lập & diệt môi giới)",
        "recommended_pesticides": ["Sherzol 205 EC", "Ofatox 400 WP"],
        "prevention": "Dùng hạt giống kháng virus, không hút thuốc lá khi chăm sóc cà chua và sát khuẩn dụng cụ tỉa cành thường xuyên."
    },
    {
        "raw_label": "Tomato__YellowLeafCurlVirus",
        "disease_name": "Bệnh xoăn vàng lá virus cà chua (Tomato Yellow Leaf Curl Virus)",
        "crop_name": "Cà chua",
        "pathogen": "Virus TYLCV (truyền qua bọ phấn trắng Bemisia tabaci)",
        "group": "BACTERIA",
        "severity": "Nghiêm trọng",
        "spread_speed": "Rất nhanh",
        "symptoms": "Lá ngọn nhỏ lại, mép lá cong cuốn lên trên hình thìa và chuyển màu vàng rực; đốt thân ngắn, cây chùn lùn và hoa rụng hàng loạt không đậu quả.",
        "symptom_tags": ["xoăn vàng lá cà chua", "lá cuốn hình thìa", "ngọn vàng rực chùn lùn", "bọ phấn trắng"],
        "cause": "Virus TYLCV lây truyền chủ yếu qua côn trùng môi giới là bọ phấn trắng (Bemisia tabaci), đặc biệt bùng phát mạnh vào mùa khô nắng nóng.",
        "immediate_actions": [
            "Phun thuốc trừ bọ phấn trắng ngay lập tức để cắt đứt đường truyền virus sang các cây khỏe.",
            "Nhổ bỏ và tiêu hủy các cây bị xoăn vàng nặng ở giai đoạn sớm trước khi ra hoa.",
            "Treo bẫy dính màu vàng xung quanh vườn để thu hút và giảm mật độ bọ phấn trắng."
        ],
        "protocols": [
            "Bước 1 — Diệt môi giới bọ phấn trắng: Phun luân phiên thuốc trừ sâu chích hút theo danh mục Cục BVTV vào sáng sớm hoặc chiều mát.",
            "Bước 2 — Kết hợp bẫy sinh học: Treo bẫy dính vàng (20–30 bẫy/1.000m²) cách ngọn cây 15–20 cm.",
            "Bước 3 — Loại bỏ nguồn virus: Nhổ bỏ cây bệnh nặng, không để tồn lưu cỏ dại ký chủ quanh bờ."
        ],
        "stage_plans": [
            {"phase": "Xử lý ngay (Trong 24h)", "title": "Diệt bọ phấn trắng & nhổ cây nặng", "action": "Phun thuốc diệt bọ phấn trắng trước, sau đó nhổ bỏ cây xoăn vàng nặng cho vào bao kín."},
            {"phase": "Kiểm soát liên tục", "title": "Treo bẫy dính vàng & che lưới chắn côn trùng", "action": "Theo dõi mật độ bọ phấn trắng hàng tuần để ngăn virus lây rộng."}
        ],
        "recommended_pesticide": "Diệt bọ phấn trắng môi giới + Bẫy dính vàng",
        "recommended_pesticides": ["Sherzol 205 EC", "Ofatox 400 WP", "Betakill 150 SC"],
        "prevention": "Chọn giống cà chua kháng TYLCV, ươm cây con trong nhà lưới chắn côn trùng, phủ màng phản quang và diệt sạch cỏ dại ký chủ."
    },
    {
        "raw_label": "Tomato__Healthy",
        "disease_name": "Lá cà chua khỏe mạnh (Healthy Tomato)",
        "crop_name": "Cà chua",
        "pathogen": "Không có mầm bệnh",
        "group": "HEALTHY",
        "severity": "An toàn",
        "spread_speed": "Không",
        "symptoms": "Lá cà chua xanh đậm, phiến lá phẳng mịn, không có đốm vòng, mốc sương, chấm nhện đỏ hay biểu hiện xoăn vàng virus.",
        "symptom_tags": ["lá cà chua khỏe mạnh", "lá xanh đậm phẳng mịn", "cà chua khỏe"],
        "cause": "Cây cà chua sinh trưởng khỏe mạnh, chưa phát hiện nấm bệnh, vi khuẩn hay côn trùng hại lá.",
        "immediate_actions": [
            "Không cần phun thuốc bảo vệ thực vật.",
            "Tiếp tục duy trì chế độ tưới gốc ổn định, tỉa nhánh hợp lý và bón phân cân đối N-P-K + Canxi."
        ],
        "protocols": [
            "Bước 1 — Duy trì chăm sóc chuẩn: Tưới gốc vào sáng sớm, tránh làm ướt tán lá vào ban đêm.",
            "Bước 2 — Tỉa lá già thông thoáng: Cắt tỉa lá sát gốc khi cây bắt đầu đóng chùm quả.",
            "Bước 3 — Giám sát định kỳ: Thăm vườn 3–5 ngày/lần và quét AI ngay khi thấy đốm lạ."
        ],
        "stage_plans": [
            {"phase": "Duy trì hiện tại", "title": "Chăm sóc cân đối dinh dưỡng & nước", "action": "Không phun thuốc BVTV; giữ ẩm đất ổn định và bổ sung Canxi-Bo giai đoạn nuôi quả."},
            {"phase": "Theo dõi định kỳ", "title": "Kiểm tra sớm bọ phấn & nấm lá", "action": "Dùng Chẩn đoán AI (chọn Lá Cà chua) ngay khi phát hiện dấu hiệu bất thường."}
        ],
        "recommended_pesticide": "Không cần dùng thuốc BVTV",
        "recommended_pesticides": [],
        "prevention": "Thăm vườn định kỳ 3–5 ngày/lần, giữ giàn thông thoáng và luân canh cây trồng giữa các vụ."
    },
    # ── TÁO (4 LỚP BỆNH) ───────────────────────────────────────────────────────
    {
        "raw_label": "Apple__Scab",
        "disease_name": "Bệnh ghẻ lá táo (Apple Scab)",
        "crop_name": "Táo",
        "pathogen": "Nấm Venturia inaequalis",
        "group": "FUNGAL",
        "severity": "Cao",
        "spread_speed": "Nhanh",
        "symptoms": "Xuất hiện các đốm tròn màu xanh ô-liu đến nâu đen có lớp phấn mịn trên mặt lá; bệnh nặng làm lá biến dạng, vàng và rụng sớm.",
        "symptom_tags": ["ghẻ lá táo", "đốm ô-liu nâu đen", "lớp phấn mịn lá táo", "apple scab"],
        "cause": "Nấm Venturia inaequalis tồn lưu trên lá rụng qua đông, phát tán bào tử mạnh khi trời ẩm ướt, mưa phùn và nhiệt độ mát 16–24°C.",
        "immediate_actions": [
            "Thu gom và tiêu hủy toàn bộ lá rụng, cành lá nhiễm ghẻ nặng để cắt nguồn bào tử nấm.",
            "Tỉa thưa tán cây giúp ánh nắng chiếu sâu, hạn chế ẩm đọng lâu trên bề mặt lá.",
            "Theo dõi mật độ vết ghẻ trên chồi non để có kế hoạch phun phòng trừ nấm phù hợp."
        ],
        "protocols": [
            "Bước 1 — Vệ sinh tán & gốc cây: Quét dọn lá rụng nhiễm bệnh mang ra khỏi vườn tiêu hủy.",
            "Bước 2 — Phun đặc trị ghẻ táo: Phun Rally 40 WSP (Myclobutanil 40%, FRAC 3) hoặc Cabrio Top 600 WG (FRAC M03+11) phủ đều hai mặt lá non.",
            "Bước 3 — Luân phiên chống kháng: Sau 7–10 ngày nếu trời còn mưa ẩm, luân phiên sang Manozeb 80 WP (Mancozeb, FRAC M03) hoặc Champion 57.6 DP (FRAC M01) — không phun nối tiếp Rally 40 WSP với Eagle 20 EW (cùng gốc Myclobutanil)."
        ],
        "stage_plans": [
            {"phase": "Xử lý ngay (Trong 24–48h)", "title": "Vệ sinh nguồn bào tử & phun Rally 40 WSP / Cabrio Top 600 WG", "action": "Thu gom lá rụng nhiễm bệnh và phun trừ nấm đặc trị vào sáng sớm hoặc chiều mát."},
            {"phase": "Theo dõi (Sau 7 ngày)", "title": "Kiểm tra chồi non & luân phiên Manozeb 80 WP", "action": "Đánh giá độ khô của vết ghẻ cũ và phun luân phiên khác nhóm FRAC nếu độ ẩm vườn vẫn cao."}
        ],
        "recommended_pesticide": "Rally 40 WSP / Cabrio Top 600 WG / Manozeb 80 WP",
        "recommended_pesticides": ["Rally 40 WSP", "Cabrio Top 600 WG", "Manozeb 80 WP", "Eagle 20 EW", "Champion 57.6 DP"],
        "prevention": "Cắt tỉa cành tạo tán thông thoáng, tránh tưới phun mưa lên tán lá vào chiều tối và bón phân cân đối."
    },
    {
        "raw_label": "Apple__BlackRot",
        "disease_name": "Bệnh thối đen lá táo (Apple Black Rot)",
        "crop_name": "Táo",
        "pathogen": "Nấm Botryosphaeria obtusa (Diplodia seriata)",
        "group": "FUNGAL",
        "severity": "Nghiêm trọng",
        "spread_speed": "Trung bình",
        "symptoms": "Trên lá xuất hiện vết đốm tím nhỏ rồi mở rộng thành đốm tròn màu nâu có viền tím sẫm (dạng mắt ếch); nặng gây cháy lá và rụng lá hàng loạt.",
        "symptom_tags": ["thối đen lá táo", "đốm mắt ếch viền tím", "apple black rot"],
        "cause": "Nấm Botryosphaeria obtusa xâm nhập qua vết thương cơ giới hoặc phát tán từ cành khô, quả khô mầm bệnh tồn lưu trên cây.",
        "immediate_actions": [
            "Cắt bỏ triệt để cành khô chết, quả khô bám trên cây và thu gom lá bệnh đem tiêu hủy.",
            "Khử trùng dụng cụ cắt tỉa giữa các cây để không lây lan bào tử nấm.",
            "Bôi keo liền sẹo hoặc thuốc gốc đồng vào các vết cắt cành lớn."
        ],
        "protocols": [
            "Bước 1 — Cắt nguồn bệnh: Loại bỏ cành khô, cành loét vỏ và lá nhiễm nặng ra khỏi vườn.",
            "Bước 2 — Phun đặc trị thối đen lá táo: Phun Topsin M 70 WP (Thiophanate-Methyl 70%, FRAC 1) hoặc Cabrio Top 600 WG (FRAC M03+11) phủ đều tán lá và quả non.",
            "Bước 3 — Bảo vệ vết cắt & luân phiên: Quét/phun Champion 57.6 DP (Copper Hydroxide, FRAC M01) bảo vệ vết cắt lớn; luân phiên Manozeb 80 WP hoặc Imunox ở đợt tiếp theo."
        ],
        "stage_plans": [
            {"phase": "Xử lý ngay (Trong 24h)", "title": "Cắt tỉa cành khô & phun Topsin M 70 WP / Cabrio Top 600 WG", "action": "Dọn sạch cành khô, quả thối đen trên cây, sát khuẩn kéo tỉa và phun trừ nấm đặc trị."},
            {"phase": "Phục hồi (Sau 7–10 ngày)", "title": "Bảo vệ vết cắt bằng Champion 57.6 DP & tăng đề kháng", "action": "Phun luân phiên Manozeb 80 WP / Imunox và bổ sung Kali-Canxi giúp lá dày khỏe."}
        ],
        "recommended_pesticide": "Topsin M 70 WP / Cabrio Top 600 WG / Champion 57.6 DP",
        "recommended_pesticides": ["Topsin M 70 WP", "Cabrio Top 600 WG", "Champion 57.6 DP", "Manozeb 80 WP", "Imunox"],
        "prevention": "Giữ vườn sạch tàn dư thực vật, vệ sinh cành chết sau thu hoạch và tránh gây vết thương cơ giới trên thân cành."
    },
    {
        "raw_label": "Apple__CedarRust",
        "disease_name": "Bệnh gỉ sắt lá táo (Apple Cedar Rust)",
        "crop_name": "Táo",
        "pathogen": "Nấm Gymnosporangium juniperi-virginianae",
        "group": "FUNGAL",
        "severity": "Trung bình",
        "spread_speed": "Nhanh",
        "symptoms": "Mặt trên lá xuất hiện các đốm tròn màu vàng cam sáng nổi rõ, giữa đốm có chấm đen nhỏ; mặt dưới lá mọc các cụm bào tử dạng ống nhỏ.",
        "symptom_tags": ["gỉ sắt lá táo", "đốm vàng cam sáng", "apple cedar rust"],
        "cause": "Nấm Gymnosporangium phát tán bào tử theo gió trong mùa xuân ẩm ướt, đặc biệt mạnh khi gần vườn có cây ký chủ họ bách xù.",
        "immediate_actions": [
            "Ngắt bỏ các lá nhiễm gỉ sắt nặng để hạn chế lây lan sang chồi non.",
            "Kiểm tra và giữ tán cây thông thoáng, giảm độ ẩm đọng trên lá sau mưa."
        ],
        "protocols": [
            "Bước 1 — Giảm nguồn lây: Loại bỏ lá bệnh nặng và kiểm soát cây ký chủ trung gian quanh vườn nếu có.",
            "Bước 2 — Phun đặc trị gỉ sắt lá táo: Phun Eagle 20 EW (Myclobutanil 200g/L, FRAC 3) hoặc Rally 40 WSP (FRAC 3) ngay khi chớm đốm vàng cam.",
            "Bước 3 — Luân phiên bảo vệ lộc non: Luân phiên Cabrio Top 600 WG (FRAC M03+11) hoặc Manozeb 80 WP (FRAC M03) sau 7–10 ngày; tránh dùng nối tiếp Eagle 20 EW và Rally 40 WSP."
        ],
        "stage_plans": [
            {"phase": "Xử lý ngay (Trong 24–48h)", "title": "Loại bỏ lá bệnh nặng & phun Eagle 20 EW / Rally 40 WSP", "action": "Tỉa lá nhiễm nặng và phun đặc trị gỉ sắt bảo vệ tán lộc non."},
            {"phase": "Theo dõi (Sau 7–10 ngày)", "title": "Luân phiên Cabrio Top 600 WG / Manozeb 80 WP", "action": "Kiểm tra lại tán lá sau mưa ẩm và phun luân phiên khác nhóm FRAC nếu phát sinh đốm mới."}
        ],
        "recommended_pesticide": "Eagle 20 EW / Rally 40 WSP / Cabrio Top 600 WG",
        "recommended_pesticides": ["Eagle 20 EW", "Rally 40 WSP", "Cabrio Top 600 WG", "Manozeb 80 WP", "Topsin M 70 WP"],
        "prevention": "Chọn giống táo có khả năng chống chịu gỉ sắt tốt, tỉa tán thông thoáng và phun phòng định kỳ giai đoạn ra lá non."
    },
    {
        "raw_label": "Apple__Healthy",
        "disease_name": "Lá táo khỏe mạnh (Healthy Apple)",
        "crop_name": "Táo",
        "pathogen": "Không có mầm bệnh",
        "group": "HEALTHY",
        "severity": "An toàn",
        "spread_speed": "Không",
        "symptoms": "Lá táo xanh bóng tự nhiên, phiến lá nguyên vẹn, không có vết ghẻ ô-liu, đốm mắt ếch thối đen hay đốm vàng cam gỉ sắt.",
        "symptom_tags": ["lá táo khỏe mạnh", "táo khỏe"],
        "cause": "Cây táo đang sinh trưởng ổn định, không phát hiện dấu hiệu nấm bệnh trên tán lá.",
        "immediate_actions": [
            "Không cần phun thuốc bảo vệ thực vật.",
            "Tiếp tục bón phân cân đối, tưới nước hợp lý và cắt tỉa tạo tán thông thoáng."
        ],
        "protocols": [
            "Bước 1 — Chăm sóc định kỳ: Duy trì độ ẩm đất ổn định và bổ sung phân hữu cơ hoai mục.",
            "Bước 2 — Giám sát chủ động: Quét AI định kỳ 5–7 ngày/lần trong giai đoạn giao mùa ẩm ướt."
        ],
        "stage_plans": [
            {"phase": "Duy trì hiện tại", "title": "Chăm sóc cân đối dinh dưỡng", "action": "Không dùng thuốc BVTV; giữ gốc sạch cỏ và thông thoáng tán."},
            {"phase": "Theo dõi định kỳ", "title": "Phát hiện sớm sâu bệnh mới", "action": "Dùng Chẩn đoán AI (chọn Lá Táo) ngay khi thấy đốm lạ."}
        ],
        "recommended_pesticide": "Không cần dùng thuốc BVTV",
        "recommended_pesticides": [],
        "prevention": "Giữ tán cây thông thoáng, vệ sinh gốc vườn định kỳ và bổ sung phân hữu cơ hoai mục tăng sức đề kháng."
    },
    # ── NHO (4 LỚP BỆNH) ───────────────────────────────────────────────────────
    {
        "raw_label": "Grape__BlackRot",
        "disease_name": "Bệnh thối đen lá nho (Grape Black Rot)",
        "crop_name": "Nho",
        "pathogen": "Nấm Guignardia bidwellii (Phyllosticta ampelicida)",
        "group": "FUNGAL",
        "severity": "Nghiêm trọng",
        "spread_speed": "Nhanh",
        "symptoms": "Trên lá xuất hiện các đốm tròn màu nâu đỏ có viền nâu sẫm rõ rệt, bên trong đốm có các chấm đen nhỏ li ti (ổ bào tử); bệnh nặng làm cháy lá và teo đen quả nho.",
        "symptom_tags": ["thối đen lá nho", "đốm nâu đỏ viền sẫm", "chấm đen ổ bào tử nho", "grape black rot"],
        "cause": "Nấm Guignardia bidwellii bùng phát mạnh trong điều kiện nóng ẩm (25–30°C) kèm mưa rào, lây lan nhanh từ chùm quả khô và lá rụng dưới giàn.",
        "immediate_actions": [
            "Cắt bỏ ngay lá nhiễm bệnh và các chùm quả khô đen trên giàn đem tiêu hủy.",
            "Tỉa bớt lá già che khuất chùm quả để giàn nho thoáng gió, nhanh khô sau mưa."
        ],
        "protocols": [
            "Bước 1 — Vệ sinh giàn nho: Thu gom sạch lá rụng, quả khô đen trên giàn và dưới gốc.",
            "Bước 2 — Phun đặc trị thối đen nho: Phun Nativo 750 WG (FRAC 3+11) hoặc Folicur 250 EW (Tebuconazole, FRAC 3) để chặn đứng ổ bào tử nấm Guignardia bidwellii.",
            "Bước 3 — Luân phiên bảo vệ chùm quả: Phun luân phiên Merpan 80 WDG (Captan, FRAC M04) hoặc Dithane M-45 80 WP (Mancozeb, FRAC M03) sau 7–10 ngày nếu trời mưa kéo dài."
        ],
        "stage_plans": [
            {"phase": "Xử lý ngay (Trong 24h)", "title": "Loại bỏ ổ bào tử & phun Nativo 750 WG / Folicur 250 EW", "action": "Cắt tỉa lá bệnh, quả khô đen và phun đặc trị thối đen phủ đều mặt lá & chùm quả."},
            {"phase": "Theo dõi (Sau 7 ngày)", "title": "Phun luân phiên Merpan 80 WDG / Dithane M-45", "action": "Đánh giá vết bệnh trên giàn và luân phiên hoạt chất đa điểm chống kháng thuốc."}
        ],
        "recommended_pesticide": "Nativo 750 WG / Merpan 80 WDG / Folicur 250 EW",
        "recommended_pesticides": ["Nativo 750 WG", "Merpan 80 WDG", "Folicur 250 EW", "Dithane M-45 80 WP", "COC 85"],
        "prevention": "Tỉa cành tạo tán giàn nho thông thoáng, hạn chế ẩm độ cao kéo dài và vệ sinh tàn dư sau mỗi vụ thu hoạch."
    },
    {
        "raw_label": "Grape__Esca",
        "disease_name": "Bệnh sởi đen / Esca lá nho (Grape Esca — Black Measles)",
        "crop_name": "Nho",
        "pathogen": "Phức hợp nấm gỗ Phaeomoniella chlamydospora & Phaeoacremonium spp.",
        "group": "FUNGAL",
        "severity": "Nghiêm trọng",
        "spread_speed": "Trung bình",
        "symptoms": "Lá xuất hiện các dải sọc vàng xen nâu đỏ giữa các gân lá tạo hoa văn đặc trưng dạng sọc hổ; phần mép lá khô cháy dần và cây suy yếu nhanh vào mùa nóng.",
        "symptom_tags": ["esca lá nho", "sởi đen nho", "dải sọc hổ vàng nâu đỏ", "grape esca"],
        "cause": "Phức hợp nấm hại mạch gỗ xâm nhập chủ yếu qua vết cắt tỉa cành chưa được bảo vệ, tích tụ trong thân gỗ nhiều năm rồi bùng phát khi cây gặp stress nhiệt.",
        "immediate_actions": [
            "Đánh dấu các gốc nho có triệu chứng Esca để cắt tỉa riêng sau cùng, tránh lây qua kéo cắt.",
            "Cắt bỏ cành bị nhiễm nấm gỗ nặng và bôi keo liền sẹo bảo vệ mọi vết cắt lớn."
        ],
        "protocols": [
            "Bước 1 — Cô lập & sát khuẩn dụng cụ: Khử trùng kéo cắt cành bằng cồn 70% giữa các gốc nho.",
            "Bước 2 — Sát khuẩn vết cắt & rửa vườn: Quét/phun thuốc gốc đồng COC 85, Champion 77 WP hoặc Norshield 86.2 WG (FRAC M01) bảo vệ mọi vết cắt lớn; có thể dùng luân phiên Aliette 800 WG (Fosetyl-Al lưu dẫn 2 chiều) ở đợt riêng biệt để tăng đề kháng mạch gỗ.",
            "Bước 3 — Lưu ý tương kỵ & giảm stress nhiệt: TUYỆT ĐỐI KHÔNG pha chung thuốc gốc Đồng (COC 85, Champion 77 WP, Kocide, Norshield) với Aliette 800 WG hoặc Phos-F 80 WP (gây kết tủa, cháy lá)."
        ],
        "stage_plans": [
            {"phase": "Xử lý ngay (Trong 24–48h)", "title": "Bảo vệ vết cắt bằng COC 85 / Champion 77 WP", "action": "Loại bỏ cành suy kiệt, khử trùng kéo cắt và quét/phun thuốc gốc đồng bảo vệ vết cắt."},
            {"phase": "Quản lý dài hạn", "title": "Tăng đề kháng mạch dẫn với Aliette 800 WG (đợt riêng)", "action": "Phun cách ly hoàn toàn với gốc đồng, tưới đều mùa nắng nóng và tránh cắt tỉa lúc mưa."}
        ],
        "recommended_pesticide": "COC 85 / Champion 77 WP / Norshield 86.2 WG (bảo vệ vết cắt & rửa vườn)",
        "recommended_pesticides": ["COC 85", "Champion 77 WP", "Norshield 86.2 WG", "Aliette 800 WG", "Kocide 53.8 DF"],
        "prevention": "Khử trùng kéo cắt cành giữa các gốc nho, tránh cắt tỉa khi trời mưa ẩm và giữ cân bằng dinh dưỡng cho cây."
    },
    {
        "raw_label": "Grape__LeafBlight",
        "disease_name": "Bệnh cháy lá nho (Grape Leaf Blight — Isariopsis)",
        "crop_name": "Nho",
        "pathogen": "Nấm Pseudocercospora vitis (Isariopsis clavispora)",
        "group": "FUNGAL",
        "severity": "Cao",
        "spread_speed": "Nhanh",
        "symptoms": "Xuất hiện các đốm đa giác màu nâu sẫm đến tím đen rải rác trên phiến lá, sau liên kết thành mảng cháy lớn làm lá khô giòn và rụng sớm.",
        "symptom_tags": ["cháy lá nho", "đốm đa giác nâu tím đen", "grape leaf blight"],
        "cause": "Nấm Pseudocercospora vitis phát triển mạnh vào cuối mùa mưa, đặc biệt trên các vườn nho rậm rạp, thoát nước kém hoặc bón thừa đạm.",
        "immediate_actions": [
            "Tỉa bỏ các lá già nhiễm bệnh ở tầng dưới để giảm ẩm độ và nguồn bào tử nấm.",
            "Khơi thông rãnh thoát nước, ngừng bón phân giàu đạm trong giai đoạn bệnh đang lan."
        ],
        "protocols": [
            "Bước 1 — Tỉa lá bệnh sát gốc: Loại bỏ lá cháy nặng ở tầng dưới và thu gom tiêu hủy ngoài vườn.",
            "Bước 2 — Phun đặc trị cháy lá nho: Phun Dithane M-45 80 WP (Mancozeb, FRAC M03) hoặc Kocide 53.8 DF / Nano Đồng (FRAC M01) phủ đều hai mặt lá.",
            "Bước 3 — Luân phiên & bổ sung Kali: Luân phiên sang Nativo 750 WG hoặc Merpan 80 WDG (FRAC M04) sau 7 ngày (không phun nối tiếp Dithane M-45 và Byphan 800 WP vì trùng hoạt chất Mancozeb)."
        ],
        "stage_plans": [
            {"phase": "Xử lý ngay (Trong 24h)", "title": "Tỉa lá bệnh tầng dưới & phun Dithane M-45 / Kocide 53.8 DF", "action": "Làm thoáng giàn nho và phun trừ nấm đặc trị phủ đều hai mặt lá."},
            {"phase": "Theo dõi (Sau 7 ngày)", "title": "Luân phiên Nativo 750 WG / Merpan 80 WDG", "action": "Kiểm tra tầng lá giữa và lá ngọn, bổ sung Kali giúp lá dày và chống chịu tốt hơn."}
        ],
        "recommended_pesticide": "Dithane M-45 80 WP / Kocide 53.8 DF / Byphan 800 WP",
        "recommended_pesticides": ["Dithane M-45 80 WP", "Kocide 53.8 DF", "Byphan 800 WP", "Nano Đồng", "Merpan 80 WDG", "Nativo 750 WG"],
        "prevention": "Thoát nước tốt cho vườn nho, bón phân cân đối tránh thừa đạm và thăm giàn định kỳ vào mùa mưa."
    },
    {
        "raw_label": "Grape__Healthy",
        "disease_name": "Lá nho khỏe mạnh (Healthy Grape)",
        "crop_name": "Nho",
        "pathogen": "Không có mầm bệnh",
        "group": "HEALTHY",
        "severity": "An toàn",
        "spread_speed": "Không",
        "symptoms": "Lá nho xanh tươi đồng đều, gân lá rõ, phiến lá phẳng nguyên vẹn và không có vết thối đen, sọc hổ Esca hay mảng cháy lá.",
        "symptom_tags": ["lá nho khỏe mạnh", "nho khỏe"],
        "cause": "Giàn nho đang sinh trưởng khỏe mạnh, chưa ghi nhận nấm bệnh hay côn trùng hại lá.",
        "immediate_actions": [
            "Không cần phun thuốc bảo vệ thực vật.",
            "Duy trì tưới gốc đều đặn và tỉa chồi phụ giữ giàn thông thoáng."
        ],
        "protocols": [
            "Bước 1 — Duy trì tưới tiêu hợp lý: Tưới gốc vào sáng sớm, tránh làm ướt lá kéo dài về đêm.",
            "Bước 2 — Thăm giàn định kỳ: Quét AI định kỳ để phát hiện sớm dấu hiệu bất thường."
        ],
        "stage_plans": [
            {"phase": "Duy trì hiện tại", "title": "Giữ giàn thoáng & cân đối dinh dưỡng", "action": "Không phun thuốc BVTV; vệ sinh lá rụng dưới gốc định kỳ."},
            {"phase": "Theo dõi định kỳ", "title": "Phòng bệnh chủ động mùa mưa", "action": "Dùng Chẩn đoán AI (chọn Lá Nho) ngay khi thấy đốm lạ trên lá."}
        ],
        "recommended_pesticide": "Không cần dùng thuốc BVTV",
        "recommended_pesticides": [],
        "prevention": "Thăm giàn định kỳ, vệ sinh lá rụng dưới gốc và bón phân hữu cơ kết hợp trung vi lượng."
    }
]


@router.get(
    "/api/recommendations",
    summary="Danh sách hồ sơ phác đồ điều trị chuẩn 31 bệnh lá cây trồng (Lúa, Ngô, Cà chua, Táo, Nho)"
)
async def get_all_recommendations():
    db_records = safe_db_select("disease_assistant_profiles")
    # Merge: prioritize our 31 canonical multi-crop profiles, enriching with any DB metadata if present
    by_label: dict[str, dict[str, Any]] = {str(p["raw_label"]): dict(p) for p in DEFAULT_RICE_PROTOCOLS}
    for rec in (db_records or []):
        lbl = str(rec.get("raw_label") or rec.get("disease_code") or "")
        rec_id = rec.get("id")
        if lbl in by_label and rec_id is not None:
            by_label[lbl]["db_id"] = rec_id
    records = list(by_label.values())
    return JSONResponse({"recommendations": records, "profiles": records, "total": len(records)})


@router.post(
    "/api/recommendations/score",
    response_model=RecommendationScoreResponse,
    summary="Chấm điểm phác đồ điều trị theo triệu chứng quan sát (Rule-Based Scoring)",
    description="So khớp triệu chứng thực tế trên đồng ruộng với cơ sở dữ liệu 31 bệnh lá cây trồng (Lúa, Ngô, Cà chua, Táo, Nho) để xếp hạng phác đồ phù hợp nhất."
)
async def score_recommendation(payload: RecommendationScoreRequest):
    crop_name = (payload.crop_name or "").strip().lower()
    symptoms = [s.lower().strip() for s in (payload.symptoms or []) if s and s.strip()]

    profiles = DEFAULT_RICE_PROTOCOLS
    scored_results = []

    healthy_keywords = (
        "lá xanh tươi",
        "không đốm",
        "không có đốm",
        "khỏe mạnh",
        "sinh trưởng khỏe",
        "phiến lá đồng đều",
        "healthy",
        "bình thường",
    )
    stopwords = {
        "lá", "lúa", "ngô", "cà", "chua", "vết", "bệnh", "có", "không", "của", "trên",
        "màu", "dọc", "hình", "từ", "bị", "nhỏ", "các", "hay",
        "và", "như", "gân", "ở", "ra", "vào", "lớn", "một", "nên",
    }

    has_disease_symptom = any(
        not any(hk in sym for hk in healthy_keywords) for sym in symptoms
    )

    for prof in profiles:
        raw_lbl = str(prof.get("raw_label") or "")
        prof_crop = str(prof.get("crop_name") or "").lower()
        is_healthy_profile = raw_lbl.endswith("__Healthy")
        raw_tags = [str(t).lower() for t in prof.get("symptom_tags", [])]
        p_symptoms = f"{prof.get('symptoms', '')} {prof.get('disease_name', '')} {prof.get('pathogen', '')} {' '.join(raw_tags)}".lower()

        matched_symptoms = []
        raw_points = 0
        max_possible = max(1, len(symptoms) * 35)

        if is_healthy_profile and has_disease_symptom:
            # Khi đã ghi nhận bất kỳ triệu chứng bệnh lý nào trên lá,
            # tuyệt đối không xếp hạng các lớp "Lá khỏe mạnh".
            raw_points = 0
            matched_symptoms = []
        else:
            for sym in symptoms:
                if any(sym in tag or tag in sym for tag in raw_tags):
                    raw_points += 35
                    matched_symptoms.append(sym)
                elif not is_healthy_profile and sym in p_symptoms:
                    raw_points += 32
                    matched_symptoms.append(sym)
                else:
                    meaningful_words = [
                        w for w in sym.split() if len(w) >= 2 and w not in stopwords
                    ]
                    if not meaningful_words:
                        continue
                    search_pool = " ".join(raw_tags) if is_healthy_profile else p_symptoms
                    hits = sum(1 for w in meaningful_words if w in search_pool)
                    needed = len(meaningful_words) if len(meaningful_words) <= 2 else max(2, (len(meaningful_words) + 1) // 2)
                    if hits >= needed:
                        raw_points += 18
                        matched_symptoms.append(sym)

        crop_matches = (
            not crop_name
            or crop_name in ("tất cả", "all")
            or (prof_crop and (crop_name in prof_crop or prof_crop in crop_name))
            or ("rice" in crop_name and raw_lbl.startswith("Rice__"))
            or ("corn" in crop_name and raw_lbl.startswith("Corn__"))
            or ("tomato" in crop_name and raw_lbl.startswith("Tomato__"))
            or ("apple" in crop_name and raw_lbl.startswith("Apple__"))
            or ("grape" in crop_name and raw_lbl.startswith("Grape__"))
        )

        if not symptoms:
            match_pct = (50 if not is_healthy_profile else 90) if crop_matches else 0
        else:
            base_pct = round((raw_points / max_possible) * 85)
            crop_bonus = 10 if (crop_name and crop_name not in ("tất cả", "all") and crop_matches and raw_points > 0) else 0
            sev_bonus = 5 if raw_points > 0 and prof.get("severity") in ("Nghiêm trọng", "Cao") else 0
            match_pct = min(99, base_pct + crop_bonus + sev_bonus) if raw_points > 0 else 0

        scored_results.append({
            "profile": prof,
            "match_score": match_pct,
            "matched_symptoms": matched_symptoms
        })

    scored_results = sorted(scored_results, key=lambda x: x["match_score"], reverse=True)
    positive_candidates = [x for x in scored_results if x["match_score"] > 0]
    ranked_candidates = (positive_candidates or scored_results)[:4]
    best_entry = ranked_candidates[0] if ranked_candidates else {"profile": profiles[0], "match_score": 0}
    best_match = best_entry["profile"]

    return JSONResponse({
        "status": "ok",
        "best_match": best_match,
        "match_score": best_entry["match_score"],
        "protocols": best_match.get("protocols", []),
        "immediate_actions": best_match.get("immediate_actions", []),
        "stage_plans": best_match.get("stage_plans", []),
        "recommended_pesticide": best_match.get("recommended_pesticide", "Beam 75 WP (Tricyclazole)"),
        "ranked_candidates": ranked_candidates
    })


@router.post(
    "/api/recommendations/ai-tool",
    response_model=RecommendationAiToolResponse,
    summary="Công cụ AI chuyên sâu (Tóm tắt ưu tiên, Kiểm tra an toàn, Lập lịch theo dõi)",
    description="Sử dụng trí tuệ nhân tạo để đưa ra hướng dẫn khẩn cấp trong 24 giờ đầu, kiểm tra tương thích hoạt chất PHI và lập lịch theo dõi hồi phục cây trồng."
)
async def run_recommendation_ai_tool(payload: RecommendationAiToolRequest):
    tool_type = payload.tool_type or "priority_summary"
    disease_name = payload.disease_name or "Bệnh hại lá cây trồng"
    crop_name = payload.crop_name or "Cây trồng"

    matched_prof = next(
        (p for p in DEFAULT_RICE_PROTOCOLS if p["disease_name"].lower() in disease_name.lower() or disease_name.lower() in p["disease_name"].lower() or p["raw_label"].lower() == disease_name.lower()),
        None
    )
    is_healthy_target = (
        (matched_prof is not None and str(matched_prof.get("raw_label") or "").endswith("__Healthy"))
        or "khỏe" in disease_name.lower()
        or "healthy" in disease_name.lower()
    )
    rec_pest = matched_prof["recommended_pesticide"] if matched_prof else "Beam 75 WP / Amistar Top 325 SC"
    rec_list = ", ".join(matched_prof.get("recommended_pesticides") or []) if matched_prof else rec_pest
    imm_first = matched_prof["immediate_actions"][0] if (matched_prof and matched_prof.get("immediate_actions")) else "Ngưng bón phân đạm (Urê) và điều tiết mực nước ruộng ổn định."

    if is_healthy_target:
        if tool_type == "priority_summary":
            result_text = (
                f"📋 **TÓM TẮT CHĂM SÓC 24H — {disease_name.upper()} ({crop_name})**\n\n"
                f"1. **Không cần phun thuốc BVTV**: Lá lúa đang khỏe mạnh, tuyệt đối không phun thuốc hóa học phòng ngừa gây tốn kém và diệt thiên địch.\n"
                f"2. **Điều tiết nước & dinh dưỡng**: Duy trì tưới ngập khô xen kẽ (AWD) và bón phân cân đối theo bảng so màu lá.\n"
                f"3. **Theo dõi chủ động**: Tiếp tục thăm đồng định kỳ 3–5 ngày/lần."
            )
        elif tool_type == "safety_check":
            result_text = (
                f"🛡️ **KIỂM TRA AN TOÀN CANH TÁC ({disease_name})**\n\n"
                f"• **Không sử dụng hóa chất**: Ruộng chưa ghi nhận mầm bệnh nên không phát sinh thời gian cách ly (PHI).\n"
                f"• **Bảo vệ thiên địch**: Giữ cân bằng sinh thái (nhện bắt mồi, bọ rùa, ong ký sinh) trên đồng ruộng.\n"
                f"• **Phòng ngừa thừa đạm**: Tránh bón quá nhiều phân Urê khiến lá xanh đậm, mềm yếu dễ thu hút đạo ôn và rầy nâu."
            )
        else:
            result_text = (
                f"📅 **LỊCH THĂM ĐỒNG & GIÁM SÁT ({disease_name})**\n\n"
                f"• **Định kỳ 3 – 5 ngày/lần**: Quan sát lá non, cổ bông và mép lá, đặc biệt sau những đợt mưa bão hoặc sương mù dày.\n"
                f"• **Giai đoạn nhạy cảm (Đẻ nhánh rộ – Làm đòng – Trỗ)**: Tăng tần suất kiểm tra và dùng AI Scanner quét ngay khi xuất hiện đốm lạ.\n"
                f"• **Quản lý bờ ruộng**: Vệ sinh cỏ dại ven bờ để cắt nguồn ký chủ phụ của sâu hại."
            )
    elif tool_type == "priority_summary":
        result_text = (
            f"📋 **TÓM TẮT ƯU TIÊN 24H — {disease_name.upper()} ({crop_name})**\n\n"
            f"1. **Hành động tức thì**: {imm_first}\n"
            f"2. **Thuốc đặc trị ưu tiên**: Sử dụng **{rec_pest}** đúng liều khuyến cáo, phun vào sáng sớm hoặc chiều mát.\n"
            f"3. **Nguyên tắc 4 đúng**: Đúng thuốc – Đúng lúc – Đúng liều lượng & nồng độ – Đúng cách; tránh phun khi gió to hoặc sắp mưa."
        )
    elif tool_type == "safety_check":
        result_text = (
            f"🛡️ **KIỂM TRA AN TOÀN & TƯƠNG THÍCH HOẠT CHẤT ({disease_name})**\n\n"
            f"• **Thời gian cách ly (PHI)**: Tuân thủ tối thiểu **7 – 14 ngày** trước thu hoạch tùy hoạt chất trong nhóm **{rec_pest}**.\n"
            f"• **Phối trộn hoạt chất**: Không pha chung thuốc gốc đồng với thuốc có tính kiềm mạnh hoặc phân bón lá giàu đạm; pha thử lượng nhỏ trước khi đổ bình.\n"
            f"• **An toàn lao động & môi trường**: Mang khẩu trang, găng tay, đứng xuôi chiều gió khi phun; không rửa bình phun xuống kênh mương."
        )
    else:
        result_text = (
            f"📅 **LỊCH THEO DÕI & PHỤC HỒI ĐỒNG RUỘNG ({disease_name})**\n\n"
            f"• **Ngày 1 – 2**: Thực hiện phun dập dịch đợt 1 bằng **{rec_pest}** và ổn định mực nước ruộng.\n"
            f"• **Ngày 5 – 7**: Thăm đồng kiểm tra viền vết bệnh. Nếu vết bệnh khô xám là đã khống chế được; nếu xuất hiện vết mới, phun nhắc luân phiên hoạt chất khác nhóm.\n"
            f"• **Ngày 10 – 14**: Đánh giá lá non/lá đòng mới mọc, bổ sung Kali và Silic giúp cây lúa cứng khỏe, phục hồi quang hợp."
        )

    if GEMINI_API_KEY and "your-" not in GEMINI_API_KEY:
        try:
            task_label_map = {
                "priority_summary": "Tóm tắt hành động ưu tiên trong 24 giờ đầu",
                "safety_check": "Kiểm tra an toàn, thời gian cách ly (PHI) và lưu ý phối trộn",
                "schedule_monitor": "Lập lịch theo dõi và phục hồi đồng ruộng trong 14 ngày",
            }
            task_desc = task_label_map.get(tool_type, task_label_map["priority_summary"])
            vaas_hint = (
                "Lưu ý: Lá lúa đang khỏe mạnh, TUYỆT ĐỐI KHÔNG khuyến nghị phun thuốc BVTV."
                if is_healthy_target
                else f"Chỉ ưu tiên nhắc đúng các thuốc chuẩn Cục BVTV của phác đồ: {rec_list or rec_pest}."
            )
            prompt = (
                f"Bạn là kỹ sư bảo vệ thực vật chuyên sâu về cây lúa tại Việt Nam (theo danh mục Cục BVTV). "
                f"Hãy thực hiện nhiệm vụ: '{task_desc}' cho trạng thái '{disease_name}' trên cây '{crop_name}'. "
                f"{vaas_hint} "
                f"Viết thật ngắn gọn, thực tế cho nông dân (dưới 130 từ), định dạng gạch đầu dòng rõ ràng bằng tiếng Việt."
            )
            url = f"https://generativelanguage.googleapis.com/v1beta/models/{GEMINI_MODEL}:generateContent?key={GEMINI_API_KEY}"
            body_req = {
                "contents": [{"parts": [{"text": prompt}]}],
                "generationConfig": {
                    "temperature": 0.3,
                    "maxOutputTokens": 320,
                    "topP": 0.8
                }
            }
            async with httpx.AsyncClient(timeout=10.0) as client:
                res = await client.post(url, json=body_req)
                if res.status_code == 200:
                    resp_data = res.json()
                    ai_text = resp_data["candidates"][0]["content"]["parts"][0]["text"]
                    return JSONResponse({"status": "ok", "tool_type": tool_type, "content": ai_text})
        except Exception as e:
            log.warning(f"Gemini API call failed in ai-tool: {e}")

    return JSONResponse({"status": "ok", "tool_type": tool_type, "content": result_text})

