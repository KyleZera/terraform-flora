import json
import os
import uuid
from typing import Any, Dict, List, Optional
from fastapi import APIRouter, HTTPException, Depends, status
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field

from app.core.config import MASTER_ADMIN_EMAIL  # pyrefly: ignore[missing-import] # type: ignore
from app.core.security import require_authenticated_user  # pyrefly: ignore[missing-import] # type: ignore
from app.core import database as db  # pyrefly: ignore[missing-import] # type: ignore
from app.core.database import (  # pyrefly: ignore[missing-import] # type: ignore
    safe_db_insert,
    utc_now_iso,
)

router = APIRouter(tags=["8. Agricultural Community & Discussion Forum"])

CACHE_DIR = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
POSTS_CACHE_FILE = os.path.join(CACHE_DIR, "community_posts_cache.json")

SEED_COMMUNITY_POSTS: List[Dict[str, Any]] = [
    {
        "id": "post-seed-1",
        "title": "Ruộng lúa ST25 giai đoạn 35 ngày xuất hiện vết chấm hình thoi màu nâu, có phải đạo ôn lá không?",
        "content": "Sáng nay đi thăm đồng thấy nhiều lá lúa có chấm nhỏ hình thoi, giữa màu xám tro viền nâu. Mấy hôm nay trời âm u có sương mù nhiều. Xin hỏi bà con và chuyên gia nên phun thuốc gì và có cần ngưng bón Urê không?",
        "topic": "Sâu bệnh cây trồng",
        "tags": ["st25", "dao-on", "hoi-dap"],
        "author_name": "Nguyễn Văn An",
        "author_email": "farmer.an@gmail.com",
        "author_role": "User",
        "upvotes": 14,
        "upvoted_by": [],
        "created_at": "2026-12-05T07:30:00Z",
        "comments": [
            {
                "id": "cmt-seed-1",
                "author_name": "KS. Trần Minh Khôi",
                "author_email": "expert.khoi@agritech.vn",
                "author_role": "Expert",
                "content": "Đúng dấu hiệu đặc trưng của bệnh Đạo ôn lá (Pyricularia oryzae) rồi anh nhé! Anh cần ngưng ngay phân đạm Urê, giữ mực nước ruộng ổn định 3–5cm và phun sớm Beam 75 WP (Tricyclazole) hoặc Filia 525 SE vào sáng sớm khi hết sương.",
                "created_at": "2026-12-05T08:10:00Z",
            }
        ],
    },
    {
        "id": "post-seed-2",
        "title": "Chia sẻ kinh nghiệm giữ lá đòng xanh sạch bệnh giai đoạn trỗ bông vụ Đông Xuân",
        "content": "Vụ trước mình áp dụng bón cân đối NPK 20-20-15 kết hợp phun bổ sung Kali-Silic ở giai đoạn làm đòng thấy lá lúa đứng hẳn, giảm rõ rệt bạc lá và đốm nâu khi gặp mưa trái mùa. Bà con có thêm mẹo nào hay cùng chia sẻ nhé!",
        "topic": "Kỹ thuật canh tác",
        "tags": ["la-dong", "kali-silic", "kinh-nghiem"],
        "author_name": "Lê Hữu Phước",
        "author_email": "phuoc.dongthap@gmail.com",
        "author_role": "User",
        "upvotes": 21,
        "upvoted_by": [],
        "created_at": "2026-12-04T14:20:00Z",
        "comments": [
            {
                "id": "cmt-seed-2",
                "author_name": "KyleZera",
                "author_email": "thanhdt.243@gmail.com",
                "author_role": "Admin",
                "content": "Rất hữu ích! Bà con cũng có thể xem thêm dự báo khung giờ phun thuốc 5 ngày ở mục Bản đồ Dịch tễ để chọn ngày ít mưa gió trước khi phun.",
                "created_at": "2026-12-04T15:05:00Z",
            }
        ],
    },
    {
        "id": "post-seed-3",
        "title": "Phân biệt nhanh bệnh Bạc lá vi khuẩn và Cháy bìa lá do thiếu Kali?",
        "content": "Mép lá lúa nhà mình bị vàng cháy từ chóp xuống, làm sao phân biệt được là do vi khuẩn Xanthomonas hay do thiếu phân để mua đúng thuốc tránh tốn tiền ạ?",
        "topic": "Hỏi đáp",
        "tags": ["bac-la", "vi-khuan", "tu-van"],
        "author_name": "Phạm Thị Hoa",
        "author_email": "hoa.cantho@gmail.com",
        "author_role": "User",
        "upvotes": 9,
        "upvoted_by": [],
        "created_at": "2026-12-03T10:15:00Z",
        "comments": [
            {
                "id": "cmt-seed-3",
                "author_name": "KS. Trần Minh Khôi",
                "author_email": "expert.khoi@agritech.vn",
                "author_role": "Expert",
                "content": "Chị cắt ngang đoạn lá bệnh ngâm vào ly nước trong: nếu thấy dịch đục trắng sữa chảy ra từ vết cắt là Bạc lá vi khuẩn (cần phun Kasumin 2SL hoặc Starner 20WP). Chị cũng có thể chụp ảnh tải lên mục Chẩn Đoán AI để hệ thống nhận diện nhanh!",
                "created_at": "2026-12-03T11:00:00Z",
            }
        ],
    },
    {
        "id": "post-seed-4",
        "title": "Lưu ý nguyên tắc 4 Đúng và thời gian cách ly PHI trước thu hoạch nông sản",
        "content": "Nhắc nhẹ bà con gần ngày thu hoạch lúa, ngô hay cà chua tuyệt đối tuân thủ thời gian cách ly (thường 7–14 ngày tùy hoạt chất) để đảm bảo an toàn sức khỏe và đạt chuẩn thu mua nông sản sạch.",
        "topic": "Thuốc BVTV",
        "tags": ["4-dung", "phi", "an-toan"],
        "author_name": "KyleZera",
        "author_email": "thanhdt.243@gmail.com",
        "author_role": "Admin",
        "upvotes": 18,
        "upvoted_by": [],
        "created_at": "2026-12-02T09:00:00Z",
        "comments": [],
    },
    {
        "id": "post-seed-5",
        "title": "Lá ngô giai đoạn 45 ngày nổi nhiều ổ bào tử nâu đỏ hai mặt lá, xử lý gỉ sắt ngô thế nào?",
        "content": "Đồi ngô lai NK7328 nhà mình ở Mai Sơn mấy hôm nay sương nhiều, sáng ra chạm vào lá thấy dính bụi phấn nâu đỏ rải rác dọc phiến lá. Mình quét AI báo Bệnh gỉ sắt ngô (Corn Common Rust), xin hỏi nên dùng Nativo 750 WG hay Tilt Super 300 EC thì hiệu quả hơn ạ?",
        "topic": "Sâu bệnh cây trồng",
        "tags": ["ngo", "gi-sat-ngo", "nativo"],
        "author_name": "Lò Văn Hùng",
        "author_email": "hung.sonla@gmail.com",
        "author_role": "User",
        "upvotes": 16,
        "upvoted_by": [],
        "created_at": "2026-12-06T08:15:00Z",
        "comments": [
            {
                "id": "cmt-seed-5",
                "author_name": "KS. Trần Minh Khôi",
                "author_email": "expert.khoi@agritech.vn",
                "author_role": "Expert",
                "content": "Đúng triệu chứng Gỉ sắt ngô (Puccinia sorghi) rồi anh nhé! Anh phun sớm Nativo 750 WG (6–8g/bình 16L) hoặc luân phiên Tilt Super 300 EC (12–15ml/bình 16L) phun ướt đều 2 mặt lá vào sáng sớm. Nếu có vết cháy dài hình điếu xì gà kèm theo thì luân phiên thêm Ridomil Gold 68 WG.",
                "created_at": "2026-12-06T09:00:00Z",
            }
        ],
    },
    {
        "id": "post-seed-6",
        "title": "Vườn cà chua ở Đơn Dương gặp sương mù sáng sớm bị vết úng nước xanh xám, cách chặn mốc sương?",
        "content": "Mấy ngày nay trời mát ẩm có mưa phùn, lá cà chua bắt đầu xuất hiện mảng úng nước màu xanh xám, lật mặt dưới thấy lớp mốc trắng mịn. Xin bà con kinh nghiệm phun chặn bệnh mốc sương (Phytophthora) để không lây sang chùm quả non!",
        "topic": "Sâu bệnh cây trồng",
        "tags": ["ca-chua", "moc-suong", "phytocide"],
        "author_name": "Nguyễn Thị Mai",
        "author_email": "mai.lamdong@gmail.com",
        "author_role": "User",
        "upvotes": 23,
        "upvoted_by": [],
        "created_at": "2026-12-07T06:45:00Z",
        "comments": [
            {
                "id": "cmt-seed-6",
                "author_name": "KS. Trần Minh Khôi",
                "author_email": "expert.khoi@agritech.vn",
                "author_role": "Expert",
                "content": "Mốc sương cà chua lây rất nhanh khi ẩm độ > 85%. Chị cần ngưng tưới phun mưa lên tán lá (chỉ tưới gốc buổi sáng), tỉa bỏ lá già sát gốc bị bệnh nặng cho vào bao kín rồi phun ngay Phytocide 50 WP (Dimethomorph) hoặc Envio 250 SC / Thalonil 75 WP theo nguyên tắc 4 đúng nhé!",
                "created_at": "2026-12-07T07:20:00Z",
            }
        ],
    },
]


