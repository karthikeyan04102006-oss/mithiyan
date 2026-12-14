"""Error Level Analysis (ELA) and OpenCV/Scikit-learn local forensic region analysis."""

import base64
from io import BytesIO
from typing import Any, Dict, List, Tuple

import cv2
import numpy as np
from PIL import Image, ImageChops, ImageEnhance

try:
    from sklearn.ensemble import IsolationForest
except ImportError:
    IsolationForest = None


def _pil_to_base64_png(image: Image.Image) -> str:
    """Encode a PIL Image as a base64 data URI (PNG)."""
    buf = BytesIO()
    image.save(buf, format="PNG")
    encoded = base64.b64encode(buf.getvalue()).decode("ascii")
    return f"data:image/png;base64,{encoded}"


def _bgr_to_base64_png(bgr: np.ndarray) -> str:
    """Encode an OpenCV BGR uint8 array as a base64 data URI (PNG)."""
    ok, buf = cv2.imencode(".png", bgr)
    if not ok:
        raise RuntimeError("Failed to encode PNG artifact.")
    encoded = base64.b64encode(buf.tobytes()).decode("ascii")
    return f"data:image/png;base64,{encoded}"


def _detect_suspicious_regions(
    bgr_orig: np.ndarray,
    ela_raw_rgb: np.ndarray,
    grid_rows: int = 12,
    grid_cols: int = 12,
) -> Tuple[List[Dict[str, Any]], np.ndarray, Dict[str, Any]]:
    """Analyze local ELA residuals and Laplacian noise variance across spatial grid cells.

    Uses robust MAD z-scores and Scikit-learn IsolationForest on per-block forensic
    features to localize anomalous regions relative to the rest of the image.
    """
    h, w = bgr_orig.shape[:2]
    gray = cv2.cvtColor(bgr_orig, cv2.COLOR_BGR2GRAY).astype(np.float32)

    # High-pass Laplacian residual captures local sensor/compression noise texture
    laplacian = np.abs(cv2.Laplacian(gray, cv2.CV_32F, ksize=3))
    ela_gray = np.mean(ela_raw_rgb.astype(np.float32), axis=2)

    # Adapt grid size for smaller images so cells stay at least ~24px
    rows = max(4, min(grid_rows, h // 24 or 4))
    cols = max(4, min(grid_cols, w // 24 or 4))

    cell_h = h / rows
    cell_w = w / cols

    blocks: List[Dict[str, Any]] = []
    feature_matrix: List[List[float]] = []

    for r in range(rows):
        y1 = int(round(r * cell_h))
        y2 = int(round((r + 1) * cell_h))
        for c in range(cols):
            x1 = int(round(c * cell_w))
            x2 = int(round((c + 1) * cell_w))
            if y2 <= y1 or x2 <= x1:
                continue

            ela_patch = ela_gray[y1:y2, x1:x2]
            lap_patch = laplacian[y1:y2, x1:x2]
            gray_patch = gray[y1:y2, x1:x2]

            ela_mean = float(np.mean(ela_patch))
            ela_p95 = float(np.percentile(ela_patch, 95))
            ela_std = float(np.std(ela_patch))
            noise_mean = float(np.mean(lap_patch))
            noise_std = float(np.std(lap_patch))
            luma_std = float(np.std(gray_patch))

            # Ratio of ELA error to local texture contrast avoids flagging plain sharp edges alone
            ela_contrast_ratio = ela_mean / (luma_std + 5.0)

            blocks.append(
                {
                    "row": r,
                    "col": c,
                    "x": x1,
                    "y": y1,
                    "width": x2 - x1,
                    "height": y2 - y1,
                    "ela_mean": ela_mean,
                    "ela_p95": ela_p95,
                    "noise_std": noise_std,
                    "ela_contrast_ratio": ela_contrast_ratio,
                }
            )
            feature_matrix.append([ela_mean, ela_p95, ela_std, noise_mean, noise_std, ela_contrast_ratio])

    features = np.asarray(feature_matrix, dtype=np.float32)

    # Robust z-score on ELA mean and noise variance
    ela_means = features[:, 0]
    ela_med = float(np.median(ela_means))
    ela_mad = float(np.median(np.abs(ela_means - ela_med))) + 1e-4
    ela_z = (ela_means - ela_med) / (1.4826 * ela_mad)

    noise_stds = features[:, 4]
    noise_med = float(np.median(noise_stds))
    noise_mad = float(np.median(np.abs(noise_stds - noise_med))) + 1e-4
    noise_z = np.abs(noise_stds - noise_med) / (1.4826 * noise_mad)

    # Multivariate anomaly score (IsolationForest when sklearn is available, NumPy robust distance fallback)
    iso_scores = np.zeros(len(blocks), dtype=np.float32)
    if len(blocks) >= 16 and float(np.std(features)) > 1e-6:
        if IsolationForest is not None:
            iso = IsolationForest(contamination=0.1, random_state=42, n_estimators=80)
            iso.fit(features)
            # decision_function: negative values are anomalies; invert so higher = more anomalous
            iso_scores = -iso.decision_function(features)
        else:
            med_vec = np.median(features, axis=0)
            mad_vec = np.median(np.abs(features - med_vec), axis=0) * 1.4826 + 1e-4
            z_mat = np.abs(features - med_vec) / mad_vec
            iso_scores = (np.mean(z_mat, axis=1) - 1.5).astype(np.float32) * 0.12

    # Identify candidate anomalous blocks (requires meaningful absolute ELA elevation too)
    global_ela_std = float(np.std(ela_means))
    flagged_blocks: List[Dict[str, Any]] = []
    for idx, blk in enumerate(blocks):
        combined_score = float(max(0.0, ela_z[idx]) * 0.65 + noise_z[idx] * 0.25 + max(0.0, iso_scores[idx]) * 4.0)
        is_ela_outlier = ela_z[idx] >= 2.6 and blk["ela_mean"] > max(3.5, ela_med + 2.0)
        is_multivariate_outlier = combined_score >= 3.4 and blk["ela_mean"] > max(3.0, ela_med * 1.45)

        if (is_ela_outlier or is_multivariate_outlier) and global_ela_std > 0.4:
            reasons = []
            if ela_z[idx] >= 2.6:
                reasons.append(f"elevated ELA residual (z={ela_z[idx]:.1f})")
            if noise_z[idx] >= 2.5:
                reasons.append(f"divergent local noise variance (z={noise_z[idx]:.1f})")
            if not reasons:
                reasons.append("multivariate block anomaly")

            flagged_blocks.append(
                {
                    **blk,
                    "ela_z": round(float(ela_z[idx]), 2),
                    "noise_z": round(float(noise_z[idx]), 2),
                    "anomaly_score": round(combined_score, 2),
                    "reason": "; ".join(reasons),
                }
            )

    # Sort highest anomaly first and keep top 8 non-redundant regions
    flagged_blocks.sort(key=lambda b: b["anomaly_score"], reverse=True)
    top_regions = flagged_blocks[:8]

    # Render annotated overlay image
    overlay = bgr_orig.copy()
    heat_layer = np.zeros_like(bgr_orig)

    for reg in top_regions:
        x1, y1 = reg["x"], reg["y"]
        x2, y2 = x1 + reg["width"], y1 + reg["height"]
        score = reg["anomaly_score"]
        color = (68, 68, 239) if score >= 5.0 else (11, 158, 245)  # BGR: Red or Amber
        cv2.rectangle(heat_layer, (x1, y1), (x2, y2), color, -1)
        cv2.rectangle(overlay, (x1, y1), (x2, y2), color, max(2, min(w, h) // 250))

    annotated = cv2.addWeighted(overlay, 1.0, heat_layer, 0.28, 0)

    # Label top boxes cleanly
    font_scale = max(0.42, min(w, h) / 1400.0)
    thickness = max(1, int(font_scale * 2))
    for i, reg in enumerate(top_regions, start=1):
        label = f"R{i} ({reg['anomaly_score']:.1f})"
        x1, y1 = reg["x"], max(18, reg["y"] - 6)
        cv2.putText(
            annotated,
            label,
            (x1 + 2, y1),
            cv2.FONT_HERSHEY_SIMPLEX,
            font_scale,
            (255, 255, 255),
            thickness + 2,
            cv2.LINE_AA,
        )
        cv2.putText(
            annotated,
            label,
            (x1 + 2, y1),
            cv2.FONT_HERSHEY_SIMPLEX,
            font_scale,
            (212, 182, 6),  # Cyan accent
            thickness,
            cv2.LINE_AA,
        )

    formatted_regions = [
        {
            "id": f"R{i}",
            "x": reg["x"],
            "y": reg["y"],
            "width": reg["width"],
            "height": reg["height"],
            "x_pct": round((reg["x"] / w) * 100, 1),
            "y_pct": round((reg["y"] / h) * 100, 1),
            "w_pct": round((reg["width"] / w) * 100, 1),
            "h_pct": round((reg["height"] / h) * 100, 1),
            "ela_mean": round(reg["ela_mean"], 2),
            "ela_p95": round(reg["ela_p95"], 2),
            "ela_z": reg["ela_z"],
            "noise_z": reg["noise_z"],
            "anomaly_score": reg["anomaly_score"],
            "reason": reg["reason"],
        }
        for i, reg in enumerate(top_regions, start=1)
    ]

    signal_stats = {
        "grid_dimensions": f"{cols}x{rows}",
        "total_blocks": len(blocks),
        "flagged_block_count": len(flagged_blocks),
        "global_laplacian_noise_std": round(float(np.std(laplacian)), 3),
        "block_ela_median": round(ela_med, 3),
        "block_ela_std": round(global_ela_std, 3),
    }

    return formatted_regions, annotated, signal_stats


def compute_frequency_heuristics(bgr_orig: np.ndarray) -> Dict[str, Any]:
    """Compute non-ML signal forensics (FFT high-frequency ratio & blockiness).

    Explicitly reported as heuristic signal measurements, NOT an AI-generated image detector.
    """
    gray = cv2.cvtColor(bgr_orig, cv2.COLOR_BGR2GRAY).astype(np.float32)
    h, w = gray.shape

    # 2D FFT radial spectral energy ratio
    f = np.fft.fft2(gray)
    fshift = np.fft.fftshift(f)
    magnitude = np.log1p(np.abs(fshift))

    cy, cx = h // 2, w // 2
    yy, xx = np.ogrid[:h, :w]
    dist = np.sqrt((yy - cy) ** 2 + (xx - cx) ** 2)
    max_r = np.sqrt(cy ** 2 + cx ** 2) + 1e-6
    norm_dist = dist / max_r

    high_freq_mask = norm_dist >= 0.45
    low_freq_mask = (norm_dist > 0.02) & (norm_dist < 0.25)

    high_energy = float(np.mean(magnitude[high_freq_mask])) if np.any(high_freq_mask) else 0.0
    low_energy = float(np.mean(magnitude[low_freq_mask])) if np.any(low_freq_mask) else 1.0
    hf_lf_ratio = high_energy / (low_energy + 1e-6)

    # 8x8 JPEG block boundary discontinuity metric
    if h >= 32 and w >= 32:
        v_diffs = np.abs(gray[:, 1:] - gray[:, :-1])
        boundary_cols = np.arange(7, w - 1, 8)
        interior_mask = np.ones(w - 1, dtype=bool)
        interior_mask[boundary_cols] = False
        b_energy = float(np.mean(v_diffs[:, boundary_cols])) if len(boundary_cols) else 0.0
        i_energy = float(np.mean(v_diffs[:, interior_mask])) if np.any(interior_mask) else 1.0
        jpeg_blockiness = b_energy / (i_energy + 1e-6)
    else:
        jpeg_blockiness = 1.0

    # Sharpness via Laplacian variance
    lap_var = float(cv2.Laplacian(gray, cv2.CV_32F).var())

    return {
        "is_ml_ai_detector": False,
        "disclaimer": "Signal-based heuristic metrics computed via OpenCV/NumPy. These are NOT trained AI-generation predictions.",
        "high_to_low_freq_ratio": round(hf_lf_ratio, 4),
        "jpeg_8x8_blockiness_ratio": round(jpeg_blockiness, 4),
        "laplacian_sharpness_variance": round(lap_var, 2),
    }


def run_ela_analysis(
    data: bytes,
    quality: int = 90,
    include_images: bool = True,
) -> Dict[str, Any]:
    """Perform Error Level Analysis (ELA) and suspicious region localization."""
    quality = max(50, min(98, int(quality)))

    with Image.open(BytesIO(data)) as img:
        orig_rgb = img.convert("RGB")

    # Resave in-memory at target JPEG quality
    resaved_buf = BytesIO()
    orig_rgb.save(resaved_buf, format="JPEG", quality=quality)
    resaved_buf.seek(0)
    with Image.open(resaved_buf) as resaved_img:
        resaved_rgb = resaved_img.convert("RGB")

    ela_raw = ImageChops.difference(orig_rgb, resaved_rgb)
    ela_np = np.asarray(ela_raw, dtype=np.float32)

    mean_error = float(np.mean(ela_np))
    std_error = float(np.std(ela_np))
    max_error = float(np.max(ela_np))
    p99_error = float(np.percentile(ela_np, 99))

    # Calibrated amplification for visual inspection
    extrema = ela_raw.getextrema()
    max_channel_diff = max(hi for (_, hi) in extrema) if extrema else 1
    scale = min(40.0, 255.0 / max(max_channel_diff, 1))
    ela_amplified = ImageEnhance.Brightness(ela_raw).enhance(scale)

    # OpenCV BGR representation for suspicious region localization & heatmap
    bgr_orig = cv2.cvtColor(np.asarray(orig_rgb), cv2.COLOR_RGB2BGR)
    regions, annotated_bgr, region_stats = _detect_suspicious_regions(bgr_orig, ela_np)

    # Colorized heatmap of ELA error intensity for clearer visual contrast
    ela_gray_u8 = np.clip(np.mean(ela_np, axis=2) * scale, 0, 255).astype(np.uint8)
    ela_heatmap_bgr = cv2.applyColorMap(ela_gray_u8, cv2.COLORMAP_INFERNO)

    freq_heuristics = compute_frequency_heuristics(bgr_orig)

    # Interpret ELA indicators conservatively (never claim proof)
    elevated_ela = len(regions) >= 2 or (std_error > 8.5 and p99_error > 35.0)
    minor_ela_variance = len(regions) == 1 or (std_error > 5.0 and p99_error > 22.0)

    if elevated_ela:
        ela_level = "elevated"
        ela_summary = (
            f"Detected {len(regions)} localized region(s) with elevated ELA or noise-residual "
            "divergence relative to surrounding areas. This warrants closer manual inspection, "
            "though high-contrast edges or prior recompression can also elevate ELA values."
        )
    elif minor_ela_variance:
        ela_level = "moderate"
        ela_summary = (
            "Mild localized compression or texture variance observed. No broad multi-region "
            "ELA anomalies detected; differences may reflect natural edge detail or standard re-encoding."
        )
    else:
        ela_level = "low"
        ela_summary = (
            "Error level residuals appear relatively uniform across the image. Note that uniform "
            "ELA does not rule out manipulation (e.g., if the entire image was heavily recompressed)."
        )

    result: Dict[str, Any] = {
        "quality_used": quality,
        "amplification_scale": round(scale, 2),
        "metrics": {
            "mean_error": round(mean_error, 3),
            "std_error": round(std_error, 3),
            "p99_error": round(p99_error, 3),
            "max_error": round(max_error, 1),
        },
        "indicator_level": ela_level,
        "summary": ela_summary,
        "suspicious_regions": regions,
        "region_stats": region_stats,
        "signal_heuristics": freq_heuristics,
    }

    if include_images:
        # Downscale preview artifacts if very large to keep payload responsive
        max_dim = 1200
        w, h = orig_rgb.size
        if max(w, h) > max_dim:
            ratio = max_dim / max(w, h)
            new_size = (max(1, int(w * ratio)), max(1, int(h * ratio)))
            ela_vis = ela_amplified.resize(new_size, Image.Resampling.BILINEAR)
            heat_vis = cv2.resize(ela_heatmap_bgr, new_size, interpolation=cv2.INTER_AREA)
            ann_vis = cv2.resize(annotated_bgr, new_size, interpolation=cv2.INTER_AREA)
        else:
            ela_vis = ela_amplified
            heat_vis = ela_heatmap_bgr
            ann_vis = annotated_bgr

        result["visualizations"] = {
            "ela_map": _pil_to_base64_png(ela_vis),
            "ela_heatmap": _bgr_to_base64_png(heat_vis),
            "suspicious_regions_overlay": _bgr_to_base64_png(ann_vis),
        }

    return result
