from io import BytesIO

import pytest
from fastapi.testclient import TestClient
from PIL import Image


def create_user_and_login(client: TestClient, name: str, email: str) -> str:
    password = "sicheresPasswort123"

    register_response = client.post(
        "/register",
        json={
            "name": name,
            "email": email,
            "password": password,
        },
    )

    assert register_response.status_code == 201

    login_response = client.post(
        "/login",
        json={
            "email": email,
            "password": password,
        },
    )

    assert login_response.status_code == 200

    return login_response.json()["access_token"]


def test_create_entry(client):
    access_token = create_user_and_login(client, "Illia", "illia@example.com")

    response = client.post(
        "/entries",
        json={
            "kind": "receipt",
            "amount": 1999,
            "category": "work_equipment",
            "note": "USB-C Adapter",
        },
        headers={"Authorization": f"Bearer {access_token}"},
    )

    assert response.status_code == 201

    data = response.json()

    assert data["id"] is not None
    assert data["kind"] == "receipt"
    assert data["amount"] == 1999
    assert data["category"] == "work_equipment"
    assert data["note"] == "USB-C Adapter"

    assert "user_id" not in data
    assert "photo_path" not in data


def test_create_entry_without_token(client):
    response = client.post(
        "/entries",
        json={
            "kind": "receipt",
            "amount": 1999,
            "category": "work_equipment",
        },
    )

    assert response.status_code == 401


def test_list_entries_only_returns_own_entries(client):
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

    illia_entry = client.post(
        "/entries",
        json={
            "kind": "receipt",
            "amount": 1999,
            "category": "work_equipment",
            "note": "Illias Entry",
        },
        headers={"Authorization": f"Bearer {illia_token}"},
    )

    assert illia_entry.status_code == 201

    andreas_entry = client.post(
        "/entries",
        json={
            "kind": "receipt",
            "amount": 2999,
            "category": "literature",
            "note": "Andreas Entry",
        },
        headers={"Authorization": f"Bearer {andreas_token}"},
    )

    assert andreas_entry.status_code == 201

    response = client.get(
        "/entries",
        headers={"Authorization": f"Bearer {illia_token}"},
    )

    assert response.status_code == 200

    entries = response.json()

    assert len(entries) == 1
    assert entries[0]["amount"] == 1999
    assert entries[0]["note"] == "Illias Entry"


def test_get_own_entry(client: TestClient):
    access_token = create_user_and_login(
        client,
        "Illia",
        "illia@example.com",
    )

    create_response = client.post(
        "/entries",
        json={
            "kind": "receipt",
            "amount": 1999,
            "category": "work_equipment",
        },
        headers={"Authorization": f"Bearer {access_token}"},
    )

    assert create_response.status_code == 201

    entry_id = create_response.json()["id"]

    response = client.get(
        f"/entries/{entry_id}",
        headers={"Authorization": f"Bearer {access_token}"},
    )

    assert response.status_code == 200
    assert response.json()["id"] == entry_id
    assert response.json()["amount"] == 1999


def test_get_other_users_entry_returns_404(client: TestClient):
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

    create_response = client.post(
        "/entries",
        json={
            "kind": "receipt",
            "amount": 1999,
            "category": "work_equipment",
        },
        headers={"Authorization": f"Bearer {illia_token}"},
    )

    assert create_response.status_code == 201

    entry_id = create_response.json()["id"]

    response = client.get(
        f"/entries/{entry_id}",
        headers={"Authorization": f"Bearer {andreas_token}"},
    )

    assert response.status_code == 404
    assert response.json() == {"detail": "Entry not found"}


def test_update_own_entry(client: TestClient):
    access_token = create_user_and_login(
        client,
        "Illia",
        "illia@example.com",
    )

    create_response = client.post(
        "/entries",
        json={
            "kind": "receipt",
            "amount": 1999,
            "category": "work_equipment",
            "note": "Alte Notiz",
        },
        headers={"Authorization": f"Bearer {access_token}"},
    )

    assert create_response.status_code == 201

    entry_id = create_response.json()["id"]

    response = client.patch(
        f"/entries/{entry_id}",
        json={
            "amount": 2499,
            "note": "Neue Notiz",
        },
        headers={"Authorization": f"Bearer {access_token}"},
    )

    assert response.status_code == 200

    data = response.json()

    assert data["amount"] == 2499
    assert data["note"] == "Neue Notiz"
    assert data["category"] == "work_equipment"
    assert data["photo_count"] == 0


