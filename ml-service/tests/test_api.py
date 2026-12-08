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
from app.api.v1.diagnosis import _validate_rice_leaf_image, _assess_image_quality  # noqa: E402


class TestAgriTechBackend(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.client = TestClient(main.app)
        res = cls.client.post(
            "/api/auth/login",
            json={"email": "thanhdt.243@gmail.com", "password": "", "is_quick_admin": True},
        )
        cls.admin_token = res.json().get("access_token", "") if res.status_code == 200 else ""
        cls.admin_headers = {"Authorization": f"Bearer {cls.admin_token}"}

    # ── 1. Health, Model & Rice Dictionary ───────────────────────────────────
    def test_health_and_model_status(self):
        r_health = self.client.get("/api/health")
        self.assertEqual(r_health.status_code, 200)
        self.assertEqual(r_health.json().get("status"), "healthy")

        r_model = self.client.get("/api/model/status")
        self.assertEqual(r_model.status_code, 200)

        r_diseases = self.client.get("/api/diseases")
        self.assertEqual(r_diseases.status_code, 200)
        self.assertEqual(len(r_diseases.json()), 9)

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

    def test_admin_authorized_routes(self):
        self.assertTrue(bool(self.admin_token))
        self.assertEqual(self.client.get("/api/auth/me", headers=self.admin_headers).status_code, 200)
        self.assertEqual(self.client.get("/api/admin/overview", headers=self.admin_headers).status_code, 200)
        self.assertEqual(self.client.get("/api/shop/orders", headers=self.admin_headers).status_code, 200)

    # ── 3. Recommendations & Rule-Based Scoring ──────────────────────────────
    def test_recommendations_and_rule_scoring(self):
        r_all = self.client.get("/api/recommendations")
        self.assertEqual(r_all.status_code, 200)
        self.assertEqual(r_all.json().get("total"), 9)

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


if __name__ == "__main__":
    unittest.main()