def _sync_post_to_supabase(post: Dict[str, Any]) -> None:
    if db.is_supabase_connected and db.supabase_client:
        try:
            row = {k: post.get(k) for k in ("id", "title", "content", "topic", "tags", "author_name", "author_email", "author_role", "upvotes", "upvoted_by", "created_at") if k in post}
            db.supabase_client.table("community_posts").upsert(row).execute()
        except Exception:
            pass


def _sync_comment_to_supabase(post_id: str, cmt: Dict[str, Any]) -> None:
    if db.is_supabase_connected and db.supabase_client:
        try:
            row = {
                "id": cmt.get("id"),
                "post_id": post_id,
                "author_name": cmt.get("author_name"),
                "author_email": cmt.get("author_email"),
                "author_role": cmt.get("author_role"),
                "content": cmt.get("content"),
                "created_at": cmt.get("created_at"),
            }
            db.supabase_client.table("community_comments").upsert(row).execute()
        except Exception:
            pass


def _load_posts() -> List[Dict[str, Any]]:
    if db.is_supabase_connected and db.supabase_client:
        try:
            p_res = db.supabase_client.table("community_posts").select("*").order("created_at", desc=True).limit(100).execute()
            if p_res and isinstance(p_res.data, list):
                if len(p_res.data) == 0:
                    for seed in SEED_COMMUNITY_POSTS:
                        _sync_post_to_supabase(seed)
                        for c in (seed.get("comments") or []):
                            _sync_comment_to_supabase(seed["id"], c)
                    return list(SEED_COMMUNITY_POSTS)
                c_res = db.supabase_client.table("community_comments").select("*").order("created_at", desc=False).limit(500).execute()
                cmt_by_post: Dict[str, List[Dict[str, Any]]] = {}
                for c in (c_res.data if c_res and isinstance(c_res.data, list) else []):
                    cmt_by_post.setdefault(str(c.get("post_id")), []).append(c)
                merged = []
                for p in p_res.data:
                    item = dict(p)
                    item["comments"] = cmt_by_post.get(str(p.get("id")), [])
                    merged.append(item)
                return merged
        except Exception:
            pass
    if os.path.exists(POSTS_CACHE_FILE):
        try:
            with open(POSTS_CACHE_FILE, "r", encoding="utf-8") as f:
                data = json.load(f)
                if isinstance(data, list):
                    return data
        except Exception:
            pass
    _save_posts(SEED_COMMUNITY_POSTS)
    return list(SEED_COMMUNITY_POSTS)


