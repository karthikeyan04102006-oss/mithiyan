"""Generates and serves clearly labeled sample demo images for testing ProofLens."""

from io import BytesIO
from pathlib import Path
from typing import Dict, List

import cv2
import numpy as np
from PIL import Image, ImageDraw, PngImagePlugin

from services.storage_service import BUNDLED_SAMPLES_DIR, SAMPLES_DIR


def _build_scene_base(width: int = 800, height: int = 540) -> np.ndarray:
    """Create a realistic-looking textured architectural/gradient scene in BGR."""
    img = np.zeros((height, width, 3), dtype=np.uint8)
    # Sky gradient
    for y in range(height):
        t = y / height
        b = int(210 - 110 * t)
        g = int(145 - 65 * t)
        r = int(60 - 20 * t)
        img[y, :, :] = (b, g, r)

    # Geometric building silhouettes & windows
    cv2.rectangle(img, (70, 170), (290, height), (52, 58, 70), -1)
    cv2.rectangle(img, (310, 110), (540, height), (42, 48, 58), -1)
    cv2.rectangle(img, (560, 210), (745, height), (62, 68, 82), -1)

    for bx, bw, by in ((90, 180, 195), (330, 190, 135), (580, 145, 235)):
        for wy in range(by, height - 35, 36):
            for wx in range(bx, bx + bw - 20, 32):
                lit = ((wx + wy) // 32) % 3 == 0
                color = (170, 215, 245) if lit else (30, 34, 42)
                cv2.rectangle(img, (wx, wy), (wx + 18, wy + 22), color, -1)

    # Ground & road reflection
    cv2.rectangle(img, (0, 440), (width, height), (34, 38, 44), -1)
    cv2.line(img, (0, 440), (width, 440), (95, 110, 130), 2)

    # Subtle natural sensor grain
    rng = np.random.default_rng(7)
    noise = rng.normal(0, 3.2, img.shape)
    noisy = np.clip(img.astype(np.float32) + noise, 0, 255).astype(np.uint8)
    return noisy


def ensure_sample_images() -> List[Dict[str, str]]:
    """Create three deterministic demo images in storage/samples if missing."""
    samples_meta = [
        {
            "id": "demo_clean_camera.jpg",
            "title": "Sample 1: Authentic-Style Camera Photo (Demo Data)",
            "description": "Uniform JPEG compression with synthetic camera EXIF tags (Canon EOS Demo). Expect uniform ELA.",
            "badge": "DEMO: Baseline",
        },
        {
            "id": "demo_spliced_composite.jpg",
            "title": "Sample 2: Spliced Composite Image (Demo Data)",
            "description": "Contains a pasted high-quality patch saved over a compressed background to demonstrate ELA & suspicious region detection.",
            "badge": "DEMO: Manipulation Test",
        },
        {
            "id": "demo_edited_metadata.png",
            "title": "Sample 3: Exported / Edited Software PNG (Demo Data)",
            "description": "PNG container carrying editing software metadata ('GIMP 2.10 Demo') and absent camera EXIF tags.",
            "badge": "DEMO: Metadata Check",
        },
    ]

    clean_path = SAMPLES_DIR / "demo_clean_camera.jpg"
    if not clean_path.exists():
        bgr = _build_scene_base()
        rgb = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)
        pil_img = Image.fromarray(rgb)
        exif = pil_img.getexif()
        exif[0x010F] = "Canon (Demo)"
        exif[0x0110] = "EOS R6 Demo"
        exif[0x0131] = "Digital Camera Firmware 1.4 (Demo)"
        exif[0x0132] = "2026:11:18 14:22:10"
        exif[0x9003] = "2026:11:18 14:22:10"
        pil_img.save(clean_path, format="JPEG", quality=92, exif=exif.tobytes())

    spliced_path = SAMPLES_DIR / "demo_spliced_composite.jpg"
    if not spliced_path.exists():
        # Step 1: Compress base scene heavily at Q=55 so its JPEG error level settles
        base_bgr = _build_scene_base()
        base_rgb = Image.fromarray(cv2.cvtColor(base_bgr, cv2.COLOR_BGR2RGB))
        low_q_buf = BytesIO()
        base_rgb.save(low_q_buf, format="JPEG", quality=52)
        low_q_buf.seek(0)
        reloaded = Image.open(low_q_buf).convert("RGB")

        # Step 2: Splice an uncompressed high-detail badge/billboard patch onto the scene
        patch = Image.new("RGB", (175, 110), (22, 115, 210))
        draw = ImageDraw.Draw(patch)
        for i in range(0, 175, 14):
            draw.line([(i, 0), (i, 110)], fill=(45, 165, 245), width=2)
        draw.rectangle([8, 8, 166, 101], outline=(255, 255, 255), width=3)
        draw.text((22, 34), "SPLICED OBJECT", fill=(255, 255, 255))
        draw.text((22, 58), "DEMO REGION", fill=(255, 220, 90))
        reloaded.paste(patch, (335, 240))

        exif = reloaded.getexif()
        exif[0x010F] = "Nikon (Demo)"
        exif[0x0110] = "Z6 II Demo"
        exif[0x0131] = "Adobe Photoshop Demo 25.0"
        exif[0x9003] = "2026:11:10 09:15:00"
        exif[0x0132] = "2026:11:21 18:45:12"
        reloaded.save(spliced_path, format="JPEG", quality=96, exif=exif.tobytes())

    edited_png_path = SAMPLES_DIR / "demo_edited_metadata.png"
    if not edited_png_path.exists():
        bgr = _build_scene_base()
        cv2.putText(
            bgr,
            "EXPORTED DEMO ASSET",
            (215, 495),
            cv2.FONT_HERSHEY_SIMPLEX,
            0.9,
            (240, 240, 255),
            2,
            cv2.LINE_AA,
        )
        rgb = Image.fromarray(cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB))
        pnginfo = PngImagePlugin.PngInfo()
        pnginfo.add_text("Software", "GIMP 2.10.36 (Demo Sample)")
        pnginfo.add_text("Comment", "ProofLens synthetic demonstration file - stripped EXIF")
        rgb.save(edited_png_path, format="PNG", pnginfo=pnginfo)

    for item in samples_meta:
        bundled = BUNDLED_SAMPLES_DIR / item["id"]
        target = SAMPLES_DIR / item["id"]
        if not target.exists() and bundled.is_file():
            target.write_bytes(bundled.read_bytes())
        item["url"] = f"/api/samples/{item['id']}"

    return samples_meta


def get_sample_path(sample_id: str) -> Path | None:
    """Safely resolve a requested sample filename."""
    safe_name = Path(sample_id).name
    bundled = BUNDLED_SAMPLES_DIR / safe_name
    if bundled.is_file() and bundled.parent == BUNDLED_SAMPLES_DIR:
        return bundled
    ensure_sample_images()
    target = SAMPLES_DIR / safe_name
    if target.is_file() and target.parent == SAMPLES_DIR:
        return target
    return None