def test_update_other_users_entry_returns_404(client: TestClient):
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

    create_response = client.post(
        "/entries",
        json={
            "kind": "receipt",
            "amount": 1999,
            "category": "work_equipment",
        },
        headers={"Authorization": f"Bearer {illia_token}"},
    )

    assert create_response.status_code == 201

    entry_id = create_response.json()["id"]

    response = client.patch(
        f"/entries/{entry_id}",
        json={
            "amount": 999999,
        },
        headers={"Authorization": f"Bearer {andreas_token}"},
    )

    assert response.status_code == 404
    assert response.json() == {"detail": "Entry not found"}


def test_delete_own_entry(client: TestClient):
    access_token = create_user_and_login(
        client,
        "Illia",
        "illia@example.com",
    )

    create_response = client.post(
        "/entries",
        json={
            "kind": "receipt",
            "amount": 1999,
            "category": "work_equipment",
        },
        headers={"Authorization": f"Bearer {access_token}"},
    )

    assert create_response.status_code == 201

    entry_id = create_response.json()["id"]

    delete_response = client.delete(
        f"/entries/{entry_id}",
        headers={"Authorization": f"Bearer {access_token}"},
    )

    assert delete_response.status_code == 204

    get_response = client.get(
        f"/entries/{entry_id}",
        headers={"Authorization": f"Bearer {access_token}"},
    )

    assert get_response.status_code == 404


def test_delete_other_users_entry_returns_404(client: TestClient):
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

    create_response = client.post(
        "/entries",
        json={
            "kind": "receipt",
            "amount": 1999,
            "category": "work_equipment",
        },
        headers={"Authorization": f"Bearer {illia_token}"},
    )

    assert create_response.status_code == 201

    entry_id = create_response.json()["id"]

    delete_response = client.delete(
        f"/entries/{entry_id}",
        headers={"Authorization": f"Bearer {andreas_token}"},
    )

    assert delete_response.status_code == 404

    get_response = client.get(
        f"/entries/{entry_id}",
        headers={"Authorization": f"Bearer {illia_token}"},
    )

    assert get_response.status_code == 200


@pytest.mark.parametrize(
    "field",
    ["kind", "category", "entry_date"],
)
def test_update_entry_rejects_null_required_fields(
    client: TestClient,
    field: str,
):
    access_token = create_user_and_login(
        client,
        "Illia",
        "illia@example.com",
    )

    create_response = client.post(
        "/entries",
        json={
            "kind": "receipt",
            "amount": 1999,
            "category": "work_equipment",
        },
        headers={"Authorization": f"Bearer {access_token}"},
    )

    assert create_response.status_code == 201

    entry_id = create_response.json()["id"]

    response = client.patch(
        f"/entries/{entry_id}",
        json={
            field: None,
        },
        headers={"Authorization": f"Bearer {access_token}"},
    )

    assert response.status_code == 422


@pytest.mark.parametrize(
    "field",
    ["amount", "note", "distance_km", "days"],
)
def test_update_entry_allows_null_optional_fields(
    client: TestClient,
    field: str,
):
    access_token = create_user_and_login(
        client,
        "Illia",
        "illia@example.com",
    )

    create_response = client.post(
        "/entries",
        json={
            "kind": "receipt",
            "amount": 1999,
            "category": "work_equipment",
            "note": "Test",
            "distance_km": 20,
            "days": 2,
        },
        headers={"Authorization": f"Bearer {access_token}"},
    )

    assert create_response.status_code == 201

    entry_id = create_response.json()["id"]

    response = client.patch(
        f"/entries/{entry_id}",
        json={
            field: None,
        },
        headers={"Authorization": f"Bearer {access_token}"},
    )

    assert response.status_code == 200
    assert response.json()[field] is None


