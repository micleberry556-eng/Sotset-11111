"""Media upload and retrieval endpoints."""
import uuid
from pathlib import Path
from fastapi import APIRouter, Depends, HTTPException, UploadFile, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from backend.app.api.deps import get_current_user
from backend.app.core.config import settings
from backend.app.core.database import get_db
from backend.app.models.media import Media, MediaType
from backend.app.models.user import User
from backend.app.schemas.post import MediaOut

router = APIRouter()
ALLOWED_IMAGE_TYPES = {"image/jpeg", "image/png", "image/gif", "image/webp"}
ALLOWED_VIDEO_TYPES = {"video/mp4", "video/webm", "video/quicktime"}
ALLOWED_AUDIO_TYPES = {"audio/mpeg", "audio/ogg", "audio/wav"}

def _detect_media_type(mime: str) -> MediaType:
    if mime in ALLOWED_IMAGE_TYPES:
        return MediaType.IMAGE
    if mime in ALLOWED_VIDEO_TYPES:
        return MediaType.VIDEO
    if mime in ALLOWED_AUDIO_TYPES:
        return MediaType.AUDIO
    return MediaType.DOCUMENT

@router.post("/upload", response_model=MediaOut, status_code=status.HTTP_201_CREATED)
async def upload_media(file: UploadFile, current_user: User = Depends(get_current_user),
                       db: AsyncSession = Depends(get_db), post_id: uuid.UUID | None = None) -> Media:
    if not file.content_type:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Unknown file type")
    max_bytes = settings.media_max_upload_size_mb * 1024 * 1024
    content = await file.read()
    if len(content) > max_bytes:
        raise HTTPException(status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE, detail=f"File exceeds {settings.media_max_upload_size_mb}MB limit")
    media_type = _detect_media_type(file.content_type)
    file_ext = Path(file.filename or "file").suffix
    stored_name = f"{uuid.uuid4().hex}{file_ext}"
    relative_dir = f"{media_type.value}/{stored_name[:2]}"
    stored_dir = Path(settings.media_root) / relative_dir
    stored_dir.mkdir(parents=True, exist_ok=True)
    with open(stored_dir / stored_name, "wb") as f:
        f.write(content)
    media = Media(uploader_id=current_user.id, post_id=post_id, media_type=media_type,
                  original_filename=file.filename or "unknown", stored_path=f"{relative_dir}/{stored_name}",
                  mime_type=file.content_type, file_size=len(content))
    db.add(media)
    await db.flush()
    await db.refresh(media)
    return media

@router.get("/{media_id}", response_model=MediaOut)
async def get_media(media_id: uuid.UUID, db: AsyncSession = Depends(get_db)) -> Media:
    result = await db.execute(select(Media).where(Media.id == media_id))
    media = result.scalar_one_or_none()
    if not media:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Media not found")
    return media
