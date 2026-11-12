#!/usr/bin/env python3
"""
AgriTech Platform — Vietnam Official Pesticides & Pest Map Importer
Crawl/Import chính thức từ danh mục Cục Bảo vệ Thực vật — Bộ NN&PTNT.
Đẩy trực tiếp qua REST API:
  - POST /api/pesticides/bulk-import
  - POST /api/map/zones/bulk-import
"""

import sys
import os
import json
import urllib.request
import urllib.error

CURRENT_DIR = os.path.dirname(os.path.abspath(__file__))
APP_DIR = os.path.join(CURRENT_DIR, "..", "app")
DATA_DIR = os.path.join(APP_DIR, "data")

PESTICIDES_JSON = os.path.join(DATA_DIR, "vietnam_pesticides_official.json")
ZONES_JSON = os.path.join(DATA_DIR, "vietnam_pest_map_zones.json")

API_BASE = os.getenv("AGRITECH_API_URL", "http://127.0.0.1:8000")


def post_json_api(endpoint: str, data: dict):
    url = f"{API_BASE}{endpoint}"
    payload = json.dumps(data).encode("utf-8")
    req = urllib.request.Request(url, data=payload, headers={"Content-Type": "application/json"}, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=10) as response:
            return response.status, json.loads(response.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode("utf-8")
    except Exception as e:
        return 500, str(e)


def main():
    print("=" * 65)
    print("🌱 AGRITECH — NẠP DANH MỤC THUỐC BVTV & BẢN ĐỒ DỊCH HẠI VIỆT NAM")
    print("   Nguồn dữ liệu: Cục Bảo vệ Thực vật — Bộ Nông nghiệp & PTNT")
    print("=" * 65)

    if not os.path.exists(PESTICIDES_JSON):
        print(f"❌ Không tìm thấy file: {PESTICIDES_JSON}")
        sys.exit(1)

    with open(PESTICIDES_JSON, "r", encoding="utf-8") as f:
        pesticides_data = json.load(f)

    with open(ZONES_JSON, "r", encoding="utf-8") as f:
        zones_data = json.load(f)

    print(f"\n📦 Tìm thấy {len(pesticides_data)} loại thuốc BVTV chính thức.")
    print(f"🗺️  Tìm thấy {len(zones_data)} vùng quan trắc dịch tễ nông nghiệp.")

    # 1. Bulk import pesticides
    print(f"\n🚀 Đang gửi {len(pesticides_data)} thuốc qua POST {API_BASE}/api/pesticides/bulk-import ...")
    status, res = post_json_api("/api/pesticides/bulk-import", {"items": pesticides_data})
    if status == 200:
        print(f"✅ Import thành công {res.get('total_imported', len(pesticides_data))} thuốc vào cơ sở dữ liệu!")
    else:
        print(f"⚠️ Kết quả gửi API (HTTP {status}): {res}")

    # 2. Bulk import map zones
    print(f"\n🚀 Đang gửi {len(zones_data)} vùng bản đồ qua POST {API_BASE}/api/map/zones/bulk-import ...")
    status_zone, res_zone = post_json_api("/api/map/zones/bulk-import", {"zones": zones_data})
    if status_zone == 200:
        print(f"✅ Import thành công {res_zone.get('total_imported', len(zones_data))} trạm quan trắc bản đồ số!")
    else:
        print(f"⚠️ Kết quả gửi API (HTTP {status_zone}): {res_zone}")

    print("\n🎉 Hoàn thành nạp dữ liệu chuẩn Bộ NN&PTNT vào nền tảng AgriTech!")
    print("=" * 65)


if __name__ == "__main__":
    main()

