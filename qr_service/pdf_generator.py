import io
import re
from urllib.parse import quote

import qrcode
from reportlab.lib.pagesizes import letter
from reportlab.lib import colors
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Image as RLImage
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.enums import TA_CENTER

def generate_shop_qr_pdf(shop_name: str, shop_email: str, qr_target_url: str) -> bytes:
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=letter,
        leftMargin=36,
        rightMargin=36,
        topMargin=36,
        bottomMargin=36
    )
    
    # Generate QR Code image with dark green module fill
    qr = qrcode.QRCode(version=1, box_size=10, border=2)
    qr.add_data(qr_target_url)
    qr.make(fit=True)
    img = qr.make_image(fill_color='#2E3825', back_color='white')
    
    img_buffer = io.BytesIO()
    img.save(img_buffer, format='PNG')
    img_buffer.seek(0)
    
    styles = getSampleStyleSheet()
    
    header_tag_style = ParagraphStyle(
        'ShopHeaderTag',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=12,
        leading=16,
        textColor=colors.HexColor('#6C7A65'),
        alignment=TA_CENTER,
        spaceAfter=14
    )

    title_style = ParagraphStyle(
        'ShopTitle',
        parent=styles['Heading1'],
        fontName='Helvetica-Bold',
        fontSize=28,
        leading=34,
        textColor=colors.HexColor('#2E3825'),
        alignment=TA_CENTER,
        spaceAfter=12
    )

    subtext_style = ParagraphStyle(
        'ShopSubtext',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=12,
        leading=16,
        textColor=colors.HexColor('#57654F'),
        alignment=TA_CENTER,
        spaceAfter=24
    )

    footer_style = ParagraphStyle(
        'ShopFooter',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=11,
        leading=15,
        textColor=colors.HexColor('#57654F'),
        alignment=TA_CENTER,
        spaceBefore=18
    )

    badge_style = ParagraphStyle(
        'ShopBadge',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=11,
        leading=15,
        textColor=colors.HexColor('#2E3825'),
        alignment=TA_CENTER,
        spaceBefore=8
    )

    clean_name = shop_name.strip() if shop_name and shop_name.strip() else shop_email.split('@')[0].replace('.', ' ').replace('_', ' ').title()

    story = [
        Spacer(1, 15),
        Paragraph('WELCOME TO OUR STORE', header_tag_style),
        Paragraph(clean_name, title_style),
        Paragraph('Scan to Browse Offerings, Leave Reviews & Connect Live', subtext_style),
        Spacer(1, 10),
        RLImage(img_buffer, width=280, height=280),
        Spacer(1, 20),
        Paragraph('Point your smartphone camera to scan this QR code', footer_style),
        Spacer(1, 6),
        Paragraph('<b>Verified Community Merchant &bull; TastyTeasy</b>', badge_style),
    ]
    
    def draw_border(canvas_obj, doc_obj):
        canvas_obj.saveState()
        canvas_obj.setStrokeColor(colors.HexColor('#2E3825'))
        canvas_obj.setLineWidth(3)
        canvas_obj.rect(18, 18, doc_obj.pagesize[0] - 36, doc_obj.pagesize[1] - 36)
        canvas_obj.setStrokeColor(colors.HexColor('#C2410C'))
        canvas_obj.setLineWidth(1)
        canvas_obj.rect(22, 22, doc_obj.pagesize[0] - 44, doc_obj.pagesize[1] - 44)
        canvas_obj.restoreState()
        
    doc.build(story, onFirstPage=draw_border)
    buffer.seek(0)
    return buffer.getvalue()
