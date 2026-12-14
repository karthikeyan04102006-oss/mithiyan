"""Downloadable PDF forensic report generator using ReportLab."""

from io import BytesIO
from pathlib import Path
from typing import Any, Dict

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import (
    Image as RLImage,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)

from services.storage_service import ARTIFACTS_DIR


def _fit_image(path: Path, max_w: float, max_h: float) -> RLImage | None:
    if not path.exists():
        return None
    from PIL import Image as PILImage

    with PILImage.open(path) as im:
        w, h = im.size
    ratio = min(max_w / max(w, 1), max_h / max(h, 1))
    return RLImage(str(path), width=w * ratio, height=h * ratio)


def build_forensic_pdf(analysis: Dict[str, Any]) -> bytes:
    """Generate a structured PDF forensic verification report for an analysis record."""
    buf = BytesIO()
    doc = SimpleDocTemplate(
        buf,
        pagesize=A4,
        leftMargin=16 * mm,
        rightMargin=16 * mm,
        topMargin=16 * mm,
        bottomMargin=16 * mm,
        title=f"ProofLens Forensic Report - {analysis['filename']}",
    )

    styles = getSampleStyleSheet()
    title_style = ParagraphStyle(
        "PLTitle",
        parent=styles["Heading1"],
        fontSize=18,
        textColor=colors.HexColor("#0F172A"),
        spaceAfter=4,
    )
    subtitle_style = ParagraphStyle(
        "PLSub",
        parent=styles["Normal"],
        fontSize=9,
        textColor=colors.HexColor("#475569"),
        spaceAfter=10,
    )
    h2_style = ParagraphStyle(
        "PLH2",
        parent=styles["Heading2"],
        fontSize=12,
        textColor=colors.HexColor("#1D4ED8"),
        spaceBefore=10,
        spaceAfter=5,
    )
    body_style = ParagraphStyle(
        "PLBody",
        parent=styles["Normal"],
        fontSize=9.2,
        leading=13,
        textColor=colors.HexColor("#1E293B"),
    )
    mono_style = ParagraphStyle(
        "PLMono",
        parent=styles["Normal"],
        fontName="Courier",
        fontSize=8,
        leading=11,
        textColor=colors.HexColor("#0F172A"),
    )

    story = []
    story.append(Paragraph("ProofLens Digital Evidence Forensic Report", title_style))
    story.append(
        Paragraph(
            f"Report ID: {analysis['id']} &nbsp;|&nbsp; Analyzed: {analysis['analyzed_at']} &nbsp;|&nbsp; File: {analysis['filename']}",
            subtitle_style,
        )
    )

    # Overall Assessment banner
    assessment = analysis["overall_assessment"]
    lvl = assessment.get("level", "inconclusive")
    banner_bg = {
        "clear": colors.HexColor("#DCFCE7"),
        "warning": colors.HexColor("#FEF3C7"),
        "danger": colors.HexColor("#FEE2E2"),
        "inconclusive": colors.HexColor("#E0F2FE"),
    }.get(lvl, colors.HexColor("#E0F2FE"))

    banner_tbl = Table(
        [
            [Paragraph(f"<b>Overall Assessment:</b> {assessment['label']}", body_style)],
            [Paragraph(assessment["explanation"], body_style)],
        ],
        colWidths=[178 * mm],
    )
    banner_tbl.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), banner_bg),
                ("BOX", (0, 0), (-1, -1), 0.75, colors.HexColor("#94A3B8")),
                ("TOPPADDING", (0, 0), (-1, -1), 6),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
                ("LEFTPADDING", (0, 0), (-1, -1), 8),
                ("RIGHTPADDING", (0, 0), (-1, -1), 8),
            ]
        )
    )
    story.append(banner_tbl)
    story.append(Spacer(1, 8))

    # Visual Evidence Row: Original Thumbnail + ELA + Regions
    aid = analysis["id"]
    orig_img = _fit_image(ARTIFACTS_DIR / f"{aid}_thumb.png", 54 * mm, 46 * mm)
    ela_img = _fit_image(ARTIFACTS_DIR / f"{aid}_ela.png", 54 * mm, 46 * mm)
    reg_img = _fit_image(ARTIFACTS_DIR / f"{aid}_regions.png", 54 * mm, 46 * mm)

    vis_cells = []
    vis_labels = []
    for lbl, img_obj in (
        ("Uploaded Image", orig_img),
        (f"ELA Map (Q={analysis['ela']['quality_used']})", ela_img),
        ("Suspicious Regions Overlay", reg_img),
    ):
        vis_labels.append(Paragraph(f"<b>{lbl}</b>", body_style))
        vis_cells.append(img_obj if img_obj is not None else Paragraph("Unavailable", body_style))

    vis_tbl = Table([vis_labels, vis_cells], colWidths=[59 * mm, 59 * mm, 59 * mm])
    vis_tbl.setStyle(
        TableStyle(
            [
                ("ALIGN", (0, 0), (-1, -1), "CENTER"),
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                ("BOX", (0, 0), (-1, -1), 0.5, colors.HexColor("#CBD5E1")),
                ("INNERGRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#E2E8F0")),
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#F8FAFC")),
                ("TOPPADDING", (0, 0), (-1, -1), 5),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
            ]
        )
    )
    story.append(vis_tbl)

    # Image Properties & Integrity
    props = analysis["metadata"]["properties"]
    integrity = analysis["integrity"]
    story.append(Paragraph("1. Image Properties & Cryptographic Integrity", h2_style))
    prop_rows = [
        ["Filename", analysis["filename"], "Format / Mode", f"{props['format']} ({props['color_mode']})"],
        ["Dimensions", f"{props['width']} x {props['height']} px ({props['megapixels']} MP)", "File Size", f"{props['size_bytes']:,} bytes"],
        ["ICC Profile", "Present" if props["has_icc_profile"] else "Absent", "Prior Exact Match", f"{len(integrity.get('previous_matches', []))} prior record(s)"],
    ]
    prop_tbl = Table(prop_rows, colWidths=[30 * mm, 59 * mm, 32 * mm, 57 * mm])
    prop_tbl.setStyle(
        TableStyle(
            [
                ("FONTSIZE", (0, 0), (-1, -1), 8.5),
                ("BACKGROUND", (0, 0), (0, -1), colors.HexColor("#F1F5F9")),
                ("BACKGROUND", (2, 0), (2, -1), colors.HexColor("#F1F5F9")),
                ("BOX", (0, 0), (-1, -1), 0.5, colors.HexColor("#CBD5E1")),
                ("INNERGRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#E2E8F0")),
                ("TOPPADDING", (0, 0), (-1, -1), 4),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
            ]
        )
    )
    story.append(prop_tbl)
    story.append(Spacer(1, 4))
    story.append(Paragraph(f"<b>SHA-256:</b> {integrity['sha256']}", mono_style))
    story.append(Paragraph(f"<b>Perceptual dHash:</b> {integrity['dhash']}", mono_style))

    # AI Model Assessment
    ai = analysis["ai_detection"]
    story.append(Paragraph("2. AI-Generated Content Model Assessment", h2_style))
    if ai["available"]:
        story.append(
            Paragraph(
                f"Model: <b>{ai['model_name']}</b> ({ai['backend']}) &nbsp;|&nbsp; "
                f"Prediction: <b>{ai['prediction']}</b> &nbsp;|&nbsp; "
                f"AI Likelihood: <b>{ai['ai_likelihood']}%</b>",
                body_style,
            )
        )
    else:
        story.append(
            Paragraph(
                f"<b>Status: Unavailable</b> — {ai['message']}",
                body_style,
            )
        )

    # Manipulation & ELA Findings
    ela = analysis["ela"]
    metrics = ela["metrics"]
    story.append(Paragraph("3. Error Level Analysis (ELA) & Manipulation Indicators", h2_style))
    story.append(
        Paragraph(
            f"Indicator Level: <b>{ela['indicator_level'].upper()}</b> &nbsp;|&nbsp; "
            f"Mean Residual: {metrics['mean_error']} &nbsp;|&nbsp; "
            f"Std Dev: {metrics['std_error']} &nbsp;|&nbsp; "
            f"99th Percentile: {metrics['p99_error']} &nbsp;|&nbsp; "
            f"Max Diff: {metrics['max_error']}",
            body_style,
        )
    )
    story.append(Spacer(1, 3))
    story.append(Paragraph(ela["summary"], body_style))

    regions = ela.get("suspicious_regions", [])
    if regions:
        story.append(Spacer(1, 4))
        reg_rows = [["Region", "Bounding Box (px)", "ELA Mean", "ELA Z-Score", "Anomaly", "Observation"]]
        for r in regions[:6]:
            reg_rows.append(
                [
                    r["id"],
                    f"({r['x']}, {r['y']}) {r['width']}x{r['height']}",
                    str(r["ela_mean"]),
                    str(r["ela_z"]),
                    str(r["anomaly_score"]),
                    Paragraph(r["reason"], ParagraphStyle("SmallCell", parent=body_style, fontSize=7.8, leading=10)),
                ]
            )
        reg_tbl = Table(reg_rows, colWidths=[14 * mm, 36 * mm, 18 * mm, 20 * mm, 16 * mm, 74 * mm])
        reg_tbl.setStyle(
            TableStyle(
                [
                    ("FONTSIZE", (0, 0), (-1, -1), 8),
                    ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#1E293B")),
                    ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                    ("BOX", (0, 0), (-1, -1), 0.5, colors.HexColor("#CBD5E1")),
                    ("INNERGRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#E2E8F0")),
                    ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ]
            )
        )
        story.append(reg_tbl)

    # Metadata Findings & EXIF Summary
    meta = analysis["metadata"]
    story.append(Paragraph("4. Metadata & EXIF Extraction", h2_style))
    summary = meta["summary"]
    story.append(
        Paragraph(
            f"EXIF Tags: {summary['exif_tag_count']} &nbsp;|&nbsp; "
            f"Container Tags: {summary['container_tag_count']} &nbsp;|&nbsp; "
            f"GPS Tags: {summary['gps_tag_count']} &nbsp;|&nbsp; "
            f"Camera: {summary.get('camera_make') or 'N/A'} {summary.get('camera_model') or ''} &nbsp;|&nbsp; "
            f"Software: {summary.get('software') or 'N/A'}",
            body_style,
        )
    )
    for f in meta.get("findings", []):
        story.append(Paragraph(f"• <b>{f['title']}:</b> {f['detail']}", body_style))

    exif_items = list(meta.get("exif", {}).items())[:14]
    if exif_items:
        story.append(Spacer(1, 4))
        exif_rows = [["EXIF Tag", "Value"]] + [
            [k, Paragraph(str(v), ParagraphStyle("ExifVal", parent=body_style, fontSize=8, leading=10))]
            for k, v in exif_items
        ]
        exif_tbl = Table(exif_rows, colWidths=[52 * mm, 126 * mm])
        exif_tbl.setStyle(
            TableStyle(
                [
                    ("FONTSIZE", (0, 0), (-1, -1), 8),
                    ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#F1F5F9")),
                    ("BOX", (0, 0), (-1, -1), 0.5, colors.HexColor("#CBD5E1")),
                    ("INNERGRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#E2E8F0")),
                ]
            )
        )
        story.append(exif_tbl)

    # Limitations & Disclaimer
    story.append(Paragraph("5. Limitations & Forensic Disclaimer", h2_style))
    story.append(
        Paragraph(
            "ProofLens provides automated digital forensic indicators, statistical residual maps, and metadata "
            "inspections for investigative triage and academic demonstration. Neither Error Level Analysis (ELA), "
            "noise variance statistics, nor metadata checks constitute definitive proof of authenticity or forgery. "
            "Legitimate social media compression, camera HDR pipelines, and export tools can alter compression "
            "artifacts and strip EXIF tags. Results should always be corroborated by qualified forensic review.",
            body_style,
        )
    )

    doc.build(story)
    return buf.getvalue()
