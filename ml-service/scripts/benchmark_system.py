"""
AgriTech OS — Automated System Benchmark (Latency, Concurrency, Gzip & HTTPS)
Dùng để đo đạc số liệu thực tế đưa vào Chương 3.4 (Đánh giá hiệu năng) của Đồ án tốt nghiệp.

Cách chạy (khi hệ thống đang chạy qua Nginx HTTPS trên OrbStack hoặc native):
    ml-service/.venv/bin/python ml-service/scripts/benchmark_system.py
"""

import argparse
import concurrent.futures
import re
import statistics
import time
from typing import Any, Dict, List, Tuple
import httpx


def percentile(sorted_vals: List[float], p: float) -> float:
    if not sorted_vals:
        return 0.0
    idx = min(len(sorted_vals) - 1, max(0, int(round((p / 100.0) * (len(sorted_vals) - 1)))))
    return sorted_vals[idx]


def bench_endpoint(
    client: httpx.Client,
    method: str,
    path: str,
    runs: int = 20,
    json_body: Dict[str, Any] | None = None,
) -> Dict[str, Any]:
    latencies_ms: List[float] = []
    ok_count = 0
    for _ in range(runs):
        t0 = time.perf_counter()
        if method == "POST":
            res = client.post(path, json=json_body)
        else:
            res = client.get(path)
        elapsed_ms = (time.perf_counter() - t0) * 1000.0
        latencies_ms.append(elapsed_ms)
        if 200 <= res.status_code < 300:
            ok_count += 1
    latencies_ms.sort()
    return {
        "endpoint": f"{method} {path}",
        "runs": runs,
        "success_pct": round((ok_count / runs) * 100.0, 1),
        "min_ms": round(latencies_ms[0], 2),
        "avg_ms": round(statistics.mean(latencies_ms), 2),
        "p50_ms": round(percentile(latencies_ms, 50), 2),
        "p95_ms": round(percentile(latencies_ms, 95), 2),
        "max_ms": round(latencies_ms[-1], 2),
    }


def bench_concurrency(base_url: str, path: str, workers: int = 20, reqs_per_worker: int = 5) -> Dict[str, Any]:
    total_reqs = workers * reqs_per_worker

    def _worker() -> Tuple[List[float], int]:
        times: List[float] = []
        ok = 0
        with httpx.Client(base_url=base_url, verify=False, timeout=15.0) as c:
            for _ in range(reqs_per_worker):
                t0 = time.perf_counter()
                r = c.get(path)
                times.append((time.perf_counter() - t0) * 1000.0)
                if r.status_code == 200:
                    ok += 1
        return times, ok

    t_start = time.perf_counter()
    all_times: List[float] = []
    total_ok = 0
    with concurrent.futures.ThreadPoolExecutor(max_workers=workers) as ex:
        for times, ok in ex.map(lambda _: _worker(), range(workers)):
            all_times.extend(times)
            total_ok += ok
    wall_s = time.perf_counter() - t_start
    all_times.sort()
    return {
        "path": path,
        "workers": workers,
        "total_reqs": total_reqs,
        "success_pct": round((total_ok / total_reqs) * 100.0, 1),
        "wall_s": round(wall_s, 3),
        "rps": round(total_reqs / max(wall_s, 1e-6), 1),
        "avg_ms": round(statistics.mean(all_times), 2),
        "p95_ms": round(percentile(all_times, 95), 2),
    }


def bench_gzip(base_url: str) -> List[Dict[str, Any]]:
    results: List[Dict[str, Any]] = []
    with httpx.Client(base_url=base_url, verify=False, timeout=15.0) as c:
        html_res = c.get("/", headers={"Accept-Encoding": "identity"})
        m = re.search(r'src="(/assets/index-[^"]+\.js)"', html_res.text)
        targets = [
            ("Frontend HTML (/)", "/"),
            ("API Pesticide Catalog (/api/pesticides)", "/api/pesticides"),
            ("API 9 Rice Diseases (/api/diseases)", "/api/diseases"),
        ]
        if m:
            targets.insert(1, (f"Main JS Bundle ({m.group(1)})", m.group(1)))

        for label, path in targets:
            r_raw = c.get(path, headers={"Accept-Encoding": "identity"})
            r_gz = c.get(path, headers={"Accept-Encoding": "gzip"})
            raw_bytes = len(r_raw.content)
            # Dùng num_bytes_downloaded để đo chính xác số byte nén thực sự đi qua mạng (kể cả khi Transfer-Encoding: chunked)
            wire_bytes = int(r_gz.headers.get("content-length") or r_gz.num_bytes_downloaded or len(r_gz.content))
            enc = r_gz.headers.get("content-encoding", "none")
            saving_pct = round((1.0 - (wire_bytes / max(raw_bytes, 1))) * 100.0, 1) if enc == "gzip" else 0.0
            results.append({
                "resource": label,
                "encoding": enc,
                "raw_kb": round(raw_bytes / 1024.0, 2),
                "gzip_kb": round(wire_bytes / 1024.0, 2),
                "saving_pct": saving_pct,
            })
    return results