def _save_posts(posts: List[Dict[str, Any]]) -> None:
    try:
        with open(POSTS_CACHE_FILE, "w", encoding="utf-8") as f:
            json.dump(posts, f, ensure_ascii=False, indent=2)
    except Exception:
        pass


class CreatePostRequest(BaseModel):
    title: str = Field(..., min_length=4, max_length=200)
    content: str = Field(..., min_length=5, max_length=3000)
    topic: str = Field("Hỏi đáp")
    tags: List[str] = Field(default_factory=list)
    author_name: str = Field("Nông dân")
    author_email: Optional[str] = ""
    author_role: str = Field("User")


class VotePostRequest(BaseModel):
    user_email: str = Field(..., min_length=1)


class CreateCommentRequest(BaseModel):
    content: str = Field(..., min_length=1, max_length=1500)
    author_name: str = Field("Nông dân")
    author_email: Optional[str] = ""
    author_role: str = Field("User")


@router.get("/api/community/posts", summary="Danh sách bài viết cộng đồng nông nghiệp")
async def list_community_posts(
    topic: Optional[str] = None,
    q: Optional[str] = None,
    sort: Optional[str] = "latest",
):
    posts = _load_posts()
    result = list(posts)

    if topic and topic.lower() not in ("all", "tất cả"):
        tl = topic.strip().lower()
        if tl == "sâu bệnh cây trồng":
            result = [p for p in result if str(p.get("topic", "")).lower() in ("sâu bệnh cây trồng", "sâu bệnh lúa")]
        else:
            result = [p for p in result if str(p.get("topic", "")).lower() == tl]

    if q and q.strip():
        kw = q.strip().lower()
        result = [
            p for p in result
            if kw in str(p.get("title", "")).lower()
            or kw in str(p.get("content", "")).lower()
            or kw in str(p.get("author_name", "")).lower()
            or any(kw in str(t).lower() for t in (p.get("tags") or []))
        ]

    if sort == "popular":
        result.sort(key=lambda x: (int(x.get("upvotes", 0)), len(x.get("comments") or [])), reverse=True)
    else:
        result.sort(key=lambda x: str(x.get("created_at", "")), reverse=True)

    return JSONResponse({"status": "ok", "total": len(result), "posts": result})


