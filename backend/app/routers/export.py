from typing import Annotated

from fastapi import APIRouter, Query
from fastapi.responses import Response
from sqlalchemy import extract
from sqlmodel import select

from app.database import SessionDependency
from app.dependencies import CurrentUserDependency
from app.models import Entry
from app.pdf_export import generate_pdf

router = APIRouter(
    prefix="/export",
    tags=["export"],
)


@router.get("/pdf")
def export_pdf(
    year: Annotated[int, Query(ge=1900, le=2100)],
    session: SessionDependency,
    current_user: CurrentUserDependency,
):
    entries = session.exec(
        select(Entry)
        .where(
            Entry.user_id == current_user.id,
            extract("year", Entry.entry_date) == year,
        )
        .order_by(Entry.category, Entry.entry_date, Entry.id)
    ).all()

    pdf_bytes = generate_pdf(year, entries)

    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="quitt-{year}.pdf"'},
    )
