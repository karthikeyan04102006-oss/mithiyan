"""REST API endpoints for ProofLens digital image verification."""

import os
from io import BytesIO
from pathlib import Path

import cv2
import numpy as np
import PIL
from flask import Blueprint, jsonify, request, send_file, send_from_directory
from werkzeug.utils import secure_filename

try:
    import sklearn
    _SKLEARN_VERSION = sklearn.__version__
except ImportError:
    _SKLEARN_VERSION = "numpy-fallback"

from models.ai_detector import get_ai_detector
from services.analyzer_service import run_full_analysis
from services.comparison_service import compare_images
from services.ela_service import run_ela_analysis
from services.metadata_service import extract_metadata
from services.report_service import build_forensic_pdf
from services.sample_service import ensure_sample_images, get_sample_path
from services.storage_service import (
    ARTIFACTS_DIR,
    delete_analysis_by_id,
    get_analysis_by_id,
    get_dashboard_stats,
    list_analyses,
)
from utils.file_validation import MAX_FILE_SIZE_BYTES, validate_image_bytes
from utils.hashing import compute_sha256

api_bp = Blueprint("api", __name__, url_prefix="/api")

MAX_MB = float(os.getenv("MAX_UPLOAD_MB", "15"))
MAX_BYTES = int(MAX_MB * 1024 * 1024) if MAX_MB > 0 else MAX_FILE_SIZE_BYTES


def _extract_uploaded_image(field_name: str = "image"):
    """Read and validate an uploaded image file from multipart/form-data."""
    if field_name not in request.files:
        return None, None, (jsonify({"error": f"Missing '{field_name}' file in request."}), 400)

    file = request.files[field_name]
    filename = secure_filename(file.filename or "") or "uploaded_image"
    raw_bytes = file.read()

    ok, err_msg, info = validate_image_bytes(raw_bytes, file.filename or filename, max_bytes=MAX_BYTES)
    if not ok:
        return None, None, (jsonify({"error": err_msg}), 400)

    return raw_bytes, (file.filename or filename, info), None


@api_bp.get("/health")
def health():
    """Return service health, library diagnostics, and AI model availability."""
    detector = get_ai_detector()
    return jsonify(
        {
            "status": "ok",
            "service": "ProofLens Forensic API",
            "ai_detector": {
                "available": detector.is_available(),
                "backend": detector.backend,
                "model_name": detector.name if detector.is_available() else None,
            },
            "libraries": {
                "opencv": cv2.__version__,
                "pillow": PIL.__version__,
                "numpy": np.__version__,
                "scikit_learn": _SKLEARN_VERSION,
            },
            "max_upload_mb": MAX_MB,
        }
    )


@api_bp.post("/analyze")
def analyze():
    """Run full forensic verification on an uploaded image."""
    raw_bytes, meta_tuple, error_resp = _extract_uploaded_image("image")
    if error_resp:
        return error_resp

    orig_filename, _ = meta_tuple
    try:
        quality = int(request.form.get("ela_quality", 90))
    except (TypeError, ValueError):
        quality = 90

    try:
        result = run_full_analysis(raw_bytes, filename=orig_filename, ela_quality=quality)
        return jsonify(result), 200
    except Exception as exc:
        return jsonify({"error": f"Forensic analysis failed: {exc}"}), 500


@api_bp.post("/metadata")
def metadata_only():
    """Extract metadata, properties, and SHA-256 hash without persisting a full case."""
    raw_bytes, meta_tuple, error_resp = _extract_uploaded_image("image")
    if error_resp:
        return error_resp

    orig_filename, _ = meta_tuple
    try:
        meta = extract_metadata(raw_bytes, filename=orig_filename)
        meta["sha256"] = compute_sha256(raw_bytes)
        return jsonify(meta), 200
    except Exception as exc:
        return jsonify({"error": f"Metadata extraction failed: {exc}"}), 500


