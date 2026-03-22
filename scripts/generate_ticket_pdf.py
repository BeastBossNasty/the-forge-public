"""Generate a PDF ticket status report for The Forge."""
from reportlab.lib.pagesizes import letter
from reportlab.lib.units import inch
from reportlab.lib.colors import HexColor
from reportlab.lib import colors
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, KeepTogether
)
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.enums import TA_LEFT, TA_CENTER
from datetime import date

output_path = "forge-ticket-status.pdf"

doc = SimpleDocTemplate(
    output_path,
    pagesize=letter,
    topMargin=0.6 * inch,
    bottomMargin=0.5 * inch,
    leftMargin=0.6 * inch,
    rightMargin=0.6 * inch,
)

styles = getSampleStyleSheet()

# Custom styles
title_style = ParagraphStyle(
    "CustomTitle", parent=styles["Title"],
    fontSize=20, textColor=HexColor("#1a1a2e"), spaceAfter=4,
)
subtitle_style = ParagraphStyle(
    "Subtitle", parent=styles["Normal"],
    fontSize=10, textColor=HexColor("#666666"), spaceAfter=16,
)
section_style = ParagraphStyle(
    "Section", parent=styles["Heading2"],
    fontSize=13, textColor=HexColor("#1a1a2e"), spaceBefore=14, spaceAfter=6,
    borderWidth=0, borderPadding=0,
)
cell_style = ParagraphStyle(
    "Cell", parent=styles["Normal"], fontSize=8, leading=10,
)
header_cell = ParagraphStyle(
    "HeaderCell", parent=cell_style,
    fontSize=8, leading=10, textColor=colors.white, fontName="Helvetica-Bold",
)
summary_label = ParagraphStyle(
    "SumLabel", parent=styles["Normal"], fontSize=9, fontName="Helvetica-Bold",
)
summary_val = ParagraphStyle(
    "SumVal", parent=styles["Normal"], fontSize=9,
)

# Colors
DARK = HexColor("#1a1a2e")
ACCENT = HexColor("#4a90d9")
LIGHT_BG = HexColor("#f5f7fa")
GREEN = HexColor("#27ae60")
ORANGE = HexColor("#e67e22")
RED = HexColor("#e74c3c")
GRAY = HexColor("#95a5a6")
BLUE = HexColor("#3498db")

STATUS_COLORS = {
    "closed": GREEN,
    "in-progress": BLUE,
    "open": ORANGE,
    "pending": GRAY,
    "blocked": RED,
}

def status_cell(status):
    color = STATUS_COLORS.get(status, GRAY)
    return Paragraph(f'<font color="{color}">{status.upper()}</font>', cell_style)

def make_table(headers, rows, col_widths):
    data = [[Paragraph(h, header_cell) for h in headers]]
    for row in rows:
        data.append(row)
    t = Table(data, colWidths=col_widths, repeatRows=1)
    style_cmds = [
        ("BACKGROUND", (0, 0), (-1, 0), DARK),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("FONTSIZE", (0, 0), (-1, -1), 8),
        ("TOPPADDING", (0, 0), (-1, -1), 4),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
        ("LEFTPADDING", (0, 0), (-1, -1), 6),
        ("RIGHTPADDING", (0, 0), (-1, -1), 6),
        ("GRID", (0, 0), (-1, -1), 0.5, HexColor("#dddddd")),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
    ]
    for i in range(1, len(data)):
        if i % 2 == 0:
            style_cmds.append(("BACKGROUND", (0, i), (-1, i), LIGHT_BG))
    t.setStyle(TableStyle(style_cmds))
    return t

story = []

# Title
story.append(Paragraph("The Forge -- Ticket Status Report", title_style))
story.append(Paragraph(f"Generated {date.today().strftime('%B %d, %Y')} | 35 total tickets", subtitle_style))

