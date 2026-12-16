from typing import Annotated

from fastapi import APIRouter, HTTPException, Query, status
from sqlalchemy import extract, func
from sqlmodel import Session, select

from app.database import SessionDependency
from app.dependencies import CurrentUserDependency
from app.models import Entry, EntryPhoto, User
from app.photo_storage import delete_photo_file
from app.schemas.entry import EntryCategory, EntryCreate, EntryResponse, EntryUpdate
from app.schemas.entry_summary import EntrySummaryResponse

router = APIRouter(
    prefix="/entries",
    tags=["entries"],
)


def get_own_entry_or_404(
    session: Session,
    entry_id: int,
    current_user: User,
) -> Entry:
    entry = session.exec(
        select(Entry).where(
            Entry.id == entry_id,
            Entry.user_id == current_user.id,
        )
    ).first()

    if entry is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Entry not found",
        )

    return entry


def build_entry_response(
    session: Session,
    entry: Entry,
) -> EntryResponse:
    photo_count = session.exec(
        select(func.count(EntryPhoto.id)).where(EntryPhoto.entry_id == entry.id)
    ).one()

    return EntryResponse(
        **entry.model_dump(),
        photo_count=photo_count,
    )


@router.post(
    "",
    response_model=EntryResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_entry(
    entry_data: EntryCreate,
    session: SessionDependency,
    current_user: CurrentUserDependency,
):
    entry = Entry(
        user_id=current_user.id,  # ** entpackt Schlüssel und Werte zu benannten Argumenten
        **entry_data.model_dump(),  # (macht quasi kind = entry_data.kind, amount = entry_data.amount usw.)
    )  # z.B.  daten ={"kind"= receipt,} entry(**daten) -> entry (kind = receipt)

    session.add(entry)
    session.commit()
    session.refresh(entry)

    return build_entry_response(session, entry)


@router.get(
    "",
    response_model=list[EntryResponse],
)
def list_entries(
    session: SessionDependency,
    current_user: CurrentUserDependency,
    year: Annotated[int | None, Query(ge=1900, le=2100)] = None,
    month: Annotated[int | None, Query(ge=1, le=12)] = None,
    category: EntryCategory | None = None,
    q: str | None = None,
):
    query = select(Entry).where(Entry.user_id == current_user.id)

    if year is not None:
        query = query.where(extract("year", Entry.entry_date) == year)

    if month is not None:
        query = query.where(extract("month", Entry.entry_date) == month)

    if category is not None:
        query = query.where(Entry.category == category)

    if q is not None:
        q = q.strip()

    if q:
        escaped_q = q.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")

        query = query.where(Entry.note.ilike(f"%{escaped_q}%", escape="\\"))

    query = query.order_by(
        Entry.entry_date.desc(),
        Entry.id.desc(),
    )

    entries = session.exec(query).all()

    entry_ids = [entry.id for entry in entries]

    if not entry_ids:
        return []

    photo_counts = session.exec(
        select(
            EntryPhoto.entry_id,
            func.count(EntryPhoto.id),
        )
        .where(EntryPhoto.entry_id.in_(entry_ids))
        .group_by(EntryPhoto.entry_id)
    ).all()

    counts_by_entry = dict(photo_counts)

    return [
        EntryResponse(
            **entry.model_dump(),
            photo_count=counts_by_entry.get(entry.id, 0),
        )
        for entry in entries
    ]


@router.get("/summary", response_model=EntrySummaryResponse)
def get_entries_summary(
    year: Annotated[int, Query(ge=1900, le=2100)],
    session: SessionDependency,
    current_user: CurrentUserDependency,
):
    entries = session.exec(
        select(Entry).where(
            Entry.user_id == current_user.id,
            extract("year", Entry.entry_date) == year,
        )
    ).all()

    by_category = {
        "uncategorized": 0,
        "work_equipment": 0,
        "literature": 0,
        "training": 0,
        "trips": 0,
        "other": 0,
    }

    total = 0

    for entry in entries:
        if entry.amount is not None:
            by_category[entry.category] += entry.amount
            total += entry.amount

    return EntrySummaryResponse(
        total=total, count=len(entries), by_category=by_category
    )


@router.get(
    "/{entry_id}",
    response_model=EntryResponse,
)
def get_entry(
    entry_id: int,
    session: SessionDependency,
    current_user: CurrentUserDependency,
):
    entry = get_own_entry_or_404(
        session,
        entry_id,
        current_user,
    )

    return build_entry_response(session, entry)


@router.patch(
    "/{entry_id}",
    response_model=EntryResponse,
)
def update_entry(
    entry_id: int,
    entry_data: EntryUpdate,
    session: SessionDependency,
    current_user: CurrentUserDependency,
):
    entry = get_own_entry_or_404(
        session,
        entry_id,
        current_user,
    )

    update_data = entry_data.model_dump(
        exclude_unset=True
    )  # exclude_unset=True gibt nur die vom Client tatsächlich mitgeschickten Felder aus

    new_kind = update_data.get("kind")

    if new_kind is not None and new_kind != "receipt":
        has_photos = session.exec(
            select(EntryPhoto.id).where(EntryPhoto.entry_id == entry.id)
        ).first()

        if has_photos is not None:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail="Remove attachments before changing the entry type",
            )

    for field, value in update_data.items():
        setattr(entry, field, value)

    session.add(entry)
    session.commit()
    session.refresh(entry)

    return build_entry_response(session, entry)


@router.delete(
    "/{entry_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
def delete_entry(
    entry_id: int,
    session: SessionDependency,
    current_user: CurrentUserDependency,
):
    entry = get_own_entry_or_404(
        session,
        entry_id,
        current_user,
    )

    photos = session.exec(
        select(EntryPhoto).where(EntryPhoto.entry_id == entry.id)
    ).all()

    photo_filenames = []

    for photo in photos:
        photo_filenames.append(photo.file_path)

    session.delete(entry)
    session.commit()

    for filename in photo_filenames:
        delete_photo_file(filename)
