"""Persistence layer using local SQLite with optional Supabase mirroring."""

import json
import os
import sqlite3
from pathlib import Path
from typing import Any, Dict, List, Optional

BASE_DIR = Path(__file__).resolve().parent.parent
BUNDLED_SAMPLES_DIR = BASE_DIR / "storage" / "samples"


def _resolve_writable_storage() -> Path:
    """Use backend/storage locally, or /tmp/prooflens_storage on read-only serverless FS."""
    if os.getenv("VERCEL") or os.getenv("AWS_LAMBDA_FUNCTION_NAME"):
        return Path("/tmp/prooflens_storage")
    candidate = BASE_DIR / "storage"
    try:
        candidate.mkdir(parents=True, exist_ok=True)
        probe = candidate / ".write_test"
        probe.write_text("ok", encoding="utf-8")
        probe.unlink(missing_ok=True)
        return candidate
    except OSError:
        return Path("/tmp/prooflens_storage")


STORAGE_DIR = _resolve_writable_storage()
UPLOADS_DIR = STORAGE_DIR / "uploads"
ARTIFACTS_DIR = STORAGE_DIR / "artifacts"
SAMPLES_DIR = STORAGE_DIR / "samples"
DB_PATH = STORAGE_DIR / "prooflens.db"

for _d in (STORAGE_DIR, UPLOADS_DIR, ARTIFACTS_DIR, SAMPLES_DIR):
    _d.mkdir(parents=True, exist_ok=True)


def _get_conn() -> sqlite3.Connection:
    conn = sqlite3.connect(str(DB_PATH))
    conn.row_factory = sqlite3.Row
    return conn


def init_db() -> None:
    """Initialize SQLite schema if not already present."""
    with _get_conn() as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS analyses (
                id TEXT PRIMARY KEY,
                filename TEXT NOT NULL,
                sha256 TEXT NOT NULL,
                created_at TEXT NOT NULL,
                assessment TEXT NOT NULL,
                assessment_level TEXT NOT NULL,
                ai_status TEXT NOT NULL,
                ai_likelihood REAL,
                ela_indicator_level TEXT NOT NULL,
                suspicious_region_count INTEGER NOT NULL,
                width INTEGER NOT NULL,
                height INTEGER NOT NULL,
                format TEXT NOT NULL,
                size_bytes INTEGER NOT NULL,
                duplicate_of_id TEXT,
                payload_json TEXT NOT NULL
            )
            """
        )
        conn.execute("CREATE INDEX IF NOT EXISTS idx_analyses_sha256 ON analyses(sha256)")
        conn.execute("CREATE INDEX IF NOT EXISTS idx_analyses_created ON analyses(created_at DESC)")
        conn.commit()


def find_existing_by_sha256(sha256: str) -> List[Dict[str, Any]]:
    """Return prior analysis summaries matching an identical SHA-256 digest."""
    init_db()
    with _get_conn() as conn:
        rows = conn.execute(
            """
            SELECT id, filename, created_at, assessment
            FROM analyses
            WHERE sha256 = ?
            ORDER BY created_at DESC
            """,
            (sha256,),
        ).fetchall()
    return [dict(r) for r in rows]


def save_artifact_file(relative_name: str, data: bytes) -> str:
    """Save binary image artifact under storage/artifacts and return relative name."""
    target = ARTIFACTS_DIR / relative_name
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_bytes(data)
    return relative_name


def save_analysis(record: Dict[str, Any]) -> None:
    """Persist an analysis record to SQLite (and optionally Supabase if configured)."""
    init_db()
    props = record["metadata"]["properties"]
    ai = record["ai_detection"]
    ela = record["ela"]
    integrity = record["integrity"]

    # Strip heavy base64 strings before saving JSON payload (artifacts are stored on disk)
    compact_record = json.loads(json.dumps(record))
    if "visualizations" in compact_record.get("ela", {}):
        compact_record["ela"]["visualizations"] = {}

    with _get_conn() as conn:
        conn.execute(
            """
            INSERT OR REPLACE INTO analyses (
                id, filename, sha256, created_at, assessment, assessment_level,
                ai_status, ai_likelihood, ela_indicator_level, suspicious_region_count,
                width, height, format, size_bytes, duplicate_of_id, payload_json
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                record["id"],
                record["filename"],
                integrity["sha256"],
                record["analyzed_at"],
                record["overall_assessment"]["label"],
                record["overall_assessment"]["level"],
                ai["status"],
                ai.get("ai_likelihood"),
                ela["indicator_level"],
                len(ela["suspicious_regions"]),
                props["width"],
                props["height"],
                props["format"],
                props["size_bytes"],
                integrity.get("previous_matches", [{}])[0].get("id")
                if integrity.get("previous_matches")
                else None,
                json.dumps(compact_record),
            ),
        )
        conn.commit()

    # Optional Supabase sync (non-blocking best-effort when credentials exist)
    supa_url = os.getenv("SUPABASE_URL", "").strip()
    supa_key = os.getenv("SUPABASE_KEY", "").strip()
    if supa_url and supa_key:
        try:
            from supabase import create_client  # type: ignore

            client = create_client(supa_url, supa_key)
            client.table("analyses").upsert(
                {
                    "id": record["id"],
                    "filename": record["filename"],
                    "sha256": integrity["sha256"],
                    "created_at": record["analyzed_at"],
                    "assessment": record["overall_assessment"]["label"],
                    "assessment_level": record["overall_assessment"]["level"],
                    "ai_status": ai["status"],
                    "ai_likelihood": ai.get("ai_likelihood"),
                }
            ).execute()
        except Exception:
            pass