# Summary table
summary_data = [
    [Paragraph("<b>Status</b>", summary_label), Paragraph("<b>Count</b>", summary_label),
     Paragraph("", summary_label),
     Paragraph("<b>Client</b>", summary_label), Paragraph("<b>Count</b>", summary_label)],
    [Paragraph("Open", summary_val), Paragraph("8", summary_val),
     Paragraph("", summary_val),
     Paragraph("TBE / Studio Cycles", summary_val), Paragraph("22", summary_val)],
    [Paragraph("Pending", summary_val), Paragraph("20", summary_val),
     Paragraph("", summary_val),
     Paragraph("HABA", summary_val), Paragraph("7", summary_val)],
    [Paragraph("In-Progress", summary_val), Paragraph("2", summary_val),
     Paragraph("", summary_val),
     Paragraph("Sandbox", summary_val), Paragraph("3", summary_val)],
    [Paragraph("Blocked", summary_val), Paragraph("1", summary_val),
     Paragraph("", summary_val),
     Paragraph("Agency / Voltage", summary_val), Paragraph("2", summary_val)],
    [Paragraph("Closed", summary_val), Paragraph("4", summary_val),
     Paragraph("", summary_val),
     Paragraph("Bella Luna", summary_val), Paragraph("1", summary_val)],
]
st = Table(summary_data, colWidths=[1.1*inch, 0.6*inch, 0.3*inch, 1.6*inch, 0.6*inch])
st.setStyle(TableStyle([
    ("BACKGROUND", (0, 0), (1, 0), DARK), ("TEXTCOLOR", (0, 0), (1, 0), colors.white),
    ("BACKGROUND", (3, 0), (4, 0), DARK), ("TEXTCOLOR", (3, 0), (4, 0), colors.white),
    ("GRID", (0, 0), (1, -1), 0.5, HexColor("#dddddd")),
    ("GRID", (3, 0), (4, -1), 0.5, HexColor("#dddddd")),
    ("TOPPADDING", (0, 0), (-1, -1), 3),
    ("BOTTOMPADDING", (0, 0), (-1, -1), 3),
    ("LEFTPADDING", (0, 0), (-1, -1), 6),
]))
story.append(st)
story.append(Spacer(1, 6))

# --- TBE ---
story.append(Paragraph("TBE / Studio Cycles (22 tickets)", section_style))
headers = ["Phase", "Ticket", "Status", "Assignee"]
widths = [1.0*inch, 3.6*inch, 0.9*inch, 0.8*inch]
p = lambda t: Paragraph(t, cell_style)
rows = [
    [p("1 - Audit"), p("Audit TBE account"), status_cell("closed"), p("forge")],
    [p(""), p("Audit SC account"), status_cell("closed"), p("forge")],
    [p(""), p("Verify pixel/CAPI tracking"), status_cell("closed"), p("jake")],
    [p("2 - Strategy"), p("Campaign structure doc"), status_cell("pending"), p("forge")],
    [p(""), p("Audience targeting specs"), status_cell("pending"), p("forge")],
    [p(""), p("30-day content calendar"), status_cell("pending"), p("forge")],
    [p(""), p("Catalog creative assets"), status_cell("in-progress"), p("jake")],
    [p(""), p("Creative briefs"), status_cell("pending"), p("forge")],
    [p("3 - Build"), p("Archive dead campaigns"), status_cell("pending"), p("jake")],
    [p(""), p("Create custom audiences"), status_cell("pending"), p("jake")],
    [p(""), p("Create lookalike audiences"), status_cell("pending"), p("jake")],
    [p(""), p("Build TBE prospecting"), status_cell("pending"), p("jake")],
    [p(""), p("Build TBE retargeting"), status_cell("pending"), p("jake")],
    [p(""), p("Build TBE B2B leads"), status_cell("pending"), p("jake")],
    [p(""), p("Build TBE video/brand"), status_cell("pending"), p("jake")],
    [p(""), p("Build SC campaigns"), status_cell("pending"), p("jake")],
    [p(""), p("Upload creatives"), status_cell("pending"), p("jake")],
    [p("4 - Launch"), p("Staged launch"), status_cell("pending"), p("jake")],
    [p(""), p("First-week snapshot"), status_cell("pending"), p("forge")],
    [p(""), p("First-week analysis"), status_cell("pending"), p("forge")],
    [p(""), p("Update content calendar"), status_cell("pending"), p("forge")],
    [p("Standalone"), p("UGC creative strategy (Marc)"), status_cell("open"), p("jake")],
]
story.append(make_table(headers, rows, widths))

