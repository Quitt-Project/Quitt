from io import BytesIO

import pytest
from fastapi.testclient import TestClient
from PIL import Image
from sqlalchemy.exc import SQLAlchemyError
from sqlmodel import Session

from app import photo_storage


def create_test_image(
    image_format: str = "JPEG",
) -> bytes:
    buffer = BytesIO()

    image = Image.new(
        "RGB",
        (10, 10),
        color="white",
    )
    image.save(buffer, format=image_format)

    return buffer.getvalue()


def create_receipt_and_login(
    client: TestClient,
    name: str = "Illia",
    email: str = "illia@example.com",
) -> tuple[str, int]:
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

    token = login_response.json()["access_token"]

    entry_response = client.post(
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
    assert entry_response.status_code == 201

    return token, entry_response.json()["id"]


@pytest.mark.parametrize(
    "image_format,content_type,extension",
    [
        ("JPEG", "image/jpeg", ".jpg"),
        ("PNG", "image/png", ".png"),
        ("WEBP", "image/webp", ".webp"),
    ],
)
def test_upload_jpeg_photo(
    client: TestClient,
    tmp_path,
    monkeypatch,
    image_format: str,
    content_type: str,
    extension: str,
):
    monkeypatch.setattr(
        photo_storage,
        "PHOTO_DIR",
        str(tmp_path),
    )

    token, entry_id = create_receipt_and_login(client)

    image_bytes = create_test_image(image_format)

    response = client.post(
        f"/entries/{entry_id}/photos",
        files={
            "photo": (
                f"receipt{extension}",
                image_bytes,
                content_type,
            )
        },
        headers={
            "Authorization": f"Bearer {token}",
        },
    )

    assert response.status_code == 201

    data = response.json()

    assert data["id"] is not None
    assert data["content_type"] == content_type

    saved_files = list(tmp_path.iterdir())

    assert len(saved_files) == 1
    assert saved_files[0].suffix == extension
    assert saved_files[0].read_bytes() == image_bytes


def test_upload_rejects_unsupported_content_type(
    client: TestClient,
):
    token, entry_id = create_receipt_and_login(client)

    response = client.post(
        f"/entries/{entry_id}/photos",
        files={
            "photo": (
                "document.pdf",
                b"not a photo",
                "application/pdf",
            )
        },
        headers={
            "Authorization": f"Bearer {token}",
        },
    )

    assert response.status_code == 415
    assert response.json() == {"detail": "Unsupported photo type"}


def test_upload_rejects_invalid_image(
    client: TestClient,
):
    token, entry_id = create_receipt_and_login(client)

    response = client.post(
        f"/entries/{entry_id}/photos",
        files={
            "photo": (
                "fake.jpg",
                b"this is not actually a jpeg",
                "image/jpeg",
            )
        },
        headers={
            "Authorization": f"Bearer {token}",
        },
    )

    assert response.status_code == 415
    assert response.json() == {"detail": "Invalid image file"}


def test_upload_rejects_photo_over_5_mb(
    client: TestClient,
):
    token, entry_id = create_receipt_and_login(client)

    oversized_content = b"x" * (5 * 1000 * 1000 + 1)

    response = client.post(
        f"/entries/{entry_id}/photos",
        files={
            "photo": (
                "large.jpg",
                oversized_content,
                "image/jpeg",
            )
        },
        headers={
            "Authorization": f"Bearer {token}",
        },
    )

    assert response.status_code == 413
    assert response.json() == {"detail": "Photo exceeds the 5 MB limit"}


def test_upload_photo_without_token(
    client: TestClient,
):
    image_bytes = create_test_image("JPEG")

    response = client.post(
        "/entries/1/photos",
        files={
            "photo": (
                "receipt.jpg",
                image_bytes,
                "image/jpeg",
            )
        },
    )

    assert response.status_code == 401


def test_upload_photo_to_other_users_entry_returns_404(
    client: TestClient,
):
    _, illia_entry_id = create_receipt_and_login(
        client,
        "Illia",
        "illia@example.com",
    )

    andreas_token, _ = create_receipt_and_login(
        client,
        "Andreas",
        "andreas@example.com",
    )

    image_bytes = create_test_image("JPEG")

    response = client.post(
        f"/entries/{illia_entry_id}/photos",
        files={
            "photo": (
                "receipt.jpg",
                image_bytes,
                "image/jpeg",
            )
        },
        headers={
            "Authorization": f"Bearer {andreas_token}",
        },
    )

    assert response.status_code == 404
    assert response.json() == {"detail": "Entry not found"}


def test_upload_photo_to_trip_is_rejected(
    client: TestClient,
):
    register_response = client.post(
        "/register",
        json={
            "name": "Illia",
            "email": "illia@example.com",
            "password": "sicheresPasswort123",
        },
    )
    assert register_response.status_code == 201

    login_response = client.post(
        "/login",
        json={
            "email": "illia@example.com",
            "password": "sicheresPasswort123",
        },
    )
    assert login_response.status_code == 200

    token = login_response.json()["access_token"]

    entry_response = client.post(
        "/entries",
        json={
            "kind": "trip",
            "distance_km": 25,
            "days": 5,
            "category": "trips",
        },
        headers={
            "Authorization": f"Bearer {token}",
        },
    )

    assert entry_response.status_code == 201

    entry_id = entry_response.json()["id"]
    image_bytes = create_test_image("JPEG")

    response = client.post(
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

    assert response.status_code == 422
    assert response.json() == {
        "detail": "Photos can only be uploaded for receipt entries"
    }


def test_upload_multiple_photos_for_same_entry(
    client: TestClient,
    tmp_path,
    monkeypatch,
):
    monkeypatch.setattr(
        photo_storage,
        "PHOTO_DIR",
        str(tmp_path),
    )

    token, entry_id = create_receipt_and_login(client)

    first_image = create_test_image("JPEG")
    second_image = create_test_image("PNG")

    first_response = client.post(
        f"/entries/{entry_id}/photos",
        files={
            "photo": (
                "first.jpg",
                first_image,
                "image/jpeg",
            )
        },
        headers={
            "Authorization": f"Bearer {token}",
        },
    )

    assert first_response.status_code == 201

    second_response = client.post(
        f"/entries/{entry_id}/photos",
        files={
            "photo": (
                "second.png",
                second_image,
                "image/png",
            )
        },
        headers={
            "Authorization": f"Bearer {token}",
        },
    )

    assert second_response.status_code == 201

    assert first_response.json()["id"] != second_response.json()["id"]

    saved_files = list(tmp_path.iterdir())

    assert len(saved_files) == 2


def test_list_photos_returns_all_entry_photos(
    client: TestClient,
    tmp_path,
    monkeypatch,
):
    monkeypatch.setattr(
        photo_storage,
        "PHOTO_DIR",
        str(tmp_path),
    )

    token, entry_id = create_receipt_and_login(client)

    first_response = client.post(
        f"/entries/{entry_id}/photos",
        files={
            "photo": (
                "first.jpg",
                create_test_image("JPEG"),
                "image/jpeg",
            )
        },
        headers={
            "Authorization": f"Bearer {token}",
        },
    )
    assert first_response.status_code == 201

    second_response = client.post(
        f"/entries/{entry_id}/photos",
        files={
            "photo": (
                "second.png",
                create_test_image("PNG"),
                "image/png",
            )
        },
        headers={
            "Authorization": f"Bearer {token}",
        },
    )
    assert second_response.status_code == 201

    response = client.get(
        f"/entries/{entry_id}/photos",
        headers={
            "Authorization": f"Bearer {token}",
        },
    )

    assert response.status_code == 200

    photos = response.json()

    assert len(photos) == 2
    assert photos[0]["content_type"] == "image/jpeg"
    assert photos[1]["content_type"] == "image/png"


def test_list_photos_returns_empty_list(
    client: TestClient,
):
    token, entry_id = create_receipt_and_login(client)

    response = client.get(
        f"/entries/{entry_id}/photos",
        headers={
            "Authorization": f"Bearer {token}",
        },
    )

    assert response.status_code == 200
    assert response.json() == []


def test_list_other_users_photos_returns_404(
    client: TestClient,
):
    _, illia_entry_id = create_receipt_and_login(
        client,
        "Illia",
        "illia@example.com",
    )

    andreas_token, _ = create_receipt_and_login(
        client,
        "Andreas",
        "andreas@example.com",
    )

    response = client.get(
        f"/entries/{illia_entry_id}/photos",
        headers={
            "Authorization": f"Bearer {andreas_token}",
        },
    )

    assert response.status_code == 404
    assert response.json() == {"detail": "Entry not found"}


def test_list_photos_without_token(
    client: TestClient,
):
    response = client.get(
        "/entries/1/photos",
    )

    assert response.status_code == 401


def test_get_photo_returns_image(
    client: TestClient,
    tmp_path,
    monkeypatch,
):
    monkeypatch.setattr(
        photo_storage,
        "PHOTO_DIR",
        str(tmp_path),
    )

    token, entry_id = create_receipt_and_login(client)
    image_bytes = create_test_image("JPEG")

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

    photo_id = upload_response.json()["id"]

    response = client.get(
        f"/entries/{entry_id}/photos/{photo_id}",
        headers={
            "Authorization": f"Bearer {token}",
        },
    )

    assert response.status_code == 200
    assert response.headers["content-type"] == "image/jpeg"
    assert response.content == image_bytes


def test_get_unknown_photo_returns_404(
    client: TestClient,
):
    token, entry_id = create_receipt_and_login(client)

    response = client.get(
        f"/entries/{entry_id}/photos/9999",
        headers={
            "Authorization": f"Bearer {token}",
        },
    )

    assert response.status_code == 404
    assert response.json() == {"detail": "Photo not found"}


def test_get_photo_from_wrong_entry_returns_404(
    client: TestClient,
    tmp_path,
    monkeypatch,
):
    monkeypatch.setattr(
        photo_storage,
        "PHOTO_DIR",
        str(tmp_path),
    )

    token, first_entry_id = create_receipt_and_login(client)

    second_entry_response = client.post(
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

    assert second_entry_response.status_code == 201
    second_entry_id = second_entry_response.json()["id"]

    upload_response = client.post(
        f"/entries/{first_entry_id}/photos",
        files={
            "photo": (
                "receipt.jpg",
                create_test_image("JPEG"),
                "image/jpeg",
            )
        },
        headers={
            "Authorization": f"Bearer {token}",
        },
    )

    assert upload_response.status_code == 201
    photo_id = upload_response.json()["id"]

    response = client.get(
        f"/entries/{second_entry_id}/photos/{photo_id}",
        headers={
            "Authorization": f"Bearer {token}",
        },
    )

    assert response.status_code == 404
    assert response.json() == {"detail": "Photo not found"}


def test_get_photo_returns_404_when_file_is_missing(
    client: TestClient,
    tmp_path,
    monkeypatch,
):
    monkeypatch.setattr(
        photo_storage,
        "PHOTO_DIR",
        str(tmp_path),
    )

    token, entry_id = create_receipt_and_login(client)

    upload_response = client.post(
        f"/entries/{entry_id}/photos",
        files={
            "photo": (
                "receipt.jpg",
                create_test_image("JPEG"),
                "image/jpeg",
            )
        },
        headers={
            "Authorization": f"Bearer {token}",
        },
    )

    assert upload_response.status_code == 201

    photo_id = upload_response.json()["id"]

    saved_files = list(tmp_path.iterdir())
    assert len(saved_files) == 1

    saved_files[0].unlink()

    response = client.get(
        f"/entries/{entry_id}/photos/{photo_id}",
        headers={
            "Authorization": f"Bearer {token}",
        },
    )

    assert response.status_code == 404
    assert response.json() == {"detail": "Photo not found"}


def test_delete_photo_keeps_other_photos(
    client: TestClient,
    tmp_path,
    monkeypatch,
):
    monkeypatch.setattr(
        photo_storage,
        "PHOTO_DIR",
        str(tmp_path),
    )

    token, entry_id = create_receipt_and_login(client)

    first_response = client.post(
        f"/entries/{entry_id}/photos",
        files={
            "photo": (
                "first.jpg",
                create_test_image("JPEG"),
                "image/jpeg",
            )
        },
        headers={
            "Authorization": f"Bearer {token}",
        },
    )
    assert first_response.status_code == 201

    second_response = client.post(
        f"/entries/{entry_id}/photos",
        files={
            "photo": (
                "second.png",
                create_test_image("PNG"),
                "image/png",
            )
        },
        headers={
            "Authorization": f"Bearer {token}",
        },
    )
    assert second_response.status_code == 201

    first_photo_id = first_response.json()["id"]
    second_photo_id = second_response.json()["id"]

    assert len(list(tmp_path.iterdir())) == 2

    delete_response = client.delete(
        f"/entries/{entry_id}/photos/{first_photo_id}",
        headers={
            "Authorization": f"Bearer {token}",
        },
    )

    assert delete_response.status_code == 204

    saved_files = list(tmp_path.iterdir())
    assert len(saved_files) == 1

    photos_response = client.get(
        f"/entries/{entry_id}/photos",
        headers={
            "Authorization": f"Bearer {token}",
        },
    )

    assert photos_response.status_code == 200

    photos = photos_response.json()

    assert len(photos) == 1
    assert photos[0]["id"] == second_photo_id


def test_delete_unknown_photo_returns_404(
    client: TestClient,
):
    token, entry_id = create_receipt_and_login(client)

    response = client.delete(
        f"/entries/{entry_id}/photos/9999",
        headers={
            "Authorization": f"Bearer {token}",
        },
    )

    assert response.status_code == 404
    assert response.json() == {"detail": "Photo not found"}


def test_delete_other_users_photo_returns_404(
    client: TestClient,
    tmp_path,
    monkeypatch,
):
    monkeypatch.setattr(
        photo_storage,
        "PHOTO_DIR",
        str(tmp_path),
    )

    illia_token, illia_entry_id = create_receipt_and_login(
        client,
        "Illia",
        "illia@example.com",
    )

    upload_response = client.post(
        f"/entries/{illia_entry_id}/photos",
        files={
            "photo": (
                "receipt.jpg",
                create_test_image("JPEG"),
                "image/jpeg",
            )
        },
        headers={
            "Authorization": f"Bearer {illia_token}",
        },
    )

    assert upload_response.status_code == 201

    photo_id = upload_response.json()["id"]

    andreas_token, _ = create_receipt_and_login(
        client,
        "Andreas",
        "andreas@example.com",
    )

    response = client.delete(
        f"/entries/{illia_entry_id}/photos/{photo_id}",
        headers={
            "Authorization": f"Bearer {andreas_token}",
        },
    )

    assert response.status_code == 404

    assert len(list(tmp_path.iterdir())) == 1


def test_delete_entry_deletes_photo_files(
    client: TestClient,
    tmp_path,
    monkeypatch,
):
    monkeypatch.setattr(
        photo_storage,
        "PHOTO_DIR",
        str(tmp_path),
    )

    token, entry_id = create_receipt_and_login(client)

    first_response = client.post(
        f"/entries/{entry_id}/photos",
        files={
            "photo": (
                "first.jpg",
                create_test_image("JPEG"),
                "image/jpeg",
            )
        },
        headers={
            "Authorization": f"Bearer {token}",
        },
    )
    assert first_response.status_code == 201

    second_response = client.post(
        f"/entries/{entry_id}/photos",
        files={
            "photo": (
                "second.png",
                create_test_image("PNG"),
                "image/png",
            )
        },
        headers={
            "Authorization": f"Bearer {token}",
        },
    )
    assert second_response.status_code == 201

    assert len(list(tmp_path.iterdir())) == 2

    delete_response = client.delete(
        f"/entries/{entry_id}",
        headers={
            "Authorization": f"Bearer {token}",
        },
    )

    assert delete_response.status_code == 204
    assert list(tmp_path.iterdir()) == []


def test_upload_removes_file_when_database_commit_fails(
    client: TestClient,
    tmp_path,
    monkeypatch,
):
    monkeypatch.setattr(
        photo_storage,
        "PHOTO_DIR",
        str(tmp_path),
    )

    token, entry_id = create_receipt_and_login(client)

    def failing_commit(self):
        raise SQLAlchemyError("Test database error")

    monkeypatch.setattr(
        Session,
        "commit",
        failing_commit,
    )

    with pytest.raises(SQLAlchemyError):
        client.post(
            f"/entries/{entry_id}/photos",
            files={
                "photo": (
                    "receipt.jpg",
                    create_test_image("JPEG"),
                    "image/jpeg",
                )
            },
            headers={
                "Authorization": f"Bearer {token}",
            },
        )

    assert list(tmp_path.iterdir()) == []
