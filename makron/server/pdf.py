import io
from xml.sax.saxutils import escape
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.platypus import SimpleDocTemplate, Paragraph, Table, Spacer

TEAL = colors.HexColor("#064E46")
def bdt(p): return f"BDT {p // 100:,}.{p % 100:02d}"

def build(title, subtitle, sections):
    out = io.BytesIO(); s = getSampleStyleSheet()
    s["Title"].textColor = TEAL; s["Heading2"].textColor = TEAL
    story = [Paragraph("MAKRON", s["Title"]), Paragraph("Shared Power. Greater Possibilities.", s["Italic"]),
             Paragraph(escape(title), s["Heading1"]), Paragraph(escape(subtitle), s["Normal"])]
    for head, rows in sections:
        story += [Spacer(1, 8), Paragraph(escape(head), s["Heading2"])]
        t = Table([[Paragraph(escape(str(k)), s["BodyText"]), Paragraph(escape(str(v or "-")), s["BodyText"])] for k, v in rows], colWidths=[150, 330])
        t.setStyle([("GRID", (0, 0), (-1, -1), .4, colors.HexColor("#cccccc")), ("VALIGN", (0, 0), (-1, -1), "TOP")])
        story.append(t)
    SimpleDocTemplate(out, pagesize=A4, title=title).build(story)
    out.seek(0); return out
