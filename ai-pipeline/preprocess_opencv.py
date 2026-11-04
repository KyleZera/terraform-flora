"""
Terraform Flora AI Native — OpenCV Preprocessing Pipeline
ai-pipeline/preprocess_opencv.py

Demonstrates the preprocessing pipeline used by ml-service/main.py:
  1. Bilateral Filter (noise reduction, edge preservation)
  2. CLAHE on L channel (local contrast enhancement)

Usage:
  python preprocess_opencv.py --input path/to/image.jpg --output path/to/output.jpg
"""

import cv2
import numpy as np
import argparse
import sys
from pathlib import Path


def bilateral_filter(img: np.ndarray, d: int = 5, sigma_color: int = 75, sigma_space: int = 75) -> np.ndarray:
    """
    Apply bilateral filter to reduce noise while preserving edges.
    
    Args:
        img: BGR image array
        d: Diameter of each pixel neighborhood
        sigma_color: Filter sigma in color space
        sigma_space: Filter sigma in coordinate space
    
    Returns:
        Filtered BGR image
    """
    return cv2.bilateralFilter(img, d=d, sigmaColor=sigma_color, sigmaSpace=sigma_space)


def apply_clahe(img: np.ndarray, clip_limit: float = 2.0, tile_size: tuple = (8, 8)) -> np.ndarray:
    """
    Apply CLAHE (Contrast Limited Adaptive Histogram Equalization) on the L channel
    of the LAB color space to enhance local contrast without affecting dimensions.
    
    Args:
        img: BGR image array
        clip_limit: Threshold for contrast limiting
        tile_size: Size of grid for histogram equalization
    
    Returns:
        Contrast-enhanced BGR image (same dimensions as input)
    """
    # Convert BGR → LAB
    lab = cv2.cvtColor(img, cv2.COLOR_BGR2LAB)
    l_channel, a_channel, b_channel = cv2.split(lab)
    
    # Apply CLAHE to L channel only
    clahe = cv2.createCLAHE(clipLimit=clip_limit, tileGridSize=tile_size)
    l_enhanced = clahe.apply(l_channel)
    
    # Merge back and convert LAB → BGR
    lab_enhanced = cv2.merge([l_enhanced, a_channel, b_channel])
    return cv2.cvtColor(lab_enhanced, cv2.COLOR_LAB2BGR)


def preprocess_image(img: np.ndarray) -> np.ndarray:
    """
    Full preprocessing pipeline:
    1. Bilateral filter (d=5, sigmaColor=75, sigmaSpace=75)
    2. CLAHE on L channel in LAB space (clipLimit=2.0, tileGrid=8x8)
    
    Image dimensions are NOT changed.
    
    Args:
        img: BGR numpy array
    
    Returns:
        Preprocessed BGR numpy array (same shape)
    """
    assert img is not None and img.ndim == 3, "Input must be a 3-channel BGR image"
    original_shape = img.shape
    
    # Step 1: Bilateral filter
    filtered = bilateral_filter(img)
    
    # Step 2: CLAHE
    enhanced = apply_clahe(filtered)
    
    assert enhanced.shape == original_shape, "Preprocessing must not change image dimensions!"
    return enhanced


def save_comparison(original: np.ndarray, processed: np.ndarray, output_path: str) -> None:
    """Save side-by-side comparison of original and preprocessed images."""
    h1, w1 = original.shape[:2]
    h2, w2 = processed.shape[:2]
    
    # Resize to same height if different
    if h1 != h2:
        processed = cv2.resize(processed, (w2 * h1 // h2, h1))
    
    # Add labels
    font = cv2.FONT_HERSHEY_SIMPLEX
    orig_labeled = original.copy()
    proc_labeled = processed.copy()
    cv2.putText(orig_labeled, "ORIGINAL", (10, 30), font, 1, (0, 255, 0), 2)
    cv2.putText(proc_labeled, "PREPROCESSED", (10, 30), font, 1, (0, 255, 0), 2)
    
    comparison = np.hstack([orig_labeled, proc_labeled])
    cv2.imwrite(output_path, comparison)
    print(f"✅ Comparison saved: {output_path}")


def main():
    parser = argparse.ArgumentParser(description="Terraform Flora OpenCV Preprocessing Pipeline")
    parser.add_argument("--input", "-i", required=True, help="Input image path")
    parser.add_argument("--output", "-o", default="preprocessed.jpg", help="Output image path")
    parser.add_argument("--comparison", "-c", action="store_true", help="Save side-by-side comparison")
    args = parser.parse_args()
    
    # Load image
    img_path = Path(args.input)
    if not img_path.exists():
        print(f"❌ Image not found: {img_path}")
        sys.exit(1)
    
    img = cv2.imread(str(img_path))
    if img is None:
        print(f"❌ Could not read image: {img_path}")
        sys.exit(1)
    
    print(f"📸 Input image: {img_path} | Shape: {img.shape}")
    
    # Preprocess
    processed = preprocess_image(img)
    print(f"✅ Preprocessing complete | Output shape: {processed.shape}")
    
    if args.comparison:
        comp_path = f"{Path(args.output).stem}_comparison.jpg"
        save_comparison(img, processed, comp_path)
    
    # Save preprocessed image
    cv2.imwrite(args.output, processed)
    print(f"✅ Saved preprocessed image: {args.output}")
    
    # Print stats
    orig_mean = img.mean(axis=(0, 1))
    proc_mean = processed.mean(axis=(0, 1))
    print(f"📊 Mean pixel (BGR) — Original: {orig_mean.round(1)} | Processed: {proc_mean.round(1)}")


if __name__ == "__main__":
    main()
