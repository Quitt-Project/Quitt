from io import BytesIO

from reportlab.lib.pagesizes import A4
from reportlab.lib.utils import simpleSplit
from reportlab.pdfgen import canvas

from app.models import Entry

CATEGORIES = {
    "uncategorized": "Ohne Kategorie",
    "work_equipment": "Arbeitsmittel",
    "literature": "Fachliteratur",
    "training": "Fortbildung",
    "trips": "Fahrten",
    "other": "Sonstiges",
}

TAX_NOTICE = (
    "Quitt sammelt und sortiert Belege, bietet aber keine Steuerberatung. "
    "Die Anwendung prueft nicht, ob Ausgaben steuerlich absetzbar sind, "
    "und berechnet keine Steuererstattung. "
    "Bei steuerlichen Fragen wenden Sie sich bitte an einen "
    "Lohnsteuerhilfeverein oder eine Steuerberatung."
)


def format_amount(amount: int) -> str:
    euros = amount // 100
    cents = amount % 100

    return f"{euros},{cents:02d} EUR"


def generate_pdf(
    year: int,
    entries: list[Entry],
) -> bytes:
    grouped_entries = {category: [] for category in CATEGORIES}

    for entry in entries:
        grouped_entries[entry.category].append(entry)

    category_totals = {}
    for category, category_entries in grouped_entries.items():
        category_total = 0

        for entry in category_entries:
            category_total += entry.amount or 0

        category_totals[category] = category_total

    total = sum(category_totals.values())

    buffer = BytesIO()

    pdf = canvas.Canvas(buffer, pagesize=A4)

    pdf.setTitle(f"quitt - Jahresuebersicht {year}")

    width, height = A4
    x = 50
    y = height - 50

    entry_x = x + 15
    max_text_width = width - entry_x - 50

    def ensure_space(required_height: int) -> None:
        nonlocal y

        if y - required_height < 50:
            pdf.showPage()
            y = height - 50

    pdf.setFont("Helvetica-Bold", 16)
    pdf.drawString(x, y, f"quitt - Jahresuebersicht {year}")
    y -= 40

    for category, category_name in CATEGORIES.items():
        ensure_space(60)

        pdf.setFont("Helvetica-Bold", 12)
        pdf.drawString(x, y, category_name)
        y -= 25

        for entry in grouped_entries[category]:
            amount = format_amount(entry.amount or 0)
            note = entry.note or "Ohne Notiz"

            text = f"{entry.entry_date} - {note}: {amount}"

            lines = simpleSplit(
                text,
                "Helvetica",
                10,
                max_text_width,
            )

            for line in lines:
                ensure_space(20)

                pdf.setFont("Helvetica", 10)
                pdf.drawString(entry_x, y, line)

                y -= 20

        ensure_space(35)

        pdf.setFont("Helvetica-Bold", 10)
        pdf.drawString(x + 15, y, f"Summe: {format_amount(category_totals[category])}")
        y -= 35
    notice_lines = simpleSplit(TAX_NOTICE, "Helvetica", 9, width - 2 * x)

    ensure_space(40 + len(notice_lines) * 15 + 10)

    pdf.setFont("Helvetica-Bold", 12)
    pdf.drawString(x, y, f"Gesamtsumme: {format_amount(total)}")
    y -= 40

    pdf.setFont("Helvetica", 9)

    for line in notice_lines:
        pdf.drawString(x, y, line)
        y -= 15

    pdf.showPage()
    pdf.save()

    return buffer.getvalue()
