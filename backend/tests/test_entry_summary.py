from fastapi.testclient import TestClient

from tests.test_entries import create_user_and_login


def test_summary_empty_year(client: TestClient):
    token = create_user_and_login(
        client,
        "Illia",
        "illia@example.com",
    )

    response = client.get(
        "/entries/summary",
        params={"year": 2026},
        headers={
            "Authorization": f"Bearer {token}",
        },
    )

    assert response.status_code == 200

    data = response.json()

    assert data["total"] == 0
    assert data["count"] == 0
    assert data["by_category"] == {
        "uncategorized": 0,
        "work_equipment": 0,
        "literature": 0,
        "training": 0,
        "trips": 0,
        "other": 0,
    }


def test_summary_with_entries(client: TestClient):
    illia_token = create_user_and_login(
        client,
        "Illia",
        "illia@example.com",
    )

    andreas_token = create_user_and_login(client, "Andreas", "andreas@example.com")

    entries = [
        ("2026-06-15", "work_equipment", 1999),
        ("2026-07-15", "work_equipment", 2999),
        ("2026-08-15", "literature", 1500),
        ("2025-06-15", "training", 5000),
    ]

    for entry_date, category, amount in entries:
        response = client.post(
            "/entries",
            json={
                "kind": "receipt",
                "amount": amount,
                "entry_date": entry_date,
                "category": category,
            },
            headers={"Authorization": f"Bearer {illia_token}"},
        )

        assert response.status_code == 201

    other_response = client.post(
        "/entries",
        json={
            "kind": "receipt",
            "amount": 9999,
            "entry_date": "2026-06-15",
            "category": "other",
        },
        headers={"Authorization": f"Bearer {andreas_token}"},
    )

    assert other_response.status_code == 201

    response = client.get(
        "/entries/summary",
        params={"year": 2026},
        headers={"Authorization": f"Bearer {illia_token}"},
    )

    assert response.status_code == 200

    data = response.json()

    assert data["total"] == 6498
    assert data["count"] == 3
    assert data["by_category"] == {
        "uncategorized": 0,
        "work_equipment": 4998,
        "literature": 1500,
        "training": 0,
        "trips": 0,
        "other": 0,
    }


def test_summary_without_token(client: TestClient):
    response = client.get(
        "/entries/summary",
        params={"year": 2026},
    )

    assert response.status_code == 401


def test_summary_trip_without_amount(client: TestClient):
    token = create_user_and_login(
        client,
        "Illia",
        "illia@example.com",
    )

    response = client.post(
        "/entries",
        json={
            "kind": "trip",
            "entry_date": "2026-06-15",
            "category": "trips",
            "distance_km": 25,
            "days": 5,
        },
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 201

    response = client.get(
        "/entries/summary",
        params={"year": 2026},
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200

    data = response.json()

    assert data["total"] == 0
    assert data["count"] == 1
    assert data["by_category"]["trips"] == 0
