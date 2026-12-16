from pydantic import BaseModel

from app.schemas.entry import EntryCategory


class EntrySummaryResponse(BaseModel):
    total: int
    count: int
    by_category: dict[EntryCategory, int]
