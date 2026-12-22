import sys
from dataclasses import dataclass, field
from datetime import date, timedelta
from io import BytesIO

from PIL import Image, ImageDraw, ImageFont
from sqlmodel import Session, select

from app.config import APP_ENV
from app.models import Entry, EntryPhoto, User
from app.photo_storage import delete_photo_file, save_photo
from app.security import hash_password

DEMO_NAME = "Demo Azubi"
DEMO_EMAIL = "demo@example.com"
DEMO_PASSWORD = "demo1234"


@dataclass(frozen=True)
class DemoEntry:
    days_ago: int
    category: str
    note: str
    amount: int | None = None
    kind: str = "receipt"
    distance_km: int | None = None
    days: int | None = None
    photos: tuple[str, ...] = field(default_factory=tuple)


DEMO_ENTRIES = [
    DemoEntry(3, "work_equipment", "Sicherheitsschuhe", 7990, photos=("image/jpeg",)),
    DemoEntry(9, "literature", "Fachbuch Elektrotechnik", 3450, photos=("image/png",)),
    DemoEntry(
        16,
        "trips",
        "Fahrt zur Berufsschule",
        kind="trip",
        distance_km=24,
        days=5,
    ),
    DemoEntry(27, "training", "Online-Kurs Excel", 4900, photos=("application/pdf",)),
    DemoEntry(41, "work_equipment", "Taschenrechner", 1999),
    DemoEntry(
        58,
        "work_equipment",
        "Laptop-Tasche",
        3999,
        photos=("image/jpeg", "image/jpeg"),
    ),
    DemoEntry(72, "other", "Bewerbungsfotos", 2500, photos=("image/jpeg",)),
    DemoEntry(
        95,
        "trips",
        "Fahrt zum Lehrgang",
        kind="trip",
        distance_km=42,
        days=2,
    ),
    DemoEntry(118, "literature", "Prüfungsvorbereitung Teil 1", 2890),
    DemoEntry(146, "training", "Erste-Hilfe-Kurs", 3500, photos=("image/png",)),
    DemoEntry(175, "uncategorized", "Beleg ohne Betrag", photos=("image/jpeg",)),
    DemoEntry(203, "work_equipment", "USB-Stick 64 GB", 1299, photos=("image/jpeg",)),
    DemoEntry(236, "other", "Kontoführungsgebühren", 1600),
    DemoEntry(
        268,
        "trips",
        "Fahrt zur Zwischenprüfung",
        kind="trip",
        distance_km=31,
        days=1,
    ),
    DemoEntry(
        301,
        "literature",
        "Tabellenbuch Metall",
        4250,
        photos=("image/jpeg", "application/pdf"),
    ),
    DemoEntry(334, "training", "Lernplattform Jahresabo", 5990),
    DemoEntry(372, "work_equipment", "Arbeitshose", 4495, photos=("image/png",)),
    DemoEntry(405, "uncategorized", "Schreibwaren", 870),
    DemoEntry(438, "other", "Fachzeitschrift Abo", 3600, photos=("image/jpeg",)),
    DemoEntry(470, "literature", "Formelsammlung", 1495),
]


def format_euro(cents: int | None) -> str:
    if cents is None:
        return "Betrag fehlt"
    return f"{cents // 100},{cents % 100:02d} EUR"


def make_receipt_file(content_type: str, entry: DemoEntry, entry_date: date) -> bytes:
    image = Image.new("RGB", (600, 800), "white")
    draw = ImageDraw.Draw(image)
    font = ImageFont.load_default(size=32)
    lines = [
        "QUITT DEMO-BELEG",
        "",
        entry.note,
        entry_date.strftime("%d.%m.%Y"),
        "",
        f"Summe: {format_euro(entry.amount)}",
    ]
    for index, line in enumerate(lines):
        draw.text((40, 60 + index * 56), line, fill="black", font=font)

    output = BytesIO()
    formats = {"image/jpeg": "JPEG", "image/png": "PNG", "application/pdf": "PDF"}
    image.save(output, format=formats[content_type])
    return output.getvalue()


def demo_user_exists(session: Session) -> bool:
    return (
        session.exec(select(User).where(User.email == DEMO_EMAIL)).first() is not None
    )


def seed(session: Session, today: date | None = None) -> bool:
    if demo_user_exists(session):
        return False

    today = today or date.today()
    saved_files: list[str] = []

    try:
        user = User(
            name=DEMO_NAME,
            email=DEMO_EMAIL,
            password_hash=hash_password(DEMO_PASSWORD),
        )
        session.add(user)
        session.flush()

        for demo_entry in DEMO_ENTRIES:
            entry_date = today - timedelta(days=demo_entry.days_ago)
            entry = Entry(
                user_id=user.id,
                kind=demo_entry.kind,
                amount=demo_entry.amount,
                entry_date=entry_date,
                category=demo_entry.category,
                note=demo_entry.note,
                distance_km=demo_entry.distance_km,
                days=demo_entry.days,
            )
            session.add(entry)
            session.flush()

            for content_type in demo_entry.photos:
                content = make_receipt_file(content_type, demo_entry, entry_date)
                filename = save_photo(content, content_type)
                saved_files.append(filename)
                session.add(
                    EntryPhoto(
                        entry_id=entry.id,
                        file_path=filename,
                        content_type=content_type,
                    )
                )

        session.commit()
    except Exception:
        session.rollback()
        for filename in saved_files:
            delete_photo_file(filename)
        raise

    return True


def main() -> int:
    if APP_ENV != "development":
        print(f"Demo data is only for development (APP_ENV is '{APP_ENV}').")
        return 1

    from app.database import engine

    engine.echo = False

    with Session(engine) as session:
        created = seed(session)

    if not created:
        print(f"Demo data already exists. Log in with {DEMO_EMAIL} / {DEMO_PASSWORD}.")
        return 0

    photo_count = sum(len(demo_entry.photos) for demo_entry in DEMO_ENTRIES)
    print(
        f"Created demo user with {len(DEMO_ENTRIES)} entries and {photo_count} photos."
    )
    print(f"Log in with {DEMO_EMAIL} / {DEMO_PASSWORD}.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
