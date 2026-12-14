"""Automated API tests for ProofLens backend."""

import io
import sys
from pathlib import Path

import pytest
from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app import create_app


@pytest.fixture
def client():
    app = create_app()
    app.config["TESTING"] = True
    with app.test_client() as c:
        yield c


def _make_jpeg_bytes(color=(40, 90, 160), size=(160, 120)) -> bytes:
    img = Image.new("RGB", size, color)
    buf = io.BytesIO()
    img.save(buf, format="JPEG", quality=92)
    return buf.getvalue()


def test_health_endpoint(client):
    resp = client.get("/api/health")
    assert resp.status_code == 200
    data = resp.get_json()
    assert data["status"] == "ok"
    assert "ai_detector" in data
    assert data["ai_detector"]["available"] is False


def test_metadata_and_ela_endpoints(client):
    jpg = _make_jpeg_bytes()
    resp_meta = client.post(
        "/api/metadata",
        data={"image": (io.BytesIO(jpg), "test.jpg")},
        content_type="multipart/form-data",
    )
    assert resp_meta.status_code == 200
    meta = resp_meta.get_json()
    assert meta["properties"]["format"] == "JPEG"
    assert len(meta["sha256"]) == 64

    resp_ela = client.post(
        "/api/ela",
        data={"image": (io.BytesIO(jpg), "test.jpg"), "quality": "85"},
        content_type="multipart/form-data",
    )
    assert resp_ela.status_code == 200
    ela = resp_ela.get_json()
    assert ela["quality_used"] == 85
    assert "ela_map" in ela["visualizations"]
    assert ela["signal_heuristics"]["is_ml_ai_detector"] is False


def test_invalid_file_rejected(client):
    resp = client.post(
        "/api/analyze",
        data={"image": (io.BytesIO(b"not an image"), "malware.txt")},
        content_type="multipart/form-data",
    )
    assert resp.status_code == 400
    assert "Unsupported file extension" in resp.get_json()["error"]


def test_full_analyze_history_pdf_and_delete(client):
    samples_resp = client.get("/api/samples")
    assert samples_resp.status_code == 200
    samples = samples_resp.get_json()["samples"]
    assert len(samples) >= 3

    sample_bytes = client.get(samples[1]["url"]).data  # demo_spliced_composite.jpg
    analyze_resp = client.post(
        "/api/analyze",
        data={"image": (io.BytesIO(sample_bytes), "demo_spliced_composite.jpg")},
        content_type="multipart/form-data",
    )
    assert analyze_resp.status_code == 200
    result = analyze_resp.get_json()
    aid = result["id"]
    assert result["ai_detection"]["available"] is False
    assert len(result["ela"]["suspicious_regions"]) >= 1

    # History contains the record
    hist_resp = client.get("/api/history")
    assert hist_resp.status_code == 200
    ids = [item["id"] for item in hist_resp.get_json()["items"]]
    assert aid in ids

    # PDF report downloads properly
    pdf_resp = client.get(f"/api/report/{aid}")
    assert pdf_resp.status_code == 200
    assert pdf_resp.mimetype == "application/pdf"
    assert pdf_resp.data[:4] == b"%PDF"

    # Delete cleans up record
    del_resp = client.delete(f"/api/history/{aid}")
    assert del_resp.status_code == 200
    assert client.get(f"/api/history/{aid}").status_code == 404


def test_compare_endpoint(client):
    img_a = _make_jpeg_bytes((30, 80, 140), (120, 120))
    img_b = _make_jpeg_bytes((200, 60, 40), (120, 120))
    resp = client.post(
        "/api/compare",
        data={
            "image_a": (io.BytesIO(img_a), "a.jpg"),
            "image_b": (io.BytesIO(img_b), "b.jpg"),
        },
        content_type="multipart/form-data",
    )
    assert resp.status_code == 200
    comp = resp.get_json()
    assert comp["identical_bytes"] is False
    assert "ssim" in comp["metrics"]
    assert "difference_heatmap" in comp["visualizations"]
