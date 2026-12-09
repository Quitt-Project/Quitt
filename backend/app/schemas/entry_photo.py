from datetime import datetime

from pydantic import BaseModel


class EntryPhotoResponse(BaseModel):
    id: int
    content_type: str
    created_at: datetime