def test_list_entries_filter_by_year(client: TestClient):
    token = create_user_and_login(
        client,
        "Illia",
        "illia@example.com",
    )

    first_response = client.post(
        "/entries",
        json={
            "kind": "receipt",
            "amount": 1999,
            "entry_date": "2026-06-15",
            "category": "work_equipment",
        },
        headers={
            "Authorization": f"Bearer {token}",
        },
    )

    assert first_response.status_code == 201

    second_response = client.post(
        "/entries",
        json={
            "kind": "receipt",
            "amount": 2999,
            "entry_date": "2025-06-15",
            "category": "literature",
        },
        headers={
            "Authorization": f"Bearer {token}",
        },
    )

    assert second_response.status_code == 201

    response = client.get(
        "/entries?year=2026",
        headers={
            "Authorization": f"Bearer {token}",
        },
    )

    assert response.status_code == 200

    entries = response.json()

    assert len(entries) == 1
    assert entries[0]["amount"] == 1999
    assert entries[0]["entry_date"] == "2026-06-15"


def test_list_entries_filter_by_month(client: TestClient):
    token = create_user_and_login(
        client,
        "Illia",
        "illia@example.com",
    )

    first_response = client.post(
        "/entries",
        json={
            "kind": "receipt",
            "amount": 1999,
            "entry_date": "2026-06-15",
            "category": "work_equipment",
        },
        headers={
            "Authorization": f"Bearer {token}",
        },
    )

    assert first_response.status_code == 201

    second_response = client.post(
        "/entries",
        json={
            "kind": "receipt",
            "amount": 2999,
            "entry_date": "2026-07-15",
            "category": "literature",
        },
        headers={
            "Authorization": f"Bearer {token}",
        },
    )

    assert second_response.status_code == 201

    response = client.get(
        "/entries?month=6",
        headers={
            "Authorization": f"Bearer {token}",
        },
    )

    assert response.status_code == 200

    entries = response.json()

    assert len(entries) == 1
    assert entries[0]["amount"] == 1999
    assert entries[0]["entry_date"] == "2026-06-15"


@pytest.mark.parametrize("month", [0, 13])
def test_list_entries_rejects_invalid_month(
    client: TestClient,
    month: int,
):
    token = create_user_and_login(
        client,
        "Illia",
        "illia@example.com",
    )

    response = client.get(
        f"/entries?month={month}",
        headers={
            "Authorization": f"Bearer {token}",
        },
    )

    assert response.status_code == 422


def test_list_entries_filter_by_category(client: TestClient):
    token = create_user_and_login(
        client,
        "Illia",
        "illia@example.com",
    )

    first_response = client.post(
        "/entries",
        json={
            "kind": "receipt",
            "amount": 1999,
            "category": "work_equipment",
        },
        headers={
            "Authorization": f"Bearer {token}",
        },
    )

    assert first_response.status_code == 201

    second_response = client.post(
        "/entries",
        json={
            "kind": "receipt",
            "amount": 2999,
            "category": "literature",
        },
        headers={
            "Authorization": f"Bearer {token}",
        },
    )

    assert second_response.status_code == 201

    response = client.get(
        "/entries?category=work_equipment",
        headers={
            "Authorization": f"Bearer {token}",
        },
    )

    assert response.status_code == 200

    entries = response.json()

    assert len(entries) == 1
    assert entries[0]["amount"] == 1999
    assert entries[0]["category"] == "work_equipment"


def test_list_entries_rejects_invalid_category(client: TestClient):
    token = create_user_and_login(
        client,
        "Illia",
        "illia@example.com",
    )

    response = client.get(
        "/entries?category=food",
        headers={
            "Authorization": f"Bearer {token}",
        },
    )

    assert response.status_code == 422