# --- HABA ---
story.append(Paragraph("HABA (7 tickets)", section_style))
headers2 = ["Ticket", "Status", "Due"]
widths2 = [3.6*inch, 1.0*inch, 1.2*inch]
rows2 = [
    [p("Reconcile Amazon numbers"), status_cell("blocked"), p("2026-03-21")],
    [p("Score Amazon decision"), status_cell("pending"), p("2026-03-26")],
    [p("Build Amazon comparison report"), status_cell("pending"), p("2026-03-26")],
    [p("Pixel + audience audit (HABA+BL)"), status_cell("open"), p("2026-04-01")],
    [p("Audience audit"), status_cell("closed"), p("--")],
    [p("Grandparent strategy"), status_cell("closed"), p("--")],
    [p("Pixel audit"), status_cell("closed"), p("--")],
]
story.append(make_table(headers2, rows2, widths2))

# --- Bella Luna ---
story.append(Paragraph("Bella Luna (1 ticket)", section_style))
rows3 = [
    [p("Easter scaling plan"), status_cell("open"), p("2026-03-23")],
]
story.append(make_table(headers2, rows3, widths2))

# --- TruNiagen ---
story.append(Paragraph("TruNiagen (1 ticket)", section_style))
rows4 = [
    [p("$4M full-spectrum budget presentation"), status_cell("open"), p("2026-03-26")],
]
story.append(make_table(headers2, rows4, widths2))

# --- Agency ---
story.append(Paragraph("Agency / Voltage Internal (2 tickets)", section_style))
rows5 = [
    [p("P0: Meta BM restructure + SIO lead fix"), status_cell("open"), p("2026-03-27")],
    [p("Meta support request draft"), status_cell("open"), p("--")],
]
story.append(make_table(headers2, rows5, widths2))

# --- Sandbox ---
story.append(Paragraph("Sandbox (3 tickets)", section_style))
rows6 = [
    [p("Refresh UGC creative"), status_cell("open"), p("2026-03-20")],
    [p("Costa Rica creative production"), status_cell("in-progress"), p("2026-03-30")],
    [p("Costa Rica campaign build"), status_cell("open"), p("2026-03-31")],
]
story.append(make_table(headers2, rows6, widths2))

# Nearest deadlines callout
story.append(Spacer(1, 12))
story.append(Paragraph("Nearest Deadlines", section_style))
dl_data = [
    [Paragraph("<b>Ticket</b>", header_cell), Paragraph("<b>Client</b>", header_cell), Paragraph("<b>Due</b>", header_cell), Paragraph("<b>Status</b>", header_cell)],
    [p("Reconcile Amazon numbers"), p("HABA"), p("2026-03-21"), status_cell("blocked")],
    [p("Easter scaling plan"), p("Bella Luna"), p("2026-03-23"), status_cell("open")],
    [p("Score Amazon decision"), p("HABA"), p("2026-03-26"), status_cell("pending")],
    [p("$4M budget presentation"), p("TruNiagen"), p("2026-03-26"), status_cell("open")],
    [p("Meta BM restructure + SIO"), p("Voltage"), p("2026-03-27"), status_cell("open")],
]
dl = Table(dl_data, colWidths=[2.8*inch, 1.2*inch, 1.0*inch, 0.9*inch])
dl.setStyle(TableStyle([
    ("BACKGROUND", (0, 0), (-1, 0), DARK),
    ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
    ("GRID", (0, 0), (-1, -1), 0.5, HexColor("#dddddd")),
    ("TOPPADDING", (0, 0), (-1, -1), 4),
    ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
    ("LEFTPADDING", (0, 0), (-1, -1), 6),
    ("BACKGROUND", (0, 1), (-1, 1), HexColor("#fdecea")),
]))
story.append(dl)

doc.build(story)
print(f"PDF saved to: {output_path}")
