from datetime import date
from io import BytesIO

from fastapi.testclient import TestClient
from pypdf import PdfReader

from app.models import Entry
from app.pdf_export import format_amount, generate_pdf
from tests.test_entries import create_user_and_login


def test_generate_pdf():
    pdf_bytes = generate_pdf(2026, [])

    assert isinstance(pdf_bytes, bytes)
    assert pdf_bytes.startswith(b"%PDF-")
    assert len(pdf_bytes) > 0


def test_generate_pdf_with_entries():
    entries = [
        Entry(
            user_id=1,
            kind="receipt",
            amount=1999,
            entry_date=date(2026, 6, 15),
            category="work_equipment",
            note="USB-C Adapter",
        ),
        Entry(
            user_id=1,
            kind="receipt",
            amount=1500,
            entry_date=date(2026, 7, 10),
            category="literature",
            note="Python Buch",
        ),
    ]

    pdf_bytes = generate_pdf(2026, entries)

    reader = PdfReader(BytesIO(pdf_bytes))

    text = ""

    for page in reader.pages:
        text += page.extract_text() or ""
        text += "\n"

    assert "Arbeitsmittel" in text
    assert "Fachliteratur" in text
    assert "Fortbildung" in text
    assert "Fahrten" in text
    assert "Sonstiges" in text
    assert "Ohne Kategorie" in text

    assert "USB-C Adapter" in text
    assert "Python Buch" in text

    assert "19,99 EUR" in text
    assert "15,00 EUR" in text
    assert text.count("Summe: 0,00 EUR") == 4
    assert "34,99 EUR" in text

    assert "keine Steuerberatung" in text
    assert "Lohnsteuerhilfeverein" in text


def test_format_amount():
    assert format_amount(1999) == "19,99 EUR"
    assert format_amount(1500) == "15,00 EUR"
    assert format_amount(105) == "1,05 EUR"
    assert format_amount(0) == "0,00 EUR"


def test_export_pdf_empty_year(client: TestClient):
    token = create_user_and_login(
        client,
        "Illia",
        "illia@example.com",
    )

    response = client.get(
        "/export/pdf",
        params={"year": 2026},
        headers={
            "Authorization": f"Bearer {token}",
        },
    )

    assert response.status_code == 200
    assert response.headers["content-type"] == "application/pdf"
    assert response.headers["content-disposition"] == (
        'attachment; filename="quitt-2026.pdf"'
    )
    assert response.content.startswith(b"%PDF-")


def test_export_pdf_with_entries(client: TestClient):
    illia_token = create_user_and_login(
        client,
        "Illia",
        "illia@example.com",
    )

    andreas_token = create_user_and_login(
        client,
        "Andreas",
        "andreas@example.com",
    )

    entries = [
        ("2026-06-15", "work_equipment", "USB-C Adapter", 1999),
        ("2026-07-10", "literature", "Python Buch", 1500),
        ("2025-06-15", "training", "Old Course", 5000),
    ]

    for entry_date, category, note, amount in entries:
        response = client.post(
            "/entries",
            json={
                "kind": "receipt",
                "amount": amount,
                "entry_date": entry_date,
                "category": category,
                "note": note,
            },
            headers={
                "Authorization": f"Bearer {illia_token}",
            },
        )

        assert response.status_code == 201

    other_response = client.post(
        "/entries",
        json={
            "kind": "receipt",
            "amount": 9999,
            "entry_date": "2026-08-15",
            "category": "other",
            "note": "Private Test Entry",
        },
        headers={
            "Authorization": f"Bearer {andreas_token}",
        },
    )

    assert other_response.status_code == 201

    response = client.get(
        "/export/pdf",
        params={"year": 2026},
        headers={
            "Authorization": f"Bearer {illia_token}",
        },
    )

    assert response.status_code == 200
    assert response.headers["content-type"] == "application/pdf"

    reader = PdfReader(BytesIO(response.content))

    text = ""

    for page in reader.pages:
        text += page.extract_text() or ""
        text += "\n"

    assert "USB-C Adapter" in text
    assert "Python Buch" in text

    assert "Old Course" not in text
    assert "Private Test Entry" not in text

    assert "19,99 EUR" in text
    assert "15,00 EUR" in text
    assert "34,99 EUR" in text

    assert "Lohnsteuerhilfeverein" in text
    assert "Steuerberatung" in text


def test_export_pdf_without_token(client: TestClient):
    response = client.get(
        "/export/pdf",
        params={"year": 2026},
    )

    assert response.status_code == 401