def test_list_entries_filter_by_note(client: TestClient):
    token = create_user_and_login(
        client,
        "Illia",
        "illia@example.com",
    )

    notes = [
        ("Neuer LAPTOP gekauft", 1999),
        ("USB-C Adapter", 2999),
        ("Laptop-Tasche", 3999),
    ]

    for note, amount in notes:
        response = client.post(
            "/entries",
            json={
                "kind": "receipt",
                "amount": amount,
                "category": "work_equipment",
                "note": note,
            },
            headers={
                "Authorization": f"Bearer {token}",
            },
        )

        assert response.status_code == 201

    response = client.get(
        "/entries?q=laptop",
        headers={
            "Authorization": f"Bearer {token}",
        },
    )

    assert response.status_code == 200

    entries = response.json()

    assert len(entries) == 2

    amounts = {entry["amount"] for entry in entries}

    assert amounts == {1999, 3999}


@pytest.mark.parametrize(
    "search_term,expected_amount",
    [
        ("50%", 1999),
        ("USB_C", 2999),
    ],
)
def test_list_entries_search_special_characters(
    client: TestClient,
    search_term: str,
    expected_amount: int,
):
    token = create_user_and_login(
        client,
        "Illia",
        "illia@example.com",
    )

    notes = [
        ("50% Rabatt", 1999),
        ("50 Euro bezahlt", 3999),
        ("USB_C Adapter", 2999),
        ("USB-C Adapter", 4999),
    ]

    for note, amount in notes:
        response = client.post(
            "/entries",
            json={
                "kind": "receipt",
                "amount": amount,
                "note": note,
            },
            headers={
                "Authorization": f"Bearer {token}",
            },
        )

        assert response.status_code == 201

    response = client.get(
        "/entries",
        params={"q": search_term},
        headers={
            "Authorization": f"Bearer {token}",
        },
    )

    assert response.status_code == 200

    entries = response.json()

    assert len(entries) == 1
    assert entries[0]["amount"] == expected_amount


def test_list_entries_combined_filters_and_user_isolation(
    client: TestClient,
):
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
        ("2026-06-15", "work_equipment", "Laptop gekauft", 1999),
        ("2026-07-15", "work_equipment", "Laptop gekauft", 2999),
        ("2025-06-15", "work_equipment", "Laptop gekauft", 3999),
        ("2026-06-15", "literature", "Laptop gekauft", 4999),
        ("2026-06-15", "work_equipment", "USB-C Adapter", 5999),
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
            "entry_date": "2026-06-15",
            "category": "work_equipment",
            "note": "Laptop gekauft",
        },
        headers={
            "Authorization": f"Bearer {andreas_token}",
        },
    )

    assert other_response.status_code == 201

    response = client.get(
        "/entries",
        params={
            "year": 2026,
            "month": 6,
            "category": "work_equipment",
            "q": "laptop",
        },
        headers={
            "Authorization": f"Bearer {illia_token}",
        },
    )

    assert response.status_code == 200

    filtered_entries = response.json()

    assert len(filtered_entries) == 1
    assert filtered_entries[0]["amount"] == 1999
    assert filtered_entries[0]["note"] == "Laptop gekauft"


@pytest.mark.parametrize("year", [0, -5, 2200])
def test_list_entries_rejects_invalid_year(
    client: TestClient,
    year: int,
):
    token = create_user_and_login(
        client,
        "Illia",
        "illia@example.com",
    )

    response = client.get(
        "/entries",
        params={"year": year},
        headers={
            "Authorization": f"Bearer {token}",
        },
    )

    assert response.status_code == 422


@pytest.mark.parametrize("search_term", ["", "   "])
def test_list_entries_ignores_empty_search(
    client: TestClient,
    search_term: str,
):
    token = create_user_and_login(
        client,
        "Illia",
        "illia@example.com",
    )

    for note in ["Laptop gekauft", None]:
        response = client.post(
            "/entries",
            json={
                "kind": "receipt",
                "amount": 1999,
                "note": note,
            },
            headers={
                "Authorization": f"Bearer {token}",
            },
        )

        assert response.status_code == 201

    response = client.get(
        "/entries",
        params={"q": search_term},
        headers={
            "Authorization": f"Bearer {token}",
        },
    )

    assert response.status_code == 200

    entries = response.json()

    assert len(entries) == 2


