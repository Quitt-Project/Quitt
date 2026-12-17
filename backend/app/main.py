from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import APP_NAME, CORS_ORIGINS
from app.routers.auth import router as auth_router
from app.routers.entries import router as entries_router
from app.routers.entry_photos import router as entry_photos_router
from app.routers.export import router as export_router
from app.upload_limit import UploadLimitMiddleware

app = FastAPI(title=APP_NAME)

app.add_middleware(UploadLimitMiddleware)

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router)
app.include_router(entries_router)
app.include_router(entry_photos_router)
app.include_router(export_router)


@app.get("/health")
def health():
    return {"status": "ok"}
