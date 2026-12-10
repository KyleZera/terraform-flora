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
    }
]


@router.get(
    "/api/recommendations",
    summary="Danh sách hồ sơ phác đồ điều trị chuẩn 9 bệnh lá lúa"
)
async def get_all_recommendations():
    db_records = safe_db_select("disease_assistant_profiles")
    # Merge: prioritize our 9 canonical Rice profiles, enriching with any DB metadata if present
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
    description="So khớp triệu chứng thực tế trên đồng ruộng với cơ sở dữ liệu 9 bệnh lá lúa để xếp hạng phác đồ phù hợp nhất."
)
async def score_recommendation(payload: RecommendationScoreRequest):
    crop_name = (payload.crop_name or "Lúa").lower()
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
        "lá", "lúa", "vết", "bệnh", "có", "không", "của", "trên",
        "màu", "dọc", "hình", "từ", "bị", "nhỏ", "các", "hay",
        "và", "như", "gân", "ở", "ra", "vào", "lớn", "một", "nên",
    }

    has_disease_symptom = any(
        not any(hk in sym for hk in healthy_keywords) for sym in symptoms
    )

    for prof in profiles:
        is_healthy_profile = prof["raw_label"] == "Rice__Healthy"
        raw_tags = [str(t).lower() for t in prof.get("symptom_tags", [])]
        p_symptoms = f"{prof.get('symptoms', '')} {prof.get('disease_name', '')} {prof.get('pathogen', '')} {' '.join(raw_tags)}".lower()

        matched_symptoms = []
        raw_points = 0
        max_possible = max(1, len(symptoms) * 35)

        if is_healthy_profile and has_disease_symptom:
            # Khi đã ghi nhận bất kỳ triệu chứng bệnh lý nào trên lá,
            # tuyệt đối không xếp hạng "Lá lúa khỏe mạnh" (tránh khớp nhầm cụm phủ định "không cháy bìa lá").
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

        if not symptoms:
            match_pct = 50 if not is_healthy_profile else 90
        else:
            base_pct = round((raw_points / max_possible) * 85)
            crop_bonus = 10 if ("lúa" in crop_name or "rice" in crop_name) and raw_points > 0 else 0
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
    description="Sử dụng trí tuệ nhân tạo để đưa ra hướng dẫn khẩn cấp trong 24 giờ đầu, kiểm tra tương thích hoạt chất PHI và lập lịch theo dõi hồi phục cây lúa."
)
async def run_recommendation_ai_tool(payload: RecommendationAiToolRequest):
    tool_type = payload.tool_type or "priority_summary"
    disease_name = payload.disease_name or "Bệnh hại lá lúa"
    crop_name = payload.crop_name or "Lúa"

    matched_prof = next(
        (p for p in DEFAULT_RICE_PROTOCOLS if p["disease_name"].lower() in disease_name.lower() or disease_name.lower() in p["disease_name"].lower() or p["raw_label"].lower() == disease_name.lower()),
        None
    )
    is_healthy_target = bool(
        (matched_prof and matched_prof.get("raw_label") == "Rice__Healthy")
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