def test_entry_without_photos_has_zero_photo_count(
    client: TestClient,
):
    token = create_user_and_login(
        client,
        "Illia",
        "illia@example.com",
    )

    create_response = client.post(
        "/entries",
        json={
            "kind": "receipt",
            "amount": 1999,
            "category": "work_equipment",
        },
        headers={
            "Authorization": f"Bearer {token}",
        },
    )

    assert create_response.status_code == 201
    assert create_response.json()["photo_count"] == 0

    entry_id = create_response.json()["id"]

    get_response = client.get(
        f"/entries/{entry_id}",
        headers={
            "Authorization": f"Bearer {token}",
        },
    )

    assert get_response.status_code == 200
    assert get_response.json()["photo_count"] == 0

    list_response = client.get(
        "/entries",
        headers={
            "Authorization": f"Bearer {token}",
        },
    )

    assert list_response.status_code == 200
    assert len(list_response.json()) == 1
    assert list_response.json()[0]["photo_count"] == 0


def test_entry_with_one_photo_has_photo_count_one(
    client: TestClient,
):
    token = create_user_and_login(
        client,
        "Illia",
        "illia@example.com",
    )

    create_response = client.post(
        "/entries",
        json={
            "kind": "receipt",
            "amount": 1999,
            "category": "work_equipment",
        },
        headers={
            "Authorization": f"Bearer {token}",
        },
    )

    assert create_response.status_code == 201

    entry_id = create_response.json()["id"]

    buffer = BytesIO()
    image = Image.new("RGB", (10, 10), color="white")
    image.save(buffer, format="JPEG")

    upload_response = client.post(
        f"/entries/{entry_id}/photos",
        files={
            "photo": (
                "receipt.jpg",
                buffer.getvalue(),
                "image/jpeg",
            )
        },
        headers={
            "Authorization": f"Bearer {token}",
        },
    )

    assert upload_response.status_code == 201

    get_response = client.get(
        f"/entries/{entry_id}",
        headers={
            "Authorization": f"Bearer {token}",
        },
    )

    assert get_response.status_code == 200
    assert get_response.json()["photo_count"] == 1

    list_response = client.get(
        "/entries",
        headers={
            "Authorization": f"Bearer {token}",
        },
    )

    assert list_response.status_code == 200
    assert list_response.json()[0]["photo_count"] == 1


def test_entry_photo_count_updates_after_deletion(
    client: TestClient,
):
    token = create_user_and_login(
        client,
        "Illia",
        "illia@example.com",
    )

    create_response = client.post(
        "/entries",
        json={
            "kind": "receipt",
            "amount": 1999,
            "category": "work_equipment",
        },
        headers={
            "Authorization": f"Bearer {token}",
        },
    )

    assert create_response.status_code == 201

    entry_id = create_response.json()["id"]

    buffer = BytesIO()
    image = Image.new("RGB", (10, 10), color="white")
    image.save(buffer, format="JPEG")
    image_bytes = buffer.getvalue()

    photo_ids = []

    for _ in range(3):
        upload_response = client.post(
            f"/entries/{entry_id}/photos",
            files={
                "photo": (
                    "receipt.jpg",
                    image_bytes,
                    "image/jpeg",
                )
            },
            headers={
                "Authorization": f"Bearer {token}",
            },
        )

        assert upload_response.status_code == 201
        photo_ids.append(upload_response.json()["id"])

    get_response = client.get(
        f"/entries/{entry_id}",
        headers={
            "Authorization": f"Bearer {token}",
        },
    )

    assert get_response.status_code == 200
    assert get_response.json()["photo_count"] == 3

    delete_response = client.delete(
        f"/entries/{entry_id}/photos/{photo_ids[0]}",
        headers={
            "Authorization": f"Bearer {token}",
        },
    )

    assert delete_response.status_code == 204

    get_response = client.get(
        f"/entries/{entry_id}",
        headers={
            "Authorization": f"Bearer {token}",
        },
    )

    assert get_response.status_code == 200
    assert get_response.json()["photo_count"] == 2

    list_response = client.get(
        "/entries",
        headers={
            "Authorization": f"Bearer {token}",
        },
    )

    assert list_response.status_code == 200
    assert len(list_response.json()) == 1
    assert list_response.json()[0]["photo_count"] == 2


