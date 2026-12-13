import re
import uuid
from pathlib import Path

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status

from app.models import User
from app.schemas import UploadResponse
from app.security import get_current_user

router = APIRouter(prefix="/api", tags=["uploads"])

UPLOADS_DIR = Path(__file__).resolve().parents[2] / "uploads"
MAX_UPLOAD_BYTES = 10 * 1024 * 1024  # 10 MB limit


def _sanitize_filename(name: str) -> str:
    """Keep filename safe for local disk storage while preserving extension."""
    cleaned = re.sub(r"[^A-Za-z0-9._-]", "_", Path(name).name)
    return cleaned[:80] or "attachment"


@router.post("/uploads", response_model=UploadResponse, status_code=status.HTTP_201_CREATED)
async def upload_attachment(
    file: UploadFile = File(...),
    _current_user: User = Depends(get_current_user),
) -> UploadResponse:
    """Save an uploaded image or file attachment locally and return its static URL."""
    contents = await file.read()
    if len(contents) == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded file is empty.",
        )
    if len(contents) > MAX_UPLOAD_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="File exceeds 10 MB limit.",
        )

    UPLOADS_DIR.mkdir(parents=True, exist_ok=True)
    safe_name = _sanitize_filename(file.filename or "file")
    stored_name = f"{uuid.uuid4().hex}_{safe_name}"
    (UPLOADS_DIR / stored_name).write_bytes(contents)

    return UploadResponse(
        url=f"/uploads/{stored_name}",
        filename=file.filename or safe_name,
        content_type=file.content_type or "application/octet-stream",
    )