@router.post("/api/community/posts", status_code=status.HTTP_201_CREATED, summary="Đăng bài thảo luận mới (Yêu cầu đăng nhập)")
async def create_community_post(
    payload: CreatePostRequest,
    current_user: Dict[str, Any] = Depends(require_authenticated_user),
):
    posts = _load_posts()
    caller_email = str(current_user.get("email") or payload.author_email or "").strip().lower()
    caller_name = payload.author_name.strip() or str(current_user.get("name") or "Nông dân")
    caller_role = "Admin" if caller_email == MASTER_ADMIN_EMAIL or str(current_user.get("role", "")).lower() == "admin" else (payload.author_role or str(current_user.get("role") or "User"))
    new_post = {
        "id": f"post-{uuid.uuid4().hex[:8]}",
        "title": payload.title.strip(),
        "content": payload.content.strip(),
        "topic": payload.topic.strip() or "Hỏi đáp",
        "tags": [t.strip().lstrip("#") for t in payload.tags if t.strip()][:5],
        "author_name": caller_name,
        "author_email": caller_email,
        "author_role": caller_role,
        "upvotes": 1,
        "upvoted_by": [caller_email] if caller_email else [],
        "created_at": utc_now_iso(),
        "comments": [],
    }
    posts.insert(0, new_post)
    _save_posts(posts)
    _sync_post_to_supabase(new_post)
    return JSONResponse({"status": "ok", "post": new_post}, status_code=201)