def main() -> None:
    parser = argparse.ArgumentParser(description="AgriTech OS Performance Benchmark")
    parser.add_argument("--base-url", default="https://127.0.0.1:8443", help="Base HTTPS URL (Nginx Gateway)")
    parser.add_argument("--http-url", default="http://127.0.0.1:8088", help="Base HTTP URL (301 redirect check)")
    parser.add_argument("--runs", type=int, default=20, help="Số lượt đo tuần tự mỗi endpoint")
    args = parser.parse_args()

    print(f"\n# AGRITECH OS — PERFORMANCE & NETWORK BENCHMARK ({args.base_url})\n")

    # 1. HTTP -> HTTPS 301 Redirect Check
    with httpx.Client(follow_redirects=False, timeout=10.0) as c_http:
        r_redir = c_http.get(f"{args.http_url}/")
        print(f"- **HTTP -> HTTPS Redirect:** `{r_redir.status_code}` -> `{r_redir.headers.get('location')}` (`Server: {r_redir.headers.get('server')}`)")

    # 2. Sequential Latency Table
    print(f"\n## 1. Độ trễ API tuần tự ({args.runs} lượt/endpoint qua Nginx HTTPS)\n")
    print("| Endpoint | Thành công | Min (ms) | Avg (ms) | P50 (ms) | P95 (ms) | Max (ms) |")
    print("|---|---:|---:|---:|---:|---:|---:|")
    with httpx.Client(base_url=args.base_url, verify=False, timeout=20.0) as c:
        endpoints = [
            ("GET", "/", None),
            ("GET", "/api/health", None),
            ("GET", "/api/diseases", None),
            ("GET", "/api/pesticides", None),
            ("GET", "/api/shop/products", None),
            ("POST", "/api/recommendations/score", {"crop_name": "Lúa", "symptoms": ["cháy bìa lá"]}),
        ]
        for method, path, body in endpoints:
            row = bench_endpoint(c, method, path, runs=args.runs, json_body=body)
            print(
                f"| `{row['endpoint']}` | {row['success_pct']}% | {row['min_ms']} | "
                f"**{row['avg_ms']}** | {row['p50_ms']} | **{row['p95_ms']}** | {row['max_ms']} |"
            )

    # 3. Concurrency Load Test
    print("\n## 2. Kiểm thử tải đồng thời (20 luồng × 5 request = 100 request qua Nginx HTTPS)\n")
    print("| Endpoint | Luồng đồng thời | Tổng request | Thành công | Thông lượng (req/s) | Avg (ms) | P95 (ms) |")
    print("|---|---:|---:|---:|---:|---:|---:|")
    for path in ("/api/health", "/api/diseases"):
        c_row = bench_concurrency(args.base_url, path, workers=20, reqs_per_worker=5)
        print(
            f"| `GET {c_row['path']}` | {c_row['workers']} | {c_row['total_reqs']} | "
            f"{c_row['success_pct']}% | **{c_row['rps']}** | {c_row['avg_ms']} | **{c_row['p95_ms']}** |"
        )

    # 4. Gzip Compression Ratio
    print("\n## 3. Hiệu quả nén băng thông Gzip trên Nginx\n")
    print("| Tài nguyên | Encoding | Gốc (KB) | Sau nén Gzip (KB) | Giảm băng thông |")
    print("|---|---|---:|---:|---:|")
    for g in bench_gzip(args.base_url):
        print(f"| {g['resource']} | `{g['encoding']}` | {g['raw_kb']} | **{g['gzip_kb']}** | **-{g['saving_pct']}%** |")
    print()


if __name__ == "__main__":
    main()
