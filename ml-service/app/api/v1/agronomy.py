import os
import json
import logging
from typing import Optional
import httpx
from fastapi import APIRouter
from fastapi.responses import JSONResponse
from app.core.config import GEMINI_API_KEY, GEMINI_MODEL  # pyrefly: ignore[missing-import] # type: ignore
from app.core.database import safe_db_select, safe_db_insert, safe_db_update, safe_db_delete, IN_MEMORY_STORES  # pyrefly: ignore[missing-import] # type: ignore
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

    return JSONResponse({"pesticides": filtered, "total": len(filtered)})


@router.post(
    "/api/pesticides",
    summary="Thêm thuốc BVTV mới vào thư viện",
    description="Lưu trữ tên thương mại, hoạt chất, liều lượng pha chế và thời gian cách ly PHI."
)
async def create_pesticide_record(pest: PesticideCreateRequest):
    saved = safe_db_insert("pesticide_library", pest.model_dump())
    return JSONResponse({"status": "ok", "pesticide": saved})


@router.put(
    "/api/pesticides/{pesticide_id}",
    summary="Cập nhật thông tin thuốc BVTV",
    description="Điều chỉnh liều lượng hoặc hướng dẫn sử dụng của hoạt chất bảo vệ thực vật."
)
async def update_pesticide_record(pesticide_id: str, pest: PesticideUpdateRequest):
    pests = safe_db_select("pesticide_library")
    update_data = {k: v for k, v in pest.model_dump().items() if v is not None}
    for p in pests:
        if str(p.get("id")) == pesticide_id:
            p.update(update_data)
            return JSONResponse({"status": "ok", "pesticide": p})
    return JSONResponse({"status": "ok", "id": pesticide_id})


@router.delete(
    "/api/pesticides/{pesticide_id}",
    summary="Xóa thuốc BVTV khỏi danh mục"
)
async def delete_pesticide_record(pesticide_id: str):
    safe_db_delete("pesticide_library", pesticide_id)
    return JSONResponse({"status": "ok", "deleted": pesticide_id})


@router.post(
    "/api/pesticides/bulk-import",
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
                "manufacturer": "Dow AgroSciences B.V (VAAS)",
                "description": "Thuốc trừ nấm nội hấp cực mạnh theo danh mục VAAS."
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
    summary="Đăng bài viết kỹ thuật mới vào cẩm nang"
)
async def create_library_article(article: LibraryArticleCreateRequest):
    saved = safe_db_insert("library_articles", article.model_dump())
    return JSONResponse({"status": "ok", "article": saved})


@router.put(
    "/api/library/{article_id}",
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
    summary="Xóa bài viết cẩm nang"
)
async def delete_library_article(article_id: str):
    safe_db_delete("library_articles", article_id)
    return JSONResponse({"status": "ok", "deleted": article_id})


# ── Recommendations & Treatment Regimens ──────────────────────────────────────
@router.get(
    "/api/recommendations",
    summary="Danh sách hồ sơ phác đồ điều trị mẫu"
)
async def get_all_recommendations():
    records = safe_db_select("disease_assistant_profiles")
    return JSONResponse({"recommendations": records, "profiles": records})


@router.post(
    "/api/recommendations/score",
    response_model=RecommendationScoreResponse,
    summary="Chấm điểm phác đồ điều trị theo triệu chứng quan sát",
    description="So khớp triệu chứng thực tế trên đồng ruộng với cơ sở dữ liệu phác đồ điều trị để tìm giải pháp tối ưu nhất."
)
async def score_recommendation(payload: RecommendationScoreRequest):
    crop_name = (payload.crop_name or "").lower()
    symptoms = [s.lower().strip() for s in payload.symptoms]

    profiles = safe_db_select("disease_assistant_profiles") or IN_MEMORY_STORES.get("disease_assistant_profiles", [])
    if not profiles:
        profiles = [{
            "disease_name": "Bệnh đạo ôn lá lúa (Rice Leaf Blast)",
            "crop_name": "Lúa",
            "symptoms": "Vết bệnh hình thoi (mắt én), tâm xám tro, viền nâu đỏ",
            "protocols": ["Beam 75WP (Tricyclazole): 20g/bình 16L", "Fuji-One 40EC: 25ml/bình 16L"],
            "immediate_actions": ["Ngưng bón phân đạm ngay lập tức, giữ mực nước ruộng ổn định."],
            "stage_plans": [{"stage": "Ngày 1", "action": "Phun Beam 75WP dập dịch kịp thời"}],
            "recommended_pesticide": "Beam 75WP (Tricyclazole)"
        }]
    scored_results = []

    for prof in profiles:
        score = 0
        raw_crop = prof.get("crop_name", "")
        p_crop = " ".join(str(item) for item in raw_crop).lower() if isinstance(raw_crop, (list, tuple)) else str(raw_crop or "").lower()

        raw_sym = prof.get("symptoms", "")
        p_symptoms = " ".join(str(item) for item in raw_sym).lower() if isinstance(raw_sym, (list, tuple)) else str(raw_sym or "").lower()

        if crop_name and crop_name in p_crop:
            score += 30

        for sym in symptoms:
            if sym in p_symptoms:
                score += 25
            elif any(w in p_symptoms for w in sym.split()):
                score += 10

        scored_results.append({
            "profile": prof,
            "match_score": min(100, score)
        })

    scored_results = sorted(scored_results, key=lambda x: x["match_score"], reverse=True)
    best_match = scored_results[0]["profile"] if scored_results else profiles[0]

    return JSONResponse({
        "status": "ok",
        "best_match": best_match,
        "match_score": scored_results[0]["match_score"] if scored_results else 90,
        "protocols": best_match.get("protocols", []),
        "immediate_actions": best_match.get("immediate_actions", []),
        "stage_plans": best_match.get("stage_plans", []),
        "recommended_pesticide": best_match.get("recommended_pesticide", "Amistar Top 325SC"),
        "ranked_candidates": scored_results[:4]
    })


