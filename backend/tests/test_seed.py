from datetime import date
from pathlib import Path

import pytest
from PIL import Image
from sqlmodel import func, select

from app import photo_storage, seed
from app.models import Entry, EntryPhoto, User

TODAY = date(2026, 12, 17)


def count(session, model):
    return session.exec(select(func.count()).select_from(model)).one()


def test_seed_creates_demo_data_on_empty_database(session):
    assert seed.seed(session, today=TODAY) is True

    users = session.exec(select(User)).all()
    entries = session.exec(select(Entry)).all()
    photos = session.exec(select(EntryPhoto)).all()

    assert [user.email for user in users] == [seed.DEMO_EMAIL]
    assert len(entries) == len(seed.DEMO_ENTRIES) == 20
    assert len(photos) == sum(len(entry.photos) for entry in seed.DEMO_ENTRIES)
    assert all(entry.user_id == users[0].id for entry in entries)


def test_seed_spreads_entries_over_months_years_and_categories(session):
    seed.seed(session, today=TODAY)
    entries = session.exec(select(Entry)).all()

    assert len({entry.entry_date.year for entry in entries}) >= 2
    assert (
        len({(entry.entry_date.year, entry.entry_date.month) for entry in entries})
        >= 10
    )
    assert {entry.category for entry in entries} == {
        "uncategorized",
        "work_equipment",
        "literature",
        "training",
        "trips",
        "other",
    }
    assert {entry.kind for entry in entries} == {"receipt", "trip"}
    assert all(entry.entry_date <= TODAY for entry in entries)


def test_seed_has_entries_with_and_without_photos(session):
    seed.seed(session, today=TODAY)
    entry_ids_with_photos = set(session.exec(select(EntryPhoto.entry_id)).all())
    entry_ids = set(session.exec(select(Entry.id)).all())

    assert entry_ids_with_photos
    assert entry_ids - entry_ids_with_photos


def test_seed_writes_valid_photo_files(session):
    seed.seed(session, today=TODAY)
    photos = session.exec(select(EntryPhoto)).all()

    assert {photo.content_type for photo in photos} == {
        "image/jpeg",
        "image/png",
        "application/pdf",
    }
    for photo in photos:
        path = Path(photo_storage.PHOTO_DIR) / photo.file_path
        content = path.read_bytes()
        if photo.content_type == "application/pdf":
            assert content.startswith(b"%PDF-")
        else:
            with Image.open(path) as image:
                expected = photo_storage.PHOTO_TYPES[photo.content_type]["format"]
                assert image.format == expected


def test_seed_twice_does_not_create_duplicates(session):
    assert seed.seed(session, today=TODAY) is True
    counts = (count(session, User), count(session, Entry), count(session, EntryPhoto))
    files = sorted(Path(photo_storage.PHOTO_DIR).iterdir())

    assert seed.seed(session, today=TODAY) is False

    assert (
        count(session, User),
        count(session, Entry),
        count(session, EntryPhoto),
    ) == counts
    assert sorted(Path(photo_storage.PHOTO_DIR).iterdir()) == files


def test_seed_does_not_touch_an_existing_demo_account(session):
    session.add(User(name="Someone", email=seed.DEMO_EMAIL, password_hash="x"))
    session.commit()

    assert seed.seed(session, today=TODAY) is False
    assert count(session, Entry) == 0


def test_seed_removes_saved_files_when_it_fails(session, monkeypatch):
    calls = 0
    original = seed.make_receipt_file

    def fail_on_third_file(*args):
        nonlocal calls
        calls += 1
        if calls == 3:
            raise RuntimeError("disk full")
        return original(*args)

    monkeypatch.setattr(seed, "make_receipt_file", fail_on_third_file)

    with pytest.raises(RuntimeError):
        seed.seed(session, today=TODAY)

    assert count(session, User) == 0
    assert count(session, Entry) == 0
    assert list(Path(photo_storage.PHOTO_DIR).iterdir()) == []


def test_demo_user_can_log_in_and_sees_the_entries(client, session):
    seed.seed(session, today=TODAY)

    login = client.post(
        "/login",
        json={"email": seed.DEMO_EMAIL, "password": seed.DEMO_PASSWORD},
    )
    assert login.status_code == 200
    token = login.json()["access_token"]

    response = client.get("/entries", headers={"Authorization": f"Bearer {token}"})
    assert response.status_code == 200
    assert len(response.json()) == 20
    assert any(entry["photo_count"] == 2 for entry in response.json())


def test_main_refuses_outside_development(monkeypatch, capsys):
    monkeypatch.setattr(seed, "APP_ENV", "production")

    assert seed.main() == 1
    assert "only for development" in capsys.readouterr().out