def test_update_entry_rejects_trip_with_attachments(
    client: TestClient,
):
    token = create_user_and_login(
        client,
        "Illia",
        "illia@example.com",
    )

    create_response = client.post(
        "/entries",
        json={
            "kind": "receipt",
            "amount": 1999,
            "category": "work_equipment",
        },
        headers={
            "Authorization": f"Bearer {token}",
        },
    )
    assert create_response.status_code == 201

    entry_id = create_response.json()["id"]

    buffer = BytesIO()
    image = Image.new("RGB", (10, 10), color="white")
    image.save(buffer, format="JPEG")

    upload_response = client.post(
        f"/entries/{entry_id}/photos",
        files={
            "photo": (
                "receipt.jpg",
                buffer.getvalue(),
                "image/jpeg",
            )
        },
        headers={
            "Authorization": f"Bearer {token}",
        },
    )
    assert upload_response.status_code == 201

    response = client.patch(
        f"/entries/{entry_id}",
        json={"kind": "trip"},
        headers={
            "Authorization": f"Bearer {token}",
        },
    )

    assert response.status_code == 422
    assert response.json() == {
        "detail": "Remove attachments before changing the entry type"
    }

    get_response = client.get(
        f"/entries/{entry_id}",
        headers={
            "Authorization": f"Bearer {token}",
        },
    )

    assert get_response.status_code == 200
    assert get_response.json()["kind"] == "receipt"
    assert get_response.json()["photo_count"] == 1


def test_list_entries_photo_count_mapping_and_user_isolation(
    client: TestClient,
):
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

    entry_ids = []

    for amount in [1999, 2999]:
        response = client.post(
            "/entries",
            json={
                "kind": "receipt",
                "amount": amount,
            },
            headers={
                "Authorization": f"Bearer {illia_token}",
            },
        )

        assert response.status_code == 201
        entry_ids.append(response.json()["id"])

    entry_a_id, entry_b_id = entry_ids

    other_response = client.post(
        "/entries",
        json={
            "kind": "receipt",
            "amount": 3999,
        },
        headers={
            "Authorization": f"Bearer {andreas_token}",
        },
    )
    assert other_response.status_code == 201

    other_entry_id = other_response.json()["id"]

    buffer = BytesIO()
    image = Image.new("RGB", (10, 10), color="white")
    image.save(buffer, format="JPEG")
    image_bytes = buffer.getvalue()

    for token, entry_id, count in [
        (illia_token, entry_b_id, 2),
        (andreas_token, other_entry_id, 1),
    ]:
        for _ in range(count):
            upload_response = client.post(
                f"/entries/{entry_id}/photos",
                files={
                    "photo": (
                        "receipt.jpg",
                        image_bytes,
                        "image/jpeg",
                    )
                },
                headers={
                    "Authorization": f"Bearer {token}",
                },
            )

            assert upload_response.status_code == 201

    response = client.get(
        "/entries",
        headers={
            "Authorization": f"Bearer {illia_token}",
        },
    )

    assert response.status_code == 200

    by_id = {entry["id"]: entry for entry in response.json()}

    assert len(by_id) == 2
    assert by_id[entry_a_id]["photo_count"] == 0
    assert by_id[entry_b_id]["photo_count"] == 2
    assert other_entry_id not in by_id


def test_list_entries_sorted_newest_first(client: TestClient):
    token = create_user_and_login(
        client,
        "Illia",
        "illia@example.com",
    )

    dates = [
        "2026-06-15",
        "2026-12-15",
        "2026-12-15",
        "2026-03-15",
    ]

    created_ids = []

    for entry_date in dates:
        response = client.post(
            "/entries",
            json={
                "kind": "receipt",
                "amount": 1999,
                "entry_date": entry_date,
            },
            headers={
                "Authorization": f"Bearer {token}",
            },
        )

        assert response.status_code == 201
        created_ids.append(response.json()["id"])

    response = client.get(
        "/entries",
        headers={
            "Authorization": f"Bearer {token}",
        },
    )

    assert response.status_code == 200

    returned_ids = [entry["id"] for entry in response.json()]

    assert returned_ids == [
        created_ids[2],
        created_ids[1],
        created_ids[0],
        created_ids[3],
    ]
