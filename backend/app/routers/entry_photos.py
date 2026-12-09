from typing import Annotated

from fastapi import APIRouter, File, HTTPException, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy.exc import SQLAlchemyError
from sqlmodel import select

from app.database import SessionDependency
from app.dependencies import CurrentUserDependency
from app.models import EntryPhoto
from app.photo_storage import (
    delete_photo_file,
    get_photo_path,
    save_photo,
    validate_photo,
)
from app.routers.entries import get_own_entry_or_404
from app.schemas.entry_photo import EntryPhotoResponse

router = APIRouter(
    prefix="/entries/{entry_id}/photos",
    tags=["entry photos"],
)

PhotoUpload = Annotated[
    UploadFile,
    File(...),  # "..." means required mulipart file upload
]

MAX_ATTACHMENTS_PER_ENTRY = 10


@router.post(
    "",
    response_model=EntryPhotoResponse,
    status_code=status.HTTP_201_CREATED,
)
def upload_photo(
    entry_id: int,
    photo: PhotoUpload,
    session: SessionDependency,
    current_user: CurrentUserDependency,
):
    entry = get_own_entry_or_404(
        session,
        entry_id,
        current_user,
    )

    if entry.kind != "receipt":
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Attachments can only be uploaded for receipt entries",
        )

    existing_attachments = session.exec(
        select(EntryPhoto).where(EntryPhoto.entry_id == entry.id)
    ).all()

    if len(existing_attachments) >= MAX_ATTACHMENTS_PER_ENTRY:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="An entry can have at most 10 attachments",
        )

    content = validate_photo(photo)

    filename = save_photo(
        content,
        photo.content_type,
    )

    entry_photo = EntryPhoto(
        entry_id=entry.id,
        file_path=filename,
        content_type=photo.content_type,
    )

    try:
        session.add(entry_photo)
        session.commit()
        session.refresh(entry_photo)
    except SQLAlchemyError:
        session.rollback()
        delete_photo_file(filename)
        raise

    return entry_photo


@router.get(
    "",
    response_model=list[EntryPhotoResponse],
)
def list_photos(
    entry_id: int,
    session: SessionDependency,
    current_user: CurrentUserDependency,
):
    get_own_entry_or_404(
        session,
        entry_id,
        current_user,
    )

    photos = session.exec(
        select(EntryPhoto)
        .where(EntryPhoto.entry_id == entry_id)
        .order_by(EntryPhoto.created_at, EntryPhoto.id)
    ).all()

    return photos


@router.get("/{photo_id}")
def get_photo(
    entry_id: int,
    photo_id: int,
    session: SessionDependency,
    current_user: CurrentUserDependency,
):
    get_own_entry_or_404(
        session,
        entry_id,
        current_user,
    )

    photo = session.exec(
        select(EntryPhoto).where(
            EntryPhoto.id == photo_id,
            EntryPhoto.entry_id == entry_id,
        )
    ).first()

    if photo is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Photo not found",
        )

    file_path = get_photo_path(photo.file_path)

    if not file_path.is_file():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Photo not found",
        )

    return FileResponse(
        path=file_path,
        media_type=photo.content_type,
    )


@router.delete(
    "/{photo_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
def delete_photo(
    entry_id: int,
    photo_id: int,
    session: SessionDependency,
    current_user: CurrentUserDependency,
):
    get_own_entry_or_404(
        session,
        entry_id,
        current_user,
    )

    photo = session.exec(
        select(EntryPhoto).where(
            EntryPhoto.id == photo_id,
            EntryPhoto.entry_id == entry_id,
        )
    ).first()

    if photo is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Photo not found",
        )

    filename = photo.file_path

    session.delete(photo)
    session.commit()

    delete_photo_file(filename)
