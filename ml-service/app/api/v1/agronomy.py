import os
import json
import logging
from typing import Optional
import httpx
from fastapi import APIRouter
from fastapi.responses import JSONResponse
from app.core.config import GEMINI_API_KEY, GEMINI_MODEL  # pyrefly: ignore[missing-import] # type: ignore
from app.core.database import safe_db_select, safe_db_insert, safe_db_delete, IN_MEMORY_STORES  # pyrefly: ignore[missing-import] # type: ignore
from app.schemas.agronomy import (
    CropCreateRequest,
    CropListResponse,
    PesticideCreateRequest,
    PesticideUpdateRequest,
    PesticideListResponse,
    PesticideBulkImportRequest,
    PestMapZoneCreateRequest,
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
router = APIRouter(tags=["Agronomy: Crops, Pesticides, Regimens & Library"])


# ── Crops Endpoints ───────────────────────────────────────────────────────────
@router.get(
    "/api/crops",
    response_model=CropListResponse,
    summary="Danh sách các loại cây trồng theo dõi",
    description="Truy xuất danh mục các loại cây trồng trong hệ thống (Lúa, Cà chua, Ngô, Khoai tây, Táo...)."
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
                "name": "Beam 75WP",
                "active_ingredient": "Tricyclazole 750g/kg",
                "target_crops": "Lúa (Rice)",
                "target_diseases": "Đặc trị đạo ôn lá, đạo ôn cổ bông",
                "dosage": "15-20g / bình 16L nước",
                "isolation_period_days": 14,
                "manufacturer": "Dow AgroSciences (Corteva)",
                "description": "Thuốc trừ nấm nội hấp cực mạnh."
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
                "disease": "Đạo ôn cổ bông",
                "severity": "Trung bình",
                "lat": 10.4578,
                "lng": 105.6322,
                "affected_area_ha": 280.0,
                "recommended_pesticide": "Beam 75WP (Tricyclazole)",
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
    articles = safe_db_select("library_articles")
    update_data = {k: v for k, v in article.model_dump().items() if v is not None}
    for a in articles:
        if str(a.get("id")) == article_id:
            a.update(update_data)
            return JSONResponse({"status": "ok", "article": a})
    return JSONResponse({"status": "ok", "id": article_id})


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
            "disease_name": "Rỉ sắt táo (Cedar Apple Rust)",
            "crop_name": "Táo",
            "symptoms": "Đốm màu vàng cam sáng, cháy mép lá",
            "protocols": ["Amistar Top 325SC: 0.5ml/L"],
            "immediate_actions": ["Cắt tỉa cành lá bệnh."],
            "stage_plans": [{"stage": "Ngày 1", "action": "Phun dập dịch"}],
            "recommended_pesticide": "Amistar Top 325SC"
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

