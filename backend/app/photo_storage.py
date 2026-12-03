from io import BytesIO
from pathlib import Path
from uuid import uuid4

from fastapi import HTTPException, UploadFile, status
from PIL import Image, UnidentifiedImageError

from app.config import PHOTO_DIR

PHOTO_TYPES = {
    "image/jpeg": {
        "extension": ".jpg",
        "format": "JPEG",
    },
    "image/png": {
        "extension": ".png",
        "format": "PNG",
    },
    "image/webp": {
        "extension": ".webp",
        "format": "WEBP",
    },
    "application/pdf": {
        "extension": ".pdf",
        "format": "PDF",
    },
}

MAX_PHOTO_SIZE = 5 * 1000 * 1000


def validate_photo(photo: UploadFile) -> bytes:
    if photo.content_type not in PHOTO_TYPES:
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail="Unsupported photo type",
        )

    content = photo.file.read(MAX_PHOTO_SIZE + 1)

    if len(content) > MAX_PHOTO_SIZE:
        raise HTTPException(
            status_code=status.HTTP_413_CONTENT_TOO_LARGE,
            detail="Photo exceeds the 5 MB limit",
        )

    if photo.content_type == "application/pdf":
        if not content.startswith(b"%PDF-"):
            raise HTTPException(
                status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
                detail="Invalid PDF file",
            )

        return content

    try:
        with Image.open(BytesIO(content)) as image:
            image.verify()

            expected_format = PHOTO_TYPES[photo.content_type]["format"]

            if image.format != expected_format:
                raise HTTPException(
                    status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
                    detail="Photo content does not match its content type",
                )

    except (UnidentifiedImageError, OSError, Image.DecompressionBombError):
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail="Invalid image file",
        )

    return content


def get_photo_path(filename: str) -> Path:
    return Path(PHOTO_DIR) / filename


def save_photo(
    content: bytes,
    content_type: str,
) -> str:
    photo_directory = Path(PHOTO_DIR)
    photo_directory.mkdir(parents=True, exist_ok=True)

    extension = PHOTO_TYPES[content_type]["extension"]
    filename = f"{uuid4()}{extension}"

    file_path = get_photo_path(filename)
    file_path.write_bytes(content)

    return filename


def delete_photo_file(filename: str) -> None:
    file_path = get_photo_path(filename)

    if file_path.is_file():
        file_path.unlink()
