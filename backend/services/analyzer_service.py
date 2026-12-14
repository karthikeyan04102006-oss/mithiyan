"""Full forensic analysis orchestration service."""

import uuid
from datetime import datetime, timezone
from io import BytesIO
from typing import Any, Dict

from PIL import Image

from models.ai_detector import get_ai_detector
from services.ela_service import run_ela_analysis
from services.metadata_service import extract_metadata
from services.storage_service import (
    ARTIFACTS_DIR,
    find_existing_by_sha256,
    save_analysis,
)
from utils.hashing import compute_dhash, compute_sha256


def _synthesize_overall_assessment(
    metadata: Dict[str, Any],
    ela: Dict[str, Any],
    ai_result: Dict[str, Any],
) -> Dict[str, str]:
    """Synthesize conservative, non-deterministic forensic assessment label and explanation."""
    matched_ai_tags = metadata["summary"].get("matched_ai_keywords", [])
    matched_editors = metadata["summary"].get("matched_editing_software", [])
    meta_warnings = [f for f in metadata.get("findings", []) if f.get("severity") == "warning"]
    ela_level = ela["indicator_level"]
    region_count = len(ela["suspicious_regions"])

    # 1. Validated AI model detection (or explicit AI provenance metadata)
    if ai_result.get("available") and (ai_result.get("ai_likelihood") or 0.0) >= 60.0:
        return {
            "label": "Possible AI-generated content",
            "level": "danger",
            "explanation": (
                f"The configured AI detection model ({ai_result['model_name']}) estimated an AI likelihood of "
                f"{ai_result['ai_likelihood']}%. Treat model output as an indicator alongside metadata and ELA."
            ),
        }

    if matched_ai_tags:
        return {
            "label": "Possible AI-generated content",
            "level": "danger",
            "explanation": (
                f"Embedded metadata explicitly references AI tool keyword(s) ({', '.join(matched_ai_tags)}). "
                "Note: metadata tags can also be edited or stripped."
            ),
        }

    # 2. Manipulation indicators (ELA + region localization + metadata anomalies)
    if ela_level == "elevated" or (region_count >= 1 and len(meta_warnings) >= 1):
        return {
            "label": "Potential manipulation indicators detected",
            "level": "warning",
            "explanation": (
                f"Forensic checks found {region_count} localized anomaly region(s) in ELA/noise residuals"
                + (
                    f" and {len(meta_warnings)} metadata warning(s) (e.g., editing software or timestamp mismatch)."
                    if meta_warnings
                    else "."
                )
                + " These indicators suggest possible post-processing or splicing and warrant manual inspection."
            ),
        }

    # 3. Inconclusive / mixed / mild signals
    if ela_level == "moderate" or len(matched_editors) > 0 or len(meta_warnings) > 0:
        return {
            "label": "Inconclusive",
            "level": "inconclusive",
            "explanation": (
                "Some mild compression variance or editing metadata was observed without strong multi-region "
                "splicing signatures. Findings are inconclusive and could result from normal export or resizing."
            ),
        }

    # 4. No strong manipulation indicators
    return {
        "label": "No strong manipulation indicators detected",
        "level": "clear",
        "explanation": (
            "Error Level Analysis residuals appear relatively uniform and no conflicting editing metadata "
            "was flagged. Note that absence of indicators does not guarantee the image is unedited."
        ),
    }


def _save_image_artifacts(analysis_id: str, image_bytes: bytes, ela_visuals: Dict[str, str]) -> Dict[str, str]:
    """Persist original preview PNG, thumbnail PNG, and ELA visualization PNGs to disk."""
    import base64

    with Image.open(BytesIO(image_bytes)) as img:
        rgb = img.convert("RGB")
        # Save capped-size original preview PNG for viewer & PDF
        preview = rgb.copy()
        preview.thumbnail((1400, 1400), Image.Resampling.LANCZOS)
        preview.save(ARTIFACTS_DIR / f"{analysis_id}_orig.png", format="PNG")

        thumb = rgb.copy()
        thumb.thumbnail((360, 360), Image.Resampling.LANCZOS)
        thumb.save(ARTIFACTS_DIR / f"{analysis_id}_thumb.png", format="PNG")

    mapping = {
        "ela_map": f"{analysis_id}_ela.png",
        "ela_heatmap": f"{analysis_id}_heatmap.png",
        "suspicious_regions_overlay": f"{analysis_id}_regions.png",
    }
    for key, fname in mapping.items():
        data_uri = ela_visuals.get(key, "")
        if "," in data_uri:
            raw = base64.b64decode(data_uri.split(",", 1)[1])
            (ARTIFACTS_DIR / fname).write_bytes(raw)

    return {
        "original_url": f"/api/artifacts/{analysis_id}_orig.png",
        "thumbnail_url": f"/api/artifacts/{analysis_id}_thumb.png",
        "ela_map_url": f"/api/artifacts/{analysis_id}_ela.png",
        "ela_heatmap_url": f"/api/artifacts/{analysis_id}_heatmap.png",
        "suspicious_regions_url": f"/api/artifacts/{analysis_id}_regions.png",
    }


def run_full_analysis(
    image_bytes: bytes,
    filename: str,
    ela_quality: int = 90,
) -> Dict[str, Any]:
    """Execute complete forensic verification pipeline and persist results."""
    analysis_id = uuid.uuid4().hex[:12]
    analyzed_at = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S UTC")

    sha256 = compute_sha256(image_bytes)
    previous_matches = find_existing_by_sha256(sha256)

    with Image.open(BytesIO(image_bytes)) as img:
        dhash = compute_dhash(img)

    metadata = extract_metadata(image_bytes, filename=filename)
    ela = run_ela_analysis(image_bytes, quality=ela_quality, include_images=True)

    detector = get_ai_detector()
    ai_detection = detector.predict(image_bytes)

    overall = _synthesize_overall_assessment(metadata, ela, ai_detection)
    artifacts = _save_image_artifacts(analysis_id, image_bytes, ela.get("visualizations", {}))

    record: Dict[str, Any] = {
        "id": analysis_id,
        "filename": filename,
        "analyzed_at": analyzed_at,
        "overall_assessment": overall,
        "ai_detection": ai_detection,
        "ela": ela,
        "metadata": metadata,
        "integrity": {
            "sha256": sha256,
            "dhash": dhash,
            "previously_analyzed": len(previous_matches) > 0,
            "previous_matches": previous_matches[:5],
        },
        "artifacts": artifacts,
    }

    save_analysis(record)
    return record