@router.post("/api/community/posts/{post_id}/vote", summary="Upvote / Bỏ upvote bài viết (Yêu cầu đăng nhập)")
async def toggle_vote_post(
    post_id: str,
    payload: VotePostRequest,
    current_user: Dict[str, Any] = Depends(require_authenticated_user),
):
    posts = _load_posts()
    target = next((p for p in posts if str(p.get("id")) == post_id), None)
    if not target:
        raise HTTPException(status_code=404, detail="Không tìm thấy bài viết.")

    voter = str(current_user.get("email") or payload.user_email).strip().lower()
    voters = list(target.get("upvoted_by") or [])
    if voter in voters:
        voters.remove(voter)
        target["upvotes"] = max(0, int(target.get("upvotes", 0)) - 1)
    else:
        voters.append(voter)
        target["upvotes"] = int(target.get("upvotes", 0)) + 1
    target["upvoted_by"] = voters
    _save_posts(posts)
    _sync_post_to_supabase(target)
    return JSONResponse({"status": "ok", "post": target})


@router.post("/api/community/posts/{post_id}/comments", status_code=status.HTTP_201_CREATED, summary="Bình luận bài viết (Yêu cầu đăng nhập)")
async def add_comment_to_post(
    post_id: str,
    payload: CreateCommentRequest,
    current_user: Dict[str, Any] = Depends(require_authenticated_user),
):
    posts = _load_posts()
    target = next((p for p in posts if str(p.get("id")) == post_id), None)
    if not target:
        raise HTTPException(status_code=404, detail="Không tìm thấy bài viết.")

    caller_email = str(current_user.get("email") or payload.author_email or "").strip().lower()
    caller_name = payload.author_name.strip() or str(current_user.get("name") or "Nông dân")
    caller_role = "Admin" if caller_email == MASTER_ADMIN_EMAIL or str(current_user.get("role", "")).lower() == "admin" else (payload.author_role or str(current_user.get("role") or "User"))
    new_cmt = {
        "id": f"cmt-{uuid.uuid4().hex[:8]}",
        "author_name": caller_name,
        "author_email": caller_email,
        "author_role": caller_role,
        "content": payload.content.strip(),
        "created_at": utc_now_iso(),
    }
    target.setdefault("comments", []).append(new_cmt)
    _save_posts(posts)
    _sync_comment_to_supabase(post_id, new_cmt)
    return JSONResponse({"status": "ok", "comment": new_cmt, "post": target}, status_code=201)


@router.delete("/api/community/posts/{post_id}", summary="Xóa bài viết cộng đồng (Tác giả hoặc Admin)")
async def delete_community_post(
    post_id: str,
    current_user: Dict[str, Any] = Depends(require_authenticated_user),
):
    posts = _load_posts()
    target = next((p for p in posts if str(p.get("id")) == post_id), None)
    if not target:
        raise HTTPException(status_code=404, detail="Không tìm thấy bài viết.")

    caller_email = str(current_user.get("email") or "").strip().lower()
    caller_role = str(current_user.get("role") or "").strip().lower()
    author_email = str(target.get("author_email") or "").strip().lower()
    if caller_email != MASTER_ADMIN_EMAIL and caller_role != "admin" and caller_email != author_email:
        raise HTTPException(status_code=403, detail="Bạn chỉ có thể xóa bài viết do chính mình đăng.")

    new_list = [p for p in posts if str(p.get("id")) != post_id]
    _save_posts(new_list)
    if db.is_supabase_connected and db.supabase_client:
        try:
            db.supabase_client.table("community_posts").delete().eq("id", post_id).execute()
        except Exception:
            pass
    safe_db_insert("admin_audit_logs", {
        "admin_name": "Community Moderation",
        "action": f"DELETE_COMMUNITY_POST: {target.get('title', '')[:60]}",
        "target_resource": "community_posts",
        "details": {"post_id": post_id},
        "status": "success",
        "created_at": utc_now_iso(),
    })
    return JSONResponse({"status": "ok", "deleted_id": post_id})
