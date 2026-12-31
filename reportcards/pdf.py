from io import BytesIO
from xml.sax.saxutils import escape

from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_RIGHT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import (
    Image,
    LongTable,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)


GREEN = colors.HexColor('#176B45')
PALE_GREEN = colors.HexColor('#EAF3EE')
TEXT = colors.HexColor('#1B2420')
MUTED = colors.HexColor('#68736D')
GRID = colors.HexColor('#D9E2DC')


def _paragraph(value, style):
    text = '—' if value is None or value == '' else str(value)
    return Paragraph(escape(text).replace('\n', '<br/>'), style)


def _score(value):
    if value is None:
        return '—'
    return f'{value:g}' if isinstance(value, (int, float)) else str(value)


def _logo_flowable(school_logo):
    if not school_logo:
        return None
    with school_logo.open('rb') as logo_file:
        image = Image(
            BytesIO(logo_file.read()),
            width=22 * mm,
            height=22 * mm,
            kind='proportional',
        )
    image.hAlign = 'LEFT'
    return image


def create_report_card_pdf(report, school_logo=None):
    buffer = BytesIO()
    page_width, page_height = A4
    margin = 14 * mm
    school = report['school']
    student = report['student']
    session = report['academic_session']['name']
    term = report['term']['name']

    styles = getSampleStyleSheet()
    styles.add(ParagraphStyle(
        name='SchoolName',
        parent=styles['Heading1'],
        fontName='Helvetica-Bold',
        fontSize=17,
        leading=20,
        textColor=GREEN,
        spaceAfter=2,
    ))
    styles.add(ParagraphStyle(
        name='SchoolDetails',
        parent=styles['Normal'],
        fontSize=8,
        leading=11,
        textColor=MUTED,
    ))
    styles.add(ParagraphStyle(
        name='ReportTitle',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=10,
        leading=13,
        alignment=TA_RIGHT,
        textColor=GREEN,
    ))
    styles.add(ParagraphStyle(
        name='ReportMeta',
        parent=styles['Normal'],
        fontSize=8,
        leading=11,
        alignment=TA_RIGHT,
        textColor=MUTED,
    ))
    styles.add(ParagraphStyle(
        name='FieldLabel',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=7,
        leading=9,
        textColor=MUTED,
    ))
    styles.add(ParagraphStyle(
        name='FieldValue',
        parent=styles['Normal'],
        fontSize=8.5,
        leading=11,
        textColor=TEXT,
    ))
    styles.add(ParagraphStyle(
        name='TableHeader',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=7,
        leading=8,
        alignment=TA_CENTER,
        textColor=colors.white,
    ))
    styles.add(ParagraphStyle(
        name='SubjectCell',
        parent=styles['Normal'],
        fontSize=7.5,
        leading=9,
        textColor=TEXT,
    ))
    styles.add(ParagraphStyle(
        name='SectionTitle',
        parent=styles['Heading3'],
        fontName='Helvetica-Bold',
        fontSize=9,
        leading=12,
        textColor=GREEN,
        spaceBefore=7,
        spaceAfter=3,
    ))
    styles.add(ParagraphStyle(
        name='Comment',
        parent=styles['Normal'],
        fontSize=8.5,
        leading=12,
        textColor=TEXT,
    ))
    styles.add(ParagraphStyle(
        name='SummaryLabel',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=7,
        leading=9,
        textColor=MUTED,
        alignment=TA_CENTER,
    ))
    styles.add(ParagraphStyle(
        name='SummaryValue',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=11,
        leading=14,
        textColor=GREEN,
        alignment=TA_CENTER,
    ))

    story = []
    logo = _logo_flowable(school_logo)
    logo_cell = logo or Paragraph('KIVO', styles['SchoolName'])
    header = Table(
        [[
            logo_cell,
            [
                _paragraph(school['name'], styles['SchoolName']),
                _paragraph(school['address'], styles['SchoolDetails']),
                _paragraph(
                    ' · '.join(filter(None, (
                        school.get('phone_number'),
                        school.get('email'),
                    ))),
                    styles['SchoolDetails'],
                ),
            ],
            [
                Paragraph('STUDENT REPORT CARD', styles['ReportTitle']),
                _paragraph(f'{term} · {session}', styles['ReportMeta']),
                Paragraph('PUBLISHED', styles['ReportMeta']),
            ],
        ]],
        colWidths=(27 * mm, 93 * mm, 62 * mm),
    )
    header.setStyle(TableStyle([
        ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
        ('ALIGN', (2, 0), (2, 0), 'RIGHT'),
        ('LEFTPADDING', (0, 0), (-1, -1), 0),
        ('RIGHTPADDING', (0, 0), (-1, -1), 4),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 8),
        ('LINEBELOW', (0, 0), (-1, -1), 1, PALE_GREEN),
    ]))
    story.extend((header, Spacer(1, 7)))

    details = [
        ('STUDENT NAME', student['name'], 'ADMISSION NUMBER', student['admission_number']),
        ('CLASS', report['class_room']['name'], 'ACADEMIC SESSION', session),
        ('TERM', term, 'REPORT STATUS', 'Published'),
    ]
    detail_rows = [
        [
            _paragraph(label_one, styles['FieldLabel']),
            _paragraph(value_one, styles['FieldValue']),
            _paragraph(label_two, styles['FieldLabel']),
            _paragraph(value_two, styles['FieldValue']),
        ]
        for label_one, value_one, label_two, value_two in details
    ]
    detail_table = Table(
        detail_rows,
        colWidths=(27 * mm, 65 * mm, 34 * mm, 56 * mm),
    )
    detail_table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, -1), colors.HexColor('#F5F8F6')),
        ('BOX', (0, 0), (-1, -1), 0.5, GRID),
        ('INNERGRID', (0, 0), (-1, -1), 0.4, GRID),
        ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
        ('LEFTPADDING', (0, 0), (-1, -1), 6),
        ('RIGHTPADDING', (0, 0), (-1, -1), 6),
        ('TOPPADDING', (0, 0), (-1, -1), 6),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 6),
    ]))
    story.extend((detail_table, Spacer(1, 10)))

    headers = ('SUBJECT', 'CA 1 /20', 'CA 2 /20', 'EXAM /60', 'TOTAL /100', 'GRADE', 'REMARK')
    rows = [[Paragraph(escape(label), styles['TableHeader']) for label in headers]]
    for result in report['results']:
        rows.append([
            _paragraph(result['subject'], styles['SubjectCell']),
            _score(result['ca1']),
            _score(result['ca2']),
            _score(result['exam']),
            _score(result['total']),
            _paragraph(result['grade'], styles['SubjectCell']),
            _paragraph(result['remark'], styles['SubjectCell']),
        ])

    subject_table = LongTable(
        rows,
        colWidths=(54 * mm, 17 * mm, 17 * mm, 19 * mm, 19 * mm, 14 * mm, 42 * mm),
        repeatRows=1,
        splitByRow=1,
        hAlign='LEFT',
    )
    subject_table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, 0), GREEN),
        ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
        ('GRID', (0, 0), (-1, -1), 0.45, GRID),
        ('ROWBACKGROUNDS', (0, 1), (-1, -1), (colors.white, colors.HexColor('#F8FAF9'))),
        ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
        ('ALIGN', (1, 1), (5, -1), 'CENTER'),
        ('LEFTPADDING', (0, 0), (-1, -1), 5),
        ('RIGHTPADDING', (0, 0), (-1, -1), 5),
        ('TOPPADDING', (0, 0), (-1, -1), 5),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 5),
    ]))
    story.append(subject_table)
    story.append(Spacer(1, 10))

    total = _score(report['total_marks_obtained'])
    possible = _score(report['total_possible_marks'])
    average = report['average_percentage']
    average_text = '—' if average is None else f'{average:.2f}%'
    summary_items = (
        ('OVERALL TOTAL', f'{total} / {possible}'),
        ('AVERAGE', average_text),
        ('NUMBER OF SUBJECTS', str(report['number_of_subjects'])),
    )
    summary = Table(
        [[
            [
                Paragraph(label, styles['SummaryLabel']),
                Paragraph(escape(value), styles['SummaryValue']),
            ]
            for label, value in summary_items
        ]],
        colWidths=(60 * mm, 60 * mm, 62 * mm),
    )
    summary.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, -1), PALE_GREEN),
        ('BOX', (0, 0), (-1, -1), 0.6, GRID),
        ('INNERGRID', (0, 0), (-1, -1), 0.5, GRID),
        ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
        ('TOPPADDING', (0, 0), (-1, -1), 8),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 8),
    ]))
    story.append(summary)

    for title, comment in (
        ("FORM TEACHER'S COMMENT", report['form_teacher_comment']),
        ("PRINCIPAL'S COMMENT", report['principal_comment']),
    ):
        story.append(Paragraph(escape(title), styles['SectionTitle']))
        story.append(_paragraph(comment or '—', styles['Comment']))
        story.append(Spacer(1, 4))

    def draw_page(canvas, document):
        canvas.saveState()
        canvas.setStrokeColor(GRID)
        canvas.setLineWidth(0.5)
        canvas.line(margin, page_height - 19 * mm, page_width - margin, page_height - 19 * mm)
        canvas.setFont('Helvetica', 7)
        canvas.setFillColor(MUTED)
        canvas.drawString(
            margin,
            page_height - 15 * mm,
            f"{school['name']} | {student['name']} | {student['admission_number']}",
        )
        canvas.line(margin, 15 * mm, page_width - margin, 15 * mm)
        canvas.drawString(margin, 10 * mm, 'Generated from published KIVO report data')
        canvas.drawRightString(
            page_width - margin,
            10 * mm,
            f'Page {document.page}',
        )
        canvas.restoreState()

    document = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        rightMargin=margin,
        leftMargin=margin,
        topMargin=26 * mm,
        bottomMargin=21 * mm,
        title=f'{school["name"]} - {student["name"]} - {term} {session}',
        author='KIVO',
    )
    document.build(story, onFirstPage=draw_page, onLaterPages=draw_page)
    buffer.seek(0)
    return buffer