def list_analyses(limit: int = 100) -> List[Dict[str, Any]]:
    """Return analysis history summaries ordered newest-first."""
    init_db()
    with _get_conn() as conn:
        rows = conn.execute(
            """
            SELECT id, filename, sha256, created_at, assessment, assessment_level,
                   ai_status, ai_likelihood, ela_indicator_level, suspicious_region_count,
                   width, height, format, size_bytes, duplicate_of_id
            FROM analyses
            ORDER BY created_at DESC
            LIMIT ?
            """,
            (limit,),
        ).fetchall()

    results = []
    for r in rows:
        item = dict(r)
        item["thumbnail_url"] = f"/api/artifacts/{item['id']}_thumb.png"
        results.append(item)
    return results


def get_analysis_by_id(analysis_id: str) -> Optional[Dict[str, Any]]:
    """Load full analysis record by ID including artifact URLs."""
    init_db()
    with _get_conn() as conn:
        row = conn.execute(
            "SELECT payload_json FROM analyses WHERE id = ?",
            (analysis_id,),
        ).fetchone()
    if not row:
        return None
    payload = json.loads(row["payload_json"])
    payload["artifacts"] = {
        "original_url": f"/api/artifacts/{analysis_id}_orig.png",
        "thumbnail_url": f"/api/artifacts/{analysis_id}_thumb.png",
        "ela_map_url": f"/api/artifacts/{analysis_id}_ela.png",
        "ela_heatmap_url": f"/api/artifacts/{analysis_id}_heatmap.png",
        "suspicious_regions_url": f"/api/artifacts/{analysis_id}_regions.png",
    }
    return payload


def delete_analysis_by_id(analysis_id: str) -> bool:
    """Delete an analysis record and its stored artifact files."""
    init_db()
    with _get_conn() as conn:
        cur = conn.execute("DELETE FROM analyses WHERE id = ?", (analysis_id,))
        conn.commit()
        deleted = cur.rowcount > 0

    for suffix in ("_orig.png", "_thumb.png", "_ela.png", "_heatmap.png", "_regions.png"):
        path = ARTIFACTS_DIR / f"{analysis_id}{suffix}"
        if path.exists():
            path.unlink(missing_ok=True)
    return deleted


def get_dashboard_stats() -> Dict[str, Any]:
    """Compute real aggregate statistics from the analyses database for the Dashboard."""
    init_db()
    with _get_conn() as conn:
        rows = conn.execute(
            """
            SELECT assessment, assessment_level, ai_status, ai_likelihood,
                   ela_indicator_level, created_at
            FROM analyses
            ORDER BY created_at ASC
            """
        ).fetchall()

    total = len(rows)
    potential_manipulation = 0
    ai_evaluated = 0
    ai_flagged = 0
    no_strong_indicators = 0
    inconclusive = 0

    by_day: Dict[str, Dict[str, int]] = {}

    for r in rows:
        level = r["assessment_level"]
        label = r["assessment"]
        if level == "warning" or "manipulation" in label.lower():
            potential_manipulation += 1
        elif level == "inconclusive" or "inconclusive" in label.lower():
            inconclusive += 1
        elif level == "clear":
            no_strong_indicators += 1

        if r["ai_status"] == "evaluated":
            ai_evaluated += 1
            if (r["ai_likelihood"] or 0) >= 50.0:
                ai_flagged += 1
        elif "ai-generated" in label.lower():
            ai_flagged += 1

        day = str(r["created_at"])[:10]
        if day not in by_day:
            by_day[day] = {"date": day, "total": 0, "flagged": 0, "clear": 0, "inconclusive": 0}
        by_day[day]["total"] += 1
        if level in ("warning", "danger"):
            by_day[day]["flagged"] += 1
        elif level == "clear":
            by_day[day]["clear"] += 1
        else:
            by_day[day]["inconclusive"] += 1

    return {
        "total_analyzed": total,
        "potential_manipulation_count": potential_manipulation,
        "ai_evaluated_count": ai_evaluated,
        "ai_flagged_count": ai_flagged,
        "no_strong_indicators_count": no_strong_indicators,
        "inconclusive_count": inconclusive,
        "timeline": list(by_day.values())[-14:],
        "breakdown": [
            {"name": "No Strong Indicators", "value": no_strong_indicators, "color": "#22C55E"},
            {"name": "Potential Manipulation", "value": potential_manipulation, "color": "#F59E0B"},
            {"name": "Possible AI Content", "value": ai_flagged, "color": "#EF4444"},
            {"name": "Inconclusive", "value": inconclusive, "color": "#06B6D4"},
        ],
    }
