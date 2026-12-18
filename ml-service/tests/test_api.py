"""
AgriTech OS — Automated Backend Test Suite
Chạy bằng:
    ml-service/.venv/bin/python -m unittest discover -s ml-service/tests -v
"""

import os
import sys
import unittest
from pathlib import Path
import numpy as np

ML_SERVICE_DIR = Path(__file__).resolve().parent.parent
if str(ML_SERVICE_DIR) not in sys.path:
    sys.path.insert(0, str(ML_SERVICE_DIR))

from fastapi.testclient import TestClient  # noqa: E402
import main  # noqa: E402
from app.core.security import create_access_token  # noqa: E402
from app.api.v1.diagnosis import _validate_rice_leaf_image, _assess_image_quality  # noqa: E402


class TestAgriTechBackend(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.client = TestClient(main.app)
        cls.admin_token = create_access_token({
            "sub": "adm-master-thanhdt",
            "email": "thanhdt.243@gmail.com",
            "role": "admin",
            "name": "KyleZera",
        })
        cls.admin_headers = {"Authorization": f"Bearer {cls.admin_token}"}

    # ── 1. Health, Model & Rice Dictionary ───────────────────────────────────
    def test_health_and_model_status(self):
        r_health = self.client.get("/api/health")
        self.assertEqual(r_health.status_code, 200)
        self.assertEqual(r_health.json().get("status"), "healthy")

        r_model = self.client.get("/api/model/status")
        self.assertEqual(r_model.status_code, 200)
        avail = r_model.json().get("available_models") or {}
        self.assertIn("rice", avail)
        self.assertIn("corn", avail)
        self.assertIn("tomato", avail)

        r_diseases = self.client.get("/api/diseases")
        self.assertEqual(r_diseases.status_code, 200)
        self.assertEqual(len(r_diseases.json()), 23)

    # ── 2. JWT Security Guards & OpenAPI HTTPBearer ──────────────────────────
    def test_protected_routes_require_jwt(self):
        self.assertEqual(self.client.get("/api/admin/overview").status_code, 401)
        self.assertEqual(self.client.get("/api/shop/orders").status_code, 401)
        self.assertEqual(
            self.client.post("/api/profile/update", json={"email": "x@y.com", "display_name": "X"}).status_code,
            401,
        )
        self.assertEqual(self.client.delete("/api/diagnoses/non-existent-id").status_code, 401)
        self.assertEqual(self.client.post("/api/pesticides/seed").status_code, 401)
        self.assertEqual(
            self.client.post("/api/community/posts", json={"title": "Test", "content": "Test content"}).status_code,
            401,
        )
        self.assertEqual(
            self.client.post(
                "/api/auth/change-password",
                json={"email": "x@y.com", "current_password": "old", "new_password": "newpassword123"},
            ).status_code,
            401,
        )

    def test_admin_authorized_routes(self):
        # Đảm bảo không thể bypass mật khẩu Admin qua cờ is_quick_admin rỗng
        r_bypass = self.client.post(
            "/api/auth/login",
            json={"email": "thanhdt.243@gmail.com", "password": "", "is_quick_admin": True},
        )
        self.assertEqual(r_bypass.status_code, 401)

        self.assertTrue(bool(self.admin_token))
        self.assertEqual(self.client.get("/api/auth/me", headers=self.admin_headers).status_code, 200)
        self.assertEqual(self.client.get("/api/admin/overview", headers=self.admin_headers).status_code, 200)
        self.assertEqual(self.client.get("/api/shop/orders", headers=self.admin_headers).status_code, 200)

    # ── 3. Recommendations & Rule-Based Scoring ──────────────────────────────
    def test_recommendations_and_rule_scoring(self):
        r_all = self.client.get("/api/recommendations")
        self.assertEqual(r_all.status_code, 200)
        self.assertEqual(r_all.json().get("total"), 23)

        r_score = self.client.post(
            "/api/recommendations/score",
            json={"crop_name": "Lúa", "symptoms": ["hình mắt én", "tâm xám tro"]},
        )
        self.assertEqual(r_score.status_code, 200)
        data = r_score.json()
        self.assertEqual(data["best_match"]["raw_label"], "Rice__LeafBlast")
        self.assertGreaterEqual(data["match_score"], 70)

        # Regression: "cháy bìa lá" không được khớp nhầm "không cháy bìa lá" của Rice__Healthy
        r_blb = self.client.post(
            "/api/recommendations/score",
            json={"crop_name": "Lúa", "symptoms": ["cháy bìa lá"]},
        )
        self.assertEqual(r_blb.status_code, 200)
        blb_data = r_blb.json()
        self.assertEqual(blb_data["best_match"]["raw_label"], "Rice__BacterialLeafBlight")
        ranked_labels = [c["profile"]["raw_label"] for c in blb_data.get("ranked_candidates", [])]
        self.assertNotIn("Rice__Healthy", ranked_labels)
        self.assertNotIn("Rice__LeafBlast", ranked_labels)

        r_tool = self.client.post(
            "/api/recommendations/ai-tool",
            json={"tool_type": "safety_check", "disease_name": "Bệnh đạo ôn lá lúa", "crop_name": "Lúa"},
        )
        self.assertEqual(r_tool.status_code, 200)
        self.assertTrue(len(r_tool.json().get("content", "")) > 20)

    # ── 4. Pesticides, Map Zones, Store & Phone Validation ───────────────────
    def test_pesticides_and_shop_catalog(self):
        r_pest = self.client.get("/api/pesticides")
        self.assertEqual(r_pest.status_code, 200)
        self.assertGreaterEqual(r_pest.json().get("total", 0), 1)

        r_shop = self.client.get("/api/shop/products")
        self.assertEqual(r_shop.status_code, 200)
        prods = r_shop.json().get("products", [])
        self.assertGreaterEqual(len(prods), 5)
        self.assertTrue(any(p.get("image_url", "").startswith("/products/") for p in prods))

    def test_shop_order_rejects_invalid_vn_phone(self):
        r_shop = self.client.get("/api/shop/products")
        first_id = r_shop.json()["products"][0]["id"]
        # Quá ngắn -> Pydantic trả 422
        r_short = self.client.post(
            "/api/shop/orders",
            json={
                "user_email": "test_phone@demo.com",
                "customer_name": "Test Farmer",
                "customer_phone": "12345",
                "shipping_address": "Đồng Tháp",
                "items": [{"product_id": first_id, "quantity": 1}],
            },
        )
        self.assertEqual(r_short.status_code, 422)

        # Đủ 10 số nhưng không bắt đầu bằng 0 -> Regex SĐT VN trả 400
        r_bad = self.client.post(
            "/api/shop/orders",
            json={
                "user_email": "test_phone@demo.com",
                "customer_name": "Test Farmer",
                "customer_phone": "1234567890",
                "shipping_address": "Đồng Tháp",
                "items": [{"product_id": first_id, "quantity": 1}],
            },
        )
        self.assertEqual(r_bad.status_code, 400)

    # ── 5. Preprocessing Gatekeeper & Image Quality Checks ───────────────────
    def test_leaf_gatekeeper_and_quality_checks(self):
        # Ảnh đỏ rực (phi thực vật) phải bị chặn
        red_graphic = np.zeros((256, 256, 3), dtype=np.uint8)
        red_graphic[:, :] = (20, 20, 230)  # BGR red
        ok_red, _, _ = _validate_rice_leaf_image(red_graphic)
        self.assertFalse(ok_red)

        # Ảnh lá xanh tự nhiên phải vượt qua gatekeeper
        green_leaf = np.zeros((256, 256, 3), dtype=np.uint8)
        green_leaf[:, :] = (40, 165, 60)  # BGR natural green
        ok_green, _, _ = _validate_rice_leaf_image(green_leaf)
        self.assertTrue(ok_green)

        # Ảnh tối đen phải bị đánh dấu quá tối
        dark_img = np.full((256, 256, 3), 10, dtype=np.uint8)
        q_dark = _assess_image_quality(dark_img)
        self.assertTrue(q_dark["is_too_dark"])
        self.assertLess(q_dark["mean_brightness"], 22.0)

    # ── 6. Order Lifecycle & Stock Restore on Cancel ─────────────────────────
    def test_shop_order_lifecycle_and_stock_restore(self):
        from app.core.database import safe_db_delete  # noqa: E402

        prods_before = self.client.get("/api/shop/products").json().get("products", [])
        target = next((p for p in prods_before if int(p.get("stock", 0)) >= 5), prods_before[0])
        prod_id = target["id"]
        stock_before = int(target.get("stock", 0))
        created_order_id = None

        try:
            r_create = self.client.post(
                "/api/shop/orders",
                json={
                    "user_email": "thanhdt.243@gmail.com",
                    "customer_name": "UnitTest Farmer",
                    "customer_phone": "0912345678",
                    "shipping_address": "Cần Thơ",
                    "items": [{"product_id": prod_id, "quantity": 2}],
                },
            )
            self.assertEqual(r_create.status_code, 201)
            order = r_create.json().get("order", {})
            created_order_id = order.get("id")
            self.assertTrue(bool(created_order_id))

            prods_after_order = self.client.get("/api/shop/products").json().get("products", [])
            stock_after_order = next(int(p.get("stock", 0)) for p in prods_after_order if p["id"] == prod_id)
            self.assertEqual(stock_after_order, stock_before - 2)

            # Hủy đơn có JWT -> trạng thái cancelled & hoàn lại đúng 2 sản phẩm vào kho
            r_cancel = self.client.post(
                f"/api/shop/orders/{created_order_id}/cancel",
                headers=self.admin_headers,
                json={"reason": "Unit test cleanup"},
            )
            self.assertEqual(r_cancel.status_code, 200)
            self.assertEqual(r_cancel.json().get("order", {}).get("status"), "cancelled")

            prods_after_cancel = self.client.get("/api/shop/products").json().get("products", [])
            stock_after_cancel = next(int(p.get("stock", 0)) for p in prods_after_cancel if p["id"] == prod_id)
            self.assertEqual(stock_after_cancel, stock_before)
        finally:
            if created_order_id:
                safe_db_delete("shop_orders", str(created_order_id))

    # ── 7. Community CRUD & JWT Authorization Flow ───────────────────────────
    def test_community_jwt_post_comment_vote_and_delete(self):
        # Thiếu JWT phải bị chặn 401
        self.assertEqual(
            self.client.post("/api/community/posts/fake-id/comments", json={"content": "hi"}).status_code,
            401,
        )
        self.assertEqual(
            self.client.post("/api/community/posts/fake-id/vote", json={"user_email": "x@y.com"}).status_code,
            401,
        )

        # Có JWT: tạo bài -> bình luận -> vote -> xóa sạch
        r_post = self.client.post(
            "/api/community/posts",
            headers=self.admin_headers,
            json={
                "title": "Unit test thảo luận đạo ôn lúa",
                "content": "Nội dung kiểm thử tự động diễn đàn cộng đồng AgriTech OS.",
                "topic": "Hỏi đáp",
                "tags": ["dao-on", "test"],
            },
        )
        self.assertEqual(r_post.status_code, 201)
        post_id = r_post.json()["post"]["id"]
        try:
            r_cmt = self.client.post(
                f"/api/community/posts/{post_id}/comments",
                headers=self.admin_headers,
                json={"content": "Phun Beam 75 WP sáng sớm rất hiệu quả."},
            )
            self.assertEqual(r_cmt.status_code, 201)
            self.assertEqual(len(r_cmt.json()["post"]["comments"]), 1)

            r_vote = self.client.post(
                f"/api/community/posts/{post_id}/vote",
                headers=self.admin_headers,
                json={"user_email": "thanhdt.243@gmail.com"},
            )
            self.assertEqual(r_vote.status_code, 200)
        finally:
            r_del = self.client.delete(f"/api/community/posts/{post_id}", headers=self.admin_headers)
            self.assertEqual(r_del.status_code, 200)

    # ── 8. Predict Endpoint Input Validation & Gatekeeper Rejection ──────────
    def test_predict_rejects_invalid_file_and_non_leaf_image(self):
        import cv2

        # File hỏng / không phải ảnh -> trả 400
        r_bad = self.client.post(
            "/api/predict",
            files={"file": ("broken.jpg", b"not-a-valid-image-bytes", "image/jpeg")},
        )
        self.assertEqual(r_bad.status_code, 400)

        # Ảnh đồ họa đỏ rực (phi thực vật) -> bị bộ lọc Gatekeeper từ chối (400 hoặc 422)
        red_img = np.zeros((256, 256, 3), dtype=np.uint8)
        red_img[:, :] = (20, 20, 230)
        ok_enc, png_buf = cv2.imencode(".png", red_img)
        self.assertTrue(ok_enc)
        r_red = self.client.post(
            "/api/predict",
            files={"file": ("red_graphic.png", png_buf.tobytes(), "image/png")},
        )
        self.assertIn(r_red.status_code, (400, 422))


if __name__ == "__main__":
    unittest.main()
