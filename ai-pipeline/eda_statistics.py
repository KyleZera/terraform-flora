"""
Terraform Flora AI Native — EDA Statistics Script
ai-pipeline/eda_statistics.py

Computes dataset statistics for Rice Leaf Disease 9-class images.
Reports: class distribution, image dimensions, pixel statistics, 
CLAHE before/after comparison metrics.

Usage:
  python eda_statistics.py --dataset path/to/rice_leaf_disease/dataset --output eda_report.json
"""

import os
import json
import argparse
import sys
from pathlib import Path
from collections import Counter
from typing import Optional

try:
    import cv2
    import numpy as np
    HAS_CV2 = True
except ImportError:
    HAS_CV2 = False
    print("⚠️  OpenCV not installed. Install via: pip install opencv-python-headless")


def compute_image_stats(img: np.ndarray) -> dict:
    """Compute per-channel mean and std dev for a BGR image."""
    b, g, r = cv2.split(img)
    return {
        "height": img.shape[0],
        "width": img.shape[1],
        "channels": img.shape[2],
        "mean_bgr": [float(b.mean()), float(g.mean()), float(r.mean())],
        "std_bgr": [float(b.std()), float(g.std()), float(r.std())],
        "min": int(img.min()),
        "max": int(img.max()),
    }


def apply_bilateral_clahe(img: np.ndarray) -> np.ndarray:
    """Apply bilateral filter + CLAHE (same as ml-service preprocess_image)."""
    filtered = cv2.bilateralFilter(img, d=5, sigmaColor=75, sigmaSpace=75)
    lab = cv2.cvtColor(filtered, cv2.COLOR_BGR2LAB)
    l, a, b = cv2.split(lab)
    clahe = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8))
    l_enhanced = clahe.apply(l)
    lab_enhanced = cv2.merge([l_enhanced, a, b])
    return cv2.cvtColor(lab_enhanced, cv2.COLOR_LAB2BGR)


def laplacian_variance(img: np.ndarray) -> float:
    """Measure image sharpness via Laplacian variance (higher = sharper)."""
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    return float(cv2.Laplacian(gray, cv2.CV_64F).var())


def analyze_dataset(dataset_path: Path, max_per_class: int = 20) -> dict:
    """
    Walk dataset directory (expected structure: dataset/ClassName/*.jpg),
    compute statistics for each class and overall.
    """
    if not dataset_path.exists():
        raise FileNotFoundError(f"Dataset path not found: {dataset_path}")

    class_dirs = sorted([d for d in dataset_path.iterdir() if d.is_dir()])
    if not class_dirs:
        raise ValueError(f"No class subdirectories found in: {dataset_path}")

    print(f"📂 Found {len(class_dirs)} classes in {dataset_path}")

    report = {
        "dataset_path": str(dataset_path),
        "num_classes": len(class_dirs),
        "classes": {},
        "overall": {}
    }

    all_heights, all_widths = [], []
    all_mean_brightness = []
    all_sharpness_before, all_sharpness_after = [], []
    class_counts = Counter()

    for cls_dir in class_dirs:
        cls_name = cls_dir.name
        image_files = list(cls_dir.glob("*.jpg")) + list(cls_dir.glob("*.png")) + list(cls_dir.glob("*.jpeg"))
        count = len(image_files)
        class_counts[cls_name] = count
        print(f"  📋 {cls_name}: {count} images")

        sample_stats = []
        for img_path in image_files[:max_per_class]:
            img = cv2.imread(str(img_path))
            if img is None:
                continue
            stats = compute_image_stats(img)
            sharpness_before = laplacian_variance(img)

            preprocessed = apply_bilateral_clahe(img)
            sharpness_after = laplacian_variance(preprocessed)
            preprocessed_stats = compute_image_stats(preprocessed)

            all_heights.append(stats["height"])
            all_widths.append(stats["width"])
            all_mean_brightness.append(float(np.mean(stats["mean_bgr"])))
            all_sharpness_before.append(sharpness_before)
            all_sharpness_after.append(sharpness_after)

            sample_stats.append({
                "file": img_path.name,
                "original": stats,
                "preprocessed_mean_bgr": preprocessed_stats["mean_bgr"],
                "sharpness_before": round(sharpness_before, 2),
                "sharpness_after": round(sharpness_after, 2),
                "sharpness_change_pct": round((sharpness_after - sharpness_before) / max(sharpness_before, 1e-6) * 100, 1)
            })

        report["classes"][cls_name] = {
            "count": count,
            "samples_analyzed": len(sample_stats),
            "sample_stats": sample_stats[:3]  # Save only first 3 for brevity
        }

    # Overall stats
    if all_heights:
        report["overall"] = {
            "total_images": sum(class_counts.values()),
            "class_distribution": dict(class_counts.most_common()),
            "imbalance_ratio": round(max(class_counts.values()) / max(min(class_counts.values()), 1), 2),
            "height_mean": round(float(np.mean(all_heights)), 1),
            "height_std": round(float(np.std(all_heights)), 1),
            "width_mean": round(float(np.mean(all_widths)), 1),
            "width_std": round(float(np.std(all_widths)), 1),
            "mean_brightness_avg": round(float(np.mean(all_mean_brightness)), 1),
            "sharpness_before_avg": round(float(np.mean(all_sharpness_before)), 2),
            "sharpness_after_avg": round(float(np.mean(all_sharpness_after)), 2),
            "sharpness_improvement_pct": round(
                (np.mean(all_sharpness_after) - np.mean(all_sharpness_before)) /
                max(np.mean(all_sharpness_before), 1e-6) * 100, 1
            )
        }

    return report