@api_bp.post("/ela")
def ela_only():
    """Run Error Level Analysis on an uploaded image with configurable JPEG quality."""
    raw_bytes, _, error_resp = _extract_uploaded_image("image")
    if error_resp:
        return error_resp

    try:
        quality = int(request.form.get("quality", 90))
    except (TypeError, ValueError):
        return jsonify({"error": "Invalid 'quality' parameter. Must be an integer between 50 and 98."}), 400

    try:
        ela = run_ela_analysis(raw_bytes, quality=quality, include_images=True)
        return jsonify(ela), 200
    except Exception as exc:
        return jsonify({"error": f"ELA analysis failed: {exc}"}), 500


@api_bp.post("/compare")
def compare():
    """Compare two uploaded images for cryptographic, perceptual, and structural similarity."""
    bytes_a, meta_a, err_a = _extract_uploaded_image("image_a")
    if err_a:
        return err_a

    bytes_b, meta_b, err_b = _extract_uploaded_image("image_b")
    if err_b:
        return err_b

    name_a, _ = meta_a
    name_b, _ = meta_b

    try:
        comparison = compare_images(bytes_a, name_a, bytes_b, name_b)
        return jsonify(comparison), 200
    except Exception as exc:
        return jsonify({"error": f"Image comparison failed: {exc}"}), 500


@api_bp.get("/history")
def history_list():
    """Return dashboard statistics and recent analysis history."""
    try:
        limit = min(200, max(1, int(request.args.get("limit", 100))))
    except ValueError:
        limit = 100

    return jsonify(
        {
            "stats": get_dashboard_stats(),
            "items": list_analyses(limit=limit),
        }
    )


@api_bp.get("/history/<analysis_id>")
def history_detail(analysis_id: str):
    """Fetch a single stored analysis record."""
    record = get_analysis_by_id(analysis_id)
    if not record:
        return jsonify({"error": f"Analysis '{analysis_id}' not found."}), 404
    return jsonify(record), 200


@api_bp.delete("/history/<analysis_id>")
def history_delete(analysis_id: str):
    """Delete a stored analysis record and associated artifacts."""
    deleted = delete_analysis_by_id(analysis_id)
    if not deleted:
        return jsonify({"error": f"Analysis '{analysis_id}' not found."}), 404
    return jsonify({"deleted": True, "id": analysis_id}), 200


@api_bp.get("/report/<analysis_id>")
def download_report(analysis_id: str):
    """Generate and serve a downloadable PDF forensic report for an analysis ID."""
    record = get_analysis_by_id(analysis_id)
    if not record:
        return jsonify({"error": f"Analysis '{analysis_id}' not found."}), 404

    try:
        pdf_bytes = build_forensic_pdf(record)
        safe_stem = Path(record["filename"]).stem or analysis_id
        download_name = f"ProofLens_Report_{safe_stem}_{analysis_id}.pdf"
        return send_file(
            BytesIO(pdf_bytes),
            mimetype="application/pdf",
            as_attachment=True,
            download_name=download_name,
        )
    except Exception as exc:
        return jsonify({"error": f"PDF report generation failed: {exc}"}), 500


@api_bp.get("/artifacts/<path:filename>")
def serve_artifact(filename: str):
    """Serve stored PNG artifacts (thumbnails, ELA maps, region overlays)."""
    safe = Path(filename).name
    target = ARTIFACTS_DIR / safe
    if not target.is_file():
        return jsonify({"error": "Artifact not found."}), 404
    return send_from_directory(ARTIFACTS_DIR, safe)


@api_bp.get("/samples")
def list_samples():
    """Return metadata for clearly marked demo sample images."""
    return jsonify({"samples": ensure_sample_images()})


@api_bp.get("/samples/<sample_id>")
def get_sample(sample_id: str):
    """Serve a demo sample image file."""
    path = get_sample_path(sample_id)
    if not path:
        return jsonify({"error": "Sample image not found."}), 404
    return send_from_directory(path.parent, path.name)
