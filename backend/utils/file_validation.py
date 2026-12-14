"""File validation utilities for uploaded images."""

from io import BytesIO
from pathlib import Path
from typing import Tuple

from PIL import Image, UnidentifiedImageError

ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}
ALLOWED_FORMATS = {"JPEG", "PNG", "WEBP"}
MAX_FILE_SIZE_BYTES = 15 * 1024 * 1024  # 15 MB default


def validate_image_bytes(
    data: bytes,
    filename: str,
    max_bytes: int = MAX_FILE_SIZE_BYTES,
) -> Tuple[bool, str, dict]:
    """Validate uploaded image size, extension, and actual decoded format.

    Returns (is_valid, error_message, info_dict).
    """
    if not filename:
        return False, "Missing filename.", {}

    ext = Path(filename).suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        return (
            False,
            f"Unsupported file extension '{ext or 'none'}'. Allowed: JPG, JPEG, PNG, WEBP.",
            {},
        )

    if not data:
        return False, "Uploaded file is empty.", {}

    if len(data) > max_bytes:
        limit_mb = max_bytes / (1024 * 1024)
        return (
            False,
            f"File exceeds maximum allowed size of {limit_mb:.1f} MB.",
            {},
        )

    try:
        with Image.open(BytesIO(data)) as img:
            img.verify()
        with Image.open(BytesIO(data)) as img:
            fmt = (img.format or "").upper()
            width, height = img.size
            mode = img.mode
    except (UnidentifiedImageError, OSError, SyntaxError, ValueError) as exc:
        return False, f"Invalid or corrupted image file: {exc}", {}

    if fmt not in ALLOWED_FORMATS:
        return (
            False,
            f"Unsupported decoded image format '{fmt}'. Allowed: JPEG, PNG, WEBP.",
            {},
        )

    if width <= 0 or height <= 0:
        return False, "Image has invalid dimensions.", {}

    return (
        True,
        "",
        {
            "format": fmt,
            "width": width,
            "height": height,
            "mode": mode,
            "size_bytes": len(data),
        },
    )
