"""Metadata and EXIF forensic extraction service."""

from datetime import datetime
from io import BytesIO
from typing import Any, Dict, List

from PIL import ExifTags, Image

EDITING_SOFTWARE_KEYWORDS = (
    "photoshop",
    "gimp",
    "lightroom",
    "affinity",
    "illustrator",
    "canva",
    "snapseed",
    "picsart",
    "pixelmator",
    "capture one",
    "corel",
    "paint.net",
    "ffmpeg",
)

AI_METADATA_KEYWORDS = (
    "stable diffusion",
    "automatic1111",
    "comfyui",
    "midjourney",
    "dall-e",
    "dalle",
    "firefly",
    "novelai",
    "invokeai",
    "flux",
    "c2pa",
)


def _safe_str(value: Any, max_len: int = 300) -> str:
    """Convert EXIF/info values to readable truncated strings."""
    if isinstance(value, bytes):
        try:
            text = value.decode("utf-8", errors="replace").strip("\x00 ")
        except Exception:
            text = f"<{len(value)} bytes>"
    elif isinstance(value, tuple):
        text = ", ".join(_safe_str(v, 80) for v in value[:12])
    else:
        text = str(value)
    if len(text) > max_len:
        return text[: max_len - 3] + "..."
    return text


def _parse_exif_datetime(raw: str) -> datetime | None:
    """Parse standard EXIF timestamp format YYYY:MM:DD HH:MM:SS."""
    for fmt in ("%Y:%m:%d %H:%M:%S", "%Y-%m-%d %H:%M:%S", "%Y-%m-%dT%H:%M:%S"):
        try:
            return datetime.strptime(raw.strip()[:19], fmt)
        except ValueError:
            continue
    return None


def extract_metadata(data: bytes, filename: str = "") -> Dict[str, Any]:
    """Extract image properties, EXIF tags, PNG/XMP info, and consistency findings."""
    with Image.open(BytesIO(data)) as img:
        width, height = img.size
        fmt = (img.format or "UNKNOWN").upper()
        mode = img.mode
        has_icc = "icc_profile" in img.info

        exif_dict: Dict[str, str] = {}
        gps_dict: Dict[str, str] = {}
        raw_exif = img.getexif()

        if raw_exif:
            for tag_id, value in raw_exif.items():
                tag_name = ExifTags.TAGS.get(tag_id, f"Tag_{tag_id}")
                if tag_name == "GPSInfo":
                    try:
                        gps_ifd = raw_exif.get_ifd(ExifTags.IFD.GPSInfo)
                        for g_id, g_val in gps_ifd.items():
                            g_name = ExifTags.GPSTAGS.get(g_id, f"GPS_{g_id}")
                            gps_dict[g_name] = _safe_str(g_val)
                    except Exception:
                        gps_dict["RawGPS"] = _safe_str(value)
                else:
                    exif_dict[tag_name] = _safe_str(value)

            # Also check ExifIFD for DateTimeOriginal / Lens / Exposure fields
            try:
                exif_ifd = raw_exif.get_ifd(ExifTags.IFD.Exif)
                for tag_id, value in exif_ifd.items():
                    tag_name = ExifTags.TAGS.get(tag_id, f"Exif_{tag_id}")
                    if tag_name not in exif_dict:
                        exif_dict[tag_name] = _safe_str(value)
            except Exception:
                pass

        info_tags: Dict[str, str] = {}
        for k, v in img.info.items():
            if k in ("icc_profile", "exif"):
                continue
            info_tags[str(k)] = _safe_str(v, 500)

    # Check consistency and noteworthy findings
    findings: List[Dict[str, str]] = []
    software_val = exif_dict.get("Software") or info_tags.get("Software") or info_tags.get("software") or ""
    combined_meta_text = " ".join(
        [software_val] + [f"{k} {v}" for k, v in info_tags.items()] + [f"{k} {v}" for k, v in exif_dict.items()]
    ).lower()

    matched_editors = [kw for kw in EDITING_SOFTWARE_KEYWORDS if kw in combined_meta_text]
    matched_ai_tags = [kw for kw in AI_METADATA_KEYWORDS if kw in combined_meta_text]

    if matched_editors:
        findings.append(
            {
                "severity": "warning",
                "title": "Editing software signature in metadata",
                "detail": f"Metadata references image editing tool(s): {', '.join(matched_editors)}.",
            }
        )

    if matched_ai_tags:
        findings.append(
            {
                "severity": "warning",
                "title": "AI-related metadata tag present",
                "detail": f"Metadata contains AI generation/provenance keyword(s): {', '.join(matched_ai_tags)}.",
            }
        )

    if not exif_dict and not info_tags:
        findings.append(
            {
                "severity": "info",
                "title": "No EXIF or embedded metadata found",
                "detail": "Metadata may have been stripped by messaging apps, social platforms, screenshots, or export tools. Absence of EXIF is common and does not prove manipulation.",
            }
        )
    elif fmt == "JPEG" and not any(k in exif_dict for k in ("Make", "Model", "LensModel")):
        findings.append(
            {
                "severity": "info",
                "title": "Camera hardware tags absent",
                "detail": "JPEG contains limited metadata without camera Make/Model fields (typical of web exports, screenshots, or re-saved images).",
            }
        )

    dt_original = exif_dict.get("DateTimeOriginal")
    dt_modify = exif_dict.get("DateTime")
    if dt_original and dt_modify:
        parsed_orig = _parse_exif_datetime(dt_original)
        parsed_mod = _parse_exif_datetime(dt_modify)
        if parsed_orig and parsed_mod and parsed_mod < parsed_orig:
            findings.append(
                {
                    "severity": "warning",
                    "title": "Timestamp ordering inconsistency",
                    "detail": f"EXIF DateTime ({dt_modify}) precedes DateTimeOriginal ({dt_original}).",
                }
            )
        elif parsed_orig and parsed_mod and abs((parsed_mod - parsed_orig).total_seconds()) > 86400:
            findings.append(
                {
                    "severity": "info",
                    "title": "File modified after capture timestamp",
                    "detail": f"EXIF DateTime ({dt_modify}) differs from DateTimeOriginal ({dt_original}) by more than 24 hours.",
                }
            )

    if gps_dict:
        findings.append(
            {
                "severity": "info",
                "title": "GPS location metadata present",
                "detail": f"Embedded GPS fields detected ({len(gps_dict)} tags).",
            }
        )

    return {
        "filename": filename,
        "properties": {
            "format": fmt,
            "width": width,
            "height": height,
            "megapixels": round((width * height) / 1_000_000, 2),
            "aspect_ratio": f"{width}:{height}",
            "color_mode": mode,
            "size_bytes": len(data),
            "has_icc_profile": has_icc,
        },
        "summary": {
            "exif_tag_count": len(exif_dict),
            "gps_tag_count": len(gps_dict),
            "container_tag_count": len(info_tags),
            "camera_make": exif_dict.get("Make"),
            "camera_model": exif_dict.get("Model"),
            "software": software_val or None,
            "date_time_original": dt_original,
            "date_time_modified": dt_modify,
            "has_gps": len(gps_dict) > 0,
            "matched_editing_software": matched_editors,
            "matched_ai_keywords": matched_ai_tags,
        },
        "exif": exif_dict,
        "gps": gps_dict,
        "container_info": info_tags,
        "findings": findings,
    }