def print_summary(report: dict) -> None:
    """Print a human-readable summary of the EDA report."""
    print("\n" + "="*60)
    print("📊 TERRAFORM FLORA — EDA STATISTICS REPORT")
    print("="*60)
    
    overall = report.get("overall", {})
    if overall:
        print(f"Total images:     {overall.get('total_images', 0):,}")
        print(f"Number of classes: {report.get('num_classes', 0)}")
        print(f"Imbalance ratio:  {overall.get('imbalance_ratio', 1):.2f}x")
        print(f"\nImage dimensions:")
        print(f"  Height: {overall.get('height_mean', 0):.0f} ± {overall.get('height_std', 0):.0f} px")
        print(f"  Width:  {overall.get('width_mean', 0):.0f} ± {overall.get('width_std', 0):.0f} px")
        print(f"\nOpenCV Preprocessing Impact:")
        print(f"  Sharpness before CLAHE: {overall.get('sharpness_before_avg', 0):.2f}")
        print(f"  Sharpness after  CLAHE: {overall.get('sharpness_after_avg', 0):.2f}")
        print(f"  Improvement:            {overall.get('sharpness_improvement_pct', 0):+.1f}%")
        
        print(f"\nTop 5 classes by count:")
        for cls, cnt in list(overall.get('class_distribution', {}).items())[:5]:
            print(f"  {cls}: {cnt}")
    print("="*60)


def main():
    parser = argparse.ArgumentParser(description="Terraform Flora EDA Statistics")
    parser.add_argument("--dataset", "-d", required=True, help="Path to Rice Leaf Disease dataset directory")
    parser.add_argument("--output", "-o", default="eda_report.json", help="Output JSON report path")
    parser.add_argument("--max-per-class", type=int, default=20, help="Max images to analyze per class")
    args = parser.parse_args()

    if not HAS_CV2:
        print("❌ OpenCV required. Run: pip install opencv-python-headless")
        sys.exit(1)

    dataset_path = Path(args.dataset)
    try:
        report = analyze_dataset(dataset_path, args.max_per_class)
        print_summary(report)

        output_path = Path(args.output)
        with open(output_path, "w", encoding="utf-8") as f:
            json.dump(report, f, ensure_ascii=False, indent=2)
        print(f"\n✅ Full report saved: {output_path}")

    except (FileNotFoundError, ValueError) as e:
        print(f"❌ Error: {e}")
        sys.exit(1)


if __name__ == "__main__":
    main()
