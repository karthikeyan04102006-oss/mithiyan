"""Two-image forensic similarity and difference comparison service."""

import base64
from io import BytesIO
from typing import Any, Dict

import cv2
import numpy as np
from PIL import Image

from utils.hashing import compute_dhash, compute_sha256, hamming_distance_hex


def _compute_ssim(gray_a: np.ndarray, gray_b: np.ndarray) -> float:
    """Compute mean Structural Similarity Index (SSIM) over two aligned grayscale images."""
    a = gray_a.astype(np.float64)
    b = gray_b.astype(np.float64)
    c1 = (0.01 * 255) ** 2
    c2 = (0.03 * 255) ** 2

    mu1 = cv2.GaussianBlur(a, (11, 11), 1.5)
    mu2 = cv2.GaussianBlur(b, (11, 11), 1.5)

    mu1_sq = mu1 * mu1
    mu2_sq = mu2 * mu2
    mu1_mu2 = mu1 * mu2

    sigma1_sq = cv2.GaussianBlur(a * a, (11, 11), 1.5) - mu1_sq
    sigma2_sq = cv2.GaussianBlur(b * b, (11, 11), 1.5) - mu2_sq
    sigma12 = cv2.GaussianBlur(a * b, (11, 11), 1.5) - mu1_mu2

    numerator = (2 * mu1_mu2 + c1) * (2 * sigma12 + c2)
    denominator = (mu1_sq + mu2_sq + c1) * (sigma1_sq + sigma2_sq + c2)
    ssim_map = numerator / (denominator + 1e-12)
    return float(np.clip(np.mean(ssim_map), -1.0, 1.0))


def _bgr_to_data_uri(bgr: np.ndarray) -> str:
    ok, buf = cv2.imencode(".png", bgr)
    if not ok:
        raise RuntimeError("Failed to encode comparison image.")
    return "data:image/png;base64," + base64.b64encode(buf.tobytes()).decode("ascii")


def compare_images(bytes_a: bytes, name_a: str, bytes_b: bytes, name_b: str) -> Dict[str, Any]:
    """Compare two images across cryptographic hash, perceptual hash, SSIM, histogram, and diff map."""
    sha_a = compute_sha256(bytes_a)
    sha_b = compute_sha256(bytes_b)
    identical_bytes = sha_a == sha_b

    with Image.open(BytesIO(bytes_a)) as img_a, Image.open(BytesIO(bytes_b)) as img_b:
        rgb_a = img_a.convert("RGB")
        rgb_b = img_b.convert("RGB")
        dim_a = rgb_a.size
        dim_b = rgb_b.size
        dhash_a = compute_dhash(rgb_a)
        dhash_b = compute_dhash(rgb_b)

    hamming = hamming_distance_hex(dhash_a, dhash_b)
    perceptual_similarity = round((1.0 - hamming / 64.0) * 100.0, 2)

    # Align dimensions for pixel/structural comparison (capped at 1024px max side for speed)
    target_w = min(1024, max(dim_a[0], dim_b[0]))
    target_h = int(round(target_w * (dim_a[1] / max(dim_a[0], 1))))
    if target_h > 1024:
        target_h = 1024
        target_w = max(1, int(round(target_h * (dim_a[0] / max(dim_a[1], 1)))))

    arr_a = cv2.cvtColor(np.asarray(rgb_a.resize((target_w, target_h), Image.Resampling.LANCZOS)), cv2.COLOR_RGB2BGR)
    arr_b = cv2.cvtColor(np.asarray(rgb_b.resize((target_w, target_h), Image.Resampling.LANCZOS)), cv2.COLOR_RGB2BGR)

    gray_a = cv2.cvtColor(arr_a, cv2.COLOR_BGR2GRAY)
    gray_b = cv2.cvtColor(arr_b, cv2.COLOR_BGR2GRAY)

    ssim_score = _compute_ssim(gray_a, gray_b)

    # HSV histogram correlation
    hsv_a = cv2.cvtColor(arr_a, cv2.COLOR_BGR2HSV)
    hsv_b = cv2.cvtColor(arr_b, cv2.COLOR_BGR2HSV)
    hist_a = cv2.calcHist([hsv_a], [0, 1], None, [32, 32], [0, 180, 0, 256])
    hist_b = cv2.calcHist([hsv_b], [0, 1], None, [32, 32], [0, 180, 0, 256])
    cv2.normalize(hist_a, hist_a)
    cv2.normalize(hist_b, hist_b)
    hist_corr = float(cv2.compareHist(hist_a, hist_b, cv2.HISTCMP_CORREL))

    # Pixelwise difference & heatmap
    abs_diff = cv2.absdiff(arr_a, arr_b)
    mean_abs_diff = float(np.mean(abs_diff))
    changed_pixels_pct = float(np.mean(np.max(abs_diff, axis=2) > 18) * 100.0)

    diff_gray = np.mean(abs_diff, axis=2)
    amp_diff = np.clip(diff_gray * 4.0, 0, 255).astype(np.uint8)
    diff_heatmap = cv2.applyColorMap(amp_diff, cv2.COLORMAP_TURBO)
    diff_overlay = cv2.addWeighted(arr_a, 0.55, diff_heatmap, 0.45, 0)

    if identical_bytes:
        verdict = "Exact byte-for-byte match"
    elif ssim_score >= 0.92 and perceptual_similarity >= 90:
        verdict = "Very high structural similarity (possible re-encode, crop/resize, or localized edit)"
    elif ssim_score >= 0.70 or perceptual_similarity >= 75:
        verdict = "Moderate visual similarity (shared composition or edited derivative)"
    else:
        verdict = "Low visual similarity (distinct scenes or heavily altered imagery)"

    return {
        "image_a": {"filename": name_a, "width": dim_a[0], "height": dim_a[1], "sha256": sha_a, "dhash": dhash_a},
        "image_b": {"filename": name_b, "width": dim_b[0], "height": dim_b[1], "sha256": sha_b, "dhash": dhash_b},
        "identical_bytes": identical_bytes,
        "dimensions_match": dim_a == dim_b,
        "metrics": {
            "ssim": round(ssim_score, 4),
            "ssim_percent": round(max(0.0, ssim_score) * 100.0, 2),
            "perceptual_hash_similarity": perceptual_similarity,
            "dhash_hamming_distance": hamming,
            "histogram_correlation": round(hist_corr, 4),
            "mean_pixel_difference": round(mean_abs_diff, 2),
            "changed_pixels_percent": round(changed_pixels_pct, 2),
        },
        "assessment": verdict,
        "visualizations": {
            "difference_heatmap": _bgr_to_data_uri(diff_heatmap),
            "difference_overlay": _bgr_to_data_uri(diff_overlay),
        },
    }