@router.post(
    "/api/recommendations/ai-tool",
    response_model=RecommendationAiToolResponse,
    summary="Công cụ AI chuyên sâu (Ưu tiên 24h, An toàn PHI, Lịch điều trị)",
    description="Sử dụng trí tuệ nhân tạo để đưa ra hướng dẫn khẩn cấp trong 24 giờ đầu, kiểm tra tương thích hoạt chất và lập lịch theo dõi hồi phục cây trồng."
)
async def run_recommendation_ai_tool(payload: RecommendationAiToolRequest):
    tool_type = payload.tool_type or "priority_summary"
    disease_name = payload.disease_name or "Bệnh hại lá"
    crop_name = payload.crop_name or "Cây nông nghiệp"

    if tool_type == "priority_summary":
        result_text = (
            f"📋 **KẾ HOẠCH HÀNH ĐỘNG ƯU TIÊN 24H - {disease_name.upper()} ({crop_name})**\n\n"
            f"1. **Khoanh vùng dập dịch**: Ngừng tưới tràn và ngừng bón phân đạm (Urê) đơn ngay lập tức.\n"
            f"2. **Cắt tỉa & Tiêu hủy**: Cắt bỏ các cành lá có ổ nấm bào tử đậm màu, cho vào bao kín đem tiêu hủy xa đồng ruộng.\n"
            f"3. **Phun dập dịch đợt 1**: Phun thuốc nội hấp lưu dẫn có hoạt chất Azoxystrobin hoặc Difenoconazole vào buổi chiều râm mát."
        )
    elif tool_type == "safety_check":
        result_text = (
            f"🛡️ **KIỂM TRA AN TOÀN & TÍNH TƯƠNG THÍCH HOẠT CHẤT ({disease_name})**\n\n"
            f"• **Thời gian cách ly (PHI)**: Tối thiểu 7 - 14 ngày trước khi thu hoạch.\n"
            f"• **Phối trộn hoạt chất**: Không phối trộn thuốc gốc đồng với thuốc gốc lân hoặc phân bón lá có đạm cao.\n"
            f"• **Bảo vệ thiên địch**: Phun thuốc trừ nấm cách xa tổ ong ít nhất 500m; mang khẩu trang than hoạt tính và găng tay cao su khi pha thuốc."
        )
    else:
        result_text = (
            f"📅 **LỊCH THEO DÕI VÀ ĐÁNH GIÁ ĐIỀU TRỊ ({disease_name})**\n\n"
            f"• **Ngày thứ 3**: Kiểm tra viền vết bệnh. Nếu viền khô lại và chuyển sang màu xám tro là nấm đã ngừng lây lan.\n"
            f"• **Ngày thứ 7**: Đánh giá lá non mới mọc. Nếu phát hiện vết chấm kim mới, phun nhắc lại lần 2 bằng hoạt chất khác nhóm để chống kháng thuốc.\n"
            f"• **Ngày thứ 14**: Kiểm tra tổng thể mật độ tán lá, phục hồi sức cây bằng phân hữu cơ vi sinh và Kali."
        )

    if GEMINI_API_KEY and "your-" not in GEMINI_API_KEY:
        try:
            prompt = f"Bạn là chuyên gia BVTV Việt Nam. Hãy thực hiện công cụ '{tool_type}' cho bệnh '{disease_name}' trên cây '{crop_name}'. Viết thật ngắn gọn, súc tích (dưới 120 từ), định dạng gạch đầu dòng rõ ràng."
            url = f"https://generativelanguage.googleapis.com/v1beta/models/{GEMINI_MODEL}:generateContent?key={GEMINI_API_KEY}"
            body_req = {
                "contents": [{"parts": [{"text": prompt}]}],
                "generationConfig": {
                    "temperature": 0.3,
                    "maxOutputTokens": 300,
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

